  /* --- Frequency plots ---------------------------------------------------------------------- */

  /* Three plot slots; each shows one format, picked in its menu (a preference). */
  const PLOTS = [{ id: 'plot-s11' }, { id: 'plot-vswr' }, { id: 'plot-phase' }];
  const finiteOr = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
  const zPart = (part) => (m) => (m.z && Number.isFinite(m.z.re) && Number.isFinite(m.z.im) ? part(m.z) : NaN);
  // menu and title are getters, so that they follow the language
  const FORMATS = {
    logmag: { get menu() { return tr('Log Mag (dB)'); }, title: '|S11| (dB)', range: 'db', value: (m) => (m.mag === 0 ? -80 : Math.max(-80, -m.rl)), text: (v) => `${sig(v)} dB` },
    linmag: { menu: 'Lin Mag |Γ|', title: '|Γ|', range: 'lin', value: (m) => finiteOr(m.mag), text: (v) => sig(v) },
    phase: { get menu() { return tr('Phase (°)'); }, get title() { return tr('Phase of Γ (°)'); }, range: 'phase', value: (m) => (m.ang == null ? NaN : m.ang), text: (v) => `${sig(v)}°` },
    vswr: { menu: 'VSWR', title: 'VSWR', range: 'vswr', value: (m) => (m.vswr == null ? NaN : m.vswr), text: (v) => sig(v) },
    rl: { get menu() { return tr('RL (dB)'); }, get title() { return tr('Return loss (dB)'); }, range: 'rl', value: (m) => (m.mag === 0 ? 80 : Math.min(80, m.rl)), text: (v) => `${sig(v)} dB` },
    ml: { get menu() { return tr('Mismatch (dB)'); }, get title() { return tr('Mismatch loss (dB)'); }, range: 'auto0', value: (m) => finiteOr(m.ml), text: (v) => `${sig(v)} dB` },
    zre: { menu: 'Re Zin (Ω)', title: 'Re(Zin) (Ω)', range: 'auto', value: zPart((z) => z.re), text: (v) => `${sig(v)} Ω` },
    zim: { menu: 'Im Zin (Ω)', title: 'Im(Zin) (Ω)', range: 'auto', value: zPart((z) => z.im), text: (v) => `${sig(v)} Ω` },
    zmag: { menu: '|Zin| (Ω)', title: '|Zin| (Ω)', range: 'auto0', value: zPart((z) => Math.hypot(z.re, z.im)), text: (v) => `${sig(v)} Ω` },
    gd: { get menu() { return tr('Group delay (ns)'); }, get title() { return tr('Group delay of Γ (ns)'); }, range: 'auto', series: (sw) => net.groupDelay(sw.map((m) => m.f), sw.map((m) => m.gamma)).map((t) => t * 1e9), text: (v) => `${sig(v)} ns` },
    // the math traces, drawn like comparison traces: no curve of the network itself
    math: { get menu() { return tr('Math'); }, get title() { return tr('Math'); }, range: 'auto', math: true, series: (sw) => sw.map(() => NaN), text: (v) => sig(v) },
  };
  const formatOf = (n) => FORMATS[prefs.plots[n]] || FORMATS[io.PLOT_FORMATS[0]];
  /** Menus and accessible names of the plots, in the current language. */
  const labelPlots = () => PLOTS.forEach((pl, n) => {
    const sel = $(`fmt-${n}`);
    sel.innerHTML = io.PLOT_FORMATS.map((k) => `<option value="${k}">${esc(FORMATS[k].menu)}</option>`).join('');
    sel.value = prefs.plots[n];
    sel.setAttribute('aria-label', tr('Format of plot {0}', n + 1));
    $(pl.id).setAttribute('aria-label', tr('{0} versus frequency', formatOf(n).title));
    const fit = document.querySelector(`[data-fit-plot="${n}"]`);
    fit.title = tr('Fit view');
  });
  PLOTS.forEach((pl, n) => {
    const sel = $(`fmt-${n}`);
    sel.addEventListener('change', () => { prefs.plots[n] = sel.value; plotVertical[n] = null; savePrefs(); drawPlots(); drawMeasureBox(); });
  });

  /* Vertical range of a plot: fixed for the classic formats; for the others,
   * from the 2nd to the 98th percentile, so that a spike at a resonance does
   * not flatten the rest of the curve. */
  const plotRange = (kind, finite) => {
    if (kind === 'db') { const hi = Math.max(0, Math.ceil(Math.max(0, ...finite) / 10) * 10); const lo = Math.min(-10, Math.floor(Math.min(0, ...finite) / 10) * 10); return { lo, hi, yt: CR.ticks(lo, hi, 4) }; }
    if (kind === 'rl') { const hi = Math.max(10, Math.ceil(Math.max(0, ...finite) / 10) * 10); const lo = Math.min(0, Math.floor(Math.min(0, ...finite) / 10) * 10); return { lo, hi, yt: CR.ticks(lo, hi, 4) }; }
    if (kind === 'vswr') { const hi = Math.min(10, Math.max(2, Math.ceil(Math.max(1, ...finite)))); return { lo: 1, hi, yt: CR.ticks(1, hi, 4) }; }
    if (kind === 'phase') return { lo: -180, hi: 180, yt: [-180, -90, 0, 90, 180] };
    if (kind === 'lin') { const top = Math.max(1, ...finite); const hi = top > 1 ? Math.ceil(top * 2) / 2 : 1; return { lo: 0, hi, yt: CR.ticks(0, hi, 4) }; }
    const sorted = [...finite].sort((a, b) => a - b);
    let lo = sorted.length ? sorted[Math.floor((sorted.length - 1) * 0.02)] : 0;
    let hi = sorted.length ? sorted[Math.ceil((sorted.length - 1) * 0.98)] : 1;
    if (kind === 'auto0') lo = Math.min(0, lo);
    if (!(hi - lo > 1e-9 * Math.max(1, Math.abs(hi)))) { const d = Math.max(1, Math.abs(hi) * 0.1); lo -= d; hi += d; }
    const pad = (hi - lo) * 0.05;
    lo = kind === 'auto0' && lo >= 0 ? lo : lo - pad;
    hi += pad;
    const t = CR.ticks(lo, hi, 4);
    const step = t.length > 1 ? t[1] - t[0] : (hi - lo) / 4;
    lo = Math.floor(lo / step + 1e-9) * step;
    hi = Math.ceil(hi / step - 1e-9) * step;
    return { lo, hi, yt: CR.ticks(lo, hi, 4) };
  };
  let plotGeo = [];
  let plotZoom = null;
  const plotVertical = [];
  let plotFocus = -1;
  const plotPanels = PLOTS.map(({ id }) => $(id).parentElement);
  const frequencyAxis = (f, log) => log ? Math.log(f) : f;
  const frequencyAt = (u, log) => log ? Math.exp(u) : u;
  const resetPlotZoom = () => { plotZoom = null; plotVertical.length = 0; drawPlots(); };
  const setPlotFocus = (n) => {
    plotFocus = n;
    if (n >= 0) {
      activeDock.center = 'chart';
      compactPanel = null;
    }
    plotPanels.forEach((panel, i) => {
      $('plots').insertBefore(panel, $('plots-empty'));
      const b = panel.querySelector('[data-focus-plot]');
      b.firstElementChild.textContent = i === n ? '⤡' : '⤢';
      b.setAttribute('aria-label', i === n ? tr('Restore plot') : tr('Enlarge plot'));
      b.title = b.getAttribute('aria-label');
    });
    if (n >= 0) $('focused-plot').append(plotPanels[n]);
    $('focused-plot').hidden = n < 0;
    $('chart-box').hidden = n >= 0;
    document.body.classList.toggle('plot-focused', n >= 0);
    updateWorkspace();
    drawPlots();
  };
  plotPanels.forEach((panel, i) => {
    panel.querySelector('[data-focus-plot]').addEventListener('click', () => setPlotFocus(plotFocus === i ? -1 : i));
    panel.querySelector('[data-fit-plot]').addEventListener('click', resetPlotZoom);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && plotFocus >= 0 && !ev.defaultPrevented && !document.querySelector('dialog[open]')) setPlotFocus(-1);
  });
  let plotFreeze = null;
  const freezePlots = () => { if (!plotFreeze && plotGeo.length) plotFreeze = plotGeo.map(({ lo, hi }) => ({ lo, hi })); };
  const unfreezePlots = () => { if (plotFreeze) { plotFreeze = null; drawPlots(); } };

  const drawPlots = () => {
    const box = $('plots');
    const sw = model.sweep;
    if (!sw && plotFocus >= 0) { setPlotFocus(-1); return; }
    box.hidden = !state.plots || plotFocus >= 0;
    if (!state.plots && plotFocus < 0) { plotGeo = []; return; }
    $('plots-empty').hidden = Boolean(sw);
    for (const panel of plotPanels) panel.hidden = !sw;
    if (!sw) { plotGeo = []; return; }
    const sweep = state.project.sweep;
    const zoomKey = `${sweep.start}:${sweep.stop}:${sweep.scale}`;
    if (plotZoom && plotZoom.key !== zoomKey) { plotZoom = null; plotVertical.length = 0; }
    const spec = { ...sweep, ...(plotZoom?.range || {}) };
    const log = spec.scale === 'log' && spec.start > 0;
    const a = frequencyAxis(spec.start, log);
    const b = frequencyAxis(spec.stop, log);
    let xt;
    if (log && spec.stop / spec.start >= 20) {
      xt = [];
      for (let e = Math.ceil(Math.log10(spec.start) - 1e-9); 10 ** e <= spec.stop * (1 + 1e-9); e += 1) xt.push(10 ** e);
    } else xt = CR.ticks(spec.start, spec.stop, 4);
    plotGeo = [];
    // shown comparison traces, the part of each inside the sweep
    const overs = (model.overlays ? model.overlays.traces : []).map((trace, k) => {
      const inside = trace ? trace.filter((m) => m.f >= sweep.start && m.f <= sweep.stop) : [];
      const o = state.project.overlays[k];
      return inside.length ? { k, ms: inside, color: o.color, stroke: overlayStroke(o), name: overlayName(k), owner: o } : null;
    }).filter(Boolean);

    PLOTS.forEach((pl, n) => {
      const el = $(pl.id);
      const W = Math.max(100, el.clientWidth || 300);
      const H = Math.max(92, el.clientHeight || 150);
      const mg = { l: 44, r: 16, t: cursorsOf().on ? 40 : 28, b: 22 };
      const fx = (f) => mg.l + (frequencyAxis(f, log) - a) / (b - a) * (W - mg.l - mg.r);
      const fmt = formatOf(n);
      $(`fmt-${n}`).value = prefs.plots[n];
      $(pl.id).setAttribute('aria-label', tr('{0} versus frequency', fmt.title));
      const vals = fmt.series ? fmt.series(sw) : sw.map(fmt.value);
      const overVals = fmt.math ? mathLines() : overs.map((o) => ({ ...o, vals: fmt.series ? fmt.series(o.ms) : o.ms.map(fmt.value) }));
      // spread of the response under component tolerances (tolerance tool): the band between the extremes at each frequency
      const tol = state.tolerance;
      let band = null;
      if (tol && !fmt.series && tol.freqs.length === sw.length && tol.freqs.every((f, i) => f === sw[i].f)) {
        band = sw.map((_, i) => {
          const list = tol.runs.map((r) => fmt.value(r[i])).filter((v) => Number.isFinite(v));
          return list.length ? { lo: Math.min(...list), hi: Math.max(...list) } : null;
        });
      }
      const bandVals = band ? band.filter(Boolean).flatMap((b) => [b.lo, b.hi]) : [];
      const finite = [...(measuredLoadHidden() ? [] : vals), ...overVals.flatMap((o) => o.vals), ...(measuredLoadHidden() ? [] : bandVals)].filter((v) => Number.isFinite(v));
      let { lo, hi, yt } = plotRange(fmt.range, finite);
      // while a point or the slider is dragged, the vertical scale only widens: the curve moves, the axis does not
      const fz = plotFreeze && plotFreeze[n];
      if (fz) { lo = Math.min(lo, fz.lo); hi = Math.max(hi, fz.hi); yt = CR.ticks(lo, hi, 4); }
      const baseRange = { lo, hi };
      if (plotVertical[n]) {
        ({ lo, hi } = plotVertical[n]);
        yt = CR.ticks(lo, hi, 4);
      }
      const fy = (v) => mg.t + (hi - v) / (hi - lo) * (H - mg.t - mg.b);
      plotGeo.push({ W, H, mg, fx, fy, vals, lo, hi, fmt, overs: overVals, spec, baseRange });
      const span = hi - lo;
      const line = (ms, ys) => {
        let path = '';
        let pen = false;
        ys.forEach((v, i) => {
          if (!Number.isFinite(v) || (fmt.range === 'phase' && i > 0 && Math.abs(v - ys[i - 1]) > 180)) pen = false;
          if (!Number.isFinite(v)) return;
          path += `${pen ? 'L' : 'M'}${fx(ms[i].f).toFixed(1)} ${fy(Math.max(lo - 2 * span, Math.min(hi + 2 * span, v))).toFixed(1)}`;
          pen = true;
        });
        return path;
      };
      const d = line(sw, vals);
      let s = `<defs><clipPath id="clip-${pl.id}"><rect x="${mg.l}" y="${mg.t}" width="${W - mg.l - mg.r}" height="${H - mg.t - mg.b}"/></clipPath></defs>`;
      for (const v of yt) s += `<line class="p-grid" x1="${mg.l}" x2="${W - mg.r}" y1="${fy(v).toFixed(1)}" y2="${fy(v).toFixed(1)}"/><text class="p-tick" x="${mg.l - 5}" y="${(fy(v) + 3).toFixed(1)}" text-anchor="end">${esc(sig(v, 3))}</text>`;
      for (const f of xt) if (f >= spec.start && f <= spec.stop) s += `<text class="p-tick" x="${fx(f).toFixed(1)}" y="${H - 7}" text-anchor="middle">${esc(eng.format(f, 'Hz', 3))}</text>`;
      s += `<line class="p-axis" x1="${mg.l}" x2="${W - mg.r}" y1="${H - mg.b}" y2="${H - mg.b}"/>`;
      activeBands(state.project).forEach((b, k) => {
        const a = Math.max(spec.start, b.start);
        const z = Math.min(spec.stop, b.stop);
        if (z < a) return;
        const xa = fx(a);
        const wd = Math.max(1.5, fx(z) - xa);
        s += `<rect class="p-band"${b.color ? ` style="fill:${b.color};fill-opacity:0.14"` : ''} x="${xa.toFixed(1)}" y="${mg.t}" width="${wd.toFixed(1)}" height="${H - mg.t - mg.b}"/><text class="p-tick" x="${(xa + wd / 2).toFixed(1)}" y="${mg.t + 21}" text-anchor="middle">${esc(bandName(k))}</text>`;
      });
      if ((fmt.range === 'db' || fmt.range === 'rl') && activeBands(state.project).length) {
        const g = fmt.range === 'db' ? -state.project.bands.rlGoal : state.project.bands.rlGoal;
        if (g >= lo && g <= hi) s += `<line class="p-goal" x1="${mg.l}" x2="${W - mg.r}" y1="${fy(g).toFixed(1)}" y2="${fy(g).toFixed(1)}"/>`;
      }
      const f0 = state.project.f0;
      if (f0 >= spec.start && f0 <= spec.stop) s += `<line class="p-f0" x1="${fx(f0).toFixed(1)}" x2="${fx(f0).toFixed(1)}" y1="${mg.t}" y2="${H - mg.b}"/><text class="p-tick" x="${(fx(f0) + 4).toFixed(1)}" y="${mg.t + 9}">f₀</text>`;
      marksOf(state.project).forEach((f, k) => {
        if (f < spec.start || f > spec.stop) return;
        const m = markerMetrics(state.project, k);
        const t = traceForMark(state.project, k);
        if (measuredLoadHidden() && !t?.overlay) return;
        const series = t?.overlay ? overVals.find((o) => o.owner === t.owner) : { ms: sw, vals };
        const val = !m ? null : !fmt.series ? fmt.value(m) : series?.vals[series.ms.reduce((nearest, row, j, list) =>
          Math.abs(row.f - f) < Math.abs(list[nearest].f - f) ? j : nearest, 0)];
        const x = fx(f);
        const text = `${markName(k)} · ${markText(f)}${Number.isFinite(val) ? ' · ' + fmt.text(val) : ''}`;
        const right = x > W / 2;
        s += `<line class="p-mark${isMarkActive(state.project, k) ? ' active' : ''}" x1="${x}" x2="${x}" y1="${mg.t}" y2="${H - mg.b}"/>`;
        if (Number.isFinite(val) && val >= lo && val <= hi) {
          s += markDiamond({ x, y: fy(val) }, isMarkActive(state.project, k), 5);
          if (markSettingsOf(state.project, k).locked) s += chartLock({ x, y: fy(val) });
        }
        s += `<text class="p-tick" x="${x + (right ? -5 : 5)}" y="${H - mg.b - 4 - (k % 3) * 12}" text-anchor="${right ? 'end' : 'start'}">${esc(text)}</text>`;
      });
      if (band && !measuredLoadHidden()) {
        const idx = band.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
        const pts = (key, list) => list.map((i) => `${fx(sw[i].f).toFixed(1)} ${fy(Math.max(lo - 2 * span, Math.min(hi + 2 * span, band[i][key]))).toFixed(1)}`);
        if (idx.length > 1) s += `<path class="p-env" clip-path="url(#clip-${pl.id})" d="M${pts('hi', idx).join('L')}L${pts('lo', idx.slice().reverse()).join('L')}Z"/>`;
      }
      if (!measuredLoadHidden()) s += `<path class="p-line" clip-path="url(#clip-${pl.id})" d="${d}"/>`;
      for (const o of overVals) s += `<path class="p-over" style="${o.stroke}" clip-path="url(#clip-${pl.id})" d="${line(o.ms, o.vals)}"/>`;
      s += `<text class="p-title" x="${mg.l}" y="14">${esc(fmt.title)}</text>`;
      // legend of the comparison traces: their names, in their colours, right-aligned under the title line
      overVals.forEach((o, j) => { s += `<text class="p-tick" style="fill:${o.color}" x="${W - mg.r}" y="${(fmt.math ? mg.t + 10 : 14) + 11 * j}" text-anchor="end">${esc(o.name)}</text>`; });
      s += plotCursors(n, plotGeo[n]);
      s += `<g id="cur-${pl.id}"></g>`;
      el.setAttribute('viewBox', `0 0 ${W} ${H}`);
      el.innerHTML = s;
    });
    drawPlotCursor();
  };

  const drawPlotCursor = () => {
    if (!plotGeo.length || !model.sweep) return;
    PLOTS.forEach((pl, n) => {
      const { W, H, mg, fx, ...y } = plotGeo[n];
      const g = $(`cur-${pl.id}`);
      if (!g) return;
      const i = state.sweepIdx;
      if (i < 0) { g.innerHTML = ''; return; }
      const m = model.sweep[i];
      const x = fx(m.f);
      if (x < mg.l || x > W - mg.r) { g.innerHTML = ''; return; }
      const v = measuredLoadHidden() ? NaN : y.vals[i];
      const read = y.fmt.math ? y.overs.map((o) => y.fmt.text(o.vals[i])).join(' ; ') || '-' : Number.isFinite(v) ? y.fmt.text(v) : '-';
      const yv = Number.isFinite(v) ? Math.max(mg.t, Math.min(H - mg.b, y.fy(v))) : null;
      // comparison traces: their sample nearest to the cursor frequency
      const dots = y.overs.map((o) => {
        let lo = 0;
        let hi = o.ms.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (o.ms[mid].f <= m.f) lo = mid; else hi = mid; }
        const j = Math.abs(o.ms[hi].f - m.f) < Math.abs(o.ms[lo].f - m.f) ? hi : lo;
        const ov = o.vals[j];
        if (!Number.isFinite(ov)) return '';
        return `<circle class="p-over-dot" style="fill:${o.color}" cx="${fx(o.ms[j].f).toFixed(1)}" cy="${Math.max(mg.t, Math.min(H - mg.b, y.fy(ov))).toFixed(1)}" r="3.5"/>`;
      }).join('');
      g.innerHTML = `<line class="p-cross" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${mg.t}" y2="${H - mg.b}"/>${dots}${yv == null ? '' : `<circle class="p-dot" cx="${x.toFixed(1)}" cy="${yv.toFixed(1)}" r="4"/>`}<text class="p-read" x="${W - mg.r}" y="14" text-anchor="end">${esc(read)} · ${esc(eng.format(m.f, 'Hz'))}</text>`;
    });
  };

  const setSweepIdx = (i) => {
    if (i === state.sweepIdx) return;
    state.sweepIdx = i;
    drawCursor(); drawPlotCursor(); showReadout();
  };
  PLOTS.forEach((pl, n) => {
    const el = $(pl.id);
    const xOf = (ev, geo) => {
      const r = el.getBoundingClientRect();
      return (ev.clientX - r.left) * geo.W / r.width;
    };
    const unit = (x, { W, mg }) => Math.max(0, Math.min(1, (x - mg.l) / (W - mg.l - mg.r)));
    let held = -1;
    let pressed = null;
    let grip = null;          // part of the measurement cursors being dragged
    const yOf = (ev, geo) => { const r = el.getBoundingClientRect(); return (ev.clientY - r.top) * geo.H / r.height; };
    const moveGrip = perFrame((f, y, dip) => { if (grip && plotGeo[n]) movePlotCursor(n, grip, f, y, dip); });
    const place = (ev, snap = true) => {
      const geo = plotGeo[n];
      const { spec, fx } = geo;
      const x = xOf(ev, geo);
      const log = spec.scale === 'log';
      const a = frequencyAxis(spec.start, log);
      const b = frequencyAxis(spec.stop, log);
      let f = frequencyAt(a + (b - a) * unit(x, geo), log);
      if (!snap) return { x, f };
      const t = held >= 0 ? traceForMark(state.project, held) : null;
      if (t) f = Math.max(t.samples[0].f, Math.min(t.samples.at(-1).f, f));
      const dip = ev.shiftKey ? net.nearestDip(t?.samples || model.sweep, f) : NaN;
      if (Number.isFinite(dip) && dip >= spec.start && dip <= spec.stop) return { x, f: dip };
      if (prefs.magnet && !ev.altKey && !t) {
        const p = state.project;
        const pulls = [...activeBands(p).flatMap((band) => [band.start, band.stop]), ...(held >= 0 && isMarkActive(p, held) ? [] : [p.f0])]
          .filter((v) => v >= spec.start && v <= spec.stop)
          .sort((a, b) => Math.abs(fx(a) - x) - Math.abs(fx(b) - x));
        if (pulls.length && Math.abs(fx(pulls[0]) - x) <= 6) f = pulls[0];
      }
      return { x, f };
    };
    el.addEventListener('pointermove', (ev) => {
      if (!plotGeo[n] || !model.sweep) return;
      if (grip) { moveGrip(place(ev, !ev.shiftKey).f, yOf(ev, plotGeo[n]), ev.shiftKey); return; }
      const over = plotCursorNear(n, xOf(ev, plotGeo[n]), yOf(ev, plotGeo[n]));
      el.style.cursor = !over ? '' : over[0] === 'y' ? 'ns-resize' : 'ew-resize';
      const { x, f } = place(ev);
      if (held >= 0 && (ev.buttons & 1)) {
        if (markSettingsOf(state.project, held).locked || (pressed != null && Math.abs(x - pressed) < 4)) return;
        pressed = null;
        if (f > 0 && f !== state.project.fmarks[held]) change((p) => { setMark(p, held, f); }, `mark:${held}`);
        return;
      }
      const i = model.sweep.reduce((nearest, m, j, arr) => Math.abs(m.f - f) < Math.abs(arr[nearest].f - f) ? j : nearest, 0);
      setSweepIdx(i);
    });
    el.addEventListener('pointerleave', () => setSweepIdx(-1));
    const nearby = (x) => {
      const { fx, spec } = plotGeo[n];
      return marksOf(state.project).flatMap((f, k) => f >= spec.start && f <= spec.stop && Math.abs(fx(f) - x) <= 10
        ? [{ kind: 'mark', index: k, name: markName(k) }] : []);
    };
    el.addEventListener('contextmenu', (ev) => {
      if (!plotGeo[n] || !model.sweep) return;
      ev.preventDefault();
      const { x, f } = place(ev);
      pointChoices(nearby(x), ev, { f, trace: markerTraces().find((t) => t.id === 'sweep') });
    });
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !plotGeo[n] || !model.sweep) return;
      grip = plotCursorNear(n, xOf(ev, plotGeo[n]), yOf(ev, plotGeo[n]));
      if (grip) {
        history.key = null;
        try { el.setPointerCapture(ev.pointerId); } catch (err) { /* pointer can still move within the plot */ }
        return;
      }
      const { x, f } = place(ev);
      const points = nearby(x);
      const picked = points.find((p) => samePoint(state.pointPick, p)) || (points.length === 1 ? points[0] : null);
      if (!picked && points.length) { pointChoices(points, ev); return; }
      held = picked ? picked.index : addMark(f, markerTraces().find((t) => t.id === 'sweep'));
      pressed = picked ? x : null;
      history.key = null;
      if (held >= 0) try { el.setPointerCapture(ev.pointerId); } catch (err) { /* pointer can still move within the plot */ }
    });
    const release = () => { moveGrip.flush(); grip = null; held = -1; pressed = null; history.key = null; };
    el.addEventListener('pointerup', (ev) => {
      if (held >= 0 && pressed != null) openMarkerControls('mark', held, ev.clientX, ev.clientY);
      release();
    });
    el.addEventListener('pointercancel', release);
    el.addEventListener('wheel', (ev) => {
      if (!plotGeo[n] || !model.sweep) return;
      ev.preventDefault();
      const geo = plotGeo[n];
      const factor = Math.exp(ev.deltaY * (ev.deltaMode === 1 ? 0.05 : 0.002));
      if (ev.shiftKey) {
        const r = el.getBoundingClientRect();
        const y = (ev.clientY - r.top) * geo.H / r.height;
        const u = Math.max(0, Math.min(1, 1 - (y - geo.mg.t) / (geo.H - geo.mg.t - geo.mg.b)));
        const base = geo.baseRange;
        const span = base.hi - base.lo;
        const width = Math.max(span / 1000, Math.min(span, (geo.hi - geo.lo) * factor));
        const lo = Math.max(base.lo, Math.min(base.hi - width, geo.lo + (geo.hi - geo.lo - width) * u));
        plotVertical[n] = width < span ? { lo, hi: lo + width } : null;
        drawPlots();
        return;
      }
      const sweep = state.project.sweep;
      const { spec } = geo;
      const log = sweep.scale === 'log';
      const min = frequencyAxis(sweep.start, log);
      const max = frequencyAxis(sweep.stop, log);
      const lo = frequencyAxis(spec.start, log);
      const hi = frequencyAxis(spec.stop, log);
      const u = unit(xOf(ev, geo), geo);
      const width = Math.max((max - min) / 1000, Math.min(max - min, (hi - lo) * factor));
      const low = Math.max(min, Math.min(max - width, lo + (hi - lo - width) * u));
      plotZoom = { key: `${sweep.start}:${sweep.stop}:${sweep.scale}`, range: { start: Math.max(sweep.start, frequencyAt(low, log)), stop: Math.min(sweep.stop, frequencyAt(low + width, log)) } };
      drawPlots();
    }, { passive: false });
  });
  const plotResize = new ResizeObserver(perFrame(drawPlots));
  for (const panel of plotPanels) plotResize.observe(panel);
