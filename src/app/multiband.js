  /* --- Multi-band matching panel ---------------------------------------------------------- */

  state.optResult = null;    // summary of the last optimization
  let bandsShape = '';
  const bandsOf = (p) => { if (!p.bands) p.bands = { on: false, rlGoal: 10, list: [] }; return p.bands; };
  const optimisable = (p) => p.elements.map((el, i) => (el.opt && net.optParams(el, p).length ? i : -1)).filter((i) => i >= 0);
  const fmtRl = (v) => (Number.isFinite(v) ? `${sig(v, 3)} dB` : '∞');
  const fmtVswr = (v) => (Number.isFinite(v) ? sig(v, 3) : '∞');

  const drawBandsBox = () => {
    const p = state.project;
    const b = p.bands || { on: false, rlGoal: 10, list: [] };
    const box = $('bands-box');
    const shape = `${b.list.length} ${SmithI18n.lang}`;
    if (shape !== bandsShape || !box.firstChild) {
      bandsShape = shape;
      box.innerHTML = `<div class="row"><label for="bd-on">${tr('Assess')}</label><input type="checkbox" id="bd-on"><span class="empty" style="flex:1">${tr('bands on the chart and the plots')}</span></div>`
        + b.list.map((_, k) => `<div class="row band-row"><label>B${k + 1}</label><input class="vf" id="bd-start-${k}" aria-label="${esc(tr('Start of band {0}', k + 1))}" autocomplete="off" spellcheck="false"><span>…</span><input class="vf" id="bd-stop-${k}" aria-label="${esc(tr('Stop of band {0}', k + 1))}" autocomplete="off" spellcheck="false"><button type="button" class="btn sm" data-del="${k}" aria-label="${esc(tr('Remove band {0}', k + 1))}">×</button></div>`
          + `<div class="row band-row band-style"><label></label><input type="color" id="bd-color-${k}" data-style="color" data-k="${k}" aria-label="${esc(tr('Color of band {0}', k + 1))}"><select id="bd-width-${k}" data-style="width" data-k="${k}" aria-label="${esc(tr('Width of band {0}', k + 1))}">${[0.5, 0.75, 1, 1.5, 2, 3, 4].map((w) => `<option value="${w}">× ${w}</option>`).join('')}</select><select id="bd-dash-${k}" data-style="dash" data-k="${k}" aria-label="${esc(tr('Line style of band {0}', k + 1))}"><option value="solid">${esc(tr('Solid'))}</option><option value="dashed">${esc(tr('Dashed'))}</option><option value="dotted">${esc(tr('Dotted'))}</option></select><button type="button" class="btn sm" data-reset="${k}" aria-label="${esc(tr('Default style of band {0}', k + 1))}">↺</button></div>`).join('')
        + `<div class="row"><label for="bd-goal">${tr('RL goal')}</label><input class="vf" id="bd-goal" autocomplete="off" spellcheck="false"></div>`
        + `<div class="actions"><button type="button" class="btn sm" id="bd-add"${b.list.length >= 8 ? ' disabled' : ''}>${tr('Add a band')}</button><button type="button" class="btn sm" id="bd-opt">${tr('Optimize')}</button></div>`;
    }
    $('bd-on').checked = b.on;
    $('bd-on').disabled = !b.list.length;
    const put = (id, text) => {
      const input = $(id);
      if (document.activeElement === input && input.dataset.dirty === '1') return;
      input.value = text;
      input.removeAttribute('aria-invalid');
    };
    b.list.forEach((band, k) => { put(`bd-start-${k}`, eng.format(band.start, 'Hz', 5)); put(`bd-stop-${k}`, eng.format(band.stop, 'Hz', 5)); });
    put('bd-goal', `${sig(b.rlGoal, 4)} dB`);
    b.list.forEach((band, k) => {
      $(`bd-color-${k}`).value = band.color || themeColor('--sweep');
      $(`bd-width-${k}`).value = String(band.width || 1);
      $(`bd-dash-${k}`).value = band.dash || 'solid';
    });

    const idx = optimisable(p);
    let out = '';
    if (model.bands) {
      out += `<table class="bands-table"><thead><tr><th>${tr('Band')}</th><th class="num">${tr('Min RL')}</th><th class="num">${tr('Max VSWR')}</th><th></th></tr></thead><tbody>`
        + model.bands.report.map((r, k) => `<tr><td${b.list[k] && b.list[k].color ? ` style="color:${b.list[k].color}"` : ''}>B${k + 1}</td><td class="num">${esc(fmtRl(r.rlMin))}</td><td class="num">${esc(fmtVswr(r.vswrMax))}</td><td>${r.rlMin >= b.rlGoal ? '✓' : `✗ <span class="empty">${esc(tr('at {0}', eng.format(r.fWorst, 'Hz', 4)))}</span>`}</td></tr>`).join('')
        + '</tbody></table>';
    } else if (!b.list.length) out += `<p class="empty">${tr('Add the bands to cover (e.g. 863 … 870 MHz and 2.4 … 2.4835 GHz), check "Optimize" in the editor of the elements to tune, then run the optimizer: it looks for the values that maximize the worst RL over all the bands at once.')}</p>`;
    out += `<p class="info">${idx.length ? tr('Tuned by the optimizer: {0}.', idx.map((i) => esc(`${nodeName(i + 1)} (${kindName(p.elements[i])})`)).join(', ')) : tr('No element checked "Optimize" (element editor).')}</p>`;
    if (state.optResult) out += `<p class="info">${state.optResult}</p>`;
    $('bands-report').innerHTML = out;
  };

  $('bands-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('bands-box').addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.id === 'bd-on') { change((p) => { bandsOf(p).on = t.checked; }); return; }
    if (t.dataset.style) {
      const key = t.dataset.style;
      change((p) => {
        const band = bandsOf(p).list[Number(t.dataset.k)];
        if (!band) return;
        const value = key === 'width' ? Number(t.value) : t.value;
        if (value === 1 || value === 'solid') delete band[key]; else band[key] = value;
      });
      return;
    }
    if (!t.classList.contains('vf')) return;
    t.dataset.dirty = '';
    if (t.id === 'bd-goal') {
      const v = eng.parse(String(t.value).replace(/\s*dB\s*$/i, ''), '');
      if (v > 0 && Number.isFinite(v)) change((p) => { bandsOf(p).rlGoal = v; }); else t.setAttribute('aria-invalid', 'true');
      return;
    }
    const m = /^bd-(start|stop)-(\d+)$/.exec(t.id);
    if (!m) return;
    const v = eng.parse(t.value, 'Hz');
    if (!(v > 0 && Number.isFinite(v))) { t.setAttribute('aria-invalid', 'true'); return; }
    change((p) => {
      const band = bandsOf(p).list[Number(m[2])];
      if (!band) return;
      band[m[1]] = v;
      if (band.stop < band.start) [band.start, band.stop] = [band.stop, band.start];
    });
  });
  $('bands-box').addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.del != null) {
      state.optResult = null;
      change((p) => { const b = bandsOf(p); b.list.splice(Number(t.dataset.del), 1); if (!b.list.length) b.on = false; });
      return;
    }
    if (t.dataset.reset != null) {
      change((p) => { const band = bandsOf(p).list[Number(t.dataset.reset)]; if (band) { delete band.color; delete band.width; delete band.dash; } });
      return;
    }
    if (t.id === 'bd-add') {
      state.optResult = null;
      change((p) => {
        const b = bandsOf(p);
        const last = b.list[b.list.length - 1];
        const centre = last ? last.stop * 1.5 : p.f0;
        b.list.push({ start: centre * 0.97, stop: centre * 1.03 });
        b.on = true;
      });
      return;
    }
    if (t.id === 'bd-opt') runOptimiser();
  });

