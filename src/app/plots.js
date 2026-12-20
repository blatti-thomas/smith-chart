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
  };
  const formatOf = (n) => FORMATS[prefs.plots[n]] || FORMATS[io.PLOT_FORMATS[0]];
  /** Menus and accessible names of the plots, in the current language. */
  const labelPlots = () => PLOTS.forEach((pl, n) => {
    const sel = $(`fmt-${n}`);
    sel.innerHTML = io.PLOT_FORMATS.map((k) => `<option value="${k}">${esc(FORMATS[k].menu)}</option>`).join('');
    sel.value = prefs.plots[n];
    sel.setAttribute('aria-label', tr('Format of plot {0}', n + 1));
    $(pl.id).setAttribute('aria-label', tr('{0} versus frequency', formatOf(n).title));
  });
  PLOTS.forEach((pl, n) => {
    const sel = $(`fmt-${n}`);
    sel.addEventListener('change', () => { prefs.plots[n] = sel.value; savePrefs(); drawPlots(); });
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
  let plotGeo = null;
  let plotFreeze = null;
  const freezePlots = () => { if (!plotFreeze && plotGeo) plotFreeze = plotGeo.ys.map(({ lo, hi }) => ({ lo, hi })); };
  const unfreezePlots = () => { if (plotFreeze) { plotFreeze = null; drawPlots(); } };

  const drawPlots = () => {
    const box = $('plots');
    box.hidden = !state.plots;
    if (!state.plots) return;
    const sw = model.sweep;
    $('plots-empty').hidden = Boolean(sw);
    for (const pl of PLOTS) $(pl.id).parentElement.hidden = !sw;
    if (!sw) { plotGeo = null; return; }
    const spec = state.project.sweep;
    const log = spec.scale === 'log' && spec.start > 0;
    const W = $(PLOTS[0].id).clientWidth || 300;
    const H = 150;
    const mg = { l: 40, r: 12, t: 24, b: 22 };
    const fx = (f) => mg.l + (log ? Math.log(f / spec.start) / Math.log(spec.stop / spec.start) : (f - spec.start) / (spec.stop - spec.start)) * (W - mg.l - mg.r);
    let xt;
    if (log && spec.stop / spec.start >= 20) {
      xt = [];
      for (let e = Math.ceil(Math.log10(spec.start) - 1e-9); 10 ** e <= spec.stop * (1 + 1e-9); e += 1) xt.push(10 ** e);
    } else xt = CR.ticks(spec.start, spec.stop, 4);
    plotGeo = { W, H, mg, fx, ys: [] };
    // shown comparison traces, the part of each inside the sweep
    const overs = (model.overlays ? model.overlays.traces : []).map((trace, k) => {
      const inside = trace ? trace.filter((m) => m.f >= spec.start && m.f <= spec.stop) : [];
      return inside.length ? { k, ms: inside, color: state.project.overlays[k].color } : null;
    }).filter(Boolean);

    PLOTS.forEach((pl, n) => {
      const fmt = formatOf(n);
      $(`fmt-${n}`).value = prefs.plots[n];
      $(pl.id).setAttribute('aria-label', tr('{0} versus frequency', fmt.title));
      const vals = fmt.series ? fmt.series(sw) : sw.map(fmt.value);
      const overVals = overs.map((o) => ({ ...o, vals: fmt.series ? fmt.series(o.ms) : o.ms.map(fmt.value) }));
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
      const finite = [...vals, ...overVals.flatMap((o) => o.vals), ...bandVals].filter((v) => Number.isFinite(v));
      let { lo, hi, yt } = plotRange(fmt.range, finite);
      // while a point or the slider is dragged, the vertical scale only widens: the curve moves, the axis does not
      const fz = plotFreeze && plotFreeze[n];
      if (fz) { lo = Math.min(lo, fz.lo); hi = Math.max(hi, fz.hi); yt = CR.ticks(lo, hi, 4); }
      const fy = (v) => mg.t + (hi - v) / (hi - lo) * (H - mg.t - mg.b);
      plotGeo.ys.push({ fy, vals, lo, hi, fmt, overs: overVals });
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
        s += `<line class="p-mark${isMarkActive(state.project, k) ? ' active' : ''}" x1="${fx(f).toFixed(1)}" x2="${fx(f).toFixed(1)}" y1="${mg.t}" y2="${H - mg.b}"/><text class="p-tick" x="${(fx(f) + 4).toFixed(1)}" y="${H - mg.b - 4}">${esc(markName(k))}</text>`;
      });
      if (band) {
        const idx = band.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
        const pts = (key, list) => list.map((i) => `${fx(sw[i].f).toFixed(1)} ${fy(Math.max(lo - 2 * span, Math.min(hi + 2 * span, band[i][key]))).toFixed(1)}`);
        if (idx.length > 1) s += `<path class="p-env" clip-path="url(#clip-${pl.id})" d="M${pts('hi', idx).join('L')}L${pts('lo', idx.slice().reverse()).join('L')}Z"/>`;
      }
      s += `<path class="p-line" clip-path="url(#clip-${pl.id})" d="${d}"/>`;
      for (const o of overVals) s += `<path class="p-over" style="${overlayStroke(state.project.overlays[o.k])}" clip-path="url(#clip-${pl.id})" d="${line(o.ms, o.vals)}"/>`;
      s += `<text class="p-title" x="${mg.l}" y="14">${esc(fmt.title)}</text>`;
      // legend of the comparison traces: their names, in their colours, right-aligned under the title line
      overVals.forEach((o, j) => { s += `<text class="p-tick" style="fill:${o.color}" x="${W - mg.r}" y="${14 + 11 * j}" text-anchor="end">${esc(overlayName(o.k))}</text>`; });
      s += `<g id="cur-${pl.id}"></g>`;
      const el = $(pl.id);
      el.setAttribute('viewBox', `0 0 ${W} ${H}`);
      el.innerHTML = s;
    });
    drawPlotCursor();
  };

  const drawPlotCursor = () => {
    if (!plotGeo || !model.sweep) return;
    const { W, H, mg, fx, ys } = plotGeo;
    PLOTS.forEach((pl, n) => {
      const g = $(`cur-${pl.id}`);
      if (!g) return;
      const i = state.sweepIdx;
      if (i < 0) { g.innerHTML = ''; return; }
      const m = model.sweep[i];
      const x = fx(m.f);
      const v = ys[n].vals[i];
      const yv = Number.isFinite(v) ? Math.max(mg.t, Math.min(H - mg.b, ys[n].fy(v))) : null;
      // comparison traces: their sample nearest to the cursor frequency
      const dots = ys[n].overs.map((o) => {
        let lo = 0;
        let hi = o.ms.length - 1;
        while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (o.ms[mid].f <= m.f) lo = mid; else hi = mid; }
        const j = Math.abs(o.ms[hi].f - m.f) < Math.abs(o.ms[lo].f - m.f) ? hi : lo;
        const ov = o.vals[j];
        if (!Number.isFinite(ov)) return '';
        return `<circle class="p-over-dot" style="fill:${o.color}" cx="${fx(o.ms[j].f).toFixed(1)}" cy="${Math.max(mg.t, Math.min(H - mg.b, ys[n].fy(ov))).toFixed(1)}" r="3.5"/>`;
      }).join('');
      g.innerHTML = `<line class="p-cross" x1="${x.toFixed(1)}" x2="${x.toFixed(1)}" y1="${mg.t}" y2="${H - mg.b}"/>${dots}${yv == null ? '' : `<circle class="p-dot" cx="${x.toFixed(1)}" cy="${yv.toFixed(1)}" r="4"/>`}<text class="p-read" x="${W - mg.r}" y="14" text-anchor="end">${esc(Number.isFinite(v) ? ys[n].fmt.text(v) : '-')} · ${esc(eng.format(m.f, 'Hz'))}</text>`;
    });
  };

  const setSweepIdx = (i) => {
    if (i === state.sweepIdx) return;
    state.sweepIdx = i;
    drawCursor(); drawPlotCursor(); showReadout();
  };
  for (const pl of PLOTS) {
    const el = $(pl.id);
    el.addEventListener('pointermove', (ev) => {
      if (!plotGeo || !model.sweep) return;
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) * (plotGeo.W / r.width);
      let best = 0;
      let dBest = Infinity;
      model.sweep.forEach((m, i) => { const d = Math.abs(plotGeo.fx(m.f) - x); if (d < dBest) { dBest = d; best = i; } });
      setSweepIdx(best);
    });
    el.addEventListener('pointerleave', () => setSweepIdx(-1));
    /* Press on a marker: move it. Press elsewhere: place a new one there. */
    let held = -1;
    let pressed = null;      // x of a press on an existing marker that has not moved yet
    const place = (ev) => {
      const spec = state.project.sweep;
      const { W, mg } = plotGeo;
      const r = el.getBoundingClientRect();
      const x = (ev.clientX - r.left) * (W / r.width);
      const u = Math.max(0, Math.min(1, (x - mg.l) / (W - mg.l - mg.r)));
      let f = spec.scale === 'log' && spec.start > 0 ? spec.start * (spec.stop / spec.start) ** u : spec.start + (spec.stop - spec.start) * u;
      const dip = net.nearestDip(model.sweep, f);
      if (ev.shiftKey && Number.isFinite(dip)) return { x, f: dip };
      if (!prefs.magnet || ev.altKey) return { x, f: Number(f.toPrecision(5)) };
      // magnetic: a dip, a band edge or f0 within 6 px, else a round frequency
      const p = state.project;
      const own = held >= 0 && isMarkActive(p, held);      // f0 follows this marker: no pull from it
      const pulls = [dip, ...activeBands(p).flatMap((b) => [b.start, b.stop]), ...(own ? [] : [p.f0])]
        .filter((v) => v >= spec.start && v <= spec.stop)
        .map((v) => [Math.abs(plotGeo.fx(v) - x), v]).sort((a, b) => a[0] - b[0]);
      if (pulls.length && pulls[0][0] <= 6) return { x, f: pulls[0][1] };
      const step = 10 ** Math.floor(Math.log10((spec.stop - spec.start) / 100));
      return { x, f: Number(Math.max(spec.start, Math.round(f / step) * step).toPrecision(12)) };
    };
    el.addEventListener('pointerdown', (ev) => {
      if (ev.button !== 0 || !plotGeo || !model.sweep) return;
      const { x, f } = place(ev);
      // the nearest marker within 14 px is taken
      const near = marksOf(state.project).map((m, k) => [Math.abs(plotGeo.fx(m) - x), k]).sort((a, b) => a[0] - b[0])[0];
      held = near && near[0] <= 14 ? near[1] : -1;
      pressed = held >= 0 ? x : null;
      if (held < 0) held = addMark(f);
      history.key = null;
      if (held >= 0) try { el.setPointerCapture(ev.pointerId); } catch (err) { /* no capture */ }
    });
    el.addEventListener('pointermove', (ev) => {
      if (held < 0 || !plotGeo || !model.sweep || !(ev.buttons & 1)) return;
      const { x, f } = place(ev);
      if (pressed != null && Math.abs(x - pressed) < 4) return;
      pressed = null;
      if (f > 0 && f !== state.project.fmarks[held]) change((p) => { setMark(p, held, f); }, `mark:${held}`);
    });
    const release = () => { held = -1; pressed = null; history.key = null; };
    el.addEventListener('pointerup', () => { if (held >= 0 && pressed != null) selectMark(held); release(); });
    el.addEventListener('pointercancel', release);
  }
  $('btn-plots').addEventListener('click', () => setPanel('plots', !state.plots));

