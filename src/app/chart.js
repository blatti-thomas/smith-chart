  /* --- Chart ---------------------------------------------------------------------------- */

  const svg = $('chart');
  const MARGIN = 38;
  const EXTENT = 2;        // |gamma| shown by the extended chart
  const reach = () => (prefs.extended ? EXTENT : 1);

  /* Plane drawn: 'smith' (gamma under the Z / Y grids), 'gamma' (the same with
   * a polar grid, magnitude and phase), 'z' or 'y' (R + jX, G + jB: the curves are projected). */
  const projOf = () => (state.plane === 'z' || state.plane === 'y' ? state.plane : null);
  /** Everything the z or y view has to show. */
  const shownGammas = () => {
    const p = state.project;
    const hidden = measuredLoadHidden(p);
    const of = (trace) => (trace || []).map((m) => m.gamma);
    return [
      ...model.nodes.filter((m, i) => i !== 0 || !(hidden || p.dps[p.dp].hidden)).map((m) => m.gamma),
      ...p.dps.filter((z, k) => k !== p.dp && !z.hidden).map((z) => rf.zToGamma(z, p.z0)),
      ...p.markers.map((mk) => rf.zToGamma(mk.z, p.z0)),
      ...(hidden ? [] : [...of(model.sweep), ...of(model.context)]),
      ...(model.overlays ? model.overlays.traces.flatMap(of) : []),
    ];
  };
  const fittedView = (w, h) => (projOf()
    ? CR.fitPlane(w, h, projOf(), shownGammas(), MARGIN, state.equalAxes)
    : CR.makeView(w, h, Math.max(40, (Math.min(w, h) - 2 * MARGIN) / 2 / reach())));
  const fitView = () => {
    state.view = fittedView(svg.clientWidth || 600, svg.clientHeight || 600);
    state.fitted = true;
  };
  const fitScale = () => fittedView(state.view.w, state.view.h).k;
  const setPlane = (plane) => {
    state.plane = plane;
    showPlane();
    state.hover = null;
    fitView();
    drawAll();
  };
  const showPlane = () => {
    for (const b of $('seg-plane').children) b.setAttribute('aria-pressed', String(b.dataset.plane === state.plane));
    $('btn-equal').hidden = !projOf();         // Smith and gamma keep one scale: their circles stay circles
    $('btn-equal').setAttribute('aria-pressed', String(state.equalAxes));
  };
  const setEqualAxes = (on) => {
    state.equalAxes = on;
    showPlane();
    if (projOf()) { fitView(); drawAll(); }
  };
  /** View v at the scale k, the point (x, y) of the window staying in place. */
  const scaledView = (v, k, x, y) => {
    const f = k / v.k;
    return { ...v, k, ...(v.ky ? { ky: v.ky * f } : {}), ox: x - (x - v.ox) * f, oy: y - (y - v.oy) * f };
  };

  /** Wrap fn so that it runs at most once per displayed frame, with the latest
   *  arguments. A burst of wheel or pointer events (a mouse may send a thousand
   *  per second) then costs one redraw. `flush` runs a pending call at once. */
  const perFrame = (fn) => {
    let args = null;
    let handle = 0;
    const run = () => { handle = 0; const a = args; args = null; if (a) fn(...a); };
    const call = (...a) => {
      args = a;
      if (document.hidden) { run(); return; }       // no frame is displayed: do not wait for one
      if (!handle) handle = requestAnimationFrame(run);
    };
    call.flush = () => { if (handle) { cancelAnimationFrame(handle); run(); } };
    return call;
  };

  const zoomAt = (x, y, factor) => {
    const v = state.view;
    const k = Math.min(fitScale() * 600, Math.max(fitScale() * 0.3, v.k * factor));
    state.view = scaledView(v, k, x, y);
    state.fitted = false;
    drawAll();
  };

  const drawGrid = () => {
    const v = state.view;
    if (state.plane === 'gamma') {
      const g = CR.polarGrid(v, reach());
      $('l-grid-z').innerHTML = `<path class="p-axis" fill="none" d="${g.d}"/>`;
      $('l-grid-y').innerHTML = '';
      $('l-labels').innerHTML = g.labels.map((l) => `<text class="gl" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${l.anchor || 'middle'}" dominant-baseline="central">${esc(l.text.replace('-', '−'))}</text>`).join('');
      $('l-rim').innerHTML = `<path class="rim" d="${CR.circleD(v, { cx: 0, cy: 0, rad: 1 })}"/>`;
      return;
    }
    if (projOf()) {
      const abs = state.units === 'abs';
      const z0 = state.project.z0;
      // what one unit of the plane is worth on the axes
      const unit = state.plane === 'z' && abs ? z0 : state.plane === 'y' && abs ? 1000 / z0 : 1;
      const [reName, imName] = { z: abs ? ['R (Ω)', 'X (Ω)'] : ['r', 'x'], y: abs ? ['G (mS)', 'B (mS)'] : ['g', 'b'] }[state.plane];
      const step = unit / v.k;
      const stepY = unit / CR.kyOf(v);
      const xValues = CR.ticks(-v.ox * step, (v.w - v.ox) * step, Math.max(3, Math.floor(v.w / 70)));
      const yValues = CR.ticks((v.oy - v.h) * stepY, v.oy * stepY, Math.max(3, Math.floor(v.h / 55)));
      const labelY = Math.max(24, Math.min(v.h - 8, v.oy + 13));
      const labelX = Math.max(22, Math.min(v.w - 22, v.ox - 18));
      $('l-grid-z').innerHTML = xValues.map((x) => {
        const at = v.ox + x / step;
        return `<line class="p-grid" x1="${at}" x2="${at}" y2="${v.h}"/><text class="gl" x="${at}" y="${labelY}" text-anchor="middle">${sig(x)}</text>`;
      }).join('');
      $('l-grid-y').innerHTML = yValues.filter((y) => y !== 0).map((y) => {
        const at = v.oy - y / stepY;
        return `<line class="p-grid" y1="${at}" y2="${at}" x2="${v.w}"/><text class="gl" x="${labelX}" y="${at}" text-anchor="middle">${sig(y)}</text>`;
      }).join('');
      $('l-labels').innerHTML = '';
      const ref = CR.toPx(v, K.make(0, 0));        // the reference impedance, gamma = 0
      const match = `<path class="p-axis" fill="none" d="M${ref.x - 6} ${ref.y}h12M${ref.x} ${ref.y - 6}v12"/><text class="gl" x="${ref.x + 5}" y="${ref.y - 6}">${state.plane === 'z' ? 'Z0' : 'Y0'}</text>`;
      $('l-rim').innerHTML = `<line class="p-axis" x1="${v.ox}" x2="${v.ox}" y2="${v.h}"/><line class="p-axis" y1="${v.oy}" y2="${v.oy}" x2="${v.w}"/>${match}<text class="gl" x="${v.w - 8}" y="${labelY > 40 ? labelY - 19 : labelY + 14}" text-anchor="end">${reName}</text><text class="gl" x="${Math.min(v.w - 50, Math.max(6, v.ox + 6))}" y="12">${imName}</text>`;
      return;
    }
    const placed = [];
    const opts = { units: state.units, z0: state.project.z0, placed };
    const plane = (sign, cls) => {
      const g = CR.grid(v, sign, opts);
      const paths = ['min', 'med', 'maj'].map((w) => (g.d[w] ? `<path class="${cls} ${w}" d="${g.d[w]}"/>` : '')).join('');
      const labels = g.labels.map((l) => `<text class="gl gl-${sign > 0 ? 'z' : 'y'}" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="${l.anchor}" dominant-baseline="central">${esc(l.text)}</text>`).join('');
      return { paths, labels };
    };
    const z = state.mode !== 'y' ? plane(1, 'gz') : { paths: '', labels: '' };
    const y = state.mode !== 'z' ? plane(-1, 'gy') : { paths: '', labels: '' };
    let outer = '';
    if (prefs.extended) {
      // region of negative resistance, outside the unit disc
      for (const [sign, target, cls] of [[1, z, 'gz'], [-1, y, 'gy']]) {
        if (state.mode === (sign > 0 ? 'y' : 'z')) continue;
        const g = CR.outerGrid(v, sign, { units: state.units, z0: state.project.z0, limit: EXTENT });
        target.paths += `<path class="${cls} med" d="${g.d}"/>`;
        target.labels += g.labels.map((l) => `<text class="gl gl-${sign > 0 ? 'z' : 'y'}" x="${l.x.toFixed(1)}" y="${l.y.toFixed(1)}" text-anchor="middle" dominant-baseline="central">${esc(l.text)}</text>`).join('');
      }
      const l0 = CR.toPx(v, K.make(-EXTENT, 0));
      const l1 = CR.toPx(v, K.make(EXTENT, 0));
      outer = `<line class="axis" x1="${l0.x}" y1="${l0.y}" x2="${l1.x}" y2="${l1.y}"/><path class="axis" fill="none" d="${CR.circleD(v, { cx: 0, cy: 0, rad: EXTENT })}"/>`;
    }
    $('l-grid-z').innerHTML = z.paths;
    $('l-grid-y').innerHTML = y.paths;
    $('l-labels').innerHTML = z.labels + y.labels;
    const a = CR.toPx(v, K.make(-1, 0));
    const b = CR.toPx(v, K.make(1, 0));
    $('l-rim').innerHTML = `${outer}<line class="axis" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}"/><path class="rim" d="${CR.circleD(v, { cx: 0, cy: 0, rad: 1 })}"/>`;
  };

  // |Γ| circles are stored as a magnitude and entered, shown and preset in dB (20·log10|Γ|)
  const gammaDb = (g) => 20 * Math.log10(g);
  const dbGamma = (db) => 10 ** (db / 20);
  const RING_PRESETS = { vswr: [1.2, 1.5, 2, 3, 5, 10], gamma: [-20, -15, -10, -6, -3], q: [0.2, 0.5, 1, 2, 5, 10] };
  /* Which labels are drawn on the chart: load, transformed points, circles. A
   * display choice, like the Z / Y mode: it is not stored in the project. */
  state.labels = prefs.labels;
  const ringText = (svg) => (state.labels.rings ? svg : svg.replace(/<text class="ring-label"[^>]*>[^<]*<\/text>/g, ''));

  /** Label next to a point, in the first corner that is free. */
  const placeLabel = (boxes, p, text, cls) => {
    const w = text.length * 6.6 + 4;
    const corners = [[8, -9, 'start'], [8, 13, 'start'], [-8, -9, 'end'], [-8, 13, 'end']];
    let pick = corners[0];
    let box = null;
    for (const c of corners) {
      const x0 = c[2] === 'start' ? p.x + c[0] : p.x + c[0] - w;
      const b = { x0, x1: x0 + w, y0: p.y + c[1] - 8, y1: p.y + c[1] + 6 };
      if (!boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0)) { pick = c; box = b; break; }
    }
    if (box) boxes.push(box);
    return `<text class="pt-label ${cls}" x="${(p.x + pick[0]).toFixed(1)}" y="${(p.y + pick[1]).toFixed(1)}" text-anchor="${pick[2]}">${esc(text)}</text>`;
  };

  const LOCK_PATH = '<path d="M5 7V5a3 3 0 0 1 6 0v2M8 10v2"/><rect x="3.5" y="7" width="9" height="7" rx="1.5"/>';
  const ICON_LOCK = `<svg viewBox="0 0 16 16" class="lock-icon" aria-hidden="true">${LOCK_PATH}</svg>`;
  const chartLock = (q) => `<g class="lock-icon" transform="translate(${q.x + 8} ${q.y + 3}) scale(.75)">${LOCK_PATH}</g>`;
  const markDiamond = (q, active, radius = 8) =>
    `<path class="fmark${active ? ' active' : ''}" d="M${q.x.toFixed(1)} ${(q.y - radius).toFixed(1)}l${radius} ${radius}-${radius} ${radius}-${radius}-${radius}z"/>`;

  const drawData = () => {
    const v = state.view;
    const p = state.project;

    let rings = '';
    for (const s of p.circles.vswr) {
      const c = rf.vswrCircle(s);
      const top = CR.toPx(v, K.make(0, c.rad));
      rings += `<path class="ring" d="${CR.circleD(v, c)}"/><text class="ring-label" x="${top.x.toFixed(1)}" y="${(top.y - 5).toFixed(1)}" text-anchor="middle">${esc(ringName('vswr', s, `VSWR ${sig(s)}`))}</text>`;
    }
    for (const g of p.circles.gamma) {
      const c = rf.gammaCircle(g);
      const bottom = CR.toPx(v, K.make(0, -c.rad));
      rings += `<path class="ring" d="${CR.circleD(v, c)}"/><text class="ring-label" x="${bottom.x.toFixed(1)}" y="${(bottom.y + 13).toFixed(1)}" text-anchor="middle">${esc(ringName('gamma', g, `|Γ| ${sig(gammaDb(g))} dB`))}</text>`;
    }
    for (const q of p.circles.q) {
      for (const upper of [true, false]) {
        const c = rf.qArc(q, upper);
        const apex = CR.toPx(v, K.make(0, upper ? c.rad - 1 / q : 1 / q - c.rad));
        rings += `<path class="ring" d="${CR.qArcD(v, q, upper)}"/><text class="ring-label" x="${apex.x.toFixed(1)}" y="${(apex.y + (upper ? -5 : 13)).toFixed(1)}" text-anchor="middle">${esc(ringName('q', q, `Q ${sig(q)}`))}</text>`;
      }
    }
    $('l-rings').innerHTML = ringText(rings);

    let sweep = '';
    if (state.tolerance) {          // the runs of the tolerance tool: a faint cloud around the nominal response
      const runs = state.tolerance.runs;
      const step = Math.max(1, Math.ceil((runs.length - 1) / 60));
      for (let r = 1; r < runs.length; r += step) sweep += `<path class="tol-run" d="${CR.polyD(v, runs[r].map((m) => m.gamma))}"/>`;
    }
    if (!measuredLoadHidden(p) && model.context) sweep += `<path class="sweep thin" d="${CR.polyD(v, model.context.map((m) => m.gamma))}"/>`;
    if (!measuredLoadHidden(p) && model.sweep) {
      const gammas = model.sweep.map((m) => m.gamma);
      // once a band is set, what lies outside the bands is drawn at minimal width
      sweep += `<path class="sweep${model.bands ? ' thin' : ''}" d="${CR.polyD(v, gammas)}"/>`;
      const at = CR.pointAlong(v, gammas, 0.8);
      if (at && at.length > 30) {
        sweep += `<path class="sweep-head" d="${CR.arrowD(at, 11)}"/><text class="ring-label" x="${(at.x + 10).toFixed(1)}" y="${(at.y - 8).toFixed(1)}">${tr('f increasing')}</text>`;
      }
    }
    if (!measuredLoadHidden(p) && model.bands) {
      model.bands.traces.forEach((trace, k) => {
        const gammas = trace.map((m) => m.gamma);
        const { color, width = 1, dash } = activeBands(state.project)[k];
        const style = [color && `stroke:${color}`, width !== 1 && `stroke-width:calc(${6 * width}px * var(--w-sweep, 1))`,
          dash === 'dashed' && `stroke-dasharray:${12 * width} ${9 * width};stroke-linecap:butt`, dash === 'dotted' && `stroke-dasharray:0.1 ${10 * width}`].filter(Boolean).join(';');
        sweep += `<path class="band"${style ? ` style="${style}"` : ''} d="${CR.polyD(v, gammas)}"/>`;
        const mid = CR.toPx(v, gammas[Math.floor(gammas.length / 2)]);
        if (mid && Number.isFinite(mid.x)) sweep += `<text class="band-label" x="${(mid.x + 8).toFixed(1)}" y="${(mid.y - 6).toFixed(1)}">${esc(bandName(k))}</text>`;
      });
    }
    if (model.overlays) {
      model.overlays.traces.forEach((trace, k) => {
        if (!trace) return;
        const o = p.overlays[k];
        const gammas = trace.map((m) => m.gamma);
        sweep += `<path class="overlay" style="${overlayStroke(o)}" d="${CR.polyD(v, gammas)}"/>`;
        if (o.style && o.style.markers) {
          const step = Math.max(1, Math.ceil(gammas.length / 60));
          gammas.forEach((g, n) => { const m = n % step === 0 ? CR.toPx(v, g) : null; if (m && Number.isFinite(m.x)) sweep += `<circle class="overlay-dot" style="fill:${o.color}" cx="${m.x.toFixed(1)}" cy="${m.y.toFixed(1)}" r="2.2"/>`; });
        }
        const end = gammas.length ? CR.toPx(v, gammas[gammas.length - 1]) : null;
        if (end && Number.isFinite(end.x)) sweep += `<text class="band-label" style="fill:${o.color}" x="${(end.x + 6).toFixed(1)}" y="${(end.y - 6).toFixed(1)}">${esc(overlayName(k))}</text>`;
        // the point of the trace at f0, to set against the load
        const at = net.traceAt(o.points, p.f0, p.z0);
        const q = at && K.isFinite(at.gamma) ? CR.toPx(v, at.gamma) : null;
        if (q) sweep += `<circle class="overlay-f0" style="stroke:${o.color}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="4"/>`;
      });
    }
    $('l-sweep').innerHTML = sweep;

    let traj = '';
    model.paths.forEach((path, i) => {
      if (p.elements[i].off) return;
      const gammas = path.map((s) => s.gamma);
      const sel = state.selected === i + 1 ? ' sel' : '';
      traj += `<path class="traj${sel}" d="${CR.polyD(v, gammas)}"/>`;
      const at = CR.pointAlong(v, gammas, 0.55);
      if (at && at.length > 26) traj += `<path class="traj-head" d="${CR.arrowD(at)}"/>`;
    });
    // selected R-L-C element: the curve its point follows when the chosen part is dragged
    const rlc = state.selected > 0 ? p.elements[state.selected - 1] : null;
    if (rlc && rlc.kind === 'RLC' && !rlc.off && net.rlcPartsOf(rlc).length) {
      traj += `<path class="traj preview" d="${CR.polyD(v, net.partLocus(p, state.selected - 1, dragPart(rlc)))}"/>`;
    }
    $('l-traj').innerHTML = traj;

    let pts = '';
    const boxes = [];
    const reserve = (q) => boxes.push({ x0: q.x - 6, x1: q.x + 6, y0: q.y - 6, y1: q.y + 6 });
    const nodePx = model.nodes.map((m, i) => (K.isFinite(m.gamma) && (i !== 0 || (!p.dps[p.dp].hidden && !measuredLoadHidden(p))) ? CR.toPx(v, m.gamma) : null));
    nodePx.forEach((q) => q && reserve(q));
    const markerPx = p.markers.map((mk) => {
      const g = rf.zToGamma(mk.z, p.z0);
      return K.isFinite(g) ? CR.toPx(v, g) : null;
    });
    markerPx.forEach((q) => q && reserve(q));
    state.fixedMarkPx = markerPx;
    p.markers.forEach((mk, i) => {
      const q = markerPx[i];
      if (!q) return;
      if (mk.locked) pts += chartLock(q);
      pts += `<circle class="pt-mark" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="4"/>${placeLabel(boxes, q, mk.label || `M${i + 1}`, 'dim')}`;
    });
    // data points other than the active one: hollow squares in ink, labelled DPk
    const dpPx = p.dps.map((z, k) => {
      if (k === p.dp || z.hidden) return null;
      const g = rf.zToGamma(z, p.z0);
      return K.isFinite(g) ? CR.toPx(v, g) : null;
    });
    state.dpPx = dpPx;
    dpPx.forEach((q) => q && reserve(q));
    dpPx.forEach((q, k) => {
      if (!q) return;
      pts += `<rect class="pt-mark"${p.dps[k].color ? ` style="stroke:${p.dps[k].color}"` : ''} x="${(q.x - 4).toFixed(1)}" y="${(q.y - 4).toFixed(1)}" width="8" height="8"/>`;
      if (p.dps[k].locked) pts += chartLock(q);
      if (state.labels.dp) pts += placeLabel(boxes, q, dpName(k), 'dim');
    });
    model.nodes.forEach((m, i) => {
      const q = nodePx[i];
      if (!q) return;
      const cls = `pt${m.active ? ' active' : ''}${state.selected === i ? ' sel' : ''}`;
      pts += i === 0
        ? `<rect class="${cls}"${p.dps[p.dp].color ? ` style="stroke:${p.dps[p.dp].color};fill:${p.dps[p.dp].color}"` : ''} x="${(q.x - 4.5).toFixed(1)}" y="${(q.y - 4.5).toFixed(1)}" width="9" height="9"/>`
        : `<circle class="${cls}" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="4.5"/>`;
      if (i === 0 && p.dps[p.dp].locked) pts += chartLock(q);
      if (i === 0 ? state.labels.dp : state.labels.tp) pts += placeLabel(boxes, q, state.course ? courseLabel(i) : nodeName(i), '');
    });
    state.markPx = marksOf(p).map((_, k) => {
      const m = markerMetrics(p, k);
      return m && K.isFinite(m.gamma) ? CR.toPx(v, m.gamma) : null;
    });
    state.markPx.forEach((q, k) => {
      if (!q) return;
      if (markSettingsOf(p, k).locked) pts += chartLock(q);
      pts += `${markDiamond(q, isMarkActive(p, k))}${placeLabel(boxes, q, `${markName(k)} · ${markText(p.fmarks[k])} · ${markPlaneValues(markerMetrics(p, k))}`, '')}`;
    });
    $('l-points').innerHTML = pts;
    state.nodePx = nodePx;
    drawCourse();
    drawAmpLayer();
    drawPreview();
  };

  const drawCursor = () => {
    const h = state.hover;
    const v = state.view;
    const coords = $('chart-coords');
    const angle = (g) => K.arg(g) * 180 / Math.PI;
    const g = h?.gamma;
    const z = g ? rf.gammaToZ(g, state.project.z0) : null;
    const y = g ? rf.gammaToY(g, state.project.z0) : null;
    const only = state.plane === 'smith' ? state.mode : state.plane;      // the coordinates of the plane in use
    const hide = only === 'y' ? 'z' : only === 'z' ? 'y' : '';
    const grid = !z || only === 'gamma' ? '' : [
      hide === 'z' ? '' : state.units === 'abs' ? `Z ${fmtZ(z)}` : `z ${fmtCx(K.scale(z, 1 / state.project.z0))}`,
      hide === 'y' ? '' : state.units === 'abs' ? `Y ${fmtY(y)}` : `y ${fmtCx(K.scale(y, state.project.z0))}`,
    ].filter(Boolean).join(' · ');
    coords.hidden = !g;
    const polar = g ? `∠ ${K.abs(g) ? sig(angle(g), 5) + '°' : '–'}` : '';
    // the coordinates of the axes come first
    coords.textContent = !g ? '' : projOf() ? `${grid} · Γ ${sig(K.abs(g))} ${polar}` : state.plane === 'gamma' ? `Γ ${fmtCx(g)} ${polar} · |Γ| ${sig(K.abs(g))}` : `Γ ${fmtCx(g)} · ${polar}${grid && ' · ' + grid}`;
    let out = '';
    if (state.sweepIdx >= 0 && model.sweep && !measuredLoadHidden()) {
      const g = model.sweep[state.sweepIdx].gamma;
      if (K.isFinite(g)) {
        const q = CR.toPx(v, g);
        out += `<circle class="sweep-dot" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="5"/>`;
      }
    }
    if (h) {
      const q = h.node >= 0 && state.nodePx[h.node] ? state.nodePx[h.node] : { x: h.x, y: h.y };
      out += `<line class="cross" x1="0" y1="${q.y.toFixed(1)}" x2="${v.w}" y2="${q.y.toFixed(1)}"/><line class="cross" x1="${q.x.toFixed(1)}" y1="0" x2="${q.x.toFixed(1)}" y2="${v.h}"/><circle class="cross-dot" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="${h.node >= 0 ? 8 : 3}"/>`;
    }
    $('l-cursor').innerHTML = cursorLayer() + out;
  };

