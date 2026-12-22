  /* ==========================================================================
   * Math on the traces: a small expression language on complex numbers.
   * An expression is parsed into a tree and evaluated over the whole sweep at
   * once, one complex value per frequency. Text is never run as code.
   * ======================================================================== */

  const MAX_MATHS = 4;
  const MATH_COLORS = ['#b45309', '#7c3aed', '#0e7490', '#be185d'];
  const MATH_TEXT_MAX = 200;
  const NOT_A_VALUE = Object.freeze(cx(NaN, NaN));
  /** Error of an expression: code (see mathMessage in the app), what is wrong, position. */
  const mathError = (code, what = '', at = 0) => Object.assign(new Error(`${code} ${what}`.trim()), { code, what, at });

  const each = (fn) => (x) => x.map((v) => fn(v));
  const realOf = (fn) => each((v) => cx(fn(v), 0));
  const powCx = (a, b) => {
    if (b.im === 0 && Number.isInteger(b.re) && Math.abs(b.re) <= 64) {
      let out = ONE;
      for (let i = 0; i < Math.abs(b.re); i += 1) out = mul(out, a);
      return b.re < 0 ? div(ONE, out) : out;
    }
    if (a.im === 0 && a.re >= 0 && b.im === 0) return cx(a.re ** b.re, 0);
    if (isZero(a)) return NOT_A_VALUE;
    const [l, t] = [Math.log(abs(a)), arg(a)];
    const m = Math.exp(b.re * l - b.im * t);
    const w = b.im * l + b.re * t;
    return cx(m * Math.cos(w), m * Math.sin(w));
  };
  /** Derivative versus the frequencies fs (per hertz), exact for a parabola inside the range. */
  const derivative = (x, fs) => {
    const slope = (i) => (i < 0 || i + 1 >= fs.length ? null : scale(sub(x[i + 1], x[i]), 1 / (fs[i + 1] - fs[i])));
    return x.map((_, i) => {
      const [l, r] = [slope(i - 1), slope(i)];
      if (!l || !r) return l || r || NOT_A_VALUE;
      const [h1, h2] = [fs[i] - fs[i - 1], fs[i + 1] - fs[i]];
      return scale(add(scale(l, h2), scale(r, h1)), 1 / (h1 + h2));
    });
  };
  /** min and max, on real parts: of one trace over the sweep, of several at each frequency. */
  const extreme = (pick) => (...args) => {
    if (args.length > 1) return args[0].map((_, i) => cx(pick(...args.map((x) => x[i].re)), 0));
    const all = args[0].map((v) => v.re).filter(Number.isFinite);
    const v = all.length ? cx(all.reduce((a, b) => pick(a, b)), 0) : NOT_A_VALUE;
    return args[0].map(() => v);
  };
  /* name -> { args: [least, most], run(...lists) }; run gets the frequencies as `this`. */
  const MATH_FUNCTIONS = {
    abs: { args: [1, 1], run: realOf(abs) },
    re: { args: [1, 1], run: realOf((v) => v.re) },
    im: { args: [1, 1], run: realOf((v) => v.im) },
    phase: { args: [1, 1], run: (x) => unwrapDeg(x.map((v) => (isZero(v) ? NaN : arg(v) * 180 / Math.PI))).map((y) => cx(y, 0)) },
    db: { args: [1, 1], run: realOf((v) => 20 * Math.log10(abs(v))) },
    conj: { args: [1, 1], run: each(conj) },
    sqrt: { args: [1, 1], run: each((v) => (isZero(v) ? ZERO : powCx(v, cx(0.5, 0)))) },
    log: { args: [1, 1], run: each((v) => cx(Math.log(abs(v)), arg(v))) },
    log10: { args: [1, 1], run: each((v) => cx(Math.log10(abs(v)), arg(v) / Math.LN10)) },
    exp: { args: [1, 1], run: each((v) => cx(Math.exp(v.re) * Math.cos(v.im), v.im === 0 ? 0 : Math.exp(v.re) * Math.sin(v.im))) },
    min: { args: [1, 8], run: extreme(Math.min) },
    max: { args: [1, 8], run: extreme(Math.max) },
    deriv: { args: [1, 1], run(x) { return derivative(x, this); } },
  };
  const MATH_NAMES = { s11: 'S11', z: 'Z', y: 'Y', f: 'f', z0: 'Z0', pi: 'pi', j: 'j', i: 'j' };
  const MATH_OPS = { '+': add, '-': sub, '*': mul, '/': div, '^': powCx };

  /** Tree of an expression; throws a mathError. Precedence: + -, * /, sign, ^ (right to left). */
  const parseMath = (text) => {
    const src = String(text);
    if (!src.trim()) throw mathError('empty');
    if (src.length > MATH_TEXT_MAX) throw mathError('long', String(MATH_TEXT_MAX));
    const tokens = [];
    const re = /\s*(?:((?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)|([A-Za-z]\w*)|([-+*/^(),]))/y;
    const end = src.trimEnd().length;
    let pos = 0;
    while (pos < end) {
      re.lastIndex = pos;
      const m = re.exec(src);
      if (!m) {
        const rest = src.slice(pos).trimStart();
        throw mathError('char', String.fromCodePoint(rest.codePointAt(0)), src.length - rest.length);
      }
      pos = re.lastIndex;
      const word = m[1] || m[2] || m[3];
      tokens.push({ text: word, at: pos - word.length, ...(m[1] ? { num: Number(word) } : m[2] ? { name: word } : { op: word }) });
    }
    let k = 0;
    const is = (...ops) => k < tokens.length && ops.includes(tokens[k].op);
    const unexpected = () => (k < tokens.length ? mathError('token', tokens[k].text, tokens[k].at) : mathError('end', '', end));
    const expect = (op) => { if (!is(op)) throw unexpected(); k += 1; };
    const chain = (next, ...ops) => () => {
      let left = next();
      while (is(...ops)) { const { op } = tokens[k]; k += 1; left = { op, a: left, b: next() }; }
      return left;
    };
    const atom = () => {
      const t = tokens[k];
      if (!t) throw unexpected();
      if (t.num !== undefined) { k += 1; return { num: t.num }; }
      if (t.op === '(') { k += 1; const v = sum(); expect(')'); return v; }
      if (!t.name) throw unexpected();
      k += 1;
      const low = t.name.toLowerCase();
      if (is('(')) {
        const fn = Object.hasOwn(MATH_FUNCTIONS, low) ? MATH_FUNCTIONS[low] : null;
        if (!fn) throw mathError('function', t.name, t.at);
        k += 1;
        const args = [sum()];
        while (is(',')) { k += 1; args.push(sum()); }
        expect(')');
        if (args.length < fn.args[0] || args.length > fn.args[1]) throw mathError('args', t.name, t.at);
        return { fn: low, args };
      }
      if (/^t[1-9]\d?$/.test(low)) return { trace: Number(low.slice(1)) - 1, at: t.at };
      if (!Object.hasOwn(MATH_NAMES, low)) throw mathError('name', t.name, t.at);
      return { name: MATH_NAMES[low] };
    };
    const power = () => {
      const base = atom();
      if (!is('^')) return base;
      k += 1;
      return { op: '^', a: base, b: sign() };
    };
    const sign = () => {
      if (is('-')) { k += 1; return { neg: sign() }; }
      if (is('+')) { k += 1; return sign(); }
      return power();
    };
    const product = chain(sign, '*', '/');
    const sum = chain(product, '+', '-');
    const tree = sum();
    if (k < tokens.length) throw unexpected();
    return tree;
  };

  /** Value of an expression on the read-outs of a sweep ({ f, gamma }).
   *  overlays: comparison traces ([{ points }]), read at the same frequencies.
   *  Returns { values: complex list, ys: real parts (NaN where undefined), complex }. */
  const evalMath = (text, sweep, { z0, overlays = [] }) => {
    const fs = sweep.map((m) => m.f);
    const fill = (v) => fs.map(() => v);
    // + 0 turns -0 into 0: the sign of a zero would pick the side of the cut of sqrt, log and phase
    const clean = (list) => list.map((v) => (isFiniteCx(v) ? cx(v.re + 0, v.im + 0) : NOT_A_VALUE));
    const names = {
      S11: () => sweep.map((m) => m.gamma),
      Z: () => sweep.map((m) => scale(div(add(ONE, m.gamma), sub(ONE, m.gamma)), z0)),
      Y: () => sweep.map((m) => scale(div(sub(ONE, m.gamma), add(ONE, m.gamma)), 1 / z0)),
      f: () => fs.map((f) => cx(f, 0)),
      Z0: () => fill(cx(z0, 0)),
      pi: () => fill(cx(Math.PI, 0)),
      j: () => fill(cx(0, 1)),
    };
    const run = (n) => {
      if (n.num !== undefined) return fill(cx(n.num, 0));
      if (n.name) return clean(names[n.name]());
      if (n.neg) return clean(run(n.neg).map((v) => neg(v)));
      if (n.fn) return clean(MATH_FUNCTIONS[n.fn].run.apply(fs, n.args.map((x) => run(x))));
      if (n.trace !== undefined) {
        const o = overlays[n.trace];
        if (!o) throw mathError('trace', `T${n.trace + 1}`, n.at);
        return fs.map((f) => traceAt(o.points, f, z0)?.gamma || NOT_A_VALUE);
      }
      const [a, b] = [run(n.a), run(n.b)];
      return clean(a.map((v, i) => MATH_OPS[n.op](v, b[i])));
    };
    const values = run(parseMath(text));
    return { values, ys: values.map((v) => v.re), complex: values.some((v) => Math.abs(v.im) > 1e-9 * abs(v)) };
  };

  /** Math traces of a project: [{ expr, color, hidden? }], undefined when there is none. */
  const cleanMaths = (raw) => {
    const list = (Array.isArray(raw) ? raw : []).filter((m) => m && typeof m.expr === 'string').slice(0, MAX_MATHS).map((m, k) => ({
      expr: m.expr.trim().slice(0, MATH_TEXT_MAX),
      color: typeof m.color === 'string' && /^#[0-9a-f]{6}$/i.test(m.color) ? m.color.toLowerCase() : MATH_COLORS[k],
      ...(m.hidden === true ? { hidden: true } : {}),
    }));
    return list.length ? list : undefined;
  };

