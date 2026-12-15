  /* --- Refresh ---------------------------------------------------------------------- */

  const drawAll = () => { drawGrid(); drawData(); drawCursor(); };
  const refresh = () => { recompute(); drawAll(); drawSchematic(); drawPanels(); drawEditor(); drawSide(); drawMarksBox(); drawCompareBox(); drawPlots(); showReadout(); scheduleLink(); };

  /* --- Chart interaction ------------------------------------------------------------------- */

  const localXY = (ev) => {
    const r = svg.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };
  const nearestNode = (x, y) => {
    let best = -1;
    let dBest = 9;
    state.nodePx.forEach((q, i) => {
      if (!q) return;
      const d = Math.hypot(q.x - x, q.y - y);
      if (d <= dBest) { dBest = d; best = i; }
    });
    return best;
  };
  /** Inactive data point drawn within 9 px of (x, y), or -1. */
  const nearestDataPoint = (x, y) => state.project.dps.findIndex((z, k) => {
    const g = rf.zToGamma(z, state.project.z0);
    if (k === state.project.dp || !K.isFinite(g)) return false;
    const q = CR.toPx(state.view, g);
    return Math.hypot(q.x - x, q.y - y) <= 9;
  });
  /** Make data point k the load and open its editor. */
  const activateDataPoint = (k, at) => {
    const lost = k === state.project.dp ? '' : replacedLoadNote();
    if (k !== state.project.dp) change((p) => { net.activateDataPoint(p, k); });
    if (lost) say(lost.trim());
    edit(0, at);
  };
  const nearestSweep = (x, y) => {
    if (!model.sweep) return -1;
    let best = -1;
    let dBest = 9;
    model.sweep.forEach((m, i) => {
      if (!K.isFinite(m.gamma)) return;
      const q = CR.toPx(state.view, m.gamma);
      const d = Math.hypot(q.x - x, q.y - y);
      if (d <= dBest) { dBest = d; best = i; }
    });
    return best;
  };
  /** What a press on node `node` drags: its element's value, the load, or nothing. */
  const dragKind = (node) => {
    const p = state.project;
    if (node === 0) return p.load.kind === 'z' ? 'load' : null;
    const el = node > 0 ? p.elements[node - 1] : null;
    if (el && !el.off && (net.primaryKey(el) || (el.kind === 'RLC' && net.rlcPartsOf(el).length))) return 'tune';
    return null;
  };

  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const { x, y } = localXY(ev);
    const node = nearestNode(x, y);
    drag = { x, y, ox: state.view.ox, oy: state.view.oy, moved: false, id: ev.pointerId, node, kind: node >= 0 ? dragKind(node) : null };
    // a marker within 14 px wins over the curve, and over a point it is closer than,
    // unless it is already selected (it then sits on the point at f0)
    let mark = -1;
    let dMark = 14;
    (state.markPx || []).forEach((q, k) => {
      const d = q ? Math.hypot(q.x - x, q.y - y) : Infinity;
      if (d > dMark) return;
      if (node >= 0 && (isMarkActive(state.project, k) || d >= Math.hypot(state.nodePx[node].x - x, state.nodePx[node].y - y))) return;
      dMark = d; mark = k;
    });
    if (mark >= 0) { drag.kind = 'mark'; drag.mark = mark; drag.element = markElement(); }
    try { svg.setPointerCapture(ev.pointerId); } catch (err) { /* no capture: the drag still works inside the chart */ }
    svg.focus({ preventScroll: true });
  });
  const pointerMoved = perFrame((x, y) => {
    if (drag) {
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
      if (!drag.moved && drag.kind && state.selected !== drag.node) { state.selected = drag.node; state.slider.center = null; }
      if (!drag.moved) freezePlots();
      drag.moved = true;
      const g = CR.toGamma(state.view, x, y);
      if (drag.kind === 'mark') {
        const i = drag.element;
        if (i < 0) { say(tr('Add an element to move this marker.'), true); return; }
        const el = state.project.elements[i];
        const part = el.kind === 'RLC' ? dragPart(el) : null;
        const f = state.project.fmarks[drag.mark];
        const value = net.tuneToward(state.project, i, g, f, part, true);
        drag.last = { x, y };
        state.markDrag = { element: i, mark: drag.mark, part };
        state.selected = i + 1;
        state.hover = { x, y, gamma: g, node: -1 };
        const key = part || net.primaryKey(el);
        if (value != null) change((p) => { p.elements[i][key] = magnet(key, value); }, `drag:${i}:${part}`);
      } else if (drag.kind === 'tune') {
        const i = drag.node - 1;
        const el = state.project.elements[i];
        const part = el.kind === 'RLC' ? dragPart(el) : null;
        const value = net.tuneToward(state.project, i, g, state.project.f0, part);
        drag.last = { x, y };
        state.hover = { x, y, gamma: g, node: drag.node };
        const key = part || net.primaryKey(el);
        if (value != null) change((p) => { p.elements[i][key] = magnet(key, value); }, `drag:${i}:${part}`);
      } else if (drag.kind === 'load') {
        const z = rf.gammaToZ(g, state.project.z0);
        state.hover = { x, y, gamma: g, node: 0 };
        if (K.isFinite(z)) change((p) => { p.load.z = { re: z.re, im: z.im }; }, 'drag:load');
      } else {
        state.view = { ...state.view, ox: drag.ox + x - drag.x, oy: drag.oy + y - drag.y };
        state.fitted = false;
        state.hover = null;
        drawAll();
      }
      return;
    }
    const node = nearestNode(x, y);
    state.hover = { x, y, gamma: CR.toGamma(state.view, x, y), node };
    state.sweepIdx = node < 0 ? nearestSweep(x, y) : -1;
    drawCursor(); drawPlotCursor(); showReadout();
  });
  svg.addEventListener('pointermove', (ev) => { const { x, y } = localXY(ev); pointerMoved(x, y); });
  svg.addEventListener('pointerup', (ev) => {
    pointerMoved.flush();
    if (!drag) return;
    const { x, y } = localXY(ev);
    if (!drag.moved && ev.shiftKey) {
      const f = curveFrequencyAt(x, y);
      if (Number.isFinite(f)) addMark(f);
    } else if (!drag.moved && drag.kind === 'mark') {
      selectMark(drag.mark);
      history.key = null;
    } else if (!drag.moved) {
      const node = nearestNode(x, y);
      const dp = node < 0 ? nearestDataPoint(x, y) : -1;
      if (dp >= 0) activateDataPoint(dp, ev);
      else if (node < 0 || (node === state.selected && !pop.hidden)) select(-1);
      else edit(node, ev);
    } else history.key = null;
    try { svg.releasePointerCapture(drag.id); } catch (err) { /* was not captured */ }
    drag = null;
    unfreezePlots();
    if (state.markDrag) { state.markDrag = null; drawData(); }
  });
  /* R, L or C pressed during a drag of an R-L-C point: that part moves from now on. */
  document.addEventListener('keydown', (ev) => {
    if (!drag || (drag.kind !== 'tune' && drag.kind !== 'mark') || ev.ctrlKey || ev.metaKey) return;
    const el = state.project.elements[drag.kind === 'mark' ? drag.element : drag.node - 1];
    const part = ev.key.toLowerCase();
    if (!el || el.kind !== 'RLC' || !net.rlcPartsOf(el).includes(part)) return;
    ev.preventDefault();
    setDragPart(part);
    if (drag.last) pointerMoved(drag.last.x, drag.last.y);
  });
  svg.addEventListener('pointercancel', () => { pointerMoved.flush(); drag = null; unfreezePlots(); if (state.markDrag) { state.markDrag = null; drawData(); } });
  svg.addEventListener('pointerleave', () => {
    pointerMoved.flush();
    if (drag) return;
    state.hover = null;
    state.sweepIdx = -1;
    drawCursor(); drawPlotCursor(); showReadout();
  });
  let wheelFactor = 1;                              // zoom steps gathered since the last frame
  const wheelZoom = perFrame((x, y) => { const f = wheelFactor; wheelFactor = 1; zoomAt(x, y, f); });
  svg.addEventListener('wheel', (ev) => {
    ev.preventDefault();
    const { x, y } = localXY(ev);
    wheelFactor *= Math.exp(-ev.deltaY * (ev.deltaMode === 1 ? 0.05 : 0.0016));
    wheelZoom(x, y);
  }, { passive: false });
  /** Frequency of the curve point nearest to (x, y) within 9 px: sweep, band
   *  traces or the whole measurement. NaN when no curve is that close. */
  const curveFrequencyAt = (x, y) => {
    let best = NaN;
    let dBest = 9;
    const traces = [model.sweep, model.context, ...(model.bands ? model.bands.traces : [])].filter(Boolean);
    for (const trace of traces) {
      for (const m of trace) {
        if (!K.isFinite(m.gamma)) continue;
        const q = CR.toPx(state.view, m.gamma);
        const d = Math.hypot(q.x - x, q.y - y);
        if (d <= dBest) { dBest = d; best = m.f; }
      }
    }
    return best;
  };
  /* Double-click: a new data point where the pointer is (zoom and pan included),
   * which becomes the load. Nothing outside the passive disc. Fit stays on "0".
   * A measured or R-L-C load is never replaced: a double-click on its curve moves
   * f0 to that frequency, which is where the match starts. */
  svg.addEventListener('dblclick', (ev) => {
    if (ev.shiftKey) return;           // Shift+click places markers
    const { x, y } = localXY(ev);
    if (state.project.load.kind !== 'z') {
      ev.preventDefault();
      const f = curveFrequencyAt(x, y);
      if (Number.isFinite(f)) {
        change((p) => { p.f0 = f; });
        say(tr('f0 = {0}: the match starts from this point of the curve.', eng.format(f, 'Hz', 6)));
      } else say(tr('Double-click on the curve to start the match at that frequency. To replace the {0} load, change its type in the load editor.', state.project.load.kind === 'rlc' ? 'R-L-C' : 'Z(f)'));
      return;
    }
    const z = net.dataPointAt(CR.toGamma(state.view, x, y), state.project.z0);
    if (!z) return;
    if (state.project.dps.length >= net.MAX_DPS) { say(tr('At most {0} data points.', net.MAX_DPS), true); return; }
    ev.preventDefault();
    const lost = replacedLoadNote();
    change((p) => { net.addDataPoint(p, z); });
    say(tr('{0} added: {1}.', nodeName(0), fmtZ(z)) + lost);
  });
  svg.addEventListener('keydown', (ev) => {
    const v = state.view;
    const pan = (dx, dy) => { state.view = { ...v, ox: v.ox + dx, oy: v.oy + dy }; state.fitted = false; drawAll(); };
    switch (ev.key) {
      case '+': case '=': zoomAt(v.w / 2, v.h / 2, 1.3); break;
      case '-': case '_': zoomAt(v.w / 2, v.h / 2, 1 / 1.3); break;
      case '0': fitView(); drawAll(); break;
      case 'ArrowLeft': pan(40, 0); break;
      case 'ArrowRight': pan(-40, 0); break;
      case 'ArrowUp': pan(0, 40); break;
      case 'ArrowDown': pan(0, -40); break;
      default: return;
    }
    ev.preventDefault();
  });
  $('btn-zin').addEventListener('click', () => zoomAt(state.view.w / 2, state.view.h / 2, 1.4));
  $('btn-zout').addEventListener('click', () => zoomAt(state.view.w / 2, state.view.h / 2, 1 / 1.4));
  $('btn-zfit').addEventListener('click', () => { fitView(); drawAll(); });

  new ResizeObserver(() => {
    const w = svg.clientWidth;
    const h = svg.clientHeight;
    if (!w || !h) return;
    if (state.fitted || !state.view) fitView();
    else state.view = { ...state.view, w, h, ox: state.view.ox + (w - state.view.w) / 2, oy: state.view.oy + (h - state.view.h) / 2 };
    drawAll();
    drawPlots();
  }).observe(svg);

