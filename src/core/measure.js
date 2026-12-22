  /* ==========================================================================
   * Cursor measurements on a sampled curve (ys versus fs, fs increasing).
   * Between two samples the curve is the straight segment that is drawn.
   * ======================================================================== */

  /** Degrees made continuous: 360 is added or removed at every jump. */
  const unwrapDeg = (ys) => {
    let turn = 0;
    let last = NaN;
    return ys.map((y) => {
      if (!Number.isFinite(y)) return NaN;
      if (Number.isFinite(last)) turn -= Math.round((y - last) / 360) * 360;
      last = y;
      return y + turn;
    });
  };
  /** Index i of the segment fs[i]..fs[i + 1] that holds f, -1 outside the curve. */
  const segmentOf = (fs, f) => {
    const n = fs.length;
    if (!n || !(f >= fs[0] && f <= fs[n - 1])) return -1;
    let lo = 0;
    let hi = n - 1;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (fs[mid] <= f) lo = mid; else hi = mid; }
    return lo;
  };
  const curveAt = (fs, ys, f) => {
    const i = segmentOf(fs, f);
    if (i < 0) return NaN;
    if (fs[i] === f || i === fs.length - 1) return ys[i];
    if (fs[i + 1] === f) return ys[i + 1];
    return ys[i] + (ys[i + 1] - ys[i]) * (f - fs[i]) / (fs[i + 1] - fs[i]);
  };
  /** Frequency of the local minimum of a curve nearest to f, NaN when it has none. */
  const nearestMin = (fs, ys, f) => fs.reduce((best, x, i) => (i > 0 && ys[i] < ys[i - 1] && ys[i] <= ys[i + 1]
    && !(Math.abs(best - f) <= Math.abs(x - f)) ? x : best), NaN);
  /** Measurements between frequencies a and b (any order). `level` with
   *  `above`: the band around the extreme that stays at or under the level (or
   *  at or above it). phase: true for wrapped degrees, measured unwrapped. */
  const measureCurve = (fs, ys0, a, b, { level = null, above = false, phase = false } = {}) => {
    const ya = curveAt(fs, ys0, a);
    const yb = curveAt(fs, ys0, b);
    let ys = ys0;
    let shift = 0;
    if (phase) {
      ys = unwrapDeg(ys0);
      const u = curveAt(fs, ys, a);
      shift = Number.isFinite(u) ? -Math.round(u / 360) * 360 : 0;
      ys = ys.map((y) => y + shift);
    }
    const at = (f) => ({ f, y: curveAt(fs, ys, f) });
    const wrap = (y) => (phase ? y - Math.round(y / 360) * 360 : y);
    const pa = at(a);
    const pb = at(b);
    const df = b - a;
    const dy = pb.y - pa.y;
    const [lo, hi] = a <= b ? [a, b] : [b, a];
    const inside = fs.flatMap((f, i) => (f > lo && f < hi ? [{ f, y: ys[i] }] : []));
    const pts = [at(lo), ...inside, ...(hi > lo ? [at(hi)] : [])].filter((p) => p.f >= fs[0] && p.f <= fs[fs.length - 1]);
    const ok = pts.filter((p) => Number.isFinite(p.y));
    const out = {
      a: { f: a, y: phase ? wrap(pa.y) : ya }, b: { f: b, y: phase ? wrap(pb.y) : yb }, df, dy, slope: df ? dy / df : NaN,
      min: null, max: null, mean: NaN, pp: NaN, band: null,
    };
    if (!ok.length) return out;
    out.min = ok.reduce((m, p) => (p.y < m.y ? p : m));
    out.max = ok.reduce((m, p) => (p.y > m.y ? p : m));
    out.pp = out.max.y - out.min.y;
    let area = 0;
    let width = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const [p, q] = [pts[i - 1], pts[i]];
      if (!Number.isFinite(p.y) || !Number.isFinite(q.y)) continue;
      area += (p.y + q.y) / 2 * (q.f - p.f);
      width += q.f - p.f;
    }
    out.mean = width > 0 ? area / width : ok[0].y;
    if (Number.isFinite(level)) {
      const good = (y) => (above ? y >= level : y <= level);
      const top = above ? out.max : out.min;
      if (good(top.y)) {
        const start = pts.indexOf(top);
        const walk = (step) => {
          for (let i = start; ; i += step) {
            const p = pts[i];
            const q = pts[i + step];
            if (!q || !Number.isFinite(q.y)) return { f: p.f, open: true };
            if (!good(q.y)) return { f: p.f + (q.f - p.f) * (level - p.y) / (q.y - p.y), open: false };
          }
        };
        const l = walk(-1);
        const r = walk(1);
        out.band = { lo: l.f, hi: r.f, width: r.f - l.f, center: (l.f + r.f) / 2, openLo: l.open, openHi: r.open };
      }
    }
    return out;
  };

  /** Cursors A and B of a project, only valid fields; undefined when absent.
   *  f: frequency on the curve; g: free point of the chart (gamma), not snapped. */
  const cleanCursors = (raw) => {
    if (!raw || typeof raw !== 'object') return undefined;
    const point = (v) => {
      const p = v && typeof v === 'object' ? v : {};
      const g = cxOf(p.g, null);
      return { ...(posNum(p.f, 0) ? { f: p.f } : {}), ...(g && isFiniteCx(g) ? { g } : {}) };
    };
    const y = raw.y && typeof raw.y === 'object' && Number.isFinite(raw.y.y1) && Number.isFinite(raw.y.y2) && typeof raw.y.format === 'string'
      ? { format: raw.y.format.slice(0, 20), y1: raw.y.y1, y2: raw.y.y2 } : null;
    const trace = typeof raw.trace === 'string' && /^math:[0-3]$/.test(raw.trace) ? raw.trace : traceIdOf(raw.trace);
    return {
      on: raw.on === true, snap: raw.snap !== false, trace: trace || 'sweep',
      plot: [0, 1, 2].includes(raw.plot) ? raw.plot : 0, level: Number.isFinite(raw.level) ? raw.level : -10,
      a: point(raw.a), b: point(raw.b), ...(y ? { y } : {}),
    };
  };

