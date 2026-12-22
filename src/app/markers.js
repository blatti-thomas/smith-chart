  /* --- Frequency markers ------------------------------------------------------------------ */

  let marksShape = '';
  const markText = (f) => eng.format(f, 'Hz', 5);
  const markSettingsOf = (p, k) => p.fmarkSettings?.[k] || {};
  const setMarkSettings = (p, k, values) => {
    p.fmarkSettings ||= [];
    p.fmarkSettings[k] = { ...markSettingsOf(p, k), ...values };
  };
  const markerTraces = () => {
    const p = state.project;
    const traces = [
      { id: 'sweep', name: tr('Frequency sweep'), samples: measuredLoadHidden(p) ? null : model.sweep },
      { id: 'context', name: tr('Measured load'), samples: measuredLoadHidden(p) ? null : model.context },
      ...(measuredLoadHidden(p) ? [] : model.bands?.traces || []).map((samples, i) => ({ owner: p.bands.list[i], name: bandName(i), samples })),
      ...(model.overlays?.traces || []).map((samples, i) => ({ owner: p.overlays[i], name: overlayName(i), samples, overlay: true })),
    ];
    return traces.filter(({ samples }) => samples?.length).map((t) => ({ ...t, id: t.id || t.owner.traceId }));
  };
  const traceForMark = (p, k) => {
    const { trace } = markSettingsOf(p, k);
    return trace ? markerTraces().find((t) => t.id === trace) : null;
  };
  const markerMetrics = (p, k) => {
    const f = marksOf(p)[k];
    const t = traceForMark(p, k);
    if (t?.overlay) return net.traceAt(t.owner.points, f, p.z0);
    if (measuredLoadHidden(p)) return null;
    if (markSettingsOf(p, k).trace && (!t || f < t.samples[0].f || f > t.samples.at(-1).f)) return null;
    return net.inputAt(p, f);
  };
  const setTrace = (p, k, t) => {
    if (t?.owner) t.owner.traceId ||= 'trace-' + crypto.randomUUID();
    setMarkSettings(p, k, { trace: t ? t.owner?.traceId || t.id : undefined });
    if (t) {
      const [lo, hi] = [t.samples[0].f, t.samples.at(-1).f];
      setMark(p, k, Math.max(lo, Math.min(hi, p.fmarks[k])));
    }
  };
  const addMark = (f, trace = null) => {
    if (marksOf(state.project).length >= net.MAX_MARKS) { say(tr('At most {0} markers.', net.MAX_MARKS), true); return -1; }
    change((p) => {
      p.fmarks.push(f);
      if (trace) setTrace(p, p.fmarks.length - 1, trace);
    });
    return state.project.fmarks.length - 1;
  };
  const selectMark = (k) => {
    if (isMarkActive(state.project, k)) return;
    change((p) => { p.f0 = p.fmarks[k]; });
    say(tr('Marker M{0} selected: f0 = {1}.', k + 1, markText(state.project.f0)));
  };
  const pointMenu = $('point-menu');
  let pointMenuDraw = null;
  const closePointMenu = () => { pointMenu.hidden = true; pointMenuDraw = null; };
  const openPointMenu = (x, y, render) => {
    closePop();
    pointMenuDraw = render;
    render();
    pointMenu.hidden = false;
    pointMenu.style.left = Math.max(4, Math.min(x, innerWidth - pointMenu.offsetWidth - 4)) + 'px';
    pointMenu.style.top = Math.max(4, Math.min(y, innerHeight - pointMenu.offsetHeight - 4)) + 'px';
    pointMenu.querySelector('button, input, select')?.focus({ preventScroll: true });
  };
  const pointButton = (text, fn) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'btn sm';
    button.textContent = text;
    button.addEventListener('click', fn);
    pointMenu.append(button);
  };
  const pointHeading = (text) => {
    pointMenu.replaceChildren();
    const title = document.createElement('strong');
    title.textContent = text;
    pointMenu.append(title);
  };
  const pointField = (text, field, locked = false) => {
    const label = document.createElement('label');
    if (locked) label.insertAdjacentHTML('beforeend', ICON_LOCK);
    label.append(text, field);
    pointMenu.append(label);
  };
  const removeMark = (k) => {
    closePointMenu();
    state.pointPick = null;
    change((p) => { ops.editCollection(p, { collection: 'fmarks', action: 'remove', index: k }); });
  };
  const openDataControls = (k, x, y) => openPointMenu(x, y, () => {
    const z = state.project.dps[k];
    if (!z) { closePointMenu(); return; }
    pointHeading(dpName(k));
    const name = document.createElement('input');
    name.value = z.label || '';
    name.placeholder = `DP${k + 1}`;
    name.maxLength = 60;
    name.addEventListener('change', () => change((p) => { p.dps[k].label = name.value.trim(); }));
    pointField(tr('Name'), name);
    const color = document.createElement('input');
    color.type = 'color';
    color.value = z.color || themeColor('--ink');
    color.addEventListener('change', () => change((p) => { p.dps[k].color = color.value; }));
    pointField(tr('Color'), color);
    for (const [field, text] of [['hidden', tr('Visible')], ['locked', tr('Lock movement')]]) {
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = field === 'hidden' ? !z.hidden : Boolean(z.locked);
      box.addEventListener('change', () => change((p) => { p.dps[k][field] = field === 'hidden' ? !box.checked : box.checked; }));
      pointField(text, box, field === 'locked');
    }
    if (state.project.dps.length > 1) pointButton(tr('Remove {0}', dpName(k)), () => {
      closePointMenu();
      state.pointPick = null;
      change((p) => { net.removeDataPoint(p, k); });
    });
    pointButton(tr('Close'), closePointMenu);
  });
  /** Values next to a marker of the chart: first the coordinates read on the axes of the plane drawn. */
  const markPlaneValues = (m) => {
    if (!m || state.plane === 'smith') return markValues(m);
    const polar = `${sig(m.mag)} ∠ ${m.ang == null ? '–' : sig(m.ang, 5) + '°'}`;
    if (state.plane === 'gamma') return `Γ ${fmtCx(m.gamma)} ∠ ${m.ang == null ? '–' : sig(m.ang, 5) + '°'} · |Γ| ${sig(m.mag)} · Z ${fmtZ(m.z)}`;
    const z0 = state.project.z0;
    const abs = state.units === 'abs';
    const own = state.plane === 'z' ? (abs ? `Z ${fmtZ(m.z)}` : `z ${fmtCx(K.scale(m.z, 1 / z0))}`) : (abs ? `Y ${fmtY(m.y)}` : `y ${fmtCx(K.scale(m.y, z0))}`);
    return `${own} · Γ ${polar}`;
  };
  const markValues = (m) => m ? `Z ${fmtZ(m.z)} · Γ ${sig(m.mag)} ∠ ${m.ang == null ? '–' : sig(m.ang, 5) + '°'}` : '–';
  const openMarkerControls = (kind, k, x, y) => {
    state.pointPick = { kind, index: k };
    openPointMenu(x, y, () => {
      const p = state.project;
      const fixed = kind === 'fixed';
      const z = fixed && p.markers[k];
      if (fixed ? !z : !p.fmarks[k]) { closePointMenu(); return; }
      pointHeading(fixed ? z.label || `M${k + 1}` : markName(k));
      if (!fixed) {
        const input = document.createElement('input');
        input.value = markText(p.fmarks[k]);
        input.addEventListener('change', () => {
          const f = eng.parse(input.value, 'Hz');
          const t = traceForMark(p, k);
          if (!(f > 0 && Number.isFinite(f)) || (t && (f < t.samples[0].f || f > t.samples.at(-1).f))) {
            input.setAttribute('aria-invalid', 'true');
            return;
          }
          change((q) => { setMark(q, k, f); });
          input.value = markText(f);
          input.removeAttribute('aria-invalid');
        });
        input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') input.blur(); });
        pointField(tr('Frequency'), input);
        const select = document.createElement('select');
        const traces = markerTraces();
        select.add(new Option(tr('Circuit input'), ''));
        traces.forEach((t, i) => select.add(new Option(t.name, String(i))));
        const at = traces.findIndex((t) => t.id && t.id === markSettingsOf(p, k).trace);
        if (at >= 0) select.value = String(at);
        else if (markSettingsOf(p, k).trace) {
          select.add(new Option(tr('Curve unavailable'), 'unavailable'));
          select.value = 'unavailable';
        }
        select.addEventListener('change', () => {
          if (select.value === 'unavailable') return;
          change((q) => { setTrace(q, k, select.value === '' ? null : traces[Number(select.value)]); });
          pointMenuDraw?.();
        });
        pointField(tr('Curve'), select);
      }
      const output = document.createElement('output');
      output.id = 'selected-marker-values';
      output.textContent = markValues(fixed ? rf.metrics(rf.stFromGamma(rf.zToGamma(z.z, p.z0), p.z0), p.z0, p.f0) : markerMetrics(p, k));
      pointMenu.append(output);
      const lock = document.createElement('input');
      lock.type = 'checkbox';
      lock.checked = Boolean(fixed ? z.locked : markSettingsOf(p, k).locked);
      lock.addEventListener('change', () => change((q) => {
        if (fixed) q.markers[k].locked = lock.checked;
        else setMarkSettings(q, k, { locked: lock.checked });
      }));
      pointField(tr('Lock movement'), lock, true);
      if (!fixed && !traceForMark(p, k)?.overlay) pointButton(tr('Set as design frequency'), () => selectMark(k));
      pointButton(tr('Delete'), () => {
        if (!fixed) { removeMark(k); return; }
        closePointMenu();
        state.pointPick = null;
        change((q) => { q.markers.splice(k, 1); });
      });
      pointButton(tr('Close'), closePointMenu);
    });
  };
  document.addEventListener('pointerdown', (ev) => {
    if (!pointMenu.contains(ev.target)) closePointMenu();
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && !pointMenu.hidden) { ev.preventDefault(); closePointMenu(); }
  });
  const drawMarksBox = () => {
    const list = marksOf(state.project);
    const readout = $('selected-marker-values');
    if (readout && state.pointPick?.kind === 'mark') readout.textContent = markValues(markerMetrics(state.project, state.pointPick.index));
    const box = $('marks-box');
    const shape = `${list.length} ${SmithI18n.lang}`;
    if (shape !== marksShape || !box.firstChild) {
      marksShape = shape;
      box.innerHTML = list.map((_, k) => `<div class="row band-row"><label for="mk-f-${k}">${esc(markName(k))}</label><input class="vf" id="mk-f-${k}" autocomplete="off" spellcheck="false">`
          + `<button type="button" class="btn sm" data-dip="${k}" title="${esc(tr('Move to the nearest dip of the sweep'))}">${tr('Dip')}</button>`
          + `<button type="button" class="btn sm" data-del="${k}" aria-label="${esc(tr('Remove marker {0}', k + 1))}">×</button></div>`).join('')
        + '<div id="marks-table"></div>'
        + `<div class="actions"><button type="button" class="btn sm" id="mk-add"${list.length >= net.MAX_MARKS ? ' disabled' : ''}>${tr('Add a marker')}</button></div>`
        + `<p class="info">${tr('Right-click a curve to add a marker. Drag the marker along its curve or click it to edit its frequency and curve.')}</p>`;
    }
    list.forEach((f, k) => {
      const input = $(`mk-f-${k}`);
      if (document.activeElement === input && input.dataset.dirty === '1') return;
      input.value = markText(f);
      input.removeAttribute('aria-invalid');
    });
    $('marks-table').innerHTML = list.length ? `<table class="bands-table"><thead><tr><th></th><th class="num">Z (Ω)</th><th class="num">RL</th><th class="num">VSWR</th></tr></thead><tbody>`
      + list.map((f, k) => {
        const m = markerMetrics(state.project, k);
        return `<tr data-mark="${k}" class="${isMarkActive(state.project, k) ? 'active' : ''}"><td><button type="button" class="btn sm" aria-pressed="${isMarkActive(state.project, k)}">${esc(markName(k))}</button></td><td class="num">${esc(m ? eng.formatCx(m.z, 3) : '–')}</td><td class="num">${esc(m ? fmtRl(m.rl) : '–')}</td><td class="num">${esc(m ? fmtVswr(m.vswr) : '–')}</td></tr>`;
      }).join('') + '</tbody></table>' : '';
  };
  $('marks-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('marks-box').addEventListener('change', (ev) => {
    const t = ev.target;
    const m = /^mk-f-(\d+)$/.exec(t.id);
    if (!m) return;
    t.dataset.dirty = '';
    const v = eng.parse(t.value, 'Hz');
    const trace = traceForMark(state.project, Number(m[1]));
    if (!(v > 0 && Number.isFinite(v)) || (trace && (v < trace.samples[0].f || v > trace.samples.at(-1).f))) { t.setAttribute('aria-invalid', 'true'); return; }
    change((p) => { setMark(p, Number(m[1]), v); });
  });
  $('marks-box').addEventListener('click', (ev) => {
    const row = ev.target.closest('tr[data-mark]');
    if (row) { openMarkerControls('mark', Number(row.dataset.mark), ev.clientX, ev.clientY); return; }
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'mk-add') addMark(state.project.f0);
    else if (t.dataset.del != null) removeMark(Number(t.dataset.del));
    else if (t.dataset.dip != null) {
      const k = Number(t.dataset.dip);
      if (!model.sweep) { say(tr('Turn on the frequency sweep first.'), true); return; }
      const t = traceForMark(state.project, k);
      const f = net.nearestDip(t?.samples || model.sweep, state.project.fmarks[k]);
      if (Number.isFinite(f)) change((p) => { setMark(p, k, f); });
      else say(tr('No dip inside the sweep.'), true);
    }
  });

  const runOptimiser = () => {
    const p = state.project;
    const bands = p.bands ? p.bands.list : [];
    const indices = optimisable(p);
    if (!bands.length) { say(tr('Add at least one band.'), true); return; }
    if (!indices.length) { say(tr('Check "Optimize" on at least one element (L, C, R, line, stub or transformer).'), true); return; }
    const btn = $('bd-opt');
    btn.disabled = true;
    btn.textContent = tr('Computing…');
    setTimeout(() => {
      const t0 = Date.now();
      let r;
      try { r = net.optimize(state.project, { bands, indices, limits: prefs.optLimits, series: prefs.optSeries }); } finally { btn.disabled = false; btn.textContent = tr('Optimize'); }
      if (r.reason) { say(r.reason, true); return; }
      const worst = (list) => Math.min(...list.map((x) => x.rlMin));
      const secs = ((Date.now() - t0) / 1000).toFixed(1);
      const names = (list) => list.map((i) => esc(nodeName(i + 1))).join(', ');
      const notes = [
        r.outOfRange ? esc(tr('A starting value was outside its limits: the result respects them.')) : '',
        r.ideal ? esc(tr('Before rounding to the series: worst RL {0}.', fmtRl(worst(r.ideal)))) : '',
        r.atLimit.length ? tr('At a limit: {0}.', names(r.atLimit)) : '',
        r.noSeries.length ? tr('No series value within the limits, left continuous: {0}.', names(r.noSeries)) : '',
      ].filter(Boolean).map((n) => `<br>${n}`).join('');
      const forced = (r.outOfRange || r.ideal) && r.changes.length;
      if (!forced && !(worst(r.after) > worst(r.before) + 1e-9)) {
        state.optResult = esc(tr('No improvement found (worst RL {0}, {1} s). Try another topology or check other elements.', fmtRl(worst(r.before)), secs)) + notes;
        drawBandsBox();
        return;
      }
      change((q) => { q.elements = r.elements; bandsOf(q).on = true; });
      state.optResult = tr('Worst RL over the bands: {0} → <b>{1}</b> ({2} s, undo with Ctrl+Z).', esc(fmtRl(worst(r.before))), esc(fmtRl(worst(r.after))), secs) + notes;
      drawBandsBox();
    }, 30);
  };

  const drawPanels = () => {
    const p = state.project;
    $('points-freq').textContent = tr('at {0}', eng.format(p.f0, 'Hz'));
    $('tbl-points').innerHTML = model.nodes.map((m, i) => {
      const sub = i === 0 ? describeLoad(p.load) : describe(p.elements[i - 1], p.f0);
      return `<tr data-node="${i}" aria-selected="${state.selected === i}"><td>${esc(nodeName(i))}<span class="sub">${esc(sub)}</span></td><td class="num">${esc(K.isFinite(m.z) ? fmtCx(m.z) : '∞')}</td><td class="num">${esc(sig(m.q, 3))}</td></tr>`;
    }).join('');
    for (const measured of document.querySelectorAll('[data-measured-load]')) {
      measured.hidden = p.load.kind !== 'table';
      if (measured.hidden) continue;
      measured.querySelector('[data-measured-name]').textContent = p.load.name || tr('Measured load');
      const eye = measured.querySelector('[data-measured-visibility]');
      eye.setAttribute('aria-pressed', String(!measuredLoadHidden(p)));
      eye.setAttribute('aria-label', tr('Shown'));
      eye.title = tr('Shown');
    }
    $('tbl-dps').innerHTML = p.dps.map((z, k) => {
      const name = dpName(k);
      const sub = k === p.dp ? `<span class="sub">${esc(describeLoad(p.load))}</span>` : '';
      return `<tr data-dp="${k}" aria-selected="${k === p.dp}"><td>${esc(name)}${z.locked ? ICON_LOCK : ''}${sub}</td><td class="num">${esc(K.isFinite(z) ? fmtCx(z) : '∞')}</td>`
        + `<td class="point-actions"><button type="button" class="point-options" data-dp-edit="${k}" title="${esc(tr('Edit {0}', name))}" aria-label="${esc(tr('Edit {0}', name))}"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="3" cy="8" r="1.15"/><circle cx="8" cy="8" r="1.15"/><circle cx="13" cy="8" r="1.15"/></svg></button></td></tr>`;
    }).join('');

    const chips = (list, id, show = sig) => {
      $(id).innerHTML = list.map((val, i) => `<span class="chip">${esc(show(val))}<button type="button" data-i="${i}" aria-label="${esc(tr('Remove {0}', show(val)))}">×</button></span>`).join('');
    };
    chips(p.circles.vswr, 'chips-vswr');
    chips(p.circles.gamma, 'chips-gamma', (g) => `${sig(gammaDb(g))} dB`);
    chips(p.circles.q, 'chips-q');
    // the usual values of Smith V3.10, as toggles
    const presets = (list, id, values, stored = (val) => val) => {
      $(id).innerHTML = values.map((val) => `<button type="button" class="btn sm" data-v="${val}" aria-pressed="${list.includes(stored(val))}">${esc(sig(val))}</button>`).join('');
    };
    presets(p.circles.vswr, 'pre-vswr', RING_PRESETS.vswr);
    presets(p.circles.gamma, 'pre-gamma', RING_PRESETS.gamma, dbGamma);
    presets(p.circles.q, 'pre-q', RING_PRESETS.q);

    for (const [id, unit, val] of [['in-z0', 'Ω', p.z0], ['in-f0', 'Hz', p.f0]]) {
      const input = $(id);
      if (document.activeElement === input && input.dataset.dirty === '1') continue;
      input.value = eng.format(val, unit, 6);
      input.removeAttribute('aria-invalid');
    }
    for (const b of $('seg-mode').children) b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode));
    for (const b of $('seg-units').children) b.setAttribute('aria-pressed', String(b.dataset.units === state.units));
    drawSweepBox();
    drawBandsBox();
  };

