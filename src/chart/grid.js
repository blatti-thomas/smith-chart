  /* --- Adaptive grid ---------------------------------------------------------- */

  const BANDS = [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500];
  const key = (v) => Number(v.toPrecision(10));
  /** Smallest 1-2-5 number that is >= v. */
  const nice = (v) => {
    const e = 10 ** Math.floor(Math.log10(v));
    const m = v / e;
    return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * e;
  };

  /** Range of r, x and |z| visible in the viewport, on the given plane.
   *  r and x are harmonic, so their extremes over the visible part of the disc
   *  are reached on its boundary: viewport edges and unit circle are sampled. */
  const visibleRange = (view, sign) => {
    const pad = 6;
    const inView = (p) => p.x >= -pad && p.x <= view.w + pad && p.y >= -pad && p.y <= view.h + pad;
    let rMin = Infinity; let rMax = -Infinity; let xMin = Infinity; let xMax = -Infinity; let modMin = Infinity;
    let inside = 0; let outside = 0;
    const take = (g) => {
      const z = rf.gammaToZ(sign < 0 ? K.neg(g) : g, 1);
      if (!K.isFinite(z)) return;
      inside += 1;
      const r = Math.max(0, z.re);
      rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
      xMin = Math.min(xMin, z.im); xMax = Math.max(xMax, z.im);
      modMin = Math.min(modMin, Math.hypot(r, z.im));
    };
    const N = 48;
    for (let i = 0; i <= N; i += 1) {
      const u = i / N;
      for (const [x, y] of [[u * view.w, 0], [u * view.w, view.h], [0, u * view.h], [view.w, u * view.h]]) {
        const g = toGamma(view, x, y);
        if (g.re * g.re + g.im * g.im <= 1) take(g); else outside += 1;
      }
    }
    for (let a = 0.37; a < 360; a += 1.5) {
      const g = K.polar(1, a);
      if (inView(toPx(view, g))) take(g);
    }
    if (!inside) return null;
    if (outside) rMin = 0;                                                       // the rim crosses the viewport
    const pole = inView(toPx(view, K.make(sign, 0)));
    if (pole) { rMax = Infinity; xMin = -Infinity; xMax = Infinity; }
    if (inView(toPx(view, K.make(-sign, 0)))) { modMin = 0; rMin = 0; }
    return { rMin, rMax, xMin, xMax, modMin, pole };
  };

  /** Grid of one plane for the current view.
   *  Density follows the zoom: in each band of values the step is the smallest
   *  1-2-5 number that keeps neighbouring lines at least `minPx` apart, and, as
   *  on a paper chart, a line only extends as far as the band it belongs to.
   *  Returns path data per weight (maj / med / min) and the labels to draw.
   *  opts: { minPx, units: 'norm' | 'abs', z0, placed: [] shared label boxes } */
  const grid = (view, sign, opts = {}) => {
    const minPx = opts.minPx ?? 8;
    const out = { d: { maj: '', med: '', min: '' }, labels: [], count: 0 };
    const vis = visibleRange(view, sign);
    if (!vis) return out;
    const { k } = view;

    // Major lines: kept while they stay apart on the real axis.
    const pos = (v) => ((v - 1) / (v + 1)) * k;
    const majors = new Set([1]);
    let last = 1;
    for (const v of BANDS) if (v > 1 && pos(v) - pos(last) >= minPx * 1.6) { majors.add(v); last = v; }
    last = 1;
    for (const v of [0.5, 0.2]) if (pos(last) - pos(v) >= minPx * 1.6) { majors.add(v); last = v; }

    const rLines = new Map();
    const xLines = new Map();
    const put = (map, v, extent) => {
      const id = key(v);
      const cur = map.get(id);
      if (!cur || extent > cur.extent) map.set(id, { v: id, extent });
    };
    const multiples = (lo, hi, s, limit, fn) => {
      const a = Math.max(1, Math.ceil(lo / s - 1e-9));
      const b = Math.floor(Math.min(hi, limit) / s + 1e-9);
      if (b - a > 800) return;
      for (let m = a; m <= b; m += 1) fn(m * s);
    };
    // |d gamma / dz| = 2 / |1 + z|²: lines are closest together at the largest
    // r and |x| of a band that are actually in view.
    const rTop = vis.rMax;
    const xTop = Math.max(Math.abs(vis.xMin), Math.abs(vis.xMax));
    for (const hi of BANDS) {
      if (hi * Math.SQRT2 < vis.modMin) continue;          // the whole band lies outside the view
      const s = nice(minPx * ((1 + Math.min(hi, rTop)) ** 2 + Math.min(hi, xTop) ** 2) / (2 * k));
      if (s * 2 > hi * 1.0001) continue;
      multiples(vis.rMin - s, vis.rMax + s, s, hi, (v) => put(rLines, v, hi));
      multiples(vis.xMin - s, vis.xMax + s, s, hi, (v) => put(xLines, v, hi));
      multiples(-vis.xMax - s, -vis.xMin + s, s, hi, (v) => put(xLines, -v, hi));
    }
    for (const v of majors) { put(rLines, v, Infinity); put(xLines, v, Infinity); put(xLines, -v, Infinity); }

    const finiteSpan = (a, b) => (Number.isFinite(a) && Number.isFinite(b) ? b - a : 0);
    const padR = 0.1 * finiteSpan(vis.rMin, vis.rMax) + 1e-9;
    const padX = 0.1 * finiteSpan(vis.xMin, vis.xMax) + 1e-9;
    const ownBand = (v) => BANDS.find((b) => v <= b * (1 + 1e-9)) ?? Infinity;
    const weight = (v, extent) => (majors.has(Math.abs(v)) ? 'maj' : extent > ownBand(Math.abs(v)) ? 'med' : 'min');
    const text = (v) => {
      let s;
      if (opts.units === 'abs') s = eng.format(sign > 0 ? v * opts.z0 : v / opts.z0, '', 3).replace(' ', '');
      else s = String(v);
      return s.replace('-', '−');
    };
    const candidates = [];

    // Where labels sit: on the real axis and on the rim when they are in view,
    // otherwise a little inside the visible part of the grid.
    let xLabel = 0;
    if (!(vis.xMin <= 0 && vis.xMax >= 0)) {
      xLabel = vis.xMin > 0 ? vis.xMin + 0.15 * (vis.xMax - vis.xMin) : vis.xMax - 0.15 * (vis.xMax - vis.xMin);
    }
    let rLabel = 0;
    if (vis.rMin > 1e-9) rLabel = vis.rMin + 0.15 * ((Number.isFinite(vis.rMax) ? vis.rMax : 2 * vis.rMin + 1) - vis.rMin);

    for (const { v, extent } of rLines.values()) {
      if (v < vis.rMin - padR || v > vis.rMax + padR) continue;
      const xa = Math.max(-extent, vis.xMin - padX);
      const xb = Math.min(extent, vis.xMax + padX);
      if (!(xa < xb)) continue;
      const w = weight(v, extent);
      out.d[w] += rSeg(view, v, xa, xb, sign);
      out.count += 1;
      if (w !== 'min' && Math.abs(xLabel) <= extent) {
        const p = toPx(view, planePoint(v, xLabel, sign));
        candidates.push({ rank: extent, x: p.x + 3, y: p.y + (sign > 0 ? -7 : 8), text: text(v), anchor: 'start' });
      }
    }
    for (const { v, extent } of xLines.values()) {
      if (v < vis.xMin - padX || v > vis.xMax + padX) continue;
      const ra = Math.max(0, vis.rMin - padR);
      const rb = Math.min(extent, vis.rMax + padR);
      if (!(ra < rb)) continue;
      const w = weight(v, extent);
      out.d[w] += xSeg(view, v, ra, rb, sign);
      out.count += 1;
      if (w !== 'min' && rLabel <= extent) {
        const g = planePoint(rLabel, v, sign);
        const p = toPx(view, g);
        if (rLabel === 0) {
          // on the rim: impedance labels outside the disc, admittance labels inside
          const off = sign > 0 ? 12 : -13;
          candidates.push({ rank: extent, x: p.x + g.re * off, y: p.y - g.im * off, text: text(v), anchor: 'middle' });
        } else {
          candidates.push({ rank: extent, x: p.x + 4, y: p.y - 6, text: text(v), anchor: 'start' });
        }
      }
    }

    // Keep labels that fit in the view and do not overlap one already placed;
    // lines that reach further (the rounder values) are served first.
    const placed = opts.placed || [];
    candidates.sort((a, b) => (a.rank === b.rank ? 0 : a.rank > b.rank ? -1 : 1));
    for (const c of candidates) {
      const wPx = c.text.length * 5.8 + 4;
      const box = { x0: c.anchor === 'middle' ? c.x - wPx / 2 : c.x - 1, y0: c.y - 7, x1: 0, y1: c.y + 7 };
      box.x1 = box.x0 + wPx;
      if (box.x0 < 2 || box.x1 > view.w - 2 || box.y0 < 2 || box.y1 > view.h - 2) continue;
      if (placed.some((b) => box.x0 < b.x1 && box.x1 > b.x0 && box.y0 < b.y1 && box.y1 > b.y0)) continue;
      placed.push(box);
      out.labels.push({ x: c.x, y: c.y, text: c.text, anchor: c.anchor, box });
    }
    return out;
  };

  /** Round tick values covering [lo, hi], about `target` of them. */
  const ticks = (lo, hi, target = 5) => {
    if (!(hi > lo)) return [lo];
    const step = nice((hi - lo) / target);
    const out = [];
    for (let m = Math.ceil(lo / step - 1e-9); m * step <= hi + step * 1e-9; m += 1) out.push(key(m * step));
    return out;
  };

  /** Polar grid of the gamma plane, as on a network analyzer: circles of constant
   *  |gamma| up to `limit` and rays of constant phase, in degrees. Both get finer
   *  with the zoom; the labels stay in the view. */
  const RAY_STEPS = [30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];
  const polarGrid = (view, limit = 1) => {
    const { w, h, ox, oy, k } = view;
    const out = { d: '', labels: [] };
    const full = limit * k;
    const near = Math.hypot(Math.max(0, -ox, ox - w), Math.max(0, -oy, oy - h));     // distances from gamma = 0, in pixels
    const far = Math.min(full, Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - ox, y - oy))));
    if (near >= far) return out;
    const point = (a, d) => ({ x: ox + d * Math.cos(a), y: oy - d * Math.sin(a) });
    /** Part of the ray at angle a inside the view less a margin: [from, to], or null. */
    const span = (a, pad) => {
      let from = 0;
      let to = Infinity;
      for (const [o, dir, size] of [[ox, Math.cos(a), w], [oy, -Math.sin(a), h]]) {
        if (Math.abs(dir) < 1e-12) { if (o < pad || o > size - pad) return null; continue; }
        const t = [(pad - o) / dir, (size - pad - o) / dir].sort((p, q) => p - q);
        from = Math.max(from, t[0]);
        to = Math.min(to, t[1]);
      }
      return from < to ? [from, to] : null;
    };

    // circles: Re gamma along the horizontal axis, j Im gamma along the vertical one,
    // or |gamma| along the ray through the middle of the view when it shows no axis
    let axes = [0, 1, 2, 3].map((q) => ({ q, a: q * Math.PI / 2, seen: span(q * Math.PI / 2, 12) }))
      .filter((x) => x.seen && x.seen[0] < full && x.seen[1] - x.seen[0] > 60);
    if (!axes.length) { const a = Math.atan2(oy - h / 2, w / 2 - ox); axes = [{ q: null, a, seen: span(a, 12) }]; }
    for (const r of ticks(near / k, far / k, Math.max(2, Math.round((far - near) / 32)))) {
      if (!(r > 0)) continue;
      out.d += circleD(view, { cx: 0, cy: 0, rad: r });
      for (const { q, a, seen } of axes) {
        if (!seen || r * k < seen[0] || r * k > seen[1]) continue;
        const p = point(a, r * k);
        const text = q === null ? `|Γ| ${r}` : `${q > 1 ? '-' : ''}${q % 2 ? 'j' : ''}${r}`;
        out.labels.push(q !== null && q % 2 ? { x: p.x + 5, y: p.y - 7, text, anchor: 'start' } : { x: p.x, y: p.y + 10, text, anchor: 'middle' });
      }
    }

    // rays: the finer ones start where they are far enough apart
    const step = [...RAY_STEPS].reverse().find((s) => far * s * Math.PI / 180 >= 60) || 30;
    const whole = near === 0;
    const mid = whole ? 0 : Math.atan2(oy - h / 2, w / 2 - ox) * 180 / Math.PI;
    const half = whole ? 180 : Math.min(180, Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => {
      const a = Math.atan2(oy - y, x - ox) * 180 / Math.PI - mid;
      return Math.abs(a - 360 * Math.round(a / 360));
    })));
    const first = whole ? Math.round(-180 / step) + 1 : Math.ceil((mid - half) / step);
    const last = whole ? Math.round(180 / step) : Math.floor((mid + half) / step);
    for (let n = first; n <= last; n += 1) {
      const deg = key(n * step);
      const a = deg * Math.PI / 180;
      const start = Math.abs(deg / 30 - Math.round(deg / 30)) < 1e-9 ? 0 : 12 / (step * Math.PI / 180);
      if (start < full) {
        const p0 = point(a, start);
        const p1 = point(a, full);
        out.d += `M${num(p0.x)} ${num(p0.y)}L${num(p1.x)} ${num(p1.y)}`;
      }
      const s = span(a, 14);
      const at = s && Math.min(s[1], full + 16);
      if (s && at > Math.max(s[0], 40)) {
        const p = point(a, at);
        const turn = key(deg - 360 * Math.ceil((deg - 180) / 360));      // -180 excluded, 180 included
        out.labels.push({ x: p.x, y: p.y, text: `${turn}°` });
      }
    }
    return out;
  };

  /** Grid of the region outside the unit disc, where the resistance (or the
   *  conductance, sign < 0) is negative: an active one-port. Drawn up to
   *  |gamma| = limit. Constant-r circles for a few negative values, and the
   *  continuation of the main x arcs. Returns path data and the r labels. */
  const OUTER_R = [-0.2, -0.5, -1, -2, -5];
  const OUTER_X = [0.2, 0.5, 1, 2, 5];
  const outerGrid = (view, sign, opts = {}) => {
    const limit = opts.limit ?? 2;
    const NONE = K.make(NaN, NaN);
    const keep = (re, im) => { const m = Math.hypot(re, im); return m > 1 + 1e-9 && m <= limit; };
    const out = { d: '', labels: [] };
    const text = (v) => (opts.units === 'abs' ? eng.format(sign > 0 ? v * opts.z0 : v / opts.z0, '', 3).replace(' ', '') : String(v)).replace('-', '−');
    // a full circle, sampled, with the part inside the disc or beyond the limit left out
    const ring = (cx, cy, rad, label) => {
      const pts = [];
      let top = null;
      for (let i = 0; i <= 360; i += 1) {
        const a = (i / 360) * 2 * Math.PI;
        const re = cx + rad * Math.cos(a);
        const im = cy + rad * Math.sin(a);
        if (!keep(re, im)) { pts.push(NONE); continue; }
        pts.push(K.make(sign * re, sign * im));
        if (label != null && (!top || im > top.im)) top = { re, im };
      }
      out.d += polyD(view, pts);
      if (top) { const p = toPx(view, K.make(sign * top.re, sign * top.im)); out.labels.push({ x: p.x, y: p.y - sign * 8, text: text(label) }); }
    };
    for (const r of OUTER_R) {
      if (r === -1) {
        // r = -1 is the straight line Re(gamma) = 1
        const h = Math.sqrt(limit * limit - 1);
        out.d += polyD(view, [K.make(sign, sign * 1e-6), K.make(sign, sign * h)]) + polyD(view, [K.make(sign, -sign * 1e-6), K.make(sign, -sign * h)]);
        const p = toPx(view, K.make(sign, sign * h));
        out.labels.push({ x: p.x, y: p.y - sign * 8, text: text(-1) });
      } else ring(r / (r + 1), 0, 1 / Math.abs(r + 1), r);
    }
    for (const x of OUTER_X) { ring(1, 1 / x, 1 / x, null); ring(1, -1 / x, 1 / x, null); }
    return out;
  };

  return { makeView, kyOf, toPx, toGamma, toPlane, fromPlane, fitPlane, planePoint, arcTo, circleD, rSeg, xSeg, qArcD, polyD, pointAlong, arrowD, labelAt, visibleRange, grid, polarGrid, outerGrid, nice, ticks };
})();
