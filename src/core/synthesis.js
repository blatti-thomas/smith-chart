  /* ==========================================================================
   * § network - synthesis of matching networks
   *
   * Every function takes the impedance to transform `zl` (what the network is
   * attached to), the impedance wanted at its input `zt`, and the frequency.
   * It returns { solutions: [{ type, elements }], reason? }; elements are
   * ordered from the load towards the source, ready to append to a project.
   * The formulas here are closed forms on plain impedances: they share no code
   * with the (V, I) evaluation above, which is what tests.mjs uses to check them.
   * ======================================================================== */

  const TINY = 1e-12;
  const seriesEl = (x, f, scale) => {
    if (Math.abs(x) <= TINY * scale) return null;
    const c = componentForReactance(x, f);
    return c ? { kind: c.kind, conn: 'series', value: c.value } : null;
  };
  const shuntEl = (b, f, scale) => {
    if (Math.abs(b) <= TINY / scale) return null;
    const c = componentForSusceptance(b, f);
    return c ? { kind: c.kind, conn: 'shunt', value: c.value } : null;
  };
  const lineEl = (zc, deg, f) => (deg > 1e-9 ? { kind: 'TL', zc, deg, fref: f, er: 1, alpha: 0, alphaLaw: 'sqrt' } : null);
  const stubEl = (term, zc, deg, f) => ({ kind: 'STUB', term, zc, deg, fref: f, er: 1, alpha: 0, alphaLaw: 'sqrt' });
  const compact = (list) => list.filter(Boolean);
  const usable = (z) => isFiniteCx(z) && !(z.re === 0 && z.im === 0);

  /** Impedance z seen through a lossless line (zc, deg). */
  const throughLine = (z, zc, deg) => {
    const c = cosd(deg);
    const s = sind(deg);
    return div(cx(z.re * c, z.im * c + zc * s), cx(c - (z.im / zc) * s, (z.re / zc) * s));
  };

  /** Zeros of fn on [a, b]: sign changes on n samples, refined by bisection.
   *  Jumps through a pole are discarded. */
  const zerosOf = (fn, a, b, n, tol) => {
    const out = [];
    let x0 = a;
    let y0 = fn(a);
    for (let k = 1; k <= n; k += 1) {
      const x1 = a + ((b - a) * k) / n;
      const y1 = fn(x1);
      if (Number.isFinite(y0) && Number.isFinite(y1) && (y0 === 0 || y0 * y1 < 0)) {
        let lo = x0; let hi = x1; let ylo = y0;
        for (let i = 0; i < 60 && ylo !== 0; i += 1) {
          const mid = (lo + hi) / 2;
          const ym = fn(mid);
          if (ylo * ym <= 0) hi = mid; else { lo = mid; ylo = ym; }
        }
        const root = ylo === 0 ? lo : (lo + hi) / 2;
        if (Math.abs(fn(root)) <= tol) out.push(root);
      }
      x0 = x1;
      y0 = y1;
    }
    return out;
  };

  /** Electrical length of a stub of impedance zc that presents susceptance b. */
  const stubLength = (b, zc, term) => {
    // open: b = tan(theta) / zc; shorted: b = -cot(theta) / zc
    const deg = term === 'open' ? Math.atan(b * zc) / DEG : Math.atan2(1, -b * zc) / DEG;
    return deg < 0 ? deg + 180 : deg;
  };

  const signature = (elements) => elements.map((e) => `${e.kind}${e.conn || e.term || ''}${Number((e.value ?? e.deg ?? e.n).toPrecision(9))}${e.zc ? Number(e.zc.toPrecision(9)) : ''}`).join('|');
  const unique = (solutions) => {
    const seen = new Set();
    return solutions.filter((s) => {
      const key = signature(s.elements);
      if (!s.elements.length || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };
  const fail = (reason) => ({ solutions: [], reason });

  /** L network: up to four solutions (two topologies, two signs). */
  const matchL = ({ zl, zt, f }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance: no L network.'));
    const yl = inv(zl);
    const yt = inv(zt);
    const scale = abs(zt);
    const out = [];
    const d1 = yl.re / zt.re - yl.re * yl.re;          // shunt element at the load, then series
    if (yl.re > 0 && zt.re > 0 && d1 >= 0) {
      for (const s of d1 === 0 ? [1] : [1, -1]) {
        const bt = s * Math.sqrt(d1);
        out.push({ type: 'L', elements: compact([shuntEl(bt - yl.im, f, scale), seriesEl(zt.im + bt / (yl.re * yl.re + bt * bt), f, scale)]) });
      }
    }
    const d2 = zl.re / yt.re - zl.re * zl.re;          // series element at the load, then shunt
    if (zl.re > 0 && yt.re > 0 && d2 >= 0) {
      for (const s of d2 === 0 ? [1] : [1, -1]) {
        const xt = s * Math.sqrt(d2);
        out.push({ type: 'L', elements: compact([seriesEl(xt - zl.im, f, scale), shuntEl(yt.im + xt / (zl.re * zl.re + xt * xt), f, scale)]) });
      }
    }
    const solutions = unique(out);
    return solutions.length ? { solutions } : fail(zl.re > 0 && zt.re > 0 ? t('Already matched: no element needed.') : t('Negative or zero real part: no lossless L network.'));
  };

  /** Pi network (shunt, series, shunt) with the loaded Q imposed: two L sections
   *  back to back through a virtual resistance rv = Rhigh / (Q² + 1). */
  const matchPi = ({ zl, zt, f, q }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    const yl = inv(zl);
    const yt = inv(zt);
    if (!(yl.re > 0 && yt.re > 0)) return fail(t('Negative or zero real part.'));
    const rpl = 1 / yl.re;
    const rpt = 1 / yt.re;
    const qMin = Math.sqrt(Math.max(rpl, rpt) / Math.min(rpl, rpt) - 1);
    if (!(q > qMin)) return { solutions: [], reason: t('Q too low: it must exceed {0} (that of the L network).', Number(qMin.toPrecision(4))), qMin };
    const rv = Math.max(rpl, rpt) / (q * q + 1);
    const scale = abs(zt);
    const out = [];
    for (const s1 of [1, -1]) {
      const bt = s1 * Math.sqrt(Math.max(0, yl.re / rv - yl.re * yl.re));
      const xa = bt / (yl.re * yl.re + bt * bt);
      for (const s2 of [1, -1]) {
        const xb = s2 * Math.sqrt(Math.max(0, rv / yt.re - rv * rv));
        if (xa * xb < 0) continue;       // opposite signs would merge into one element and lose the imposed Q
        out.push({ type: 'pi', elements: compact([shuntEl(bt - yl.im, f, scale), seriesEl(xa + xb, f, scale), shuntEl(yt.im + xb / (rv * rv + xb * xb), f, scale)]) });
      }
    }
    return { solutions: unique(out), qMin, rv };
  };

  /** T network (series, shunt, series) with the loaded Q imposed, through a
   *  virtual resistance rv = Rlow · (Q² + 1). */
  const matchT = ({ zl, zt, f, q }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    if (!(zl.re > 0 && zt.re > 0)) return fail(t('Negative or zero real part.'));
    const qMin = Math.sqrt(Math.max(zl.re, zt.re) / Math.min(zl.re, zt.re) - 1);
    if (!(q > qMin)) return { solutions: [], reason: t('Q too low: it must exceed {0} (that of the L network).', Number(qMin.toPrecision(4))), qMin };
    const rv = Math.min(zl.re, zt.re) * (q * q + 1);
    const scale = abs(zt);
    const out = [];
    for (const s1 of [1, -1]) {
      const xt = s1 * Math.sqrt(Math.max(0, zl.re * rv - zl.re * zl.re));
      const ba = xt / (zl.re * zl.re + xt * xt);
      for (const s2 of [1, -1]) {
        const bb = s2 * Math.sqrt(Math.max(0, 1 / (rv * zt.re) - 1 / (rv * rv)));
        if (ba * bb < 0) continue;
        out.push({ type: 'T', elements: compact([seriesEl(xt - zl.im, f, scale), shuntEl(ba + bb, f, scale), seriesEl(zt.im + bb / (1 / (rv * rv) + bb * bb), f, scale)]) });
      }
    }
    return { solutions: unique(out), qMin, rv };
  };

  /** Single stub: a series line up to the conductance wanted, then a shunt stub. */
  const matchStub = ({ zl, zt, f, zcLine, zcStub }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    const yt = inv(zt);
    const yAt = (deg) => inv(throughLine(zl, zcLine, deg));
    const out = [];
    for (const deg of zerosOf((d) => yAt(d).re - yt.re, 0, 180, 720, 1e-9 * Math.abs(yt.re))) {
      const b = yt.im - yAt(deg).im;
      for (const term of ['open', 'short']) {
        out.push({ type: 'stub', elements: compact([lineEl(zcLine, deg, f), stubEl(term, zcStub, stubLength(b, zcStub, term), f)]) });
      }
    }
    const solutions = unique(out);
    return solutions.length ? { solutions } : fail(t('No line length brings the load onto the target conductance circle.'));
  };

  /** Double stub: a stub at the load, a line of fixed length, a second stub. */
  const matchDoubleStub = ({ zl, zt, f, zcLine, zcStub, spacing }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    const yl = inv(zl);
    const yt = inv(zt);
    const after = (phi) => inv(throughLine(inv(cx(yl.re, yl.im + Math.tan(phi * DEG) / zcStub)), zcLine, spacing));
    const out = [];
    for (const phi of zerosOf((p) => after(p).re - yt.re, -89.9999, 89.9999, 1440, 1e-9 * Math.abs(yt.re))) {
      const b1 = Math.tan(phi * DEG) / zcStub;
      const b2 = yt.im - after(phi).im;
      for (const term of ['open', 'short']) {
        out.push({ type: 'stub2', elements: compact([stubEl(term, zcStub, stubLength(b1, zcStub, term), f), lineEl(zcLine, spacing, f), stubEl(term, zcStub, stubLength(b2, zcStub, term), f)]) });
      }
    }
    const solutions = unique(out);
    return solutions.length ? { solutions } : fail(t('Forbidden region: with this spacing, no setting of the first stub brings the load onto the target circle. Change the spacing or add a line before the first stub.'));
  };

  /** Quarter-wave transformer (real target). A complex load is first brought
   *  to the real axis by a line; a single line of computed impedance is offered
   *  too when it exists. */
  const matchQuarter = ({ zl, zt, f, zcLine }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    if (Math.abs(zt.im) > 1e-9 * Math.abs(zt.re) || !(zt.re > 0)) return fail(t('The quarter-wave transformer needs a real target.'));
    if (!(zl.re > 0)) return fail(t('Negative or zero real part.'));
    const rt = zt.re;
    const out = [];
    if (Math.abs(zl.im) <= 1e-9 * abs(zl)) {
      out.push({ type: 'quarter', elements: [lineEl(Math.sqrt(zl.re * rt), 90, f)] });
    } else {
      for (const deg of zerosOf((d) => throughLine(zl, zcLine, d).im, 0, 180, 720, 1e-9 * abs(zl))) {
        const r = throughLine(zl, zcLine, deg).re;
        if (r > 0) out.push({ type: 'quarter', elements: compact([lineEl(zcLine, deg, f), lineEl(Math.sqrt(r * rt), 90, f)]) });
      }
      // one line alone: Zc² = Rt·Rl − Rt·Xl² / (Rt − Rl), tan(theta) = Zc·(Rt − Rl) / (Rt·Xl)
      const zc2 = rt * zl.re - (rt * zl.im * zl.im) / (rt - zl.re);
      if (rt !== zl.re && zc2 > 0) {
        const zc = Math.sqrt(zc2);
        let deg = Math.atan((zc * (rt - zl.re)) / (rt * zl.im)) / DEG;
        if (deg < 0) deg += 180;
        out.push({ type: 'line', elements: compact([lineEl(zc, deg, f)]) });
      }
    }
    return { solutions: unique(out) };
  };

  /** A series line, then one reactive element (shunt or series). */
  const matchLineReactive = ({ zl, zt, f, zcLine }) => {
    if (!usable(zl) || !usable(zt)) return fail(t('Zero or infinite impedance.'));
    const yt = inv(zt);
    const scale = abs(zt);
    const out = [];
    for (const deg of zerosOf((d) => inv(throughLine(zl, zcLine, d)).re - yt.re, 0, 180, 720, 1e-9 * Math.abs(yt.re))) {
      out.push({ type: 'line+shunt', elements: compact([lineEl(zcLine, deg, f), shuntEl(yt.im - inv(throughLine(zl, zcLine, deg)).im, f, scale)]) });
    }
    for (const deg of zerosOf((d) => throughLine(zl, zcLine, d).re - zt.re, 0, 180, 720, 1e-9 * Math.abs(zt.re))) {
      out.push({ type: 'line+series', elements: compact([lineEl(zcLine, deg, f), seriesEl(zt.im - throughLine(zl, zcLine, deg).im, f, scale)]) });
    }
    const solutions = unique(out);
    return solutions.length ? { solutions } : fail(t('No line length is suitable.'));
  };

  const MATCHERS = { L: matchL, pi: matchPi, T: matchT, stub: matchStub, stub2: matchDoubleStub, quarter: matchQuarter, line: matchLineReactive };
  /** Matching networks of one family. opts: { zl, zt, f, q, zcLine, zcStub, spacing }. */
  const synthesize = (family, opts) => (MATCHERS[family] ? MATCHERS[family](opts) : fail(t('Unknown family.')));

  /** 'lowpass' | 'highpass' | 'mixed' | 'lines' for a list of elements. */
  const character = (elements) => {
    if (elements.some((e) => e.kind === 'TL' || e.kind === 'STUB')) return 'lines';
    const lumped = elements.filter((e) => e.kind === 'L' || e.kind === 'C');
    if (!lumped.length) return 'mixed';
    if (lumped.every((e) => (e.conn === 'series') === (e.kind === 'L'))) return 'lowpass';
    if (lumped.every((e) => (e.conn === 'series') === (e.kind === 'C'))) return 'highpass';
    return 'mixed';
  };

  /** How good a solution is once appended to the project: residual mismatch at
   *  f0, largest node Q inside the new network, and the band around f0 where
   *  the return loss against `zt` stays above `rlMin` dB. The band is found on
   *  the real network, with the project's own load model, by walking outwards
   *  from f0 (up to a factor `span`) and bisecting the crossing. */
  const assess = (project, elements, { zt, rlMin = 10, span = 4 } = {}) => {
    const target = zt || cx(project.z0, 0);
    const p = { ...project, elements: [...project.elements, ...elements] };
    const { f0 } = project;
    const reflection = (f) => {
      const states = evaluate(p, f);
      const st = states[states.length - 1];
      const den = add(st.v, mul(conj(target), st.i));
      if (isZero(den)) return Infinity;
      return abs(div(sub(st.v, mul(target, st.i)), den));     // power-wave reflection against the target
    };
    const limit = 10 ** (-rlMin / 20);
    const error = reflection(f0);
    const edge = (dir) => {
      if (!(error <= limit)) return f0;
      let fa = f0;
      for (let k = 1; k <= 400; k += 1) {
        const fb = f0 * span ** ((dir * k) / 400);
        if (!(reflection(fb) <= limit)) {
          let lo = fa; let hi = fb;
          for (let i = 0; i < 40; i += 1) { const mid = Math.sqrt(lo * hi); if (reflection(mid) <= limit) lo = mid; else hi = mid; }
          return Math.sqrt(lo * hi);
        }
        fa = fb;
      }
      return null;                                            // no crossing within the span
    };
    const low = edge(-1);
    const high = edge(1);
    const fLow = low == null ? f0 / span : low;
    const fHigh = high == null ? f0 * span : high;
    const nodes = solve(p, f0);
    let qMax = 0;
    for (let i = project.elements.length + 1; i < nodes.length - 1; i += 1) if (nodes[i].q != null && nodes[i].q > qMax) qMax = nodes[i].q;
    return {
      zin: nodes[nodes.length - 1].z, error, qMax,
      fLow, fHigh, bw: fHigh - fLow, fbw: (fHigh - fLow) / f0,
      openLow: low == null, openHigh: high == null,
      character: character(elements), count: elements.length,
    };
  };

  /* --- Preferred values (IEC 60063) ---------------------------------------------- */

  const E_SERIES = {
    E12: [1.0, 1.2, 1.5, 1.8, 2.2, 2.7, 3.3, 3.9, 4.7, 5.6, 6.8, 8.2],
    E24: [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1],
    E96: Array.from({ length: 96 }, (_, i) => Math.round(10 ** (i / 96) * 100) / 100),
  };

  /** Nearest preferred value, the distance being measured as a ratio. */
  const snapValue = (value, series) => {
    const list = E_SERIES[series];
    if (!list || !(value > 0) || !Number.isFinite(value)) return value;
    const decade = Math.floor(Math.log10(value));
    const m = value / 10 ** decade;
    let best = 10;
    let dBest = Math.abs(Math.log(m / 10));
    for (const c of list) {
      const d = Math.abs(Math.log(m / c));
      if (d < dBest) { dBest = d; best = c; }
    }
    return Number((best * 10 ** decade).toPrecision(12));
  };

  /** Magnetic step of a value tuned by hand: a preferred value for R, L and C, 5°
   *  for a line or stub length, 0.1 for a transformer ratio. */
  const detent = (key, value, series) => {
    if (key === 'deg') return Math.max(0, Math.round(value / 5) * 5);
    if (key === 'n') return Math.max(1, Math.round(value * 10)) / 10;
    return snapValue(value, series);
  };

  /** Round every R, L and C of a list of elements (lines are left alone).
   *  Returns the new list and what changed. */
  const snapElements = (elements, series) => {
    const changes = [];
    const out = elements.map((el, index) => {
      const copy = { ...el };
      const keys = el.kind === 'RLC' ? ['r', 'l', 'c'] : (el.kind === 'R' || el.kind === 'L' || el.kind === 'C') ? ['value'] : [];
      for (const key of keys) {
        if (copy[key] == null) continue;
        const to = snapValue(copy[key], series);
        if (to !== copy[key]) { changes.push({ index, key, from: copy[key], to }); copy[key] = to; }
      }
      return copy;
    });
    return { elements: out, changes };
  };

