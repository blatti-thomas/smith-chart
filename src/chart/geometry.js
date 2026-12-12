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
 * ========================================================================== */
const SmithChart = (() => {
  'use strict';
  const { cx: K, rf, eng } = SmithCore;

  const num = (v) => String(Math.round(v * 100) / 100);
  const makeView = (w, h, k, ox = w / 2, oy = h / 2) => ({ w, h, k, ox, oy });
  const toPx = (view, g) => ({ x: view.ox + g.re * view.k, y: view.oy - g.im * view.k });
  const toGamma = (view, x, y) => K.make((x - view.ox) / view.k, (view.oy - y) / view.k);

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

  const circleD = (view, c) => {
    const p = toPx(view, K.make(c.cx, c.cy));
    const r = c.rad * view.k;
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
    for (const g of gammas) {
      if (!K.isFinite(g) || Math.abs(g.re) > 40 || Math.abs(g.im) > 40) { lift(); prev = null; continue; }
      const p = toPx(view, g);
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

  /** Pixel point and direction at a fraction of the length of a gamma polyline. */
  const pointAlong = (view, gammas, fraction) => {
    const pts = gammas.filter((g) => K.isFinite(g)).map((g) => toPx(view, g));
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

