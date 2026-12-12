  /* --- Inspector panels ---------------------------------------------------------------------- */

  const equivalent = (eq, joiner) => {
    if (!eq) return '-';
    const r = eng.format(eq.r, 'Ω');
    if (!eq.reactive) return r;
    return `${r} ${joiner} ${eng.format(eq.reactive.value, eq.reactive.kind === 'L' ? 'H' : 'F')}`;
  };

  const showReadout = () => {
    const p = state.project;
    let m;
    let title;
    if (state.hover && state.hover.node < 0 && state.sweepIdx < 0) {
      m = rf.metrics(rf.stFromGamma(state.hover.gamma, p.z0), p.z0, p.f0);
      title = tr('Cursor');
    } else if (state.sweepIdx >= 0 && model.sweep && !(state.hover && state.hover.node >= 0)) {
      m = model.sweep[state.sweepIdx];
      title = tr('Sweep · {0}', eng.format(m.f, 'Hz'));
    } else {
      const i = state.hover ? state.hover.node : (state.selected >= 0 ? state.selected : model.nodes.length - 1);
      m = model.nodes[i];
      title = i === 0 ? tr('{0} · load', nodeName(i)) : i === model.nodes.length - 1 ? tr('{0} · input', nodeName(i)) : `${nodeName(i)} · ${describe(p.elements[i - 1], p.f0)}`;
    }
    $('cursor-title').textContent = title;
    const rows = [
      ['Z', fmtZ(m.z)],
      ['Y', fmtY(m.y)],
      ['Γ', `${fmtGammaDb(m.mag)} ∠ ${m.ang == null ? '—' : `${m.ang.toFixed(2).replace('-', '−')}°`}`],
      ['VSWR', m.vswr == null ? '—' : sig(m.vswr)],
      [tr('Return loss'), fmtDb(m.rl)],
      [tr('Mismatch loss'), fmtDb(m.ml)],
      ['Q', sig(m.q)],
      [tr('normalized z'), fmtCx(m.zn)],
      [tr('normalized y'), fmtCx(m.yn)],
      [tr('Series equivalent'), equivalent(m.series, '+')],
      [tr('Parallel equivalent'), equivalent(m.parallel, '//')],
    ];
    $('cursor-list').innerHTML = rows.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`).join('');
    $('cursor-flag').innerHTML = m.active ? `<span class="flag">${esc(tr('▲ Active / unstable: |Γ| > 1'))}</span>` : '';
  };

  const sweepFields = new Map();
  const drawSweepBox = () => {
    const s = state.project.sweep;
    const box = $('sweep-box');
    const defs = [
      ['sw-start', tr('Start'), 'Hz', () => s.start, (v) => { state.project.sweep.start = v; }],
      ['sw-stop', tr('Stop'), 'Hz', () => s.stop, (v) => { state.project.sweep.stop = v; }],
      ['sw-points', tr('Points'), '', () => s.points, (v) => { state.project.sweep.points = Math.round(Math.min(2001, Math.max(2, v))); }],
    ];
    sweepFields.clear();
    defs.forEach(([id, , unit, get, set]) => sweepFields.set(id, { unit, get, set }));
    if (!box.firstChild) {
      box.innerHTML = `<div class="row"><label for="sw-on">${tr('Plot')}</label><input type="checkbox" id="sw-on"><span class="empty" style="flex:1">${tr('plots at the network input')}</span></div>`
        + defs.map(([id, label]) => `<div class="row"><label for="${id}">${label}</label><input class="vf" id="${id}" autocomplete="off" spellcheck="false"></div>`).join('')
        + `<div class="row"><label for="sw-scale">${tr('Scale')}</label><select id="sw-scale"><option value="lin">${tr('Linear')}</option><option value="log">${tr('Logarithmic')}</option></select></div>`
        + '<div class="actions"><button type="button" class="btn sm" id="sw-around">f₀ ± 20 %</button><button type="button" class="btn sm" id="sw-octave">f₀ / 2 … 2 · f₀</button></div>';
    }
    $('sw-on').checked = s.on;
    $('sw-scale').value = s.scale === 'log' ? 'log' : 'lin';
    for (const [id, def] of sweepFields) {
      const input = $(id);
      if (document.activeElement === input && input.dataset.dirty === '1') continue;
      input.value = def.unit ? eng.format(def.get(), def.unit, 5) : String(def.get());
      input.removeAttribute('aria-invalid');
    }
  };
  $('sweep-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('sweep-box').addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'sw-on') { change((p) => { p.sweep.on = t.checked; }); return; }
    if (t.id === 'sw-scale') { change((p) => { p.sweep.scale = t.value; }); return; }
    const def = sweepFields.get(t.id);
    if (!def) return;
    const v = eng.parse(t.value, def.unit);
    t.dataset.dirty = '';
    if (v > 0 && Number.isFinite(v)) { t.removeAttribute('aria-invalid'); change(() => def.set(v)); } else t.setAttribute('aria-invalid', 'true');
  });
  $('sweep-box').addEventListener('click', (ev) => {
    const around = (lo, hi) => change((p) => { p.sweep.on = true; p.sweep.start = p.f0 * lo; p.sweep.stop = p.f0 * hi; });
    if (ev.target.id === 'sw-around') around(0.8, 1.2);
    if (ev.target.id === 'sw-octave') around(0.5, 2);
  });

