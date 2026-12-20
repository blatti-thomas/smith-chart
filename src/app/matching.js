  /* --- Side panels: matching and preferred values ------------------------------------------ */

  const families = () => [['L', tr('L network')], ['pi', tr('π network, specified Q')], ['T', tr('T network, specified Q')], ['stub', tr('Line + stub')], ['stub2', tr('Double stub')], ['quarter', tr('Quarter-wave')], ['line', tr('Line + reactance')]];
  const character = (c) => ({ lowpass: tr('low-pass'), highpass: tr('high-pass'), mixed: tr('mixed'), lines: tr('lines') })[c];
  state.match = { family: 'L', rt: null, xt: 0, q: 5, zcLine: null, zcStub: null, spacing: 45, rlMin: 10, sort: 'bw', results: [], reason: '', preview: -1, previewPaths: null, formKey: '' };
  state.eseries = prefs.eseries;

  const matchBase = (p) => ({ ...p, elements: p.elements.filter((el) => !el.matchCell) });
  const computeMatch = () => {
    const ms = state.match;
    const p = matchBase(state.project);
    const zl = net.inputAt(p, p.f0).z;
    const zt = K.make(ms.rt == null ? p.z0 : ms.rt, ms.xt);
    const res = match.synthesize(ms.family, { zl, zt, f: p.f0, q: ms.q, zcLine: ms.zcLine || p.z0, zcStub: ms.zcStub || p.z0, spacing: ms.spacing });
    ms.reason = res.reason || '';
    ms.results = res.solutions.map((s) => ({ ...s, score: match.assess(p, s.elements, { zt, rlMin: ms.rlMin }) }));
    ms.results.sort(ms.sort === 'q' ? (a, b) => a.score.qMax - b.score.qMax : (a, b) => b.score.fbw - a.score.fbw);
    ms.preview = -1;
    ms.previewPaths = null;
  };

  const drawMatch = (force) => {
    const ms = state.match;
    const p = state.project;
    if (!$('card-match').open) { $('match-form').innerHTML = ''; $('match-results').innerHTML = ''; ms.results = []; ms.formKey = ''; ms.preview = -1; return; }
    computeMatch();
    const local = (get, set, extra = {}) => ({ local: true, get, set, ...extra });
    const plain = { text: (v) => sig(v, 5).replace('−', '-') };
    let form = selectRow('m-family', tr('Network'), families(), ms.family, (v) => { ms.family = v; drawSide(true); });
    form += fieldRow('m-rt', tr('Target R'), local(() => (ms.rt == null ? p.z0 : ms.rt), (v) => { ms.rt = v; }, { unit: 'Ω' }));
    form += fieldRow('m-xt', tr('Target X'), local(() => ms.xt, (v) => { ms.xt = v; }, { unit: 'Ω', ok: (v) => Number.isFinite(v), step: (v, d) => v + d * 0.01 * Math.max(Math.abs(v), p.z0 * 0.1) }));
    if (ms.family === 'pi' || ms.family === 'T') form += fieldRow('m-q', tr('Specified Q'), local(() => ms.q, (v) => { ms.q = v; }, { unit: '', ...plain }));
    if (['stub', 'stub2', 'quarter', 'line'].includes(ms.family)) form += fieldRow('m-zcl', tr('Line Zc'), local(() => ms.zcLine || p.z0, (v) => { ms.zcLine = v; }, { unit: 'Ω' }));
    if (ms.family === 'stub' || ms.family === 'stub2') form += fieldRow('m-zcs', tr('Stub Zc'), local(() => ms.zcStub || p.z0, (v) => { ms.zcStub = v; }, { unit: 'Ω' }));
    if (ms.family === 'stub2') form += fieldRow('m-sp', tr('Spacing'), local(() => ms.spacing, (v) => { ms.spacing = v; }, { unit: '°', text: (v) => `${sig(v, 5)}°`, step: stepAdd(1) }));
    form += fieldRow('m-rl', tr('Band at RL ≥'), local(() => ms.rlMin, (v) => { ms.rlMin = v; }, { unit: 'dB', text: (v) => `${sig(v)} dB`, step: stepAdd(1) }));
    form += selectRow('m-sort', tr('Sort by'), [['bw', tr('bandwidth')], ['q', tr('lowest Q')]], ms.sort, (v) => { ms.sort = v; drawSide(true); });
    const formBox = $('match-form');
    if (force || ms.formKey !== ms.family || !formBox.firstChild) {
      formBox.innerHTML = form;
      ms.formKey = ms.family;
    } else {
      for (const [id, def] of fields) {
        const input = $(id);
        if (!input || !id.startsWith('m-') || (document.activeElement === input && input.dataset.dirty === '1')) continue;
        input.value = showField(def);
        input.removeAttribute('aria-invalid');
      }
    }

    const base = matchBase(p);
    const zinNow = net.inputAt(base, p.f0).z;
    let out = `<p class="info">${tr('Match from <b>{0}</b>. Applying a solution replaces the previous automatic π or T network.', esc(fmtZ(zinNow)))}</p>`;
    if (!ms.results.length) out += `<p class="info">${esc(ms.reason || tr('No solution.'))}</p>`;
    ms.results.forEach((r, i) => {
      const sc = r.score;
      const open = sc.openLow || sc.openHigh;
      const band = sc.bw > 0 ? `${open ? '> ' : ''}${eng.format(sc.bw, 'Hz', 3)} (${sig(sc.fbw * 100, 3)} %)` : '-';
      const chain = r.elements.map((e) => describe(e, p.f0)).join(' → ');
      out += `<div class="sol" data-sol="${i}" tabindex="0"><div class="sol-main"><div class="sol-title">${esc(chain)}</div><div class="sol-meta">${tr('{0} · Q {1} · band {2}', character(sc.character), esc(sig(sc.qMax, 3)), esc(band))}</div></div>${button(`m-apply-${i}`, tr('Apply'), () => applySolution(i))}</div>`;
    });
    $('match-results').innerHTML = out;
  };

  const applySolution = (i) => {
    const els = io.parse(io.stringify(state.match.results[i].elements));
    if (matchBase(state.project).elements.length + els.length > 200) {
      say(tr('At most 200 elements.'), true);
      return;
    }
    const cell = state.match.family === 'pi' || state.match.family === 'T';
    change((p) => {
      p.elements = [...matchBase(p).elements, ...els.map((el) => cell ? { ...el, matchCell: true } : el)];
      state.selected = -1;
    });
  };
  const setPreview = (i) => {
    const ms = state.match;
    if (ms.preview === i) return;
    ms.preview = i;
    ms.previewPaths = null;
    if (i >= 0 && ms.results[i]) {
      const p = matchBase(state.project);
      const trial = { ...p, elements: [...p.elements, ...ms.results[i].elements] };
      ms.previewPaths = ms.results[i].elements.map((_, k) => net.trajectory(trial, p.elements.length + k).map((s) => s.gamma));
    }
    drawPreview();
  };
  const drawPreview = () => {
    const ms = state.match;
    const layer = $('l-preview');
    if (!ms || ms.preview < 0 || !ms.previewPaths) { layer.innerHTML = ''; return; }
    let out = '';
    for (const gammas of ms.previewPaths) out += `<path class="traj preview" d="${CR.polyD(state.view, gammas)}"/>`;
    const lastPath = ms.previewPaths[ms.previewPaths.length - 1];
    const end = lastPath && lastPath[lastPath.length - 1];
    if (end && K.isFinite(end)) { const q = CR.toPx(state.view, end); out += `<circle class="pt-mark" cx="${q.x.toFixed(1)}" cy="${q.y.toFixed(1)}" r="4.5"/>`; }
    layer.innerHTML = out;
  };
  const matchBox = $('match-results');
  const solOf = (ev) => { const s = ev.target.closest && ev.target.closest('.sol'); return s ? Number(s.dataset.sol) : -1; };
  matchBox.addEventListener('pointerover', (ev) => setPreview(solOf(ev)));
  matchBox.addEventListener('pointerleave', () => setPreview(-1));
  matchBox.addEventListener('focusin', (ev) => setPreview(solOf(ev)));
  matchBox.addEventListener('focusout', () => setPreview(-1));
  matchBox.addEventListener('keydown', (ev) => { if (ev.key === 'Enter' && ev.target.classList.contains('sol')) applySolution(Number(ev.target.dataset.sol)); });

  const drawEseries = () => {
    const box = $('eseries-box');
    if (!$('card-eseries').open) { box.innerHTML = ''; return; }
    const p = state.project;
    const { elements, changes } = eseries.snapElements(p.elements, state.eseries);
    let out = selectRow('e-series', tr('Series'), [['E12', 'E12 (10 %)'], ['E24', 'E24 (5 %)'], ['E96', 'E96 (1 %)']], state.eseries, (v) => { state.eseries = v; savePrefs(); drawSide(true); });
    if (!changes.length) out += `<p class="info">${tr('All R, L and C of the network are already in this series.')}</p>`;
    else {
      const before = model.nodes[model.nodes.length - 1];
      const after = net.inputAt({ ...p, elements });
      const unitOf = (ch) => { const k = p.elements[ch.index].kind; return ch.key === 'r' || k === 'R' ? 'Ω' : ch.key === 'l' || k === 'L' ? 'H' : 'F'; };
      out += '<dl class="kv">';
      for (const ch of changes) out += `<dt>${nodeName(ch.index + 1)}</dt><dd>${esc(eng.format(ch.from, unitOf(ch)))} → <b>${esc(eng.format(ch.to, unitOf(ch)))}</b></dd>`;
      out += `<dt>${esc(tr('|Γ| at f₀'))}</dt><dd>${esc(fmtGammaDb(before.mag))} → <b>${esc(fmtGammaDb(after.mag))}</b></dd>`;
      out += `<dt>${esc(tr('Return loss'))}</dt><dd>${esc(fmtDb(before.rl))} → <b>${esc(fmtDb(after.rl))}</b></dd>`;
      out += `<dt>VSWR</dt><dd>${esc(before.vswr == null ? '—' : sig(before.vswr))} → <b>${esc(after.vswr == null ? '—' : sig(after.vswr))}</b></dd></dl>`;
      out += `<div class="actions">${button('e-apply', tr('Apply rounding'), () => change((q) => { q.elements = eseries.snapElements(q.elements, state.eseries).elements; }))}</div>`;
    }
    box.innerHTML = out;
  };

