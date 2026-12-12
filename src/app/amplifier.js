  /* --- Amplifier panel ---------------------------------------------------------------------- */

  const gainKinds = () => [['available', tr('Available gain (source plane)'), 'GA'], ['operating', tr('Operating power gain (load plane)'), 'GP'], ['unilateral-source', tr('Unilateral, source side'), 'GS'], ['unilateral-load', tr('Unilateral, load side'), 'GL']];
  const gainTag = (kind) => (gainKinds().find((k) => k[0] === kind) || gainKinds()[0])[2];
  const plainCx = (z) => ({ re: z.re, im: z.im });
  const exampleDevice = () => ({
    s: { s11: plainCx(K.polar(0.121, -149)), s12: plainCx(K.polar(0.108, 59.4)), s21: plainCx(K.polar(3.756, 78.9)), s22: plainCx(K.polar(0.41, -54.5)) },
    noise: { nfmin: 3.6, gopt: plainCx(K.polar(0.42, 39.1)), rn: 0.98 },
    stab: { source: true, load: true }, gains: [], nfs: [],
  });
  state.ampKind = 'available';
  state.device = null;

  /* Table and plots over the frequencies of the imported .s2p file. Ink only:
   * the two curves of a plot differ by their dash pattern, named in the title. */
  state.ampLog = false;
  const AF = { W: 300, H: 118, mg: { l: 34, r: 8, t: 18, b: 17 }, fx: null, rows: null };
  const afPlot = (id, title, rows, series, lo, hi, ref) => {
    const { W, H, mg, fx } = AF;
    const fy = (v) => mg.t + (hi - v) / (hi - lo) * (H - mg.t - mg.b);
    let s = `<defs><clipPath id="clip-${id}"><rect x="${mg.l}" y="${mg.t}" width="${W - mg.l - mg.r}" height="${H - mg.t - mg.b}"/></clipPath></defs>`;
    for (const v of CR.ticks(lo, hi, 3)) s += `<line class="p-grid" x1="${mg.l}" x2="${W - mg.r}" y1="${fy(v).toFixed(1)}" y2="${fy(v).toFixed(1)}"/><text class="p-tick" x="${mg.l - 4}" y="${(fy(v) + 3).toFixed(1)}" text-anchor="end">${esc(sig(v, 3))}</text>`;
    s += `<line class="p-axis" x1="${mg.l}" x2="${W - mg.r}" y1="${H - mg.b}" y2="${H - mg.b}"/>`;
    s += `<text class="p-tick" x="${mg.l}" y="${H - 4}">${esc(eng.format(rows[0].f, 'Hz', 3))}</text><text class="p-tick" x="${W - mg.r}" y="${H - 4}" text-anchor="end">${esc(eng.format(rows[rows.length - 1].f, 'Hz', 3))}</text>`;
    if (ref != null && ref > lo && ref < hi) s += `<line class="af-ref" x1="${mg.l}" x2="${W - mg.r}" y1="${fy(ref).toFixed(1)}" y2="${fy(ref).toFixed(1)}"/>`;
    series.forEach((get, n) => {
      let d = '';
      let pen = false;
      for (const row of rows) {
        const v = get(row);
        if (v == null || !Number.isFinite(v)) { pen = false; continue; }
        d += `${pen ? 'L' : 'M'}${fx(row.f).toFixed(1)} ${fy(Math.max(lo - (hi - lo), Math.min(hi + (hi - lo), v))).toFixed(1)}`;
        pen = true;
      }
      s += `<path class="${n ? 'af-b' : 'af-a'}" clip-path="url(#clip-${id})" d="${d}"/>`;
    });
    s += `<text class="p-title" x="${mg.l}" y="12">${esc(title)}</text><line class="p-cross af-cur" x1="0" x2="0" y1="${mg.t}" y2="${H - mg.b}" visibility="hidden"/>`;
    return `<svg class="af-plot" id="${id}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${s}</svg>`;
  };
  const afSpan = (vals, step) => {
    const fin = vals.filter((v) => v != null && Number.isFinite(v));
    if (!fin.length) return [0, step];
    const lo = Math.floor(Math.min(...fin) / step) * step;
    const hi = Math.ceil(Math.max(...fin) / step) * step;
    return hi > lo ? [lo, hi] : [lo, lo + step];
  };
  const afRead = (row) => `${eng.format(row.f, 'Hz')} : K = ${sig(row.k)}, μ = ${sig(row.mu)}, ${row.magDb != null ? `MAG = ${sig(row.magDb)}` : `MSG = ${sig(row.msgDb)}`} dB, RL S11 = ${sig(row.rl11)} dB, RL S22 = ${sig(row.rl22)} dB`;
  const ampFileHtml = () => {
    const rows = amp.table(state.device);
    AF.rows = rows;
    if (!rows.length) return '';
    let out = `<div class="sub-head">${tr('.s2p file, per frequency')}</div>`;
    out += `<div class="af-table"><table><thead><tr><th>f</th><th>K</th><th>μ</th><th>MAG dB</th><th>MSG dB</th><th>|S21|² dB</th></tr></thead><tbody>${rows.map((r, i) => `<tr data-af-row="${i}" title="${esc(tr('Load the S parameters at this frequency'))}"><td>${esc(eng.format(r.f, 'Hz', 4))}</td><td>${esc(sig(r.k, 3))}</td><td>${esc(sig(r.mu, 3))}</td><td>${r.magDb == null ? '-' : esc(sig(r.magDb, 4))}</td><td>${esc(sig(r.msgDb, 4))}</td><td>${esc(sig(r.s21Db, 4))}</td></tr>`).join('')}</tbody></table></div>`;
    if (rows.length < 2) return out;
    const f0 = rows[0].f;
    const f1 = rows[rows.length - 1].f;
    const log = state.ampLog && f0 > 0;
    AF.fx = (f) => AF.mg.l + (log ? Math.log(f / f0) / Math.log(f1 / f0) : (f - f0) / (f1 - f0)) * (AF.W - AF.mg.l - AF.mg.r);
    actions.set('amp-log', (value, checked) => { state.ampLog = checked; drawSide(true); });
    out += `<label class="check"><input type="checkbox" data-act="amp-log"${state.ampLog ? ' checked' : ''}> ${tr('Logarithmic frequency axis')}</label>`;
    const [g0, g1] = afSpan(rows.flatMap((r) => [r.magDb, r.msgDb]), 10);
    out += afPlot('af-gain', tr('Gain (dB): MAG ───  MSG ─ ─'), rows, [(r) => r.magDb, (r) => r.msgDb], g0, g1, null);
    const ks = rows.flatMap((r) => [r.k, r.mu]).filter(Number.isFinite);
    out += afPlot('af-k', tr('Stability: K ───  μ ─ ─'), rows, [(r) => r.k, (r) => r.mu], Math.min(0, Math.floor(Math.min(0, ...ks))), Math.min(5, Math.max(2, Math.ceil(Math.max(0, ...ks)))), 1);
    const [r0, r1] = afSpan(rows.flatMap((r) => [r.rl11, r.rl22]), 10);
    out += afPlot('af-rl', tr('Return loss (dB): S11 ───  S22 ─ ─'), rows, [(r) => r.rl11, (r) => r.rl22], Math.min(0, r0), r1, null);
    out += `<p class="info" id="af-read">${tr('Hover a plot to read the values; click a table row to load its S parameters.')}</p>`;
    return out;
  };
  const ampFromDevice = (old, f) => {
    const d = amp.deviceAt(state.device, f);
    const s = {};
    for (const key of ['s11', 's12', 's21', 's22']) s[key] = plainCx(d.s[key]);
    return {
      s, noise: d.noise ? { nfmin: d.noise.nfmin, gopt: plainCx(d.noise.gopt), rn: d.noise.rn } : null,
      stab: old ? old.stab : { source: true, load: true }, gains: old ? old.gains : [], nfs: old && d.noise ? old.nfs : [],
    };
  };
  const bindAmpFile = () => {
    const box = $('amp-box');
    for (const tr of box.querySelectorAll('tr[data-af-row]')) {
      tr.addEventListener('click', () => { const f = AF.rows[Number(tr.dataset.afRow)].f; change((q) => { q.amp = ampFromDevice(q.amp, f); }); });
    }
    const plots = [...box.querySelectorAll('.af-plot')];
    const mark = (i) => {
      for (const svg of plots) {
        const cur = svg.querySelector('.af-cur');
        if (i < 0) { cur.setAttribute('visibility', 'hidden'); continue; }
        const x = AF.fx(AF.rows[i].f).toFixed(1);
        cur.setAttribute('x1', x); cur.setAttribute('x2', x); cur.setAttribute('visibility', 'visible');
      }
      if (i >= 0 && $('af-read')) $('af-read').textContent = afRead(AF.rows[i]);
    };
    for (const svg of plots) {
      svg.addEventListener('pointermove', (ev) => {
        const r = svg.getBoundingClientRect();
        const x = (ev.clientX - r.left) * (AF.W / r.width);
        let best = 0;
        let dBest = Infinity;
        AF.rows.forEach((row, i) => { const d = Math.abs(AF.fx(row.f) - x); if (d < dBest) { dBest = d; best = i; } });
        mark(best);
      });
      svg.addEventListener('pointerleave', () => mark(-1));
    }
  };

  const drawAmp = () => {
    const box = $('amp-box');
    if (!$('card-amp').open) { box.innerHTML = ''; return; }
    const p = state.project;
    const A = () => state.project.amp;
    let out = '';
    const fileHtml = state.device ? ampFileHtml() : '';
    if (!p.amp) {
      out += `<p class="info">${tr('Stability, gain and noise figure circles of a two-port (transistor) described by its S parameters.')}</p><div class="actions">`;
      out += button('amp-example', tr('Example: BFG33G at 2 GHz'), () => change((q) => { q.amp = exampleDevice(); }));
      if (state.device) {
        out += button('amp-device', tr('From the imported .s2p, at f₀'), () => change((q) => { q.amp = ampFromDevice(null, q.f0); }));
      }
      box.innerHTML = `${out}</div>${fileHtml}`;
      bindAmpFile();
      return;
    }
    const degText = (v) => `${sig(v, 5).replace('−', '-')}°`;
    const plain = (v) => sig(v, 5).replace('−', '-');
    /** Two linked fields, modulus and phase, for a complex value read and written by get / set. */
    const polarRow = (id, label, get, set) => {
      const def = (part) => ({
        unit: part ? '°' : '', scope: id,
        get: () => (part ? K.arg(get()) * 180 / Math.PI : K.abs(get())),
        set: (v) => { const cur = get(); set(plainCx(part ? K.polar(K.abs(cur), v) : K.polar(v, K.arg(cur) * 180 / Math.PI))); },
        ok: (v) => Number.isFinite(v) && (part === 1 || v >= 0),
        text: part ? degText : plain,
        step: part ? stepAdd(1) : undefined,
      });
      const m = def(0);
      const a = def(1);
      fields.set(`${id}-m`, m);
      fields.set(`${id}-a`, a);
      return `<div class="row"><label for="${id}-m">${label}</label><input class="vf" id="${id}-m" data-field="${id}-m" value="${esc(showField(m))}" aria-label="${esc(tr('{0}, magnitude', label))}" autocomplete="off"><input class="vf" id="${id}-a" data-field="${id}-a" value="${esc(showField(a))}" aria-label="${esc(tr('{0}, phase', label))}" autocomplete="off"></div>`;
    };
    const check = (id, label, on, fn) => {
      actions.set(id, (value, checked) => change(() => fn(checked)));
      return `<label class="check"><input type="checkbox" data-act="${id}"${on ? ' checked' : ''}> ${label}</label>`;
    };
    const chipList = (list, text, prefix) => `<div class="chips">${list.map((item, i) => {
      actions.set(`${prefix}-${i}`, () => change(() => list.splice(i, 1)));
      return `<span class="chip">${esc(text(item))}<button type="button" data-act="${prefix}-${i}" aria-label="${esc(tr('Remove {0}', text(item)))}">×</button></span>`;
    }).join('')}</div>`;

    out += `<div class="sub-head">${tr('S parameters (magnitude, phase)')}</div>`;
    for (const [key, label] of [['s11', 'S11'], ['s21', 'S21'], ['s12', 'S12'], ['s22', 'S22']]) out += polarRow(`amp-${key}`, label, () => A().s[key], (z) => { A().s[key] = z; });

    const fig = amp.figures(p.amp.s);
    const rows = [
      ['K', sig(fig.k)],
      [tr('μ load / source'), `${sig(fig.muLoad)} / ${sig(fig.muSource)}`],
      ['|Δ|', sig(K.abs(fig.delta))],
      [fig.mag != null ? tr('Maximum gain (MAG)') : tr('Maximum stable gain (MSG)'), fmtDb(fig.mag != null ? fig.magDb : fig.msgDb)],
      ['|S21|²', fmtDb(fig.s21Db)],
    ];
    const gs = model.nodes[model.nodes.length - 1].gamma;
    if (K.isFinite(gs) && K.abs(gs) < 1) {
      const g = amp.powerGains(p.amp.s, gs, K.make(0, 0));
      rows.push([tr('— for ΓS = network input —'), ''], [tr('Output Γ'), `${sig(K.abs(g.gout))} ∠ ${(K.arg(g.gout) * 180 / Math.PI).toFixed(2).replace('-', '−')}°`], [tr('Output Z'), fmtZ(rf.gammaToZ(g.gout, p.z0))]);
      if (K.abs(g.gout) < 1) rows.push([tr('Available gain'), fmtDb(10 * Math.log10(g.ga))]);
      if (p.amp.noise) rows.push([tr('Noise figure'), fmtDb(amp.noiseFigure(p.amp.noise, gs))]);
    }
    out += `<dl class="kv">${rows.map(([k, val]) => `<dt>${esc(k)}</dt><dd>${esc(val)}</dd>`).join('')}</dl>`;
    out += `<p class="info">${esc(fig.unconditional ? tr('Unconditionally stable.') : tr('▲ Conditionally stable: keep the terminations on the stable side of the circles.'))}</p>`;

    out += `<div class="sub-head">${tr('Circles')}</div>`;
    out += check('amp-stab-s', tr('Stability, source plane'), p.amp.stab.source, (on) => { A().stab.source = on; });
    out += check('amp-stab-l', tr('Stability, load plane'), p.amp.stab.load, (on) => { A().stab.load = on; });
    actions.set('amp-kind', (value) => { state.ampKind = value; });
    out += `<div class="row"><select data-act="amp-kind" aria-label="${esc(tr('Gain circle type'))}">${gainKinds().map(([k, t]) => `<option value="${k}"${k === state.ampKind ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select><input class="mini-input" id="amp-gain" data-add="gain" placeholder="dB" aria-label="${esc(tr('Circle gain, in dB'))}" autocomplete="off"></div>`;
    out += chipList(p.amp.gains, (g) => `${gainTag(g.kind)} ${sig(g.db)} dB`, 'amp-gain-del');

    out += `<div class="sub-head">${tr('Noise')}</div>`;
    out += check('amp-noise', tr('Noise data'), Boolean(p.amp.noise), (on) => { A().noise = on ? { nfmin: 1, gopt: { re: 0, im: 0 }, rn: 0.5 } : null; });
    if (p.amp.noise) {
      out += fieldRow('amp-nfmin', tr('Minimum NF'), { unit: 'dB', scope: 'amp-nfmin', get: () => A().noise.nfmin, set: (v) => { A().noise.nfmin = v; }, ok: (v) => v >= 0 && Number.isFinite(v), text: (v) => `${plain(v)} dB`, step: stepAdd(0.1) });
      out += polarRow('amp-gopt', tr('Optimal Γ'), () => A().noise.gopt, (z) => { A().noise.gopt = z; });
      out += fieldRow('amp-rn', 'rn = Rn / Z0', { unit: '', scope: 'amp-rn', get: () => A().noise.rn, set: (v) => { A().noise.rn = v; }, text: plain });
      out += `<div class="row"><label for="amp-nf">${tr('NF circle')}</label><input class="mini-input" id="amp-nf" data-add="nf" placeholder="dB" autocomplete="off"></div>`;
      out += chipList(p.amp.nfs, (nf) => `NF ${sig(nf)} dB`, 'amp-nf-del');
    }
    out += `<div class="actions">${button('amp-remove', tr('Remove amplifier'), () => change((q) => { q.amp = null; }))}</div>`;
    box.innerHTML = out + fileHtml;
    bindAmpFile();
  };
  $('amp-box').addEventListener('keydown', (ev) => {
    const t = ev.target;
    if (ev.key !== 'Enter' || !t.dataset || !t.dataset.add) return;
    const v = eng.parse(t.value, 'dB');
    if (!Number.isFinite(v)) { t.setAttribute('aria-invalid', 'true'); return; }
    const kind = t.dataset.add;
    change((p) => { if (kind === 'gain') p.amp.gains.push({ kind: state.ampKind, db: v }); else p.amp.nfs.push(v); });
  });

  const drawAmpLayer = () => {
    const layer = $('l-amp');
    const a = state.project.amp;
    if (!a) { layer.innerHTML = ''; return; }
    const v = state.view;
    let out = '';
    const ring = (circle, cls, text) => {
      if (!circle || !Number.isFinite(circle.rad) || circle.rad > 200) return;
      out += `<path class="${cls}" d="${CR.circleD(v, circle)}"/>`;
      // label on the side of the circle that faces the centre of the chart
      const d = Math.hypot(circle.cx, circle.cy);
      const q = CR.toPx(v, K.make(circle.cx - (d > 1e-9 ? circle.cx / d : 0) * circle.rad, circle.cy - (d > 1e-9 ? circle.cy / d : -1) * circle.rad));
      out += `<text class="ring-label" x="${q.x.toFixed(1)}" y="${(q.y - 5).toFixed(1)}" text-anchor="middle">${esc(text)}</text>`;
    };
    for (const [plane, on] of [['source', a.stab.source], ['load', a.stab.load]]) {
      if (!on) continue;
      const c = amp.stabilityCircle(a.s, plane);
      if (c) ring(c, 'amp-stab', plane === 'source' ? (c.stableInside ? tr('Source stability: stable inside') : tr('Source stability: stable outside')) : (c.stableInside ? tr('Load stability: stable inside') : tr('Load stability: stable outside')));
    }
    for (const g of a.gains) ring(amp.gainCircle(a.s, g.kind, g.db), 'amp-gain', `${gainTag(g.kind)} ${sig(g.db)} dB`);
    if (a.noise) {
      for (const nf of a.nfs) ring(amp.noiseCircle(a.noise, nf), 'amp-nf', `NF ${sig(nf)} dB`);
      const q = CR.toPx(v, a.noise.gopt);
      out += `<path class="amp-stab" d="M${(q.x - 4).toFixed(1)} ${q.y.toFixed(1)}h8M${q.x.toFixed(1)} ${(q.y - 4).toFixed(1)}v8"/><text class="ring-label" x="${(q.x + 7).toFixed(1)}" y="${(q.y - 6).toFixed(1)}">Γopt</text>`;
    }
    layer.innerHTML = ringText(out);
  };

  const drawSide = (force = false) => {
    const active = document.activeElement;
    const keep = active && active.id && active.closest('#amp-box, #eseries-box') ? active.id : null;
    useReg(sideReg);
    fields.clear(); infos.clear(); actions.clear();
    drawMatch(force);
    drawEseries();
    drawAmp();
    useReg(editorReg);
    if (keep && $(keep) && $(keep) !== document.activeElement) $(keep).focus();   // rebuilt panels keep the focus
  };
  $('card-amp').addEventListener('toggle', () => drawSide(true));
  $('card-match').addEventListener('toggle', () => drawSide(true));
  $('card-eseries').addEventListener('toggle', () => drawSide(true));

