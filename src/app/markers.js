  /* --- Frequency markers ------------------------------------------------------------------ */

  let marksShape = '';
  const markText = (f) => eng.format(f, 'Hz', 5);
  const addMark = (f) => {
    if (marksOf(state.project).length >= net.MAX_MARKS) { say(tr('At most {0} markers.', net.MAX_MARKS), true); return -1; }
    change((p) => { p.fmarks = [...marksOf(p), f]; });
    return state.project.fmarks.length - 1;
  };
  const selectMark = (k) => {
    if (isMarkActive(state.project, k)) return;
    change((p) => { p.f0 = p.fmarks[k]; });
    say(tr('Marker M{0} selected: f0 = {1}.', k + 1, markText(state.project.f0)));
  };
  /** Element tuned by dragging a marker: the selected one if it can be, else the last that can. */
  const markElement = () => {
    if (state.selected > 0 && dragKind(state.selected) === 'tune') return state.selected - 1;
    for (let i = state.project.elements.length; i > 0; i -= 1) if (dragKind(i) === 'tune') return i - 1;
    return -1;
  };
  const drawMarksBox = () => {
    const list = marksOf(state.project);
    const box = $('marks-box');
    const shape = `${list.length} ${SmithI18n.lang}`;
    if (shape !== marksShape || !box.firstChild) {
      marksShape = shape;
      box.innerHTML = list.map((_, k) => `<div class="row band-row"><label for="mk-f-${k}">${esc(markName(k))}</label><input class="vf" id="mk-f-${k}" autocomplete="off" spellcheck="false">`
          + `<button type="button" class="btn sm" data-dip="${k}" title="${esc(tr('Move to the nearest dip of the sweep'))}">${tr('Dip')}</button>`
          + `<button type="button" class="btn sm" data-del="${k}" aria-label="${esc(tr('Remove marker {0}', k + 1))}">×</button></div>`).join('')
        + '<div id="marks-table"></div>'
        + `<div class="actions"><button type="button" class="btn sm" id="mk-add"${list.length >= net.MAX_MARKS ? ' disabled' : ''}>${tr('Add a marker')}</button></div>`
        + `<p class="info">${tr('Click a frequency plot, or Shift+click the curve on the chart, to place a marker. Drag it on a plot to change its frequency (Shift: snap to a dip), or on the chart to tune the selected element at that frequency.')}</p>`;
    }
    list.forEach((f, k) => {
      const input = $(`mk-f-${k}`);
      if (document.activeElement === input && input.dataset.dirty === '1') return;
      input.value = markText(f);
      input.removeAttribute('aria-invalid');
    });
    $('marks-table').innerHTML = list.length ? `<table class="bands-table"><thead><tr><th></th><th class="num">Z (Ω)</th><th class="num">RL</th><th class="num">VSWR</th></tr></thead><tbody>`
      + list.map((f, k) => {
        const m = net.inputAt(state.project, f);
        return `<tr data-mark="${k}" class="${isMarkActive(state.project, k) ? 'active' : ''}"><td><button type="button" class="btn sm" aria-pressed="${isMarkActive(state.project, k)}">${esc(markName(k))}</button></td><td class="num">${esc(eng.formatCx(m.z, 3))}</td><td class="num">${esc(fmtRl(m.rl))}</td><td class="num">${esc(fmtVswr(m.vswr))}</td></tr>`;
      }).join('') + '</tbody></table>' : '';
  };
  $('marks-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('marks-box').addEventListener('change', (ev) => {
    const t = ev.target;
    const m = /^mk-f-(\d+)$/.exec(t.id);
    if (!m) return;
    t.dataset.dirty = '';
    const v = eng.parse(t.value, 'Hz');
    if (!(v > 0 && Number.isFinite(v))) { t.setAttribute('aria-invalid', 'true'); return; }
    change((p) => { setMark(p, Number(m[1]), v); });
  });
  $('marks-box').addEventListener('click', (ev) => {
    const row = ev.target.closest('tr[data-mark]');
    if (row) { selectMark(Number(row.dataset.mark)); return; }
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.id === 'mk-add') addMark(state.project.f0);
    else if (t.dataset.del != null) change((p) => { const at = Number(t.dataset.del); p.fmarks.splice(at, 1); if (p.fmarkLabels) { p.fmarkLabels.splice(at, 1); if (!p.fmarkLabels.some(Boolean)) delete p.fmarkLabels; } });
    else if (t.dataset.dip != null) {
      const k = Number(t.dataset.dip);
      if (!model.sweep) { say(tr('Turn on the frequency sweep first.'), true); return; }
      const f = net.nearestDip(model.sweep, state.project.fmarks[k]);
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
      return `<tr data-node="${i}" aria-selected="${state.selected === i}"><td>${nodeName(i)}<span class="sub">${esc(sub)}</span></td><td class="num">${esc(K.isFinite(m.z) ? fmtCx(m.z) : '∞')}</td><td class="num">${esc(sig(m.q, 3))}</td></tr>`;
    }).join('');
    const lone = p.dps.length <= 1;
    $('tbl-dps').innerHTML = p.dps.map((z, k) => {
      const name = `DP${k + 1}`;
      const sub = k === p.dp ? `<span class="sub">${esc(describeLoad(p.load))}</span>` : '';
      return `<tr data-dp="${k}" aria-selected="${k === p.dp}"><td>${name}${sub}</td><td class="num">${esc(K.isFinite(z) ? fmtCx(z) : '∞')}</td>`
        + `<td class="num"><button type="button" class="dp-del" data-del="${k}"${lone ? ' disabled' : ''} aria-label="${esc(tr('Remove {0}', name))}">×</button></td></tr>`;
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
    $('btn-undo').disabled = !history.undo.length;
    $('btn-redo').disabled = !history.redo.length;
    $('btn-plots').setAttribute('aria-pressed', String(state.plots));
    drawSweepBox();
    drawBandsBox();
  };

