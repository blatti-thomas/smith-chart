  /* ==========================================================================
   * § network
   *
   * project = {
   *   z0,                 reference impedance, ohms (real, > 0)
   *   f0,                 design frequency, Hz
   *   load,               { kind: 'z', z: {re, im} }                       fixed impedance
   *                       { kind: 'rlc', topology: 'series'|'parallel', r, l, c }   (null = absent)
   *                       { kind: 'table', points: [{ f, z: {re, im} }] }   sorted by f
   *   dps, dp             data points (impedances, ohms) and index of the active
   *                       one, which equals the load (see "Data points")
   *   elements: [        ordered from the load towards the source
   *     { kind: 'R', conn, value }
   *     { kind: 'L', conn, value, loss? }      loss = { mode: 'esr', esr } | { mode: 'q', q, f }
   *     { kind: 'C', conn, value, loss? }
   *     { kind: 'RLC', conn, topology, r, l, c }
   *     { kind: 'TL', zc, deg, fref, er?, alpha?, alphaLaw? }           series line
   *     { kind: 'STUB', term: 'open'|'short', zc, deg, fref, er?, alpha?, alphaLaw? }   shunt stub
   *     { kind: 'XFMR', n }                    ideal transformer, Zin = n²·Z
   *   ]                   conn = 'series' | 'shunt'; any element may carry off: true
   * }
   * ======================================================================== */

  /* --- Branch impedances, in homogeneous form { n, d } with Z = n / d ------------- */

  const H_SHORT = Object.freeze({ n: ZERO, d: ONE });
  const H_OPEN = Object.freeze({ n: ONE, d: ZERO });

  const hMake = (n, d, fallback) => {
    const m = maxPart(n, d);
    if (m === 0) return fallback;
    if (!(m < Infinity)) return { n: cx(NaN, NaN), d: cx(NaN, NaN) };
    return { n: scale(n, 1 / m), d: scale(d, 1 / m) };
  };
  const hIsShort = (h) => isZero(h.n);
  const hIsOpen = (h) => isZero(h.d);

  const hSeries = (a, b) => {
    if (hIsOpen(a) || hIsOpen(b)) return H_OPEN;
    return hMake(add(mul(a.n, b.d), mul(b.n, a.d)), mul(a.d, b.d), H_SHORT);
  };
  const hParallel = (a, b) => {
    if (hIsShort(a) || hIsShort(b)) return H_SHORT;
    if (hIsOpen(a)) return b;
    if (hIsOpen(b)) return a;
    return hMake(mul(a.n, b.n), add(mul(a.d, b.n), mul(b.d, a.n)), H_OPEN);
  };

  const zOfR = (r) => (Number.isFinite(r) ? hMake(cx(r, 0), ONE, H_SHORT) : H_OPEN);

  /** Inductor with optional series resistance: Z = esr + jwL. */
  const zOfL = (l, w, esr = 0) => {
    if (!Number.isFinite(esr)) return H_OPEN;
    if (!Number.isFinite(l)) return w > 0 ? H_OPEN : hMake(cx(esr, 0), ONE, H_SHORT);
    return hMake(cx(esr, w * l), ONE, H_SHORT);
  };

  /** Capacitor with optional series resistance: Z = esr + 1/(jwC) = (1 + jwC·esr) / (jwC). */
  const zOfC = (c, w, esr = 0) => {
    if (c === 0 || w === 0 || !Number.isFinite(esr)) return H_OPEN;
    if (!Number.isFinite(c)) return hMake(cx(esr, 0), ONE, H_SHORT);
    return hMake(cx(1, w * c * esr), cx(0, w * c), H_OPEN);
  };

  /** Series resistance of a lossy L or C, from its `loss` description. */
  const esrOf = (el) => {
    const loss = el.loss;
    if (!loss) return 0;
    if (loss.mode === 'esr') return loss.esr > 0 ? loss.esr : 0;
    if (loss.mode === 'q') {
      const w = TWO_PI * loss.f;
      if (!(loss.q > 0) || !Number.isFinite(loss.q) || !(w > 0) || !(el.value > 0)) return 0;
      return el.kind === 'L' ? (w * el.value) / loss.q : 1 / (w * el.value * loss.q);
    }
    return 0;
  };

  const zOfRLC = (el, w) => {
    const parts = [];
    if (el.r != null) parts.push(zOfR(el.r));
    if (el.l != null) parts.push(zOfL(el.l, w));
    if (el.c != null) parts.push(zOfC(el.c, w));
    if (el.topology === 'parallel') return parts.length ? parts.reduce(hParallel) : H_OPEN;
    return parts.length ? parts.reduce(hSeries) : H_SHORT;
  };

  /** Impedance of the branch an element inserts (lumped elements and stubs). */
  const branchOf = (el, f) => {
    const w = TWO_PI * f;
    switch (el.kind) {
      case 'R': return zOfR(el.value);
      case 'L': return zOfL(el.value, w, esrOf(el));
      case 'C': return zOfC(el.value, w, esrOf(el));
      case 'RLC': return zOfRLC(el, w);
      case 'STUB': {
        const { ch, sh } = lineTerms(el, f);
        // open stub: Zc·coth(gamma·l); shorted stub: Zc·tanh(gamma·l)
        return el.term === 'short'
          ? hMake(scale(sh, el.zc), ch, H_SHORT)
          : hMake(scale(ch, el.zc), sh, H_OPEN);
      }
      default: return null;
    }
  };

  const isShunt = (el) => el.kind === 'STUB' || (el.kind !== 'TL' && el.kind !== 'XFMR' && el.conn === 'shunt');

  /** State after an element, given the state before it.
   *  `t` in [0, 1] applies a fraction of the element (used to draw its path):
   *  a series branch contributes t·Z, a shunt branch t·Y, a line t·length, and
   *  a transformer the ratio n^t. */
  const applyElement = (st, el, f, t = 1) => {
    if (t === 0 || el.off) return st;
    if (el.kind === 'TL') {
      const { ch, sh } = lineTerms(el, f, t);
      return stMake(
        add(mul(ch, st.v), scale(mul(sh, st.i), el.zc)),
        add(scale(mul(sh, st.v), 1 / el.zc), mul(ch, st.i)),
      );
    }
    if (el.kind === 'XFMR') {
      const n = Math.abs(el.n);
      if (!Number.isFinite(n)) return isZero(st.v) ? ST_INVALID : ST_OPEN;
      return stMake(scale(st.v, n ** (2 * t)), st.i, ST_SHORT);
    }
    const h = branchOf(el, f);
    if (!h) return ST_INVALID;
    if (isShunt(el)) {
      // Y' = Y + t·d/n  ->  (v·n, i·n + t·d·v)
      return stMake(mul(st.v, h.n), add(mul(st.i, h.n), scale(mul(h.d, st.v), t)), ST_SHORT);
    }
    // Z' = Z + t·n/d  ->  (v·d + t·n·i, i·d)
    return stMake(add(mul(st.v, h.d), scale(mul(h.n, st.i), t)), mul(st.i, h.d), ST_OPEN);
  };

  /* --- Load ------------------------------------------------------------------------- */

  /** Index i such that points[i].f <= f < points[i+1].f, clamped to the table. */
  const tableSegment = (points, f) => {
    let lo = 0;
    let hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (points[mid].f <= f) lo = mid; else hi = mid;
    }
    return lo;
  };

  /** Load state at frequency f. A table is interpolated linearly on gamma and
   *  held constant outside its frequency range (no extrapolation). */
  const loadState = (load, f, z0) => {
    switch (load.kind) {
      case 'z': return stFromZ(load.z);
      case 'rlc': {
        const h = zOfRLC(load, TWO_PI * f);
        return stMake(h.n, h.d);
      }
      case 'table': {
        const pts = load.points;
        if (!pts || !pts.length) return ST_INVALID;
        if (pts.length === 1 || f <= pts[0].f) return stFromZ(pts[0].z);
        if (f >= pts[pts.length - 1].f) return stFromZ(pts[pts.length - 1].z);
        const k = tableSegment(pts, f);
        const a = pts[k];
        const b = pts[k + 1];
        const ga = zToGamma(a.z, z0);
        const gb = zToGamma(b.z, z0);
        if (!isFiniteCx(ga) || !isFiniteCx(gb)) return stFromZ(a.z);
        const u = (f - a.f) / (b.f - a.f);
        return stFromGamma(add(ga, scale(sub(gb, ga), u)), z0);
      }
      default: return ST_INVALID;
    }
  };

  /** True when f lies inside the frequency range a table load covers. */
  const loadCovers = (load, f) => {
    if (load.kind !== 'table') return true;
    const pts = load.points;
    return pts.length > 0 && f >= pts[0].f && f <= pts[pts.length - 1].f;
  };

  /* --- Comparison traces ----------------------------------------------------------------
   * A project may hold up to MAX_OVERLAYS comparison traces `overlays`: files read like a
   * measured load ([{ f, z }], impedances in ohms) that are only drawn and compared, the load
   * is not changed. Their gap is taken to a reference: the overlay marked `ref`, else the
   * input of the network. */

  const MAX_OVERLAYS = 16;
  const OVERLAY_COLORS = ['#e8890c', '#8e44ad', '#c2185b', '#00838f', '#2e7d32', '#6d4c41', '#1565c0', '#827717'];
  const overlaysOf = (project) => project.overlays || [];

  /** Read-outs of a trace at its own frequencies. */
  const traceMetrics = (points, z0) => points.map((pt) => metrics(stFromZ(pt.z), z0, pt.f));
  /** Read-out of a trace at f, interpolated on gamma as a measured load is; null outside its range. */
  const traceAt = (points, f, z0) => {
    if (!points || !points.length || !(f >= points[0].f && f <= points[points.length - 1].f)) return null;
    return metrics(loadState({ kind: 'table', points }, f, z0), z0, f);
  };
  /** Gap between a read-out `a` and a reference `b` at the same frequency:
   *  dGamma = |Γa − Γb| (distance on the chart), dDb = 20·log10(|Γa| / |Γb|),
   *  dPhase = arg Γa − arg Γb in degrees, wrapped to [−180, 180), dZ = Za − Zb in ohms.
   *  NaN (dZ null) where a value is not defined. */
  const compareMetrics = (a, b) => {
    const ga = a.gamma;
    const gb = b.gamma;
    const both = isFiniteCx(ga) && isFiniteCx(gb);
    const ma = both ? abs(ga) : NaN;
    const mb = both ? abs(gb) : NaN;
    const angled = ma > 0 && mb > 0;
    const turn = angled ? (arg(ga) - arg(gb)) * 180 / Math.PI : NaN;
    return {
      dGamma: both ? abs(sub(ga, gb)) : NaN,
      dDb: angled ? 20 * Math.log10(ma / mb) : NaN,
      dPhase: angled ? ((turn + 180) % 360 + 360) % 360 - 180 : NaN,
      dZ: isFiniteCx(a.z) && isFiniteCx(b.z) ? sub(a.z, b.z) : null,
    };
  };
  /** Gap of a trace to a reference over the frequencies of the trace where `refAt(f)` gives a
   *  read-out (at most `limit` of them, evenly picked): { count, maxGamma, fMax (frequency of
   *  maxGamma), rmsGamma, maxDb, maxPhase (the gaps of largest size, with their sign; NaN when never defined) }, or null
   *  when no frequency is shared. */
  const compareTrace = (points, z0, refAt, limit = 2001) => {
    const step = Math.max(1, Math.ceil(points.length / limit));
    let count = 0;
    let sum2 = 0;
    let maxGamma = -1;
    let fMax = NaN;
    let maxDb = NaN;
    let maxPhase = NaN;
    for (let i = 0; i < points.length; i += step) {
      const pt = points[i];
      const b = refAt(pt.f);
      if (!b) continue;
      const d = compareMetrics(metrics(stFromZ(pt.z), z0, pt.f), b);
      if (!Number.isFinite(d.dGamma)) continue;
      count += 1;
      sum2 += d.dGamma * d.dGamma;
      if (d.dGamma > maxGamma) { maxGamma = d.dGamma; fMax = pt.f; }
      if (Number.isFinite(d.dDb) && !(Math.abs(maxDb) >= Math.abs(d.dDb))) maxDb = d.dDb;
      if (Number.isFinite(d.dPhase) && !(Math.abs(maxPhase) >= Math.abs(d.dPhase))) maxPhase = d.dPhase;
    }
    return count ? { count, maxGamma, fMax, rmsGamma: Math.sqrt(sum2 / count), maxDb, maxPhase } : null;
  };
  /** Reference of the comparison: { index, at(f) } with index the shown overlay marked ref, or
   *  -1 for the input of the network (where a measured load covers f). */
  const compareReference = (project) => {
    const list = overlaysOf(project);
    const k = list.findIndex((o) => o.ref && !o.hidden);
    if (k >= 0) return { index: k, at: (f) => traceAt(list[k].points, f, project.z0) };
    return { index: -1, at: (f) => (loadCovers(project.load, f) ? inputAt(project, f) : null) };
  };
  /** One entry per shown overlay other than the reference: { index, f0, marks, overall } with
   *  the gaps at f0 and at each frequency marker (null outside the shared range) and over the
   *  whole trace (compareTrace). */
  const overlayReport = (project) => {
    const ref = compareReference(project);
    const z0 = project.z0;
    const gap = (o, f) => {
      const a = traceAt(o.points, f, z0);
      const b = a && ref.at(f);
      return a && b ? compareMetrics(a, b) : null;
    };
    return overlaysOf(project).map((o, k) => (o.hidden || k === ref.index ? null : {
      index: k,
      f0: gap(o, project.f0),
      marks: (project.fmarks || []).map((f) => gap(o, f)),
      overall: compareTrace(o.points, z0, ref.at),
    })).filter(Boolean);
  };

  /* --- Evaluation ---------------------------------------------------------------------- */

  /** States at every node: [load, after element 0, after element 1, ...]. */
  const evaluate = (project, f = project.f0) => {
    const states = [loadState(project.load, f, project.z0)];
    for (const el of project.elements) states.push(applyElement(states[states.length - 1], el, f));
    return states;
  };

  /** Read-outs at every node, same indexing as evaluate(). */
  const solve = (project, f = project.f0) => evaluate(project, f).map((st) => metrics(st, project.z0, f));

  /** Read-out at the input (after the last element). */
  const inputAt = (project, f = project.f0) => {
    const states = evaluate(project, f);
    return metrics(states[states.length - 1], project.z0, f);
  };

  /** Frequencies of a sweep { start, stop, points, scale: 'lin' | 'log' }. */
  const frequencyList = ({ start, stop, points = 201, scale: mode = 'lin' }) => {
    const n = Math.max(1, Math.floor(points));
    if (n === 1 || start === stop) return [start];
    const log = mode === 'log' && start > 0 && stop > 0;
    const out = new Array(n);
    for (let k = 0; k < n; k += 1) {
      const u = k / (n - 1);
      out[k] = log ? start * (stop / start) ** u : start + (stop - start) * u;
    }
    out[n - 1] = stop;
    return out;
  };

  /** Read-outs versus frequency at one node (default: the input). */
  const sweep = (project, spec, node = -1) => frequencyList(spec).map((f) => {
    const states = evaluate(project, f);
    return metrics(states[node < 0 ? states.length + node : node], project.z0, f);
  });

  /** Group delay of a reflection over a sweep, tau = -d(arg gamma)/d(omega) in
   *  seconds. The phase is unwrapped point to point; central differences inside,
   *  one-sided at the ends and next to a gap. NaN where gamma is zero or not
   *  finite, or where no neighbour is usable. */
  const groupDelay = (fs, gammas) => {
    const n = fs.length;
    const ph = new Array(n).fill(NaN);
    let prev = NaN;
    for (let i = 0; i < n; i += 1) {
      const g = gammas[i];
      if (!g || !Number.isFinite(g.re) || !Number.isFinite(g.im) || (g.re === 0 && g.im === 0)) { prev = NaN; continue; }
      let a = Math.atan2(g.im, g.re);
      if (Number.isFinite(prev)) a += 2 * Math.PI * Math.round((prev - a) / (2 * Math.PI));
      ph[i] = a;
      prev = a;
    }
    return ph.map((p, i) => {
      if (!Number.isFinite(p)) return NaN;
      const a = i > 0 && Number.isFinite(ph[i - 1]) ? i - 1 : i;
      const b = i < n - 1 && Number.isFinite(ph[i + 1]) ? i + 1 : i;
      if (a === b || fs[b] === fs[a]) return NaN;
      return -(ph[b] - ph[a]) / (2 * Math.PI * (fs[b] - fs[a]));
    });
  };

  /** Path drawn on the chart by element `index` as it grows from nothing to its
   *  full value: [{ t, gamma }], t from 0 to 1. Sampling is refined until
   *  consecutive points are closer than `maxStep` in the gamma plane. */
  const trajectory = (project, index, f = project.f0, opts = {}) => {
    const maxStep = opts.maxStep ?? 0.02;
    // An element pushed to an extreme value does all its travel in a tiny part of [0, 1]:
    // the bisection must be allowed to go deep there (it only descends where the path moves).
    const maxDepth = opts.maxDepth ?? 44;
    const el = project.elements[index];
    let st0 = loadState(project.load, f, project.z0);
    for (let k = 0; k < index; k += 1) st0 = applyElement(st0, project.elements[k], f);
    const at = (t) => stGamma(applyElement(st0, el, f, t), project.z0);

    // A long line wraps around the chart: start from segments of at most 30°.
    let base = 4;
    if (el.kind === 'TL' && el.fref > 0) base = Math.max(4, Math.ceil(Math.abs(el.deg * f / el.fref) / 30));
    base = Math.min(base, 2000);

    const out = [{ t: 0, gamma: at(0) }];
    const refine = (t0, g0, t1, g1, depth) => {
      if (depth >= maxDepth) return;
      const tm = (t0 + t1) / 2;
      const gm = at(tm);
      const chord = Math.hypot(g1.re - g0.re, g1.im - g0.im);
      const sag = Math.hypot(gm.re - (g0.re + g1.re) / 2, gm.im - (g0.im + g1.im) / 2);
      if (!(chord > maxStep || sag > maxStep / 4)) return;      // also stops on NaN / Infinity
      refine(t0, g0, tm, gm, depth + 1);
      out.push({ t: tm, gamma: gm });
      refine(tm, gm, t1, g1, depth + 1);
    };
    let tPrev = 0;
    let gPrev = out[0].gamma;
    for (let k = 1; k <= base; k += 1) {
      const t = k / base;
      const g = at(t);
      refine(tPrev, gPrev, t, g, 0);
      out.push({ t, gamma: g });
      tPrev = t;
      gPrev = g;
    }
    return out;
  };

  /** What element `index` does on the chart, in the course's vocabulary:
   *  the normalised steps dz and dy, and the curve it follows when there is one
   *  (locus.type 'r' | 'x' | 'g' | 'b' | 'gamma', with its constant `value` and
   *  the displacement `delta` along it). */
  const stepInfo = (project, index, f = project.f0) => {
    const states = evaluate(project, f);
    const el = project.elements[index];
    const before = metrics(states[index], project.z0, f);
    const after = metrics(states[index + 1], project.z0, f);
    const both = (a, b) => isFiniteCx(a) && isFiniteCx(b);
    const dz = both(before.zn, after.zn) ? sub(after.zn, before.zn) : null;
    const dy = both(before.yn, after.yn) ? sub(after.yn, before.yn) : null;
    const small = (x, ref) => Math.abs(x) <= 1e-9 * (1 + Math.abs(ref));

    let locus = null;
    if (el.kind === 'TL') {
      if (el.zc === project.z0 && small(after.mag - before.mag, before.mag)) {
        locus = { type: 'gamma', value: before.mag, delta: after.ang - before.ang };
      }
    } else if (el.kind !== 'XFMR') {
      if (isShunt(el) && dy) {
        if (small(dy.re, before.yn.re)) locus = { type: 'g', value: before.yn.re, delta: dy.im };
        else if (small(dy.im, before.yn.im)) locus = { type: 'b', value: before.yn.im, delta: dy.re };
      } else if (!isShunt(el) && dz) {
        if (small(dz.re, before.zn.re)) locus = { type: 'r', value: before.zn.re, delta: dz.im };
        else if (small(dz.im, before.zn.im)) locus = { type: 'x', value: before.zn.im, delta: dz.re };
      }
    }
    return { element: el, shunt: isShunt(el), before, after, dz, dy, locus };
  };

  /* --- Editing helpers ----------------------------------------------------------------- */

  /** Topology of the R-L-C macro-component for a connection, as in Smith: a parallel
   *  R-L-C goes in series, a series R-L-C in shunt. The other two combinations are
   *  plain R, L and C elements in a row (see splitRLC). */
  const rlcTopology = (conn) => (conn === 'shunt' ? 'series' : 'parallel');

  /** An R-L-C element whose topology does not match its connection (series R-L-C in
   *  series, parallel R-L-C in shunt: from older files) as the equivalent R, L and C
   *  elements in a row, with the same connection. A missing part is left out. Any
   *  other element is returned alone. */
  const splitRLC = (el) => {
    if (!el || el.kind !== 'RLC' || el.topology === rlcTopology(el.conn)) return [el];
    return [['R', el.r], ['L', el.l], ['C', el.c]]
      .filter(([, value]) => value != null)
      .map(([kind, value], k) => ({ kind, conn: el.conn, value, ...(el.off ? { off: true } : {}), ...(k === 0 && el.label ? { label: el.label } : {}) }));
  };

  /** A new element with values that mean something at the project's f0 and z0:
   *  reactances of ±z0, a 45° line or stub of impedance z0.
   *  `variant` is the connection ('series' | 'shunt') or, for a stub, its end. */
  const defaultElement = (kind, variant, project) => {
    const { z0, f0 } = project;
    const w = TWO_PI * f0;
    switch (kind) {
      case 'R': return { kind, conn: variant, value: z0 };
      case 'L': return { kind, conn: variant, value: z0 / w };
      case 'C': return { kind, conn: variant, value: 1 / (w * z0) };
      case 'RLC': return { kind, conn: variant, topology: rlcTopology(variant), r: z0, l: z0 / w, c: 1 / (w * z0) };
      case 'TL': return { kind, zc: z0, deg: 45, fref: f0, er: 1, alpha: 0, alphaLaw: 'sqrt' };
      case 'STUB': return { kind, term: variant === 'short' ? 'short' : 'open', zc: z0, deg: 45, fref: f0, er: 1, alpha: 0, alphaLaw: 'sqrt' };
      case 'XFMR': return { kind, n: 2 };
      default: return null;
    }
  };

  /** The list with element `from` moved to the insertion point `to` (0 … length,
   *  counted before the move). */
  const moveElement = (elements, from, to) => {
    const out = elements.slice();
    const [el] = out.splice(from, 1);
    out.splice(to > from ? to - 1 : to, 0, el);
    return out;
  };

  /** Element `el` replaced from the palette: the same kind keeps its values and
   *  only changes connection (or stub end), another kind gets default values. */
  const replaceElement = (el, kind, variant, project) => {
    if (el.kind !== kind) return defaultElement(kind, variant, project);
    if (kind === 'STUB') return { ...el, term: variant };
    if (kind === 'RLC') return { ...el, conn: variant, topology: rlcTopology(variant) };
    return kind === 'TL' || kind === 'XFMR' ? { ...el } : { ...el, conn: variant };
  };

  /** The one value of an element that dragging its end point on the chart tunes. */
  const PRIMARY = { R: 'value', L: 'value', C: 'value', TL: 'deg', STUB: 'deg', XFMR: 'n' };
  const primaryKey = (el) => PRIMARY[el.kind] || null;

  /** Parts present in an R-L-C element, among 'r', 'l', 'c'. */
  const rlcPartsOf = (el) => ['r', 'l', 'c'].filter((k) => el[k] != null);
  /** Useful range of an R ('r'), L ('l') or C ('c') value around z0 at the pulsation w. */
  const valueRange = (part, z0, w) => {
    const ref = part === 'r' ? z0 : part === 'l' ? z0 / w : 1 / (w * z0);
    return [ref * 1e-4, ref * 1e4];
  };

  /** Gammas followed by the end point of the R-L-C element `index` when only `part` varies. */
  const partLocus = (project, index, part, f = project.f0) => {
    const el = project.elements[index];
    let st0 = loadState(project.load, f, project.z0);
    for (let k = 0; k < index; k += 1) st0 = applyElement(st0, project.elements[k], f);
    const [lo, hi] = valueRange(part, project.z0, TWO_PI * f);
    return Array.from({ length: 361 }, (_, i) => stGamma(applyElement(st0, { ...el, off: false, [part]: lo * (hi / lo) ** (i / 360) }, f), project.z0));
  };

  /** Value of the primary parameter of element `index` that brings its end
   *  point closest to `target` (a gamma). A coarse scan over the whole useful
   *  range, then a golden-section refinement, so that the answer does not
   *  depend on the current value; a line or stub is searched within half a
   *  wavelength of its present length. Returns null for elements without one. */
  const tuneToward = (project, index, target, f = project.f0, part = null, through = false) => {
    const el = project.elements[index];
    // an R-L-C element has no primary value: the caller says which of its parts moves
    const key = el.kind === 'RLC' ? (rlcPartsOf(el).includes(part) ? part : null) : primaryKey(el);
    if (!key) return null;
    let st0 = loadState(project.load, f, project.z0);
    for (let k = 0; k < index; k += 1) st0 = applyElement(st0, project.elements[k], f);
    // `through`: the target is the input of the network, behind the following elements
    const rest = through ? project.elements.slice(index + 1) : [];
    const dist = (v) => {
      const g = stGamma(rest.reduce((st, next) => applyElement(st, next, f), applyElement(st0, { ...el, off: false, [key]: v }, f)), project.z0);
      return isFiniteCx(g) ? Math.hypot(g.re - target.re, g.im - target.im) : Infinity;
    };
    const w = TWO_PI * f;
    let lo;
    let hi;
    let log = true;
    if (key === 'deg') {
      // a span of one half-wave around the present length: a long line keeps its turns
      const half = 90 * (el.fref > 0 && f > 0 ? el.fref / f : 1);
      lo = Math.max(0, el.deg - half); hi = lo + 2 * half; log = false;
    }
    else if (key === 'n') { lo = 0.02; hi = 50; }
    else {
      [lo, hi] = valueRange(el.kind === 'RLC' ? key : el.kind.toLowerCase(), project.z0, w);
    }
    const at = (u) => (log ? lo * (hi / lo) ** u : lo + (hi - lo) * u);
    const N = 360;
    let best = 0;
    let dBest = Infinity;
    for (let i = 0; i <= N; i += 1) {
      const d = dist(at(i / N));
      if (d < dBest) { dBest = d; best = i / N; }
    }
    const PHI = (Math.sqrt(5) - 1) / 2;
    let a = Math.max(0, best - 1 / N);
    let b = Math.min(1, best + 1 / N);
    let c1 = b - PHI * (b - a);
    let c2 = a + PHI * (b - a);
    let d1 = dist(at(c1));
    let d2 = dist(at(c2));
    for (let i = 0; i < 48; i += 1) {
      if (d1 < d2) { b = c2; c2 = c1; d2 = d1; c1 = b - PHI * (b - a); d1 = dist(at(c1)); }
      else { a = c1; c1 = c2; d1 = d2; c2 = a + PHI * (b - a); d2 = dist(at(c2)); }
    }
    return at((a + b) / 2);
  };

  /** Gammas followed by the input of the network at f when only the tuned value of
   *  element `index` varies: the curve a frequency marker can be dragged along. */
  const inputLocus = (project, index, f, part = null) => {
    const el = project.elements[index];
    const key = el.kind === 'RLC' ? (rlcPartsOf(el).includes(part) ? part : null) : primaryKey(el);
    if (!key) return [];
    let lo;
    let hi;
    let log = true;
    if (key === 'deg') {
      const half = 90 * (el.fref > 0 && f > 0 ? el.fref / f : 1);
      lo = Math.max(0, el.deg - half); hi = lo + 2 * half; log = false;
    } else if (key === 'n') { lo = 0.02; hi = 50; }
    else [lo, hi] = valueRange(el.kind === 'RLC' ? key : el.kind.toLowerCase(), project.z0, TWO_PI * f);
    return Array.from({ length: 361 }, (_, i) => {
      const v = log ? lo * (hi / lo) ** (i / 360) : lo + (hi - lo) * (i / 360);
      const elements = project.elements.map((e, k) => (k === index ? { ...e, off: false, [key]: v } : e));
      const states = evaluate({ ...project, elements }, f);
      return stGamma(states[states.length - 1], project.z0);
    });
  };

  /** Frequency of the local minimum of |gamma| of a sweep nearest to f (a dip of
   *  |S11|), or NaN when the trace has none inside its range. */
  const nearestDip = (trace, f) => {
    let best = NaN;
    for (let i = 1; i < trace.length - 1; i += 1) {
      const m = abs(trace[i].gamma);
      if (m < abs(trace[i - 1].gamma) && m <= abs(trace[i + 1].gamma) && !(Math.abs(trace[i].f - f) >= Math.abs(best - f))) best = trace[i].f;
    }
    return best;
  };

  /* --- Data points ---------------------------------------------------------------------
   * A project holds a list of data points `dps` (impedances in ohms, DP1, DP2...)
   * and the index `dp` of the active one. The active point IS the load: the
   * network starts from it, and its entry always equals the load. A load that is
   * not a fixed impedance (R-L-C circuit, Z(f) table) is entered in the list as
   * its impedance at f0. A project without a list (older files) has a single
   * data point, its load. */

  const MAX_DPS = 100;
  /** Frequency markers of a project. */
  const MAX_MARKS = 8;

  /** Impedance (ohms) of a point placed on the chart at reflection coefficient
   *  `g`, or null outside the passive disc (|g| > 1) and at g = 1 (open). */
  const dataPointAt = (g, z0) => {
    if (!isFiniteCx(g) || Math.hypot(g.re, g.im) > 1) return null;
    const z = gammaToZ(g, z0);
    return isFiniteCx(z) ? { re: Math.max(0, z.re), im: z.im } : null;
  };

  /** The impedance that stands for the load in the list of data points. */
  const loadImpedance = (project) => {
    const z = project.load.kind === 'z' ? project.load.z : stZ(loadState(project.load, project.f0, project.z0));
    return { re: z.re, im: z.im };
  };

  /** Bring `dps` and `dp` in line with the load, in place: an older project
   *  gets a one-point list; an active index outside the list points to the
   *  entry equal to the load, or to the load appended to the list; the active
   *  entry is then overwritten with the load. Returns the project. */
  const syncDataPoints = (project) => {
    if (!Array.isArray(project.dps)) project.dps = [];
    const zl = loadImpedance(project);
    const n = project.dps.length;
    if (!(Number.isInteger(project.dp) && project.dp >= 0 && project.dp < n)) {
      const k = project.dps.findIndex((z) => z && z.re === zl.re && z.im === zl.im);
      if (k >= 0) project.dp = k;
      else if (n < MAX_DPS) { project.dps.push(zl); project.dp = n; }
      else project.dp = n - 1;
    }
    if (project.dps[project.dp] && project.dps[project.dp].label) zl.label = project.dps[project.dp].label;
    project.dps[project.dp] = zl;
    return project;
  };

  /** Make data point k the active one: the load becomes its fixed impedance.
   *  Activating the point that is already active changes nothing. */
  const activateDataPoint = (project, k) => {
    syncDataPoints(project);
    if (!(Number.isInteger(k) && k >= 0 && k < project.dps.length)) return false;
    if (k === project.dp) return true;
    project.dp = k;
    project.load = { kind: 'z', z: { re: project.dps[k].re, im: project.dps[k].im } };
    return true;
  };

  /** Append impedance z as a new data point and make it active. Returns its
   *  index, or -1 when z is not finite or the list is full. */
  const addDataPoint = (project, z) => {
    syncDataPoints(project);
    if (!z || !isFiniteCx(z) || project.dps.length >= MAX_DPS) return -1;
    project.dps.push({ re: z.re, im: z.im });
    activateDataPoint(project, project.dps.length - 1);
    return project.dp;
  };

  /** Remove data point k. The last one is never removed. When the active point
   *  goes, the next one (or the previous one at the end) becomes the load. */
  const removeDataPoint = (project, k) => {
    syncDataPoints(project);
    const n = project.dps.length;
    if (n <= 1 || !(Number.isInteger(k) && k >= 0 && k < n)) return false;
    const wasActive = k === project.dp;
    project.dps.splice(k, 1);
    if (k < project.dp) project.dp -= 1;
    else if (wasActive) {
      project.dp = Math.min(k, n - 2);
      const z = project.dps[project.dp];
      project.load = { kind: 'z', z: { re: z.re, im: z.im } };
    }
    return true;
  };

  /* --- Multi-band matching -------------------------------------------------------- */

  /** Frequencies sampled in one band { start, stop }, evenly spaced, ends included. */
  const bandFrequencies = (band, points = 21) => (band.stop > band.start
    ? frequencyList({ start: band.start, stop: band.stop, points: Math.max(2, points) })
    : [band.start]);

  /** |gamma| at the input against z0; Infinity when the state is not defined. */
  const inputGammaMag = (project, f) => {
    const states = evaluate(project, f);
    const g = stGamma(states[states.length - 1], project.z0);
    return isFiniteCx(g) ? abs(g) : Infinity;
  };

  /** Worst reflection at the input inside each band:
   *  [{ start, stop, gammaMax, rlMin (dB), vswrMax, fWorst }]. */
  const bandReport = (project, bands, points = 41) => bands.map((band) => {
    let worst = -1;
    let fWorst = band.start;
    for (const f of bandFrequencies(band, points)) {
      const m = inputGammaMag(project, f);
      if (m > worst) { worst = m; fWorst = f; }
    }
    return {
      start: band.start, stop: band.stop, gammaMax: worst, fWorst,
      rlMin: worst > 0 ? -20 * Math.log10(worst) : Infinity,
      vswrMax: worst < 1 ? (1 + worst) / (1 - worst) : Infinity,
    };
  });

  /** Values the optimiser may change on an element, each with its search range:
   *  [{ key, lo, hi, log }]. The ranges are wide because the search is global.
   *  A line or stub is free in length (0 to 360° at its fref) and in impedance. */
  const optParams = (el, project, limits = {}) => {
    if (!el || el.off) return [];
    const { z0, f0 } = project;
    const w = TWO_PI * f0;
    /* A bound set by the user (on the element first, else for its kind) replaces the
     * wide default one; a single bound beyond the default range moves the other. */
    const bounded = (kind, own, p) => {
      const common = limits[kind] || {};
      const userLo = own && own.min > 0 ? own.min : common.min > 0 ? common.min : null;
      const userHi = own && own.max > 0 ? own.max : common.max > 0 ? common.max : null;
      let lo = userLo === null ? p.lo : userLo;
      let hi = userHi === null ? p.hi : userHi;
      if (lo > hi && userHi === null) hi = lo * 1e3;
      if (lo > hi && userLo === null) lo = hi * 1e-3;
      return { ...p, lo, hi, userLo, userHi, kind };
    };
    const decades = (ref) => bounded(el.kind, el.lim, { key: 'value', lo: ref * 1e-3, hi: ref * 1e3, log: true });
    switch (el.kind) {
      case 'R': return [decades(z0)];
      case 'L': return [decades(z0 / w)];
      case 'C': return [decades(1 / (w * z0))];
      case 'TL': case 'STUB': return [{ key: 'deg', lo: 0, hi: 360, log: false }, bounded('Z', el.lim, { key: 'zc', lo: z0 / 5, hi: z0 * 5, log: true })];
      case 'XFMR': return [bounded('N', el.lim, { key: 'n', lo: 0.05, hi: 20, log: true })];
      default: return [];
    }
  };

  /** Preferred values of a series inside [lo, hi], ascending. */
  const seriesWithin = (series, lo, hi) => {
    const out = [];
    for (let d = Math.floor(Math.log10(lo)) - 1; d <= Math.ceil(Math.log10(hi)); d += 1) {
      for (const m of E_SERIES[series]) {
        const v = Number((m * 10 ** d).toPrecision(12));
        if (v >= lo * (1 - 1e-9) && v <= hi * (1 + 1e-9)) out.push(v);
      }
    }
    return out;
  };

  /** Small deterministic generator (mulberry32), so that a run can be repeated. */
  const randomFrom = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  /** Nelder-Mead minimisation of fn from x0, simplex edge `step`. */
  const nelderMead = (fn, x0, { step = 0.1, maxIter = 400, tol = 1e-10 } = {}) => {
    const n = x0.length;
    let pts = [x0.slice()];
    for (let i = 0; i < n; i += 1) {
      const p = x0.slice();
      p[i] += p[i] + step <= 1 ? step : -step;
      pts.push(p);
    }
    let vals = pts.map(fn);
    const blend = (a, b, k) => a.map((v, i) => v + k * (b[i] - v));
    for (let it = 0; it < maxIter; it += 1) {
      const order = vals.map((v, i) => i).sort((a, b) => vals[a] - vals[b]);
      pts = order.map((i) => pts[i]);
      vals = order.map((i) => vals[i]);
      if (Math.abs(vals[n] - vals[0]) <= tol * (Math.abs(vals[0]) + tol)) break;
      const centre = new Array(n).fill(0);
      for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) centre[i] += pts[k][i] / n;
      const xr = blend(centre, pts[n], -1);
      const fr = fn(xr);
      if (fr < vals[0]) {
        const xe = blend(centre, pts[n], -2);
        const fe = fn(xe);
        if (fe < fr) { pts[n] = xe; vals[n] = fe; } else { pts[n] = xr; vals[n] = fr; }
      } else if (fr < vals[n - 1]) { pts[n] = xr; vals[n] = fr; }
      else {
        const xc = fr < vals[n] ? blend(centre, xr, 0.5) : blend(centre, pts[n], 0.5);
        const fc = fn(xc);
        if (fc < Math.min(fr, vals[n])) { pts[n] = xc; vals[n] = fc; }
        else {
          for (let k = 1; k <= n; k += 1) { pts[k] = blend(pts[0], pts[k], 0.5); vals[k] = fn(pts[k]); }
        }
      }
    }
    let best = 0;
    for (let k = 1; k <= n; k += 1) if (vals[k] < vals[best]) best = k;
    return { x: pts[best], value: vals[best] };
  };

  /** Tune the values of the elements listed in `indices` so that the worst
   *  reflection over all the bands is as small as possible. The topology is
   *  kept. Search: Nelder-Mead on a smooth p-norm of |gamma| over the band
   *  samples, from the present values and from `starts` random points, each
   *  variable mapped to [0, 1] over its range (log for R, L, C, Zc and n).
   *  The candidate kept is the one with the smallest true maximum.
   *  Returns { elements, changes: [{ index, key, from, to }], before, after, reason? }. */
  const optimize = (project, { bands = [], indices = [], points = 15, starts = 12, seed = 1, iterations = 150, limits = {}, series = {} } = {}) => {
    const params = [];
    for (const index of indices) for (const p of optParams(project.elements[index], project, limits)) params.push({ ...p, index });
    const usableBands = bands.filter((b) => b && b.start > 0 && b.stop >= b.start);
    const before = bandReport(project, usableBands);
    const same = { elements: project.elements, changes: [], before, after: before };
    if (!usableBands.length) return { ...same, reason: t('No band defined.') };
    if (!params.length) return { ...same, reason: t('Nothing to optimize: check "Optimize" on at least one R, L, C, line, stub or transformer.') };

    if (params.some((p) => p.lo > p.hi)) return { ...same, reason: t('A minimum limit is above its maximum.') };

    const freqs = usableBands.flatMap((b) => bandFrequencies(b, points));
    const clamp01 = (u) => Math.min(1, Math.max(0, u));
    const toU = (p, v) => clamp01(p.log ? Math.log(v / p.lo) / Math.log(p.hi / p.lo) : (v - p.lo) / (p.hi - p.lo));
    const fromU = (p, u) => (p.log ? p.lo * (p.hi / p.lo) ** clamp01(u) : p.lo + (p.hi - p.lo) * clamp01(u));
    const build = (u) => {
      const els = project.elements.map((e) => ({ ...e }));
      params.forEach((p, k) => { els[p.index][p.key] = fromU(p, u[k]); });
      return els;
    };
    const P = 10;
    const cost = (u) => {
      let out = 0;
      for (const v of u) out += Math.max(0, -v, v - 1);                    // leaving the range costs
      const proj = { ...project, elements: build(u) };
      let acc = 0;
      for (const f of freqs) {
        const m = inputGammaMag(proj, f);
        if (!Number.isFinite(m)) return Infinity;
        acc += m ** P;
      }
      return out + (acc / freqs.length) ** (1 / P);
    };
    const worst = (u) => {
      const proj = { ...project, elements: build(u) };
      let m = 0;
      for (const f of freqs) m = Math.max(m, inputGammaMag(proj, f));
      return m;
    };

    const rnd = randomFrom(seed);
    const maxIter = iterations * params.length;
    const firsts = [params.map((p) => toU(p, project.elements[p.index][p.key]))];
    for (let s = 0; s < starts; s += 1) firsts.push(params.map(() => rnd()));
    let best = firsts[0];
    let bestWorst = worst(best);
    for (const x0 of firsts) {
      let r = nelderMead(cost, x0, { step: 0.15, maxIter });
      r = nelderMead(cost, r.x.map(clamp01), { step: 0.02, maxIter });       // restart: a fresh simplex escapes a collapsed one
      const u = r.x.map(clamp01);
      const m = worst(u);
      if (m < bestWorst) { bestWorst = m; best = u; }
    }
    let elements = build(best);
    /* Preferred values: try the neighbours of each continuous optimum in its series,
     * all combinations when they are few, else one element at a time. */
    let ideal = null;
    const noSeries = [];
    const slots = [];
    for (const p of params) {
      const name = p.key === 'value' ? series[p.kind] : null;
      if (!E_SERIES[name]) continue;
      const list = seriesWithin(name, p.lo, p.hi);
      if (!list.length) { noSeries.push(p.index); continue; }
      const v = elements[p.index].value;
      let near = 0;
      for (let k = 1; k < list.length; k += 1) if (Math.abs(Math.log(list[k] / v)) < Math.abs(Math.log(list[near] / v))) near = k;
      slots.push({ index: p.index, list: list.slice(Math.max(0, near - 3), near + 4), start: list[near] });
    }
    if (slots.length) {
      ideal = bandReport({ ...project, elements }, usableBands);
      const trial = elements.map((e) => ({ ...e }));
      for (const q of slots) trial[q.index].value = q.start;
      const score = () => {
        let m = 0;
        for (const f of freqs) m = Math.max(m, inputGammaMag({ ...project, elements: trial }, f));
        return m;
      };
      let pick = trial.map((e) => ({ ...e }));
      let pickScore = score();
      const keep = () => {
        const m = score();
        if (m < pickScore) { pickScore = m; pick = trial.map((e) => ({ ...e })); return true; }
        return false;
      };
      if (slots.reduce((n, q) => n * q.list.length, 1) <= 3000) {
        const walk = (k) => {
          if (k === slots.length) { keep(); return; }
          for (const v of slots[k].list) { trial[slots[k].index].value = v; walk(k + 1); }
        };
        walk(0);
      } else {
        for (let again = true; again;) {
          again = false;
          for (const q of slots) {
            for (const v of q.list) {
              trial[q.index].value = v;
              if (keep()) again = true;
            }
            trial[q.index].value = pick[q.index].value;
          }
        }
      }
      elements = pick;
    }
    const near = (a, b) => b !== null && Math.abs(a - b) <= 1e-3 * b;
    const unique = (list) => [...new Set(list)];
    const atLimit = unique(params.filter((p) => p.userLo !== undefined && (near(elements[p.index][p.key], p.userLo) || near(elements[p.index][p.key], p.userHi))).map((p) => p.index));
    const outOfRange = params.some((p) => {
      const v = project.elements[p.index][p.key];
      return (p.userLo > 0 && v < p.userLo * (1 - 1e-9)) || (p.userHi > 0 && v > p.userHi * (1 + 1e-9));
    });
    const changes = params
      .map((p) => ({ index: p.index, key: p.key, from: project.elements[p.index][p.key], to: elements[p.index][p.key] }))
      .filter((c) => c.from !== c.to);
    return { elements, changes, before, after: bandReport({ ...project, elements }, usableBands), ideal, atLimit, noSeries, outOfRange };
  };

