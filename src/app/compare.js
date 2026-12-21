  /* --- Comparison traces ------------------------------------------------------------------- */

  /* Files drawn over the chart and the plots without changing the load, e.g. a measurement
   * against the simulated network or against a theoretical file. Their gap is taken to the
   * reference: the trace marked "Reference", else the input of the network. */

  const overlaysOfProject = () => state.project.overlays || [];
  /** Add a file as a comparison trace. opts: { port (1 or 2, else the choice under "Load from
   *  a file"), ref (use it as the reference) }. The sweep is turned on over its range when off. */
  const addOverlayText = (text, name, opts = {}) => {
    const list = overlaysOfProject();
    if (list.length >= net.MAX_OVERLAYS) throw new Error(tr('At most {0} comparison traces: remove one first.', net.MAX_OVERLAYS));
    const port = opts.port === 1 || opts.port === 2 ? opts.port : Number($('sel-port').value);
    const r = io.readDataFile(text, name, { port });
    const points = ops.decimate(r.points, opts.maxPoints);
    const used = list.map((o) => o.color);
    const color = opts.color || net.OVERLAY_COLORS.find((c) => !used.includes(c)) || net.OVERLAY_COLORS[list.length % net.OVERLAY_COLORS.length];
    const label = typeof opts.label === 'string' && opts.label.trim() ? opts.label.trim().slice(0, 60) : String(name).replace(/\.[^.]*$/, '').slice(0, 60);
    change((p) => {
      const next = [...(p.overlays || []), { name: label, points, color, ...(opts.style ? { style: opts.style } : {}), ...(opts.hidden ? { hidden: true } : {}) }];
      if (opts.ref) next.forEach((o, k) => { if (k === next.length - 1) o.ref = true; else delete o.ref; });
      p.overlays = next;
      const lo = points[0].f;
      const hi = points[points.length - 1].f;
      if (!p.sweep.on && hi > lo) p.sweep = { ...p.sweep, on: true, start: lo, stop: hi, points: Math.min(2001, Math.max(2, points.length)), scale: 'lin' };
    });
    say(tr('"{0}": {1} points added as comparison trace T{2} ({3}).', name, points.length, list.length + 1, dataNote(r, port)));
    return list.length;
  };
  $('file-overlay').addEventListener('change', (ev) => readFile(ev.target, addOverlayText));

  const fmtGap = {
    gamma: (v) => (Number.isFinite(v) ? sig(v, 3) : '-'),
    db: (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${sig(v, 3)} dB` : '-'),
    phase: (v) => (Number.isFinite(v) ? `${v > 0 ? '+' : ''}${sig(v, 3)}°` : '-'),
  };
  // 16 x 16 stroke icons: eye (the slash only shows while the trace is hidden) and target (reference trace)
  const ICON_EYE = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M1 8s2.5-4.5 7-4.5S15 8 15 8s-2.5 4.5-7 4.5S1 8 1 8z"/><circle cx="8" cy="8" r="2"/><path class="slash" d="M2.5 13.5l11-11"/></svg>';
  const ICON_TARGET = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="1.8"/><path d="M8 .5v3M8 12.5v3M.5 8h3M12.5 8h3"/></svg>';
  for (const button of document.querySelectorAll('[data-measured-visibility]')) {
    button.innerHTML = ICON_EYE;
    button.addEventListener('click', () => {
      if (state.project.load.kind === 'table') change((p) => { p.load.hidden = !p.load.hidden; });
    });
  }
  let compareShape = '';
  const drawCompareBox = () => {
    const p = state.project;
    const list = overlaysOfProject();
    const box = $('compare-box');
    const shape = `${list.length} ${SmithI18n.lang}`;
    if (shape !== compareShape || !box.firstChild) {
      compareShape = shape;
      box.innerHTML = list.map((_, k) => `<div class="row band-row"><label for="ov-name-${k}" id="ov-tag-${k}">T${k + 1}</label><input class="vf" id="ov-name-${k}" autocomplete="off" spellcheck="false" aria-label="${esc(tr('Name of trace {0}', k + 1))}">`
          + `<button type="button" class="btn sm" data-del="${k}" aria-label="${esc(tr('Remove trace {0}', k + 1))}">×</button></div>`
          + `<div class="row band-row band-style"><label></label><input type="color" id="ov-color-${k}" data-k="${k}" aria-label="${esc(tr('Color of trace {0}', k + 1))}">`
          + `<button type="button" class="btn sm" data-show="${k}" title="${esc(tr('Shown'))}" aria-label="${esc(tr('Shown'))}">${ICON_EYE}</button>`
          + `<button type="button" class="btn sm" data-ref="${k}" title="${esc(tr('Take the gaps of the other traces to this one instead of the network'))}" aria-label="${esc(tr('Reference'))}">${ICON_TARGET}</button></div>`).join('')
        + '<div id="compare-table"></div>'
        + `<p class="info">${esc(list.length
          ? tr('|ΔΓ| is the distance between the two points on the chart, Δ|Γ| the ratio of their magnitudes in dB, Δφ the difference of their phases.')
          : tr('Add a measured or theoretical file (.s1p, .s2p, CITI or CSV) to draw it over the chart and the plots and read its gap to the network, without changing the load. A file dropped on this card is added here.'))}</p>`;
    }
    list.forEach((o, k) => {
      const name = $(`ov-name-${k}`);
      if (!(document.activeElement === name && name.dataset.dirty === '1')) name.value = o.name;
      $(`ov-tag-${k}`).style.color = o.color;
      $(`ov-color-${k}`).value = o.color;
      box.querySelector(`[data-show="${k}"]`).setAttribute('aria-pressed', String(!o.hidden));
      box.querySelector(`[data-ref="${k}"]`).setAttribute('aria-pressed', String(Boolean(o.ref)));
    });
    const table = $('compare-table');
    if (!table) return;
    const report = model.overlays ? model.overlays.report : [];
    if (!report.length) { table.innerHTML = ''; return; }
    const ref = model.overlays.ref;
    const refName = ref >= 0 ? overlayName(ref) : tr('input of the network');
    const cells = (d) => (d ? `<td class="num">${esc(fmtGap.gamma(d.dGamma))}</td><td class="num">${esc(fmtGap.db(d.dDb))}</td><td class="num">${esc(fmtGap.phase(d.dPhase))}</td>`
      : `<td class="num empty" colspan="3">${esc(tr('outside the range'))}</td>`);
    const rows = report.map((r) => {
      const o = list[r.index];
      const tag = `<td style="color:${o.color}"><b>${esc(overlayName(r.index))}</b></td>`;
      let out = `<tr>${tag}<td>f₀</td>${cells(r.f0)}</tr>`;
      r.marks.forEach((d, j) => { if (!isMarkActive(p, j)) out += `<tr><td></td><td>${esc(markName(j))}</td>${cells(d)}</tr>`; });
      const all = r.overall;
      out += all
        ? `<tr><td></td><td>${esc(tr('max'))}</td><td class="num">${esc(fmtGap.gamma(all.maxGamma))}</td><td class="num">${esc(fmtGap.db(all.maxDb))}</td><td class="num">${esc(fmtGap.phase(all.maxPhase))}</td></tr>`
          + `<tr><td></td><td>RMS</td><td class="num">${esc(fmtGap.gamma(all.rmsGamma))}</td><td class="empty" colspan="2">${esc(tr('max |ΔΓ| at {0}', eng.format(all.fMax, 'Hz', 4)))}</td></tr>`
        : `<tr><td></td><td colspan="4" class="empty">${esc(tr('No frequency in common with the reference.'))}</td></tr>`;
      return out;
    }).join('');
    table.innerHTML = `<p class="info">${esc(tr('Gap to: {0}', refName))}</p><table class="bands-table"><thead><tr><th></th><th></th><th class="num">|ΔΓ|</th><th class="num">Δ|Γ|</th><th class="num">Δφ</th></tr></thead><tbody>${rows}</tbody></table>`;
  };
  $('compare-box').addEventListener('input', (ev) => { if (ev.target.classList.contains('vf')) ev.target.dataset.dirty = '1'; });
  $('compare-box').addEventListener('change', (ev) => {
    const t = ev.target;
    let m = /^ov-name-(\d+)$/.exec(t.id);
    if (m) { t.dataset.dirty = ''; change((p) => { p.overlays[Number(m[1])].name = t.value.trim().slice(0, 60); }); return; }
    m = /^ov-color-(\d+)$/.exec(t.id);
    if (m && /^#[0-9a-f]{6}$/i.test(t.value)) change((p) => { p.overlays[Number(m[1])].color = t.value.toLowerCase(); });
  });
  $('compare-box').addEventListener('click', (ev) => {
    const t = ev.target.closest('button');
    if (!t) return;
    if (t.dataset.del != null) change((p) => { p.overlays.splice(Number(t.dataset.del), 1); });
    else if (t.dataset.show != null) change((p) => { const o = p.overlays[Number(t.dataset.show)]; if (o.hidden) delete o.hidden; else o.hidden = true; });
    else if (t.dataset.ref != null) {
      const k = Number(t.dataset.ref);
      change((p) => { p.overlays.forEach((o, j) => { if (j === k && !o.ref) o.ref = true; else delete o.ref; }); });
    }
  });

