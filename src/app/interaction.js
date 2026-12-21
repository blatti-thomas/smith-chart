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
  /** Make data point k the load and open its editor. */
  const activateDataPoint = (k, at) => {
    const lost = k === state.project.dp ? '' : replacedLoadNote();
    if (k !== state.project.dp) change((p) => { net.activateDataPoint(p, k); });
    if (lost) say(lost.trim());
    edit(0, at);
  };
  const nearestSweep = (x, y) => {
    if (!model.sweep || measuredLoadHidden()) return -1;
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

  const pointCandidates = (x, y) => {
    const p = state.project;
    const groups = [
      ['node', state.nodePx, nodeName, 9],
      ['dp', state.dpPx, dpName, 9],
      ['mark', state.markPx, markName, 13],
      ['fixed', state.fixedMarkPx, (k) => p.markers[k].label || `M${k + 1}`, 9],
    ];
    return groups.flatMap(([kind, points, name, radius]) => (points || []).flatMap((q, index) => {
      const distance = q ? Math.hypot(q.x - x, q.y - y) : Infinity;
      return distance <= radius ? [{ kind, index, distance, name: name(index) }] : [];
    })).sort((a, b) => a.distance - b.distance);
  };
  const pickPoint = (point, ev) => {
    state.pointPick = point;
    if (point.kind === 'node') edit(point.index, ev);
    else if (point.kind === 'dp') openDataControls(point.index, ev.clientX, ev.clientY);
    else openMarkerControls(point.kind, point.index, ev.clientX, ev.clientY);
  };
  const samePoint = (a, b) => a && a.kind === b.kind && a.index === b.index;
  const placeOnCurve = (x, y, traces, maxDistance = Infinity) => {
    let best = null;
    let nearest = maxDistance;
    for (const trace of traces) {
      let previous = null;
      for (const m of trace.samples) {
        if (!K.isFinite(m.gamma) || !(m.f > 0)) { previous = null; continue; }
        const q = CR.toPx(state.view, m.gamma);
        const dx = previous ? q.x - previous.x : 0;
        const dy = previous ? q.y - previous.y : 0;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, ((x - previous.x) * dx + (y - previous.y) * dy) / len2)) : 0;
        const px = len2 ? previous.x + t * dx : q.x;
        const py = len2 ? previous.y + t * dy : q.y;
        const d = Math.hypot(px - x, py - y);
        if (d < nearest) {
          nearest = d;
          const f = !len2 ? m.f : trace.id === 'sweep' && state.project.sweep.scale === 'log'
            ? previous.f * (m.f / previous.f) ** t : previous.f + t * (m.f - previous.f);
          best = { f, trace };
        }
        previous = { ...q, f: m.f };
      }
    }
    return best;
  };
  const pointChoices = (points, ev, placement = null) => openPointMenu(ev.clientX, ev.clientY, () => {
    pointHeading(tr('Select a point'));
    for (const point of points) pointButton(point.name, () => {
      closePointMenu();
      pickPoint(point, ev);
    });
    if (placement) pointButton(tr('Add a marker'), () => {
      const k = addMark(placement.f, placement.trace);
      if (k >= 0) openMarkerControls('mark', k, ev.clientX, ev.clientY);
    });
  });

  let drag = null;
  svg.addEventListener('pointerdown', (ev) => {
    if (ev.button !== 0) return;
    const { x, y } = localXY(ev);
    const points = pointCandidates(x, y);
    const chosen = points.find((p) => samePoint(state.pointPick, p)) || (points.length === 1 ? points[0] : null);
    const node = chosen?.kind === 'node' ? chosen.index : -1;
    const p = state.project;
    let kind = node >= 0 ? dragKind(node) : chosen?.kind;
    const k = chosen?.index;
    const locked = kind === 'mark' ? markSettingsOf(p, k).locked
      : kind === 'fixed' ? p.markers[k].locked : kind === 'dp' ? p.dps[k].locked
        : node === 0 && p.dps[p.dp].locked;
    if (locked || (!chosen && points.length) || state.measureAngle || ev.shiftKey) kind = 'hold';
    drag = { x, y, ox: state.view.ox, oy: state.view.oy, moved: false, id: ev.pointerId, node, kind, chosen, points };
    try { svg.setPointerCapture(ev.pointerId); } catch (err) { /* pointer can still move within the chart */ }
    svg.focus({ preventScroll: true });
  });
  svg.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    const { x, y } = localXY(ev);
    const points = pointCandidates(x, y);
    pointChoices(points, ev, placeOnCurve(x, y, markerTraces(), 14) || { f: state.project.f0 });
  });
  const pointerMoved = perFrame((x, y) => {
    if (drag) {
      if (!drag.moved && Math.hypot(x - drag.x, y - drag.y) < 4) return;
      if (!drag.moved && drag.node >= 0 && drag.kind !== 'hold' && state.selected !== drag.node) { state.selected = drag.node; state.slider.center = null; }
      if (!drag.moved) freezePlots();
      drag.moved = true;
      const g = CR.toGamma(state.view, x, y);
      if (drag.kind === 'hold') return;
      if (drag.kind === 'mark') {
        const k = drag.chosen.index;
        const trace = traceForMark(state.project, k);
        const traces = trace ? [trace] : markSettingsOf(state.project, k).trace ? [] : markerTraces().filter((t) => !t.overlay);
        const place = placeOnCurve(x, y, traces);
        if (place && place.f !== state.project.fmarks[k]) change((p) => { setMark(p, k, place.f); }, `mark:${k}`);
      } else if (drag.kind === 'fixed' || drag.kind === 'dp') {
        const k = drag.chosen.index;
        const z = rf.gammaToZ(g, state.project.z0);
        if (K.isFinite(z)) change((p) => {
          if (drag.kind === 'fixed') p.markers[k].z = z;
          else Object.assign(p.dps[k], z);
        }, `${drag.kind}:${k}`);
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
    if (!drag.moved && state.measureAngle) {
      const g = CR.toGamma(state.view, x, y);
      if (K.abs(g) > 1e-12) state.anglePoints = state.anglePoints?.length === 1 ? [...state.anglePoints, g] : [g];
      drawCursor();
    } else if (!drag.moved && ev.shiftKey) {
      const place = placeOnCurve(x, y, markerTraces(), 14);
      if (place) addMark(place.f, place.trace);
    } else if (!drag.moved) {
      if (drag.points.length > 1 && !drag.chosen) pointChoices(drag.points, ev);
      else if (drag.chosen) pickPoint(drag.chosen, ev);
      else { state.pointPick = null; select(-1); }
    }
    history.key = null;
    try { svg.releasePointerCapture(drag.id); } catch (err) { /* was not captured */ }
    drag = null;
    unfreezePlots();

  });
  /* R, L or C pressed during a drag of an R-L-C point: that part moves from now on. */
  document.addEventListener('keydown', (ev) => {
    if (!drag || drag.kind !== 'tune' || ev.ctrlKey || ev.metaKey) return;
    const el = state.project.elements[drag.node - 1];
    const part = ev.key.toLowerCase();
    if (!el || el.kind !== 'RLC' || !net.rlcPartsOf(el).includes(part)) return;
    ev.preventDefault();
    setDragPart(part);
    if (drag.last) pointerMoved(drag.last.x, drag.last.y);
  });
  svg.addEventListener('pointercancel', () => { pointerMoved.flush(); drag = null; unfreezePlots(); });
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
  const curveFrequencyAt = (x, y) => placeOnCurve(x, y, markerTraces().filter((t) => !t.overlay), 9)?.f;
  /* Double-click: a new data point where the pointer is (zoom and pan included),
   * which becomes the load. Nothing outside the passive disc. Fit stays on "0".
   * A measured or R-L-C load is never replaced: a double-click on its curve moves
   * f0 to that frequency, which is where the match starts. */
  svg.addEventListener('dblclick', (ev) => {
    if (ev.shiftKey || state.measureAngle || !pointMenu.hidden) return;
    const { x, y } = localXY(ev);
    if (pointCandidates(x, y).length) return;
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
  $('btn-complex').addEventListener('click', () => {
    state.complex = !state.complex;
    $('btn-complex').setAttribute('aria-pressed', String(state.complex));
    $('btn-angle').hidden = !state.complex;
    if (!state.complex && state.measureAngle) $('btn-angle').click();
    drawAll();
  });
  $('btn-angle').addEventListener('click', () => {
    state.measureAngle = !state.measureAngle;
    state.anglePoints = [];
    $('btn-angle').setAttribute('aria-pressed', String(state.measureAngle));
    drawCursor();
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

