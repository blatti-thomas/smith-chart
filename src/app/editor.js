  /* --- Editor ---------------------------------------------------------------------------- */

  /** Registry of the value fields currently on screen: id -> definition.
   *  A definition has get(), set(v), a unit, and optionally:
   *    ok(v)        validity test (default: finite and > 0)
   *    text(v)      display text (default: engineering notation with the unit)
   *    step(v, d)   value after one tuning step of direction d = ±1 × multiplier
   *    scope        prefix of the undo key, so tuning one field is one undo step */
  const editorReg = { fields: new Map(), infos: new Map(), actions: new Map() };
  const sideReg = { fields: new Map(), infos: new Map(), actions: new Map() };
  let { fields, infos, actions } = editorReg;       // the registry the builders below write into
  const useReg = (r) => { ({ fields, infos, actions } = r); };
  const getField = (id) => editorReg.fields.get(id) || sideReg.fields.get(id);
  const getAction = (id) => editorReg.actions.get(id) || sideReg.actions.get(id);
  const showField = (def) => (def.text ? def.text(def.get()) : eng.format(def.get(), def.unit, 5));
  const stepMul = (v, d) => v * (1 + 0.01 * d);
  const stepAdd = (unit) => (v, d) => v + unit * d;

  const fieldRow = (id, label, def, extra = '') => {
    fields.set(id, def);
    return `<div class="row"><label for="${id}">${label}</label><input class="vf" id="${id}" data-field="${id}" value="${esc(showField(def))}" autocomplete="off" spellcheck="false">${extra}</div>`;
  };
  const segRow = (id, label, options, current, fn) => {
    actions.set(id, fn);
    const buttons = options.map(([value, text]) => `<button type="button" data-act="${id}" data-value="${value}" aria-pressed="${value === current}">${text}</button>`).join('');
    return `<div class="row"><label>${label}</label><div class="seg" role="group" aria-label="${esc(label)}">${buttons}</div></div>`;
  };
  const selectRow = (id, label, options, current, fn) => {
    actions.set(id, fn);
    const opts = options.map(([value, text]) => `<option value="${value}"${String(value) === String(current) ? ' selected' : ''}>${text}</option>`).join('');
    return `<div class="row"><label for="${id}">${label}</label><select id="${id}" data-act="${id}">${opts}</select></div>`;
  };
  const infoRow = (id, fn) => {
    infos.set(id, fn);
    return `<p class="info" data-info="${id}">${fn()}</p>`;
  };
  const button = (id, text, fn, disabled = false) => {
    actions.set(id, fn);
    return `<button type="button" class="btn sm" data-act="${id}"${disabled ? ' disabled' : ''}>${text}</button>`;
  };

  /** Slider under the primary value: the knob returns to the middle when it is
   *  released, so the range always extends on both sides of the current value. */
  const sliderRow = (def, additive) => {
    const s = state.slider;
    actions.set('slider-range', (value) => { if (additive) s.span = Number(value); else s.ratio = Number(value); drawEditor(true); });
    fields.set('slider', { ...def, additive });
    const opts = additive
      ? [[10, '± 10°'], [45, '± 45°'], [180, '± 180°']].map(([v, t]) => `<option value="${v}"${v === s.span ? ' selected' : ''}>${t}</option>`).join('')
      : [[0, tr('Whole locus')], [1.2, '± 20 %'], [2, '÷ 2 … × 2'], [10, '÷ 10 … × 10']].map(([v, t]) => `<option value="${v}"${v === s.ratio ? ' selected' : ''}>${t}</option>`).join('');
    return `<div class="row"><label for="slider">${tr('Adjustment')}</label><input type="range" id="slider" min="-1" max="1" step="0.002" value="0" aria-label="${esc(tr('Fine adjustment of the value'))}"><select class="narrow" data-act="slider-range" aria-label="${esc(tr('Adjustment range'))}">${opts}</select></div>`;
  };

  const lossRows = (E, kind) => {
    const mode = E().loss ? E().loss.mode : 'none';
    let out = selectRow('loss-mode', tr('Losses'), [['none', tr('Ideal')], ['esr', tr('Series resistance')], ['q', tr('Q at one frequency')]], mode, (value) => change((p) => {
      const el = E();
      if (value === 'none') delete el.loss;
      else if (value === 'esr') el.loss = { mode: 'esr', esr: 0.5 };
      else el.loss = { mode: 'q', q: kind === 'L' ? 50 : 200, f: p.f0 };
    }));
    if (mode === 'esr') out += fieldRow('loss-esr', 'ESR', { unit: 'Ω', get: () => E().loss.esr, set: (v) => { E().loss.esr = v; }, ok: (v) => v >= 0 && Number.isFinite(v), scope: 'esr' });
    if (mode === 'q') {
      out += fieldRow('loss-q', 'Q', { unit: '', get: () => E().loss.q, set: (v) => { E().loss.q = v; }, scope: 'q' });
      out += fieldRow('loss-f', tr('at frequency'), { unit: 'Hz', get: () => E().loss.f, set: (v) => { E().loss.f = v; }, scope: 'qf' });
    }
    return out;
  };

  const lineRows = (E) => {
    const f0 = () => state.project.f0;
    const at0 = () => rf.rereferenceLine(E(), f0());                // the element described at f0
    const setDeg = (deg) => Object.assign(E(), at0(), { deg });
    const wave = () => rf.C0 / f0();
    const degText = (v) => `${sig(v, 5).replace('−', '-')}°`;
    let out = fieldRow('tl-zc', 'Zc', { unit: 'Ω', get: () => E().zc, set: (v) => { E().zc = v; }, scope: 'zc' });
    // The length is entered as the rotation of arg Γ on the chart (a full turn = λ/2, so 180° = λ/4):
    // length in λ/4 = rotation / 180. The electrical angle θ of the line is half of it.
    const degDef = { unit: '°', get: () => 2 * at0().deg, set: (v) => setDeg(v / 2), ok: (v) => v >= 0 && Number.isFinite(v), text: degText, step: stepAdd(1), scope: 'deg' };
    out += fieldRow('tl-deg', tr('Rotation arg Γ'), degDef);
    out += sliderRow(degDef, true);
    out += fieldRow('tl-quarter', tr('in λ/4'), { unit: 'λ/4', get: () => at0().deg / 90, set: (v) => setDeg(90 * v), ok: (v) => v >= 0 && Number.isFinite(v), text: (v) => `${sig(v, 5)} λ/4`, step: stepAdd(0.05), scope: 'deg' });
    out += fieldRow('tl-elec', tr('electrical'), { unit: 'm', get: () => at0().deg / 360 * wave(), set: (v) => setDeg(360 * v / wave()), ok: (v) => v >= 0 && Number.isFinite(v), scope: 'deg' });
    out += fieldRow('tl-phys', tr('physical'), { unit: 'm', get: () => rf.lineLengths(E()).phys, set: (v) => setDeg(360 * v * Math.sqrt(E().er || 1) / wave()), ok: (v) => v >= 0 && Number.isFinite(v), scope: 'deg' });
    out += fieldRow('tl-er', tr('Effective εr'), { unit: '', get: () => E().er || 1, set: (v) => { E().er = v; }, ok: (v) => v >= 1 && Number.isFinite(v), scope: 'er' });
    out += fieldRow('tl-vf', tr('Velocity factor'), { unit: '', get: () => 1 / Math.sqrt(E().er || 1), set: (v) => { E().er = 1 / (v * v); }, ok: (v) => v > 0 && v <= 1, scope: 'er' });
    out += fieldRow('tl-alpha', tr('Loss α'), { unit: 'dB/m', get: () => at0().alpha || 0, set: (v) => Object.assign(E(), at0(), { alpha: v }), ok: (v) => v >= 0 && Number.isFinite(v), text: (v) => `${sig(v, 4).replace('−', '-')} dB/m`, step: stepAdd(0.1), scope: 'alpha' });
    out += selectRow('tl-law', tr('Loss law'), [['sqrt', tr('α · √(f / f₀), conductor')], ['const', tr('constant α')]], E().alphaLaw === 'const' ? 'const' : 'sqrt', (value) => change(() => { E().alphaLaw = value; }));
    return out;
  };

  const rlcRows = (O, prefix, mutate) => {
    let out = '';
    for (const [key, label, unit] of [['r', 'R', 'Ω'], ['l', 'L', 'H'], ['c', 'C', 'F']]) {
      const present = O()[key] != null;
      actions.set(`${prefix}-has-${key}`, (value, checked) => mutate(() => {
        const o = O();
        if (!checked) o[key] = null;
        else o[key] = net.defaultElement(key.toUpperCase(), 'series', state.project).value;
      }));
      const box = `<input type="checkbox" data-act="${prefix}-has-${key}"${present ? ' checked' : ''} aria-label="${esc(tr('{0} present', label))}">`;
      if (present) out += fieldRow(`${prefix}-${key}`, label, { unit, get: () => O()[key], set: (v) => { O()[key] = v; }, scope: `${prefix}${key}` }, box);
      else out += `<div class="row"><label>${label}</label><span class="empty" style="flex:1">${tr('absent')}</span>${box}</div>`;
    }
    return out;
  };

  /* Fixed load: the formats in which it can be typed. */
  const LOAD_FORMATS = {
    z: { name: 'Z = R + jX', labels: ['R', 'X'], units: ['Ω', 'Ω'], to: (z) => [z.re, z.im], from: (a, b) => K.make(a, b) },
    y: { name: 'Y = G + jB', labels: ['G', 'B'], units: ['S', 'S'], to: (z) => { const y = rf.invZ(z); return [y.re, y.im]; }, from: (a, b) => rf.invZ(K.make(a, b)) },
    zn: { get name() { return tr('normalized z'); }, labels: ['r', 'x'], units: ['', ''], to: (z, z0) => [z.re / z0, z.im / z0], from: (a, b, z0) => K.make(a * z0, b * z0) },
    yn: { get name() { return tr('normalized y'); }, labels: ['g', 'b'], units: ['', ''], to: (z, z0) => { const y = rf.invZ(z); return [y.re * z0, y.im * z0]; }, from: (a, b, z0) => rf.invZ(K.make(a / z0, b / z0)) },
    gamma: { get name() { return tr('Γ magnitude ∠ phase'); }, get labels() { return ['|Γ|', tr('Phase')]; }, units: ['', '°'], to: (z, z0) => { const g = rf.zToGamma(z, z0); return [K.abs(g), K.arg(g) * 180 / Math.PI]; }, from: (a, b, z0) => rf.gammaToZ(K.polar(a, b), z0) },
    s11: { get name() { return tr('S11 in dB ∠ phase'); }, get labels() { return ['|S11|', tr('Phase')]; }, units: ['dB', '°'], to: (z, z0) => { const g = rf.zToGamma(z, z0); return [20 * Math.log10(K.abs(g)), K.arg(g) * 180 / Math.PI]; }, from: (a, b, z0) => rf.gammaToZ(K.polar(10 ** (a / 20), b), z0) },
  };

  const loadEditor = () => {
    const L = () => state.project.load;
    const z0 = () => state.project.z0;
    let out = selectRow('load-kind', tr('Type'), [['z', tr('Fixed impedance')], ['rlc', tr('R-L-C circuit')], ['table', tr('Z(f) table')]], L().kind, (value) => change((p) => {
      const z = model.nodes[0].z;
      if (value === 'z') p.load = { kind: 'z', z: K.isFinite(z) ? { re: z.re, im: z.im } : { re: p.z0, im: 0 } };
      else if (value === 'rlc') p.load = { kind: 'rlc', topology: 'series', r: K.isFinite(z) && z.re > 0 ? z.re : p.z0, l: null, c: null };
      else p.load = { kind: 'table', points: [{ f: p.f0, z: K.isFinite(z) ? { re: z.re, im: z.im } : { re: p.z0, im: 0 } }] };
    }));
    out += `<div class="actions" style="margin:0 0 6px">${button('load-conj', tr('Conjugate'), () => {
      const z = model.nodes[0].z;
      if (L().kind !== 'table' && !K.isFinite(z)) return;
      const lost = L().kind === 'rlc' ? replacedLoadNote() : '';
      change((p) => {
        if (p.load.kind === 'table') p.load.points = p.load.points.map((pt) => ({ f: pt.f, z: { re: pt.z.re, im: -pt.z.im } }));
        else p.load = { kind: 'z', z: { re: z.re, im: -z.im } };
      });
      if (lost) say(lost.trim());
    })}</div>`;
    if (L().kind === 'z') {
      const fmt = LOAD_FORMATS[state.loadFmt];
      out += selectRow('load-fmt', tr('Input'), Object.entries(LOAD_FORMATS).map(([k, f]) => [k, f.name]), state.loadFmt, (value) => { state.loadFmt = value; drawEditor(true); });
      [0, 1].forEach((part) => {
        const unit = fmt.units[part];
        out += fieldRow(`load-${part}`, fmt.labels[part], {
          unit,
          get: () => fmt.to(L().z, z0())[part],
          set: (v) => { const pair = fmt.to(L().z, z0()); pair[part] = v; const z = fmt.from(pair[0], pair[1], z0()); L().z = { re: z.re, im: z.im }; },
          ok: (v) => Number.isFinite(v),
          text: unit === '°' ? (v) => `${sig(v, 5).replace('−', '-')}°` : unit === 'dB' ? (v) => `${sig(v, 5).replace('−', '-')} dB` : unit === '' ? (v) => sig(v, 5).replace('−', '-') : null,
          step: unit === '°' ? stepAdd(1) : unit === 'dB' ? stepAdd(0.1) : (v, d) => v + 0.01 * d * Math.max(Math.abs(v), unit === 'Ω' ? z0() * 0.02 : unit === 'S' ? 0.02 / z0() : 0.02),
          scope: 'load',
        });
      });
      out += `<p class="info">${tr('The {0} point can also be dragged directly on the chart. The load stays fixed when the frequency varies.', nodeName(0))}</p>`;
    } else if (L().kind === 'rlc') {
      out += segRow('load-topo', tr('Connection'), [['series', tr('Series')], ['parallel', tr('Parallel')]], L().topology, (value) => change(() => { L().topology = value; }));
      out += rlcRows(L, 'load', (fn) => change(fn));
    } else {
      const text = L().points.map((pt) => `${eng.format(pt.f, 'Hz', 6)}  ${sig(pt.z.re, 6).replace('−', '-')}  ${sig(pt.z.im, 6).replace('−', '-')}`).join('\n');
      actions.set('load-table', (value) => {
        const points = [];
        for (const line of value.split('\n')) {
          const cols = line.trim().split(/[\s;]+/).filter(Boolean);
          if (cols.length < 3) continue;
          // a frequency may be written "869 MHz": glue the unit back
          const hasUnit = cols.length >= 4 && /^[a-zA-Zµ]+$/.test(cols[1]);
          const f = eng.parse(hasUnit ? cols[0] + cols[1] : cols[0], 'Hz');
          const re = eng.parse(cols[hasUnit ? 2 : 1]);
          const im = eng.parse(cols[hasUnit ? 3 : 2]);
          if (f > 0 && Number.isFinite(re) && Number.isFinite(im)) points.push({ f, z: { re, im } });
        }
        if (!points.length) return false;
        points.sort((a, b) => a.f - b.f);
        change(() => { L().points = points; });
        return true;
      });
      out += `<p class="info">${tr('One line per point: frequency, R, X (in ohms). Linear interpolation on Γ, no extrapolation.')}</p><textarea data-act="load-table" spellcheck="false" aria-label="${esc(tr('Load points'))}">${esc(text)}</textarea>`;
    }
    return out;
  };

  const elementEditor = (i) => {
    const E = () => state.project.elements[i];
    const el = E();
    const p = state.project;
    const count = p.elements.length;
    let out = '';
    // An R-L-C macro-component follows its connection, as in Smith: parallel R-L-C in series,
    // series R-L-C in shunt (the other two are plain R, L and C elements in a row).
    const connRow = () => segRow('conn', tr('Connection'), [['series', tr('Series')], ['shunt', tr('Shunt')]], el.conn, (value) => change(() => {
      E().conn = value;
      if (E().kind === 'RLC') E().topology = net.rlcTopology(value);
    }));

    if (el.kind === 'R' || el.kind === 'L' || el.kind === 'C') {
      const unit = { R: 'Ω', L: 'H', C: 'F' }[el.kind];
      const def = { unit, get: () => E().value, set: (v) => { E().value = v; }, scope: 'value' };
      out += connRow() + fieldRow('value', tr('Value'), def) + sliderRow(def, false);
      out += `<div class="row"><label>${tr('Normalize')}</label><div class="actions" style="margin:0">${['E12', 'E24', 'E96'].map((name) => button(`snap-${name}`, name, () => change(() => { E().value = eseries.snap(E().value, name); }))).join('')}</div></div>`;
      if (el.kind !== 'R') out += lossRows(E, el.kind);
    } else if (el.kind === 'RLC') {
      out += connRow();
      const parts = net.rlcPartsOf(el);
      if (parts.length) out += segRow('drag-part', tr('Drag'), parts.map((k) => [k, k.toUpperCase()]), dragPart(el), (value) => setDragPart(value));
      out += rlcRows(E, 'rlc', (fn) => change(fn));
    } else if (el.kind === 'TL') {
      out += lineRows(E);
    } else if (el.kind === 'STUB') {
      out += segRow('term', tr('End'), [['open', tr('Open')], ['short', tr('Short circuit')]], el.term, (value) => change(() => { E().term = value; }));
      out += lineRows(E);
    } else if (el.kind === 'XFMR') {
      const def = { unit: '', get: () => E().n, set: (v) => { E().n = v; }, text: (v) => sig(v, 5), scope: 'n' };
      out += fieldRow('xf-n', tr('Ratio n'), def) + sliderRow(def, false);
      out += `<p class="info">${tr('Ideal transformer: Z<sub>in</sub> = n² · Z (n = turns on the source side / turns on the load side).')}</p>`;
    }

    out += infoRow('step', () => {
      const info = net.stepInfo(state.project, i);
      const bits = [];
      const h = el.kind === 'TL' || el.kind === 'XFMR' ? null : net.branchOf(E(), state.project.f0);
      if (h && !K.isZero(h.d) && !K.isZero(h.n)) {
        const zb = K.div(h.n, h.d);
        bits.push(info.shunt ? tr('Branch admittance at f₀: <b>{0}</b>', esc(fmtY(rf.invZ(zb)))) : tr('Branch impedance at f₀: <b>{0}</b>', esc(fmtZ(zb))));
      }
      if (info.locus && info.locus.type === 'r') bits.push(tr('Circle r = {0}, Δx = <b>{1}</b>', esc(sig(info.locus.value)), esc(fmtJn(info.locus.delta))));
      else if (info.locus && info.locus.type === 'g') bits.push(tr('Circle g = {0}, Δb = <b>{1}</b>', esc(sig(info.locus.value)), esc(fmtJn(info.locus.delta))));
      else if (info.locus && info.locus.type === 'gamma') bits.push(tr('Circle |Γ| = {0}, rotation of <b>{1}°</b>', esc(sig(info.locus.value)), esc(sig(info.locus.delta))));
      else if (info.dz) bits.push(`Δz = <b>${esc(fmtCx(info.dz))}</b>`);
      return bits.join('<br>');
    });

    const tunable = net.optParams({ ...el, off: false }, p).find((q) => q.kind);
    if (el.opt && tunable) {
      const unit = { R: 'Ω', L: 'H', C: 'F', Z: 'Ω', N: '' }[tunable.kind];
      for (const [side, label] of [['min', tr('Optimizer min')], ['max', tr('Optimizer max')]]) {
        actions.set(`lim-${side}`, (value) => {
          const text = value.trim();
          const v = text ? eng.parse(text, unit) : null;
          if (text && !(v > 0 && Number.isFinite(v))) return false;
          change(() => {
            const lim = { min: null, max: null, ...E().lim, [side]: v };
            if (lim.min === null && lim.max === null) delete E().lim; else E().lim = lim;
          });
          return true;
        });
        const now = el.lim && el.lim[side];
        out += `<div class="row"><label>${esc(label)}</label><input class="mini-input" data-act="lim-${side}" value="${now ? esc(eng.format(now, unit, 5)) : ''}" placeholder="${esc(tr('from settings'))}" aria-label="${esc(label)}" autocomplete="off" spellcheck="false"></div>`;
      }
    }

    out += '<div class="actions">';
    out += button('move-load', tr('Toward load'), () => change((q) => { const e = q.elements; [e[i - 1], e[i]] = [e[i], e[i - 1]]; state.selected = i; }), i === 0);
    out += button('move-src', tr('Toward source'), () => change((q) => { const e = q.elements; [e[i + 1], e[i]] = [e[i], e[i + 1]]; state.selected = i + 2; }), i === count - 1);
    out += button('dup', tr('Duplicate'), () => change((q) => { q.elements.splice(i + 1, 0, io.parse(io.stringify(E()))); state.selected = i + 2; }));
    out += button('toggle', el.off ? tr('Re-enable') : tr('Disable'), () => change(() => { E().off = !E().off; }));
    if (net.optParams({ ...el, off: false }, p).length) out += button('opt', el.opt ? tr('✓ Optimize') : tr('Optimize'), () => change(() => { if (E().opt) delete E().opt; else E().opt = true; }));
    out += button('del', tr('Delete'), () => removeElement(i));
    out += '</div>';
    return out;
  };

  /** Part moved by a drag: the chosen one, or the first present. */
  const dragPart = (el) => { const parts = net.rlcPartsOf(el); return parts.includes(state.rlcPart) ? state.rlcPart : parts[0]; };
  const setDragPart = (part) => { state.rlcPart = part; drawData(); drawEditor(true); };

  let editorKey = '';
  /** Rebuild the editor when its structure changes; otherwise only refresh the
   *  values, so that a field keeps the focus while it is being tuned. */
  const drawEditor = (force = false) => {
    const p = state.project;
    const node = state.selected;
    useReg(editorReg);
    fields.clear(); infos.clear(); actions.clear();
    let title = '';
    let html = '';
    if (node === 0) {
      title = tr('{0} · load', nodeName(0));
      html = loadEditor();
    } else if (node > 0) {
      title = `${nodeName(node)} · ${kindName(p.elements[node - 1])}`;
      html = elementEditor(node - 1);
    } else closePop();
    $('editor-title').textContent = title;
    const el = node > 0 ? p.elements[node - 1] : null;
    const key = JSON.stringify([node, state.rlcPart, el && [el.kind, el.conn, el.topology, el.term, el.alphaLaw, el.off, el.opt, el.lim, el.loss && el.loss.mode, el.r == null, el.l == null, el.c == null],
      node === 0 && [p.load.kind, p.load.topology, state.loadFmt, p.load.r == null, p.load.l == null, p.load.c == null, p.load.kind === 'table' && p.load.points.length],
      p.elements.length, state.slider.ratio, state.slider.span]);
    const box = $('editor');
    if (force || key !== editorKey) {
      box.innerHTML = html;
      editorKey = key;
      placePop();
    } else {
      for (const [id, def] of fields) {
        const input = $(id);
        if (!input || id === 'slider') continue;
        if (document.activeElement === input && input.dataset.dirty === '1') continue;
        input.value = showField(def);
        input.removeAttribute('aria-invalid');
      }
      for (const [id, fn] of infos) {
        const target = box.querySelector(`[data-info="${id}"]`);
        if (target) target.innerHTML = fn();
      }
    }
    if (!state.sliding) {
      const sl = $('slider');
      if (sl) { sl.value = 0; state.slider.center = editorReg.fields.get('slider').get(); }
    }
  };

  /** Store a field's new value: in the project (undoable), or in a panel's own settings. */
  const commit = (def, v, key = null) => { if (def.local) { def.set(v); drawSide(); } else change(() => def.set(v), key); };
  const tune = (id, dir) => {
    const def = getField(id);
    if (!def) return;
    const next = (def.step || stepMul)(def.get(), dir);
    if (!(def.ok ? def.ok(next) : next > 0 && Number.isFinite(next))) return;
    const input = $(id);
    if (input) input.dataset.dirty = '';
    commit(def, next, `tune:${state.selected}:${def.scope || id}`);
  };
  const tuneFactor = (ev) => (ev.shiftKey ? 10 : ev.altKey ? 0.1 : 1);

  const inspector = document.querySelector('.inspector');
  const pop = $('pop');
  for (const root of [inspector, pop]) {
    root.addEventListener('input', (ev) => {
      const t = ev.target;
      if (t.classList.contains('vf')) { t.dataset.dirty = '1'; return; }
      if (t.id === 'slider') {
        const def = editorReg.fields.get('slider');
        const s = state.slider;
        if (s.center == null) s.center = def.get();
        const x = Number(t.value);
        // 'Tout le lieu' (ratio 0): the two ends of the slider are the two ends of the locus,
        // value 0 and value infinite, with the starting value in the middle.
        const xc = Math.max(-0.998, Math.min(0.998, x));
        const next = def.additive ? Math.max(0, s.center + x * s.span) : s.ratio === 0 ? s.center * (1 + xc) / (1 - xc) : s.center * s.ratio ** x;
        freezePlots();
        state.sliding = true;
        if (next > 0 || def.additive) change((p) => {
          def.set(next);
          // the slider of an element snaps like a drag, whatever unit it is shown in
          const el = def.local || state.selected < 1 ? null : p.elements[state.selected - 1];
          const key = el && net.primaryKey(el);
          if (key) el[key] = magnet(key, el[key]);
        }, `slide:${state.selected}`);
      }
    });
    root.addEventListener('change', (ev) => {
      const t = ev.target;
      if (t.id === 'slider') { state.sliding = false; history.key = null; unfreezePlots(); drawEditor(); return; }
      if (t.classList.contains('vf')) {
        const def = getField(t.dataset.field);
        if (!def) return;
        const v = eng.parse(t.value, def.unit);
        t.dataset.dirty = '';
        if (def.ok ? def.ok(v) : v > 0 && Number.isFinite(v)) { t.removeAttribute('aria-invalid'); commit(def, v); }
        else t.setAttribute('aria-invalid', 'true');
        return;
      }
      const act = t.dataset.act && getAction(t.dataset.act);
      if (!act) return;
      if (t.tagName === 'TEXTAREA' || t.type === 'text') { if (act(t.value) === false) t.setAttribute('aria-invalid', 'true'); else t.removeAttribute('aria-invalid'); }
      else if (t.type === 'checkbox') act(t.value, t.checked);
      else if (t.tagName === 'SELECT') act(t.value);
    });
    root.addEventListener('click', (ev) => {
      const b = ev.target.closest('button[data-act]');
      if (!b || b.disabled) return;
      const act = getAction(b.dataset.act);
      if (act) act(b.dataset.value);
    });
    root.addEventListener('wheel', (ev) => {
      const t = ev.target;
      if (!t.classList || !t.classList.contains('vf')) return;
      ev.preventDefault();
      tune(t.dataset.field, (ev.deltaY < 0 ? 1 : -1) * tuneFactor(ev));
    }, { passive: false });
    root.addEventListener('keydown', (ev) => {
      const t = ev.target;
      if (!t.classList || !t.classList.contains('vf')) return;
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
        ev.preventDefault();
        tune(t.dataset.field, (ev.key === 'ArrowUp' ? 1 : -1) * tuneFactor(ev));
      } else if (ev.key === 'Escape') {
        const def = getField(t.dataset.field);
        if (def) { t.value = showField(def); t.dataset.dirty = ''; t.removeAttribute('aria-invalid'); }
        if (root === pop) { ev.stopPropagation(); closePop(); }
      }
    });
  }

  /* --- Value popover: the editor of the clicked load or element, next to the click --------- */

  let popAt = null;
  function placePop() {
    if (pop.hidden || !popAt) return;
    const { offsetWidth: w, offsetHeight: h } = pop;
    const right = popAt.x + 16;
    const left = right + w <= window.innerWidth - 8 ? right : popAt.x - 16 - w;
    pop.style.left = `${Math.max(8, left)}px`;
    pop.style.top = `${Math.max(8, Math.min(popAt.y + 12, window.innerHeight - h - 8))}px`;
  }
  function closePop() { pop.hidden = true; }
  /** Show the editor of the selected node at (x, y), or under its schematic symbol. */
  const openPop = (at = null) => {
    if (state.selected < 0) return;
    const hit = !at && $('schem').querySelector(`[data-node="${state.selected}"]`);
    const box = hit && hit.getBoundingClientRect();
    popAt = at ? { x: at.clientX, y: at.clientY } : box ? { x: box.left, y: box.bottom } : { x: window.innerWidth / 2, y: 80 };
    drawEditor(true);
    pop.hidden = false;
    placePop();
  };
  const edit = (node, at) => { select(node); openPop(at); };
  $('pop-close').addEventListener('click', closePop);
  // A click anywhere else closes the popover; a click on a node of the schematic opens it again at that node.
  document.addEventListener('pointerdown', (ev) => {
    if (pop.hidden || ev.target.closest('#pop, [data-node], #menubar, #menu-pop')) return;
    closePop();
  }, true);
  pop.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { ev.stopPropagation(); closePop(); } });

  /* --- Network edits ---------------------------------------------------------------------- */

  const addElement = (kind, variant, where = null) => {
    change((p) => {
      const at = where != null ? where : state.selected >= 0 ? state.selected : p.elements.length;   // after the selected node
      p.elements.splice(at, 0, net.defaultElement(kind, variant, p));
      state.selected = at + 1;
      state.slider.center = null;
    });
    // ready to type the value straight away
    openPop();
    const first = $('value') || $('tl-deg') || $('xf-n') || $('rlc-r');
    if (first) { first.focus(); first.select(); }
  };
  const removeElement = (i) => {
    if (!Number.isInteger(i) || i < 0 || i >= state.project.elements.length) return;
    change((p) => {
      p.elements.splice(i, 1);
      state.selected = Math.min(i, p.elements.length);
      if (state.selected === 0 && !p.elements.length) state.selected = -1;
    });
  };

  $('palette').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-add]');
    if (!b) return;
    const [kind, variant] = b.dataset.add.split(':');
    addElement(kind, variant);
  });
  const showMagnet = () => $('btn-magnet').setAttribute('aria-pressed', String(prefs.magnet));
  showMagnet();
  $('btn-magnet').addEventListener('click', () => { prefs.magnet = !prefs.magnet; showMagnet(); savePrefs(); });
  /* Alt held: drags and sliders move freely. */
  let altHeld = false;
  for (const type of ['keydown', 'keyup', 'pointerdown', 'pointermove']) document.addEventListener(type, (ev) => { altHeld = ev.altKey; }, true);
  window.addEventListener('blur', () => { altHeld = false; });
  /** The value a drag or the slider gives to `key`, on its magnetic step. */
  const magnet = (key, value) => (prefs.magnet && !altHeld ? eseries.detent(key, value, state.eseries) : value);
  $('btn-flip').addEventListener('click', () => { state.flip = !state.flip; drawSchematic(); });

  const schem = $('schem');

  /* Drag and drop: from the palette to insert or replace, inside the schematic to
   * reorder, out of it to delete. Pointer events: the page already uses the HTML
   * drag and drop for files. */
  let dnd = null;
  const dndEnd = () => {
    if (!dnd) return;
    for (const node of [dnd.ghost, dnd.bar]) if (node) node.remove();
    for (const hit of schem.querySelectorAll('.drop')) hit.classList.remove('drop');
    dnd = null;
  };
  /** What a release at (x, y) would do. */
  const dropAt = (x, y) => {
    const area = schem.parentElement.getBoundingClientRect();
    const dock = schem.closest('.dock-body').getBoundingClientRect();
    const bounds = {
      left: Math.max(area.left, dock.left),
      right: Math.min(area.right, dock.right),
      top: Math.max(area.top, dock.top),
      bottom: Math.min(area.bottom, dock.bottom),
    };
    const margin = dnd.from < 0 ? 0 : 30;
    if (x < bounds.left - margin || x > bounds.right + margin || y < bounds.top - margin || y > bounds.bottom + margin) {
      return dnd.from >= 0 ? { type: 'remove' } : null;
    }
    const dir = state.flip ? 1 : -1;                    // from the load towards the source
    const cells = state.project.elements.map((_, i) => schem.querySelector(`.s-hit[data-node="${i + 1}"]`));
    const rects = cells.map((c) => c.getBoundingClientRect());
    const along = (r, u) => r.left + u * r.width;
    if (dnd.from < 0) {
      // the middle half of an element: replace it
      const over = rects.findIndex((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && Math.abs(x - along(r, 0.5)) < (along(r, 1) - along(r, 0)) / 4);
      if (over >= 0) return { type: 'replace', index: over, cell: cells[over] };
    }
    const to = rects.filter((r) => dir * (x - along(r, 0.5)) > 0).length;
    const ref = to > 0 ? rects[to - 1] : rects[0] || schem.querySelector('.s-hit[data-node="0"]').getBoundingClientRect();
    // the source-side edge of the element before the gap, or the load-side edge of the first one
    const edge = along(ref, (to > 0 || !rects.length) === (dir > 0) ? 1 : 0);
    const left = Math.max(edge - 2, bounds.left);
    const top = Math.max(ref.top, bounds.top);
    const right = Math.min(edge + 2, bounds.right);
    const bottom = Math.min(ref.bottom, bounds.bottom);
    const bar = right > left && bottom > top ? { left, top, width: right - left, height: bottom - top } : null;
    return { type: 'insert', to, bar };
  };
  const dndMove = (ev) => {
    if (!dnd) return;
    if (!dnd.ghost) {
      if (Math.hypot(ev.clientX - dnd.x, ev.clientY - dnd.y) < 5) return;
      closePop();
      dnd.ghost = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'dnd-ghost' }));
      dnd.bar = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'dnd-bar' }));
    }
    for (const hit of schem.querySelectorAll('.drop')) hit.classList.remove('drop');
    const drop = dropAt(ev.clientX, ev.clientY);
    dnd.ghost.textContent = drop && drop.type === 'remove' ? `${tr('Delete')} ${dnd.label}` : dnd.label;
    Object.assign(dnd.ghost.style, { left: `${ev.clientX + 12}px`, top: `${ev.clientY + 12}px` });
    dnd.ghost.hidden = !drop && dnd.from < 0;
    dnd.bar.hidden = !drop?.bar;
    if (drop?.bar) for (const [k, v] of Object.entries(drop.bar)) dnd.bar.style[k] = `${v}px`;
    if (drop && drop.type === 'replace') drop.cell.classList.add('drop');
  };
  /** The click that follows a drag must not act. */
  const swallowClick = () => {
    const stop = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
  };
  const dndUp = (ev) => {
    if (!dnd || !dnd.ghost) { dndEnd(); return; }
    const drop = dropAt(ev.clientX, ev.clientY);
    const { from, add } = dnd;
    dndEnd();
    swallowClick();
    if (!drop) return;
    if (drop.type === 'remove') removeElement(from);
    else if (drop.type === 'replace') {
      change((p) => { p.elements[drop.index] = net.replaceElement(p.elements[drop.index], add[0], add[1], p); state.selected = drop.index + 1; state.slider.center = null; });
    } else if (from < 0) addElement(add[0], add[1], drop.to);
    else if (drop.to !== from && drop.to !== from + 1) {
      change((p) => { p.elements = net.moveElement(p.elements, from, drop.to); state.selected = (drop.to > from ? drop.to - 1 : drop.to) + 1; });
    }
  };
  const dndStart = (ev, from, add, label) => {
    if (ev.button !== 0) return;
    dndEnd();
    dnd = { x: ev.clientX, y: ev.clientY, from, add, label, ghost: null, bar: null };
  };
  $('palette').addEventListener('pointerdown', (ev) => {
    const b = ev.target.closest('button[data-add]');
    if (b) dndStart(ev, -1, b.dataset.add.split(':'), `${b.parentElement.getAttribute('aria-label').split(' ').length ? b.title || b.textContent : b.textContent}`);
  });
  schem.addEventListener('pointerdown', (ev) => {
    const hit = ev.target.closest('[data-node]');
    const node = hit ? Number(hit.dataset.node) : 0;
    if (node > 0) { ev.preventDefault(); dndStart(ev, node - 1, null, nodeName(node)); }
  });
  document.addEventListener('pointermove', dndMove);
  document.addEventListener('pointerup', dndUp);
  document.addEventListener('pointercancel', dndEnd);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && dnd) { ev.preventDefault(); ev.stopPropagation(); dndEnd(); swallowClick(); }
  }, true);

  schem.addEventListener('click', (ev) => {
    const del = ev.target.closest('[data-remove]');
    if (del) { closePop(); removeElement(Number(del.dataset.remove)); return; }
    const hit = ev.target.closest('[data-node]');
    if (hit) edit(Number(hit.dataset.node), ev);
  });
  schem.addEventListener('keydown', (ev) => {
    const hit = ev.target.closest('[data-node]');
    if (!hit) return;
    const node = Number(hit.dataset.node);
    if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); edit(node); schem.querySelector(`[data-node="${node}"]`).focus(); }
    else if ((ev.key === 'Delete' || ev.key === 'Backspace') && node > 0) { ev.preventDefault(); removeElement(node - 1); }
    else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
      ev.preventDefault();
      const all = [...schem.querySelectorAll('[data-node]')].sort((a, b) => Number(a.getAttribute('x')) - Number(b.getAttribute('x')));
      const next = all[all.indexOf(hit) + (ev.key === 'ArrowRight' ? 1 : -1)];
      if (next) next.focus();
    }
  });

