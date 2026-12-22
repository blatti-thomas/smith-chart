/* ============================================================================
 * smith-chart - chart geometry (section "chart-render").
 *
 * Pure: a view and numbers in, SVG path data and label positions out. No page
 * access, so tests.mjs runs this block right after smith-core.
 *
 * view = { w, h, ox, oy, k }: pixel size, pixel position of gamma = 0, and
 * pixels per unit of gamma. Screen y points DOWN, Im(gamma) points UP.
 * `sign` selects the plane: +1 impedance, -1 admittance (the same grid rotated
 * by 180°, gamma -> -gamma).
 *
 * view.proj: absent, the plane drawn is gamma (Smith chart). 'z' or 'y': it is
 * the normalized impedance or admittance plane, k is then the pixels per unit
 * of z or y. toPx and toGamma stay the only way in and out: the callers keep
 * working in gamma, whatever the plane. view.ky, on these planes only: another
 * scale for the vertical axis (absent: the same, k); circles become ellipses.
 * ========================================================================== */
const SmithChart = (() => {
  'use strict';
  const { cx: K, rf, eng } = SmithCore;

  const num = (v) => String(Math.round(v * 100) / 100);
  const makeView = (w, h, k, ox = w / 2, oy = h / 2) => ({ w, h, k, ox, oy });
  const kyOf = (view) => view.ky || view.k;
  /** Gamma -> normalized z or y, and back; the pole gives a finite far point. */
  const ONE = K.make(1, 0);
  const FAR = 1e9;
  const project = (proj, g) => {
    const s = proj === 'y' ? -1 : 1;
    const num1 = K.make(1 + s * g.re, s * g.im);
    const den = K.make(1 - s * g.re, -s * g.im);
    return K.abs(den) < 1 / FAR ? K.make(FAR, 0) : K.div(num1, den);
  };
  const unproject = (proj, w) => {
    const den = K.add(w, ONE);
    const g = K.abs(den) < 1 / FAR ? K.make(FAR, 0) : K.div(K.sub(w, ONE), den);
    return proj === 'y' ? K.neg(g) : g;
  };
  /** Coordinates of a gamma in the plane of the view, and the reverse. */
  const toPlane = (view, g) => (view.proj ? project(view.proj, g) : g);
  const fromPlane = (view, w) => (view.proj ? unproject(view.proj, w) : w);
  const toPx = (view, g) => {
    const p = toPlane(view, g);
    return { x: view.ox + p.re * view.k, y: view.oy - p.im * kyOf(view) };
  };
  const toGamma = (view, x, y) => fromPlane(view, K.make((x - view.ox) / view.k, (view.oy - y) / kyOf(view)));

  /** Gamma of the point r + jx of a plane; an infinite coordinate is the pole. */
  const planePoint = (r, x, sign) => {
    const g = Number.isFinite(r) && Number.isFinite(x) ? rf.zToGamma(K.make(r, x), 1) : K.make(1, 0);
    return sign < 0 ? K.neg(g) : g;
  };

  /** SVG arc command from p0 to p1 along the circle of centre c that passes
   *  through pm on the way (all in pixels). */
  const arcTo = (p0, pm, p1, radPx, c) => {
    if (!(radPx < 2e6)) return `L${num(p1.x)} ${num(p1.y)}`;
    const cross = (pm.x - p0.x) * (p1.y - p0.y) - (pm.y - p0.y) * (p1.x - p0.x);
    const side = (q) => (p1.x - p0.x) * (q.y - p0.y) - (p1.y - p0.y) * (q.x - p0.x);
    const sweep = cross > 0 ? 1 : 0;                 // clockwise on screen
    const large = side(c) * side(pm) > 0 ? 1 : 0;    // pm on the centre's side of the chord
    return `A${num(radPx)} ${num(radPx)} 0 ${large} ${sweep} ${num(p1.x)} ${num(p1.y)}`;
  };

  /** Image of a gamma circle in the z or y plane, a circle again:
   *  z = 2 / u - 1 with u = 1 - gamma (y: u = 1 + gamma). Through the pole the
   *  image is a line, given here as a circle of very large radius. */
  const circleInPlane = (proj, c) => {
    const s = proj === 'y' ? -1 : 1;
    const u = K.make(1 - s * c.cx, -s * c.cy);
    const d = u.re * u.re + u.im * u.im - c.rad * c.rad;
    const den = Math.abs(d) < 1e-9 ? 1e-9 : d;
    return { cx: 2 * u.re / den - 1, cy: -2 * u.im / den, rad: Math.abs(2 * (den === d ? c.rad : Math.sqrt(Math.max(0, c.rad * c.rad + d - den))) / den) };
  };

  /** Circle seen with two scales. A very large one is drawn as the polyline of
   *  the part near the view: renderers are not exact on huge radii. */
  const ellipseD = (view, p, rx, ry) => {
    if (Math.max(rx, ry) <= 1e5) return `M${num(p.x - rx)} ${num(p.y)}a${num(rx)} ${num(ry)} 0 1 0 ${num(2 * rx)} 0a${num(rx)} ${num(ry)} 0 1 0 ${num(-2 * rx)} 0`;
    const s = ry / rx;                 // back to the scale of x, where it is a circle
    const mid = Math.atan2((view.h / 2 - p.y) / s, view.w / 2 - p.x);
    const span = Math.min(Math.PI, 2 * (view.w + view.h / s) / rx);
    let d = '';
    for (let i = -128; i <= 128; i += 1) {
      const a = mid + span * i / 128;
      d += `${d ? 'L' : 'M'}${num(p.x + rx * Math.cos(a))} ${num(p.y + ry * Math.sin(a))}`;
    }
    return d;
  };

  const circleD = (view, c0) => {
    const c = view.proj ? circleInPlane(view.proj, c0) : c0;
    const p = view.proj ? { x: view.ox + c.cx * view.k, y: view.oy - c.cy * kyOf(view) } : toPx(view, K.make(c.cx, c.cy));
    const r = c.rad * view.k;
    const ry = c.rad * kyOf(view);
    if (ry !== r) return ellipseD(view, p, r, ry);
    if (view.proj && r > 1e5) {        // flat at this scale: the tangent nearest to the middle of the view
      const dx = view.w / 2 - p.x;
      const dy = view.h / 2 - p.y;
      const n = Math.hypot(dx, dy) || 1;
      const x = p.x + dx / n * r;
      const y = p.y + dy / n * r;
      const l = 2e4;
      return `M${num(x - dy / n * l)} ${num(y + dx / n * l)}L${num(x + dy / n * l)} ${num(y - dx / n * l)}`;
    }
    return `M${num(p.x - r)} ${num(p.y)}a${num(r)} ${num(r)} 0 1 0 ${num(2 * r)} 0a${num(r)} ${num(r)} 0 1 0 ${num(-2 * r)} 0`;
  };

  /** Part of the circle r = const between reactances xa < xb. */
  const rSeg = (view, r, xa, xb, sign) => {
    const c = rf.rCircle(r);
    if (xa === -Infinity && xb === Infinity) return circleD(view, { cx: sign * c.cx, cy: 0, rad: c.rad });
    const xm = Math.tan((Math.atan(xa) + Math.atan(xb)) / 2);
    const p0 = toPx(view, planePoint(r, xa, sign));
    const pm = toPx(view, planePoint(r, xm, sign));
    const p1 = toPx(view, planePoint(r, xb, sign));
    return `M${num(p0.x)} ${num(p0.y)}${arcTo(p0, pm, p1, c.rad * view.k, toPx(view, K.make(sign * c.cx, 0)))}`;
  };

  /** Part of the arc x = const between resistances ra < rb (rb may be Infinity). */
  const xSeg = (view, x, ra, rb, sign) => {
    const p0 = toPx(view, planePoint(ra, x, sign));
    const p1 = toPx(view, planePoint(rb, x, sign));
    if (x === 0) return `M${num(p0.x)} ${num(p0.y)}L${num(p1.x)} ${num(p1.y)}`;
    const c = rf.xArc(x);
    const rm = Math.tan((Math.atan(ra) + Math.atan(rb)) / 2);
    const pm = toPx(view, planePoint(rm, x, sign));
    return `M${num(p0.x)} ${num(p0.y)}${arcTo(p0, pm, p1, c.rad * view.k, toPx(view, K.make(sign * c.cx, sign * c.cy)))}`;
  };

  /** Constant-Q arc from gamma = -1 to +1 (upper = inductive half). */
  const qArcD = (view, q, upper) => {
    if (view.proj) {                   // |x| = q r (or |b| = q g): a ray from the origin
      const slope = q * kyOf(view) / view.k;
      const n = 2e4 / Math.hypot(1, slope);
      return `M${num(view.ox)} ${num(view.oy)}L${num(view.ox + n)} ${num(view.oy + (upper === (view.proj === 'z') ? -1 : 1) * slope * n)}`;
    }
    const c = rf.qArc(q, upper);
    const p0 = toPx(view, K.make(-1, 0));
    const pm = toPx(view, K.make(0, upper ? c.rad - 1 / q : 1 / q - c.rad));
    const p1 = toPx(view, K.make(1, 0));
    return `M${num(p0.x)} ${num(p0.y)}${arcTo(p0, pm, p1, c.rad * view.k, toPx(view, K.make(c.cx, c.cy)))}`;
  };

  /** Polyline through gamma points; non-finite or far-away points break it.
   *  The path stays light whatever the number of points: a point closer than
   *  POLY_STEP pixels to the last one drawn is skipped, and so is a segment
   *  whose two ends lie beyond the same edge of the view (it cannot be seen). */
  const POLY_STEP = 0.6;
  const POLY_PAD = 60;
  const polyD = (view, gammas) => {
    const w = view.w > 0 ? view.w : Infinity;
    const h = view.h > 0 ? view.h : Infinity;
    const side = (p) => (p.x < -POLY_PAD ? 1 : p.x > w + POLY_PAD ? 2 : 0) | (p.y < -POLY_PAD ? 4 : p.y > h + POLY_PAD ? 8 : 0);
    let d = '';
    let prev = null;        // previous valid point
    let prevSide = 0;
    let last = null;        // last point written, null while the pen is up
    let tail = null;        // last point skipped since `last`
    const lift = () => {
      if (last && tail) d += `L${num(tail.x)} ${num(tail.y)}`;
      last = null; tail = null;
    };
    let before = null;      // z + 1 (or y + 1) of the previous point
    for (const g of gammas) {
      if (!K.isFinite(g) || Math.abs(g.re) > 40 || Math.abs(g.im) > 40) { lift(); prev = null; continue; }
      const p = toPx(view, g);
      if (view.proj) {
        if (Math.abs(p.x) > 1e6 || Math.abs(p.y) > 1e6) { lift(); prev = null; continue; }
        const w = K.add(toPlane(view, g), ONE);
        // both ends far out and on opposite sides: the curve goes round through infinity
        if (prev && Math.min(K.abs(w), K.abs(before)) > 3 && w.re * before.re + w.im * before.im < 0) { lift(); prev = null; }
        before = w;
      }
      const s = side(p);
      if (prev) {
        if (prevSide & s) lift();
        else {
          if (!last) { d += `M${num(prev.x)} ${num(prev.y)}`; last = prev; }
          if (Math.abs(p.x - last.x) >= POLY_STEP || Math.abs(p.y - last.y) >= POLY_STEP) { d += `L${num(p.x)} ${num(p.y)}`; last = p; tail = null; } else tail = p;
        }
      }
      prev = p; prevSide = s;
    }
    lift();
    return d;
  };

  /** View of the z or y plane (or of gamma, proj = null) that shows the given
   *  gamma curves and points. Points far out, near an open circuit, are left
   *  out: the frame keeps to a few times the median distance. `equal`: one
   *  scale for both axes; otherwise each axis fills the view. */
  const fitPlane = (w, h, proj, gammas, margin = 38, equal = true) => {
    const at = gammas.filter((g) => g && K.isFinite(g)).map((g) => (proj ? project(proj, g) : g));
    const size = at.map((p) => K.abs(p)).sort((a, b) => a - b);
    const cap = Math.max(3, size.length ? 4 * size[Math.floor(size.length / 2)] : 0);
    const box = { x0: 0, x1: 1, y0: -0.5, y1: 0.5 };
    for (const p of at) {
      if (K.abs(p) > cap) continue;
      box.x0 = Math.min(box.x0, p.re); box.x1 = Math.max(box.x1, p.re);
      box.y0 = Math.min(box.y0, p.im); box.y1 = Math.max(box.y1, p.im);
    }
    const fx = Math.max(40, w - 2 * margin) / (box.x1 - box.x0);
    const fy = Math.max(40, h - 2 * margin) / (box.y1 - box.y0);
    const free = proj && !equal;
    const k = free ? fx : Math.min(fx, fy);
    const ky = free ? fy : k;
    const view = makeView(w, h, k, w / 2 - (box.x0 + box.x1) / 2 * k, h / 2 + (box.y0 + box.y1) / 2 * ky);
    return proj ? { ...view, proj, ...(free ? { ky } : {}) } : view;
  };

  /** Pixel point and direction at a fraction of the length of a gamma polyline. */
  const pointAlong = (view, gammas, fraction) => {
    let pts = gammas.filter((g) => K.isFinite(g)).map((g) => toPx(view, g));
    if (view.proj) pts = pts.filter((p) => p.x >= 0 && p.x <= view.w && p.y >= 0 && p.y <= view.h);
    let total = 0;
    for (let i = 1; i < pts.length; i += 1) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    if (!(total > 0)) return null;
    let run = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const step = Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
      if (step > 0 && run + step >= total * fraction) {
        const u = (total * fraction - run) / step;
        return {
          x: pts[i - 1].x + (pts[i].x - pts[i - 1].x) * u,
          y: pts[i - 1].y + (pts[i].y - pts[i - 1].y) * u,
          dx: (pts[i].x - pts[i - 1].x) / step,
          dy: (pts[i].y - pts[i - 1].y) / step,
          length: total,
        };
      }
      run += step;
    }
    return null;
  };

  /** Arrow head (closed triangle) at a pointAlong() result. */
  const arrowD = (at, size = 9) => {
    const bx = at.x - at.dx * size;
    const by = at.y - at.dy * size;
    const hx = -at.dy * size * 0.45;
    const hy = at.dx * size * 0.45;
    return `M${num(at.x)} ${num(at.y)}L${num(bx + hx)} ${num(by + hy)}L${num(bx - hx)} ${num(by - hy)}Z`;
  };

  const LABEL = { char: 6.6, up: 8, down: 6, line: 13, pad: 3 };
  /** Where the text next to the point p goes: { x, y, anchor, lines }, y being the baseline of the first line.
   *  First choice: a corner of the point that is free and inside the view. Else the text slides along the border,
   *  above or below the point. A text wider than the view is cut into lines at its " · ". The box taken is added
   *  to `boxes`, those of the labels and points already there. A point out of the view keeps its label next to it. */
  const labelAt = (view, boxes, p, text) => {
    const { char, up, down, line, pad } = LABEL;
    const widthOf = (s) => s.length * char + 4;
    const room = view.w - 2 * pad;
    const lines = [];
    for (const part of widthOf(text) > room ? text.split(' · ') : [text]) {
      const longer = lines.length ? `${lines[lines.length - 1]} · ${part}` : part;
      if (lines.length && widthOf(longer) <= room) lines[lines.length - 1] = longer;
      else lines.push(part);
    }
    const w = Math.max(...lines.map(widthOf));
    const extra = line * (lines.length - 1);
    const place = (x0, y, anchor = 'start') => ({ x: anchor === 'end' ? x0 + w : x0, y, anchor, lines, box: { x0, x1: x0 + w, y0: y - up, y1: y + down + extra } });
    const corners = [
      place(p.x + 8, p.y - 9 - extra), place(p.x + 8, p.y + 13),
      place(p.x - 8 - w, p.y - 9 - extra, 'end'), place(p.x - 8 - w, p.y + 13, 'end'),
    ];
    const free = ({ box: b }) => !boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
    const inside = ({ box: b }) => b.x0 >= pad && b.x1 <= view.w - pad && b.y0 >= pad && b.y1 <= view.h - pad;
    const seen = p.x >= 0 && p.x <= view.w && p.y >= 0 && p.y <= view.h;
    let pick;
    if (!seen) pick = corners.find(free);
    else {
      const x0 = Math.max(pad, Math.min(p.x + 8, view.w - pad - w));
      const slid = [0, 1, 2].flatMap((row) => [p.y - 15 - extra - row * (line + extra), p.y + 18 + row * (line + extra)].map((y) => place(x0, y, x0 < p.x + 8 ? 'end' : 'start')));
      const all = [...corners, ...slid].filter(inside);
      pick = all.find(free) || all[0];
    }
    if (pick) boxes.push(pick.box);
    const { x, y, anchor } = pick || corners[0];
    return { x, y, anchor, lines };
  };
