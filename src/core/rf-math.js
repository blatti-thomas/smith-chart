  /* ==========================================================================
   * § rf-math
   * ======================================================================== */

  const C0 = 299792458;                 // speed of light, m/s
  const NP_PER_DB = Math.LN10 / 20;     // 1 dB = 0.1151 Np
  const TWO_PI = 2 * Math.PI;

  /* --- One-port state -------------------------------------------------------
   * A one-port is carried as a homogeneous pair (v, i) with Z = v / i. A short
   * is (0, 1), an open is (1, 0): both are ordinary values, and nothing is
   * divided until a quantity is read out. Only the ratio matters, so states are
   * rescaled freely. */

  const ST_SHORT = Object.freeze({ v: ZERO, i: ONE });
  const ST_OPEN = Object.freeze({ v: ONE, i: ZERO });
  const ST_INVALID = Object.freeze({ v: Object.freeze(cx(NaN, NaN)), i: Object.freeze(cx(NaN, NaN)) });

  const maxPart = (a, b) => Math.max(Math.abs(a.re), Math.abs(a.im), Math.abs(b.re), Math.abs(b.im));

  /** Rescale a state; (0, 0) is replaced by `fallback`, non-finite by invalid. */
  const stMake = (v, i, fallback = ST_INVALID) => {
    const m = maxPart(v, i);
    if (m === 0) return fallback;
    if (!(m < Infinity)) return ST_INVALID;   // also catches NaN
    return { v: scale(v, 1 / m), i: scale(i, 1 / m) };
  };

  /** State from an impedance in ohms. A non-finite impedance is an open circuit. */
  const stFromZ = (z) => {
    if (hasNaN(z)) return ST_INVALID;
    if (!isFiniteCx(z)) return ST_OPEN;
    return stMake(z, ONE, ST_SHORT);
  };
  /** State from an admittance in siemens. A non-finite admittance is a short. */
  const stFromY = (y) => {
    if (hasNaN(y)) return ST_INVALID;
    if (!isFiniteCx(y)) return ST_SHORT;
    return stMake(ONE, y, ST_OPEN);
  };
  /** State from a reflection coefficient referred to z0. */
  const stFromGamma = (g, z0) => {
    if (!isFiniteCx(g)) return ST_INVALID;
    return stMake(scale(add(ONE, g), z0), sub(ONE, g), ST_INVALID);
  };

  const INF = () => cx(Infinity, 0);    // "complex infinity" marker for read-outs

  const stZ = (st) => (isZero(st.i) ? INF() : div(st.v, st.i));
  const stY = (st) => (isZero(st.v) ? INF() : div(st.i, st.v));
  /** Reflection coefficient. Infinite when Z = -z0 exactly. */
  const stGamma = (st, z0) => {
    const den = add(st.v, scale(st.i, z0));
    if (isZero(den)) return INF();
    return div(sub(st.v, scale(st.i, z0)), den);
  };

  /* --- Simple conversions ---------------------------------------------------- */

  const zToGamma = (z, z0 = 1) => stGamma(stFromZ(z), z0);
  const gammaToZ = (g, z0 = 1) => stZ(stFromGamma(g, z0));
  const gammaToY = (g, z0 = 1) => stY(stFromGamma(g, z0));
  /** 1/z with z = 0 -> infinity and z = infinity -> 0, never NaN. */
  const invZ = (z) => stY(stFromZ(z));

  /** Component realising a series reactance X (ohms) at frequency f. */
  const componentForReactance = (x, f) => {
    const w = TWO_PI * f;
    if (!(w > 0) || x === 0 || !Number.isFinite(x)) return null;
    return x > 0 ? { kind: 'L', value: x / w } : { kind: 'C', value: -1 / (w * x) };
  };
  /** Component realising a shunt susceptance B (siemens) at frequency f. */
  const componentForSusceptance = (b, f) => {
    const w = TWO_PI * f;
    if (!(w > 0) || b === 0 || !Number.isFinite(b)) return null;
    return b > 0 ? { kind: 'C', value: b / w } : { kind: 'L', value: -1 / (w * b) };
  };

  /** Series equivalent R + (L or C) of an impedance at frequency f. */
  const seriesEquivalent = (z, f) => {
    if (!isFiniteCx(z)) return null;
    return { r: z.re, x: z.im, reactive: componentForReactance(z.im, f) };
  };
  /** Parallel equivalent Rp // (L or C) of an admittance at frequency f. */
  const parallelEquivalent = (y, f) => {
    if (!isFiniteCx(y)) return null;
    return { r: y.re === 0 ? Infinity : 1 / y.re, b: y.im, reactive: componentForSusceptance(y.im, f) };
  };

  /** Resonance of an RLC circuit. Series: Q = (1/R)·sqrt(L/C). Parallel: Q = R·sqrt(C/L). */
  const rlcResonance = ({ r, l, c, topology = 'series' }) => {
    const f0 = 1 / (TWO_PI * Math.sqrt(l * c));
    const x0 = Math.sqrt(l / c);                       // reactance of L and C at f0
    const q = topology === 'parallel' ? r / x0 : x0 / r;
    return { f0, x0, q, bw: f0 / q };
  };

  /* --- Read-out ----------------------------------------------------------------
   * Everything the cursor panel and the data-point table show, from one state.
   * Conventions for the edge cases:
   *   |gamma| = 1  -> vswr = Infinity, ml = Infinity
   *   |gamma| > 1  -> active: vswr and ml are undefined (null), rl is negative
   *   z = 0 or infinity -> q is undefined (null); r = 0 with x != 0 -> q = Infinity
   */
  const UNIT_SNAP = 1e-12;   // |gamma| this close to 1 is treated as exactly 1

  const metrics = (st, z0, f = null) => {
    const valid = !(hasNaN(st.v) || hasNaN(st.i));
    const gamma = stGamma(st, z0);
    const gFinite = isFiniteCx(gamma);
    let mag = gFinite ? abs(gamma) : (valid ? Infinity : NaN);
    if (Math.abs(mag - 1) < UNIT_SNAP) mag = 1;
    const z = stZ(st);
    const y = stY(st);
    const zFinite = isFiniteCx(z);
    const yFinite = isFiniteCx(y);

    let vswr = null;
    if (mag < 1) vswr = (1 + mag) / (1 - mag);
    else if (mag === 1) vswr = Infinity;

    let ml = null;
    if (mag < 1) ml = -10 * Math.log10(1 - mag * mag);
    else if (mag === 1) ml = Infinity;

    let q = null;
    if (zFinite) {
      const r = Math.abs(z.re);
      const x = Math.abs(z.im);
      if (r > 0) q = x / r;
      else if (x > 0) q = Infinity;
    }

    return {
      f,
      valid,
      gamma,
      mag,
      ang: gFinite ? arg(gamma) / DEG : null,
      z,
      y,
      zn: zFinite ? scale(z, 1 / z0) : z,
      yn: yFinite ? scale(y, z0) : y,
      vswr,
      rl: mag === 0 ? Infinity : -20 * Math.log10(mag),
      ml,
      reflected: mag * mag,
      q,
      active: mag > 1,
      series: f > 0 ? seriesEquivalent(z, f) : null,
      parallel: f > 0 ? parallelEquivalent(y, f) : null,
    };
  };

  /* --- Chart geometry -----------------------------------------------------------
   * Circles in the gamma plane, u = Re(gamma) to the right, v = Im(gamma) UP.
   * The admittance chart is the impedance chart rotated by 180° (gamma -> -gamma). */

  const rCircle = (r) => ({ cx: r / (r + 1), cy: 0, rad: 1 / (r + 1) });
  const xArc = (x) => ({ cx: 1, cy: 1 / x, rad: 1 / Math.abs(x) });
  const gCircle = (g) => ({ cx: -g / (g + 1), cy: 0, rad: 1 / (g + 1) });
  const bArc = (b) => ({ cx: -1, cy: -1 / b, rad: 1 / Math.abs(b) });
  const vswrCircle = (s) => ({ cx: 0, cy: 0, rad: (s - 1) / (s + 1) });
  /** Constant |gamma| circle: centred on the chart, radius |gamma|. */
  const gammaCircle = (g) => ({ cx: 0, cy: 0, rad: g });
  /** Constant-Q locus, Q = |x| / r: two circular arcs through gamma = -1 and +1.
   *  `upper` selects the inductive half (x > 0). */
  const qArc = (q, upper = true) => ({ cx: 0, cy: upper ? -1 / q : 1 / q, rad: Math.sqrt(1 + 1 / (q * q)) });
  const circlePoint = (c, deg) => cx(c.cx + c.rad * cosd(deg), c.cy + c.rad * sind(deg));

  /* --- Transmission lines ---------------------------------------------------------
   * A line element stores its electrical length `deg` at a reference frequency
   * `fref`, i.e. a delay. Its physical length follows from `er` (effective
   * relative permittivity) and stays fixed when the frequency is swept.
   *   alpha    attenuation in dB per metre of physical length, at fref
   *   alphaLaw 'sqrt' (conductor loss, alpha·sqrt(f/fref)) or 'const'
   * The characteristic impedance stays real (low-loss approximation). */

  const lineLengths = (el) => {
    const er = el.er > 0 ? el.er : 1;
    const elec = el.fref > 0 ? (el.deg / 360) * C0 / el.fref : 0;
    return {
      deg: el.deg,
      lambda: el.deg / 360,
      elec,                              // "electrical length" as Smith V4 shows it, m
      phys: elec / Math.sqrt(er),        // m
      vf: 1 / Math.sqrt(er),
      delay: el.fref > 0 ? el.deg / (360 * el.fref) : 0,
    };
  };

  /** Same physical line, described at another reference frequency. */
  const rereferenceLine = (el, fref) => {
    if (!(el.fref > 0) || !(fref > 0)) return { ...el, fref };
    const k = fref / el.fref;
    const out = { ...el, fref, deg: el.deg * k };
    if (el.alpha && el.alphaLaw !== 'const') out.alpha = el.alpha * Math.sqrt(k);
    return out;
  };

  /** cosh(gamma·l) and sinh(gamma·l) for a fraction t of the line, both divided
   *  by exp(|alpha·l|): the common factor is irrelevant on a homogeneous state
   *  and removing it means a very lossy line cannot overflow. */
  const lineTerms = (el, f, t = 1) => {
    const ratio = el.fref > 0 ? f / el.fref : 0;
    const theta = el.deg * ratio * t;                              // degrees
    let a = (el.alpha || 0) * lineLengths(el).phys * t * NP_PER_DB; // nepers
    if (el.alphaLaw !== 'const') a *= Math.sqrt(ratio);
    const e = Math.exp(-2 * Math.abs(a));
    const ch = (1 + e) / 2;
    const sh = Math.sign(a) * (1 - e) / 2;
    const c = cosd(theta);
    const s = sind(theta);
    return { ch: cx(ch * c, sh * s), sh: cx(sh * c, ch * s) };
  };

  /* --- Engineering notation --------------------------------------------------------- */

  const PREFIX = { f: 1e-15, p: 1e-12, n: 1e-9, u: 1e-6, 'µ': 1e-6, 'μ': 1e-6, m: 1e-3, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12 };
  const UNIT_ALIASES = {
    'Ω': ['Ω', 'ohms', 'Ohms', 'ohm', 'Ohm'],
    '°': ['°', 'deg'],
  };

  /** Parse "6.8p", "15nH", "869M", "2k2", "4R7", "1e-9", "6,8 pF" ... into a number.
   *  `unit` is the unit of the field ("F", "H", "Hz", "Ω", "m", ...): a trailing
   *  unit is always read as the unit, so with unit "m", "10mm" is 0.01 and "10m"
   *  is 10. Prefixes and units are case-sensitive (m = milli, M = mega), so an
   *  ambiguous "869mhz" is refused rather than read as millihertz; "meg" also
   *  works. Returns NaN when the text is not a number. */
  const parseEng = (input, unit = '') => {
    if (typeof input === 'number') return input;
    if (input == null) return NaN;
    let s = String(input).trim().replace(/\s+/g, '').replace(',', '.').replace(/^−/, '-');
    if (s === '') return NaN;
    if (/^[+-]?(inf|infinity|∞)$/i.test(s)) return s[0] === '-' ? -Infinity : Infinity;
    if (unit) {
      for (const u of UNIT_ALIASES[unit] || [unit]) {
        if (s.length > u.length && s.endsWith(u)) { s = s.slice(0, -u.length); break; }
      }
    }
    let m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)(meg|MEG|Meg|[fpnuµμmkKMGT])?$/.exec(s);
    if (m) return parseFloat(m[1]) * (m[2] ? (m[2].length === 3 ? 1e6 : PREFIX[m[2]]) : 1);
    m = /^([+-]?\d+)([fpnuµμmkKMGTR])(\d+)$/.exec(s);          // 2k2, 4n7, 4R7
    if (m) return parseFloat(`${m[1]}.${m[3]}`) * (m[2] === 'R' ? 1 : PREFIX[m[2]]);
    return NaN;
  };

  const SI_PREFIX = { '-15': 'f', '-12': 'p', '-9': 'n', '-6': 'µ', '-3': 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T' };

  /** Format a number with an SI prefix: formatEng(6.8e-12, 'F') -> "6.8 pF". */
  const formatEng = (value, unit = '', sig = 4) => {
    const tail = unit ? ` ${unit}` : '';
    if (value == null || Number.isNaN(value)) return '-';
    if (!Number.isFinite(value)) return `${value < 0 ? '-' : ''}∞${tail}`;
    if (value === 0) return `0${tail}`;
    const digits = (x) => String(Number(x.toPrecision(sig)));
    let e = Math.min(12, Math.max(-15, Math.floor(Math.log10(Math.abs(value)) / 3) * 3));
    let text = digits(value / 10 ** e);
    if (Math.abs(Number(text)) >= 1000 && e < 12) { e += 3; text = digits(value / 10 ** e); }
    const p = SI_PREFIX[e];
    return p || unit ? `${text} ${p}${unit}` : text;
  };

  /** Format a complex number the way the course writes it: "0.6 + j0.8". */
  const formatCx = (z, sig = 4) => {
    if (!z || hasNaN(z)) return '-';
    if (!isFiniteCx(z)) return '∞';
    const num = (x) => String(Number(x.toPrecision(sig)));
    return `${num(z.re)} ${z.im < 0 ? '-' : '+'} j${num(Math.abs(z.im))}`;
  };

