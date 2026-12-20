  /* ==========================================================================
   * § edit-ops: edits of a project by name and index (used by the MCP tools)
   * Each function changes the project it is given, in place, and throws an Error
   * (plain English, for an agent) when the request makes no sense. The caller edits
   * a copy and normalizes it afterwards: values that cannot be read are dropped there.
   * ======================================================================== */

  const opNum = (v, what) => {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${what} must be a finite number.`);
    return v;
  };
  const opPos = (v, what) => {
    if (!(opNum(v, what) > 0)) throw new Error(`${what} must be greater than 0.`);
    return v;
  };
  const opIndex = (i, size, what, extra = 0) => {
    if (!Number.isInteger(i) || i < 0 || i >= size + extra) throw new Error(`${what} index must be an integer from 0 to ${size + extra - 1}${size + extra === 0 ? ' (the list is empty)' : ''}.`);
    return i;
  };

  /** Fields of an element from the friendly forms an agent may send, on top of the stored ones:
   *  - line or stub: length_mm (physical length) with er or eps_eff (effective εr) and fref, instead of deg;
   *    deg = 360 · length · sqrt(er) · fref / c. With length_mm alone the element's own er and fref are used.
   *  - L or C loss: esr (ohm), or q with qf (Hz, default f0 of the project): { loss: {...} } or null to remove.
   *  `base` is the element before the change ({} for a new one). Returns the fields to assign. */
  const elementFields = (values, base, project) => {
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('values must be an object.');
    const v = { ...values };
    const out = {};
    const kind = base.kind;
    const isLine = kind === 'TL' || kind === 'STUB';
    if (v.eps_eff !== undefined) { if (v.er === undefined) v.er = v.eps_eff; delete v.eps_eff; }
    if (v.length_mm !== undefined || v.er !== undefined) {
      if (!isLine) throw new Error('length_mm, er and eps_eff apply to TL and STUB only.');
    }
    if (v.er !== undefined) { if (!(opNum(v.er, 'er') >= 1)) throw new Error('er (effective εr) must be at least 1.'); }
    if (v.length_mm !== undefined) {
      if (v.deg !== undefined) throw new Error('Give either length_mm or deg, not both.');
      const mm = opNum(v.length_mm, 'length_mm');
      if (mm < 0) throw new Error('length_mm cannot be negative.');
      const er = v.er !== undefined ? v.er : (base.er > 0 ? base.er : 1);
      const fref = v.fref !== undefined ? opPos(v.fref, 'fref') : (base.fref > 0 ? base.fref : project.f0);
      v.deg = 360 * (mm * 1e-3) * Math.sqrt(er) * fref / C0;
      v.fref = fref;
      delete v.length_mm;
    }
    const hasLoss = ['esr', 'q', 'qf'].some((k) => v[k] !== undefined);
    if (hasLoss) {
      if (kind !== 'L' && kind !== 'C') throw new Error('esr and q apply to L and C only.');
      if (v.loss !== undefined) throw new Error('Give loss, or esr / q, not both.');
      if (v.esr !== undefined && v.q !== undefined) throw new Error('Give either esr or q, not both.');
      if (v.esr !== undefined) { if (opNum(v.esr, 'esr') < 0) throw new Error('esr cannot be negative.'); v.loss = { mode: 'esr', esr: v.esr }; }
      else if (v.q !== undefined) v.loss = { mode: 'q', q: opPos(v.q, 'q'), f: v.qf !== undefined ? opPos(v.qf, 'qf') : (base.loss && base.loss.f) || project.f0 };
      else if (base.loss && base.loss.mode === 'q') v.loss = { ...base.loss, f: opPos(v.qf, 'qf') };
      else throw new Error('qf needs q.');
      delete v.esr; delete v.q; delete v.qf;
    }
    if (v.loss === null) { out.loss = undefined; delete v.loss; }
    return { ...v, ...out };
  };

  /** An element as an agent reads it: its stored fields, and for a line or a stub both descriptions
   *  of its length (deg at fref, and lengthMm with the effective εr). */
  const describeElementFields = (el, project) => {
    const out = { ...el };
    if (el.kind === 'TL' || el.kind === 'STUB') {
      const len = lineLengths(el);
      out.lengthMm = len.phys * 1e3;
      out.electricalLengthMm = len.elec * 1e3;
      out.velocityFactor = len.vf;
      out.epsEff = el.er > 0 ? el.er : 1;
    }
    return out;
  };

  /** Moves element `from` so that it ends at position `to` (both final indices, 0 = next to the load). */
  const moveElementTo = (project, from, to) => {
    const n = project.elements.length;
    opIndex(from, n, 'from');
    opIndex(to, n, 'to');
    const [el] = project.elements.splice(from, 1);
    project.elements.splice(to, 0, el);
  };
  /** New order of the elements: order[k] is the current index of the element that ends at position k
   *  (a permutation of 0..n-1). */
  const reorderElements = (project, order) => {
    const n = project.elements.length;
    if (!Array.isArray(order) || order.length !== n || new Set(order).size !== n || order.some((i) => !Number.isInteger(i) || i < 0 || i >= n)) {
      throw new Error(`order must list each index from 0 to ${n - 1} once.`);
    }
    project.elements = order.map((i) => project.elements[i]);
  };
  /** Copy of element `index`, inserted at `at` (default: right after it). Returns its index. */
  const duplicateElement = (project, index, at) => {
    const n = project.elements.length;
    opIndex(index, n, 'index');
    const to = at === undefined ? index + 1 : opIndex(at, n, 'at', 1);
    if (n >= 200) throw new Error('At most 200 elements.');
    const copy = JSON.parse(stringify(project.elements[index]));
    delete copy.matchCell;
    if (copy.label) delete copy.label;       // a name is not shared by two elements
    project.elements.splice(to, 0, copy);
    return to;
  };

  /* --- Other lists of the project ------------------------------------------------------- */

  const CIRCLE_KINDS = { 'circles.vswr': 'vswr', 'circles.gamma': 'gamma', 'circles.q': 'q' };
  const BAND_FIELDS = ['start', 'stop', 'label', 'color', 'width', 'dash'];
  const cxArg = (z, what) => {
    if (!z || typeof z !== 'object' || typeof z.re !== 'number' || typeof z.im !== 'number' || !Number.isFinite(z.re) || !Number.isFinite(z.im)) throw new Error(`${what} must be { re, im } in ohms.`);
    return { re: z.re, im: z.im };
  };
  const setOrDrop = (obj, key, text) => {
    if (typeof text === 'string' && text.trim()) obj[key] = text.trim();
    else delete obj[key];
  };

  /** One edit of a list or a section of the project.
   *  spec: { collection, action, index?, value?, label? }
   *   dps               add / update / remove / activate   value: { re, im } (ohms), label
   *   markers           add / update / remove              value: { z: { re, im }, label }  (chart markers)
   *   fmarks            add / update / remove              value: frequency in Hz, label
   *   circles.vswr | circles.gamma | circles.q  add / update / remove   value: the number (vswr > 1, |Γ| in (0, 1), Q > 0), label
   *   bands             add / update / remove              value: { start, stop, label, color, width, dash }
   *                     settings (no index)                value: { on, rlGoal }
   *   sweep             update (no index)                  value: fields to change { on, start, stop, points, scale }
   *   amp               update / remove (no index)         value: fields to change of the two-port (s, noise, stab, gains, nfs)
   *  Returns the index concerned (null for a section). */
  const editCollection = (project, spec) => {
    if (!spec || typeof spec !== 'object') throw new Error('Give collection and action.');
    const { collection, action } = spec;
    const value = spec.value;
    const label = spec.label;
    const need = (cond, text) => { if (!cond) throw new Error(text); };
    const actions = (...list) => { if (!list.includes(action)) throw new Error(`${collection}: action must be ${list.join(', ')}.`); };
    const object = (v, what) => { need(v && typeof v === 'object' && !Array.isArray(v), `${what} must be an object.`); return v; };
    if (collection === 'dps') {
      actions('add', 'update', 'remove', 'activate');
      syncDataPoints(project);
      const n = project.dps.length;
      if (action === 'add') {
        const k = addDataPoint(project, cxArg(value, 'value'));
        need(k >= 0, `At most ${MAX_DPS} data points.`);
        if (label !== undefined) setOrDrop(project.dps[k], 'label', label);
        return k;
      }
      const k = opIndex(spec.index, n, 'dps');
      if (action === 'remove') { need(removeDataPoint(project, k), 'The last data point cannot be removed.'); return k; }
      if (action === 'activate') { activateDataPoint(project, k); return k; }
      need(value !== undefined || label !== undefined, 'Give value and/or label.');
      if (value !== undefined) {
        const z = cxArg(value, 'value');
        project.dps[k] = { ...project.dps[k], ...z };
        if (k === project.dp) project.load = { kind: 'z', z: { ...z } };
      }
      if (label !== undefined) setOrDrop(project.dps[k], 'label', label);
      return k;
    }
    if (collection === 'markers') {
      actions('add', 'update', 'remove');
      project.markers = project.markers || [];
      if (action === 'add') {
        need(project.markers.length < 50, 'At most 50 markers.');
        const m = object(value, 'value');
        project.markers.push({ label: typeof m.label === 'string' ? m.label : (typeof label === 'string' ? label : ''), z: cxArg(m.z, 'value.z') });
        return project.markers.length - 1;
      }
      const k = opIndex(spec.index, project.markers.length, 'markers');
      if (action === 'remove') { project.markers.splice(k, 1); return k; }
      need(value !== undefined || label !== undefined, 'Give value and/or label.');
      if (value !== undefined) { const m = object(value, 'value'); if (m.z !== undefined) project.markers[k].z = cxArg(m.z, 'value.z'); if (m.label !== undefined) project.markers[k].label = String(m.label); }
      if (label !== undefined) project.markers[k].label = String(label);
      return k;
    }
    if (collection === 'fmarks') {
      actions('add', 'update', 'remove');
      project.fmarks = project.fmarks || [];
      const labels = () => { const l = project.fmarkLabels || []; while (l.length < project.fmarks.length) l.push(''); project.fmarkLabels = l; return l; };
      const tidy = () => { if (project.fmarkLabels && !project.fmarkLabels.some(Boolean)) delete project.fmarkLabels; };
      if (action === 'add') {
        need(project.fmarks.length < MAX_MARKS, `At most ${MAX_MARKS} frequency markers.`);
        project.fmarks.push(opPos(value, 'value (Hz)'));
        const k = project.fmarks.length - 1;
        if (label !== undefined) labels()[k] = String(label);
        tidy();
        return k;
      }
      const k = opIndex(spec.index, project.fmarks.length, 'fmarks');
      if (action === 'remove') { project.fmarks.splice(k, 1); if (project.fmarkLabels) project.fmarkLabels.splice(k, 1); if (project.fmarkSettings) project.fmarkSettings.splice(k, 1); tidy(); return k; }
      need(value !== undefined || label !== undefined, 'Give value and/or label.');
      if (value !== undefined) {
        const f = opPos(value, 'value (Hz)');
        if (Math.abs(project.fmarks[k] - project.f0) <= 1e-9 * project.f0) project.f0 = f;   // f0 follows its marker, as in the application
        project.fmarks[k] = f;
      }
      if (label !== undefined) labels()[k] = String(label);
      tidy();
      return k;
    }
    if (CIRCLE_KINDS[collection]) {
      actions('add', 'update', 'remove');
      const kind = CIRCLE_KINDS[collection];
      project.circles = project.circles || { vswr: [], gamma: [], q: [] };
      const list = project.circles[kind];
      const check = (v) => {
        opNum(v, 'value');
        if (kind === 'vswr' && !(v > 1)) throw new Error('A VSWR circle needs a value greater than 1.');
        if (kind === 'gamma' && !(v > 0 && v < 1)) throw new Error('A |Γ| circle is a magnitude between 0 and 1 (not dB).');
        if (kind === 'q' && !(v > 0)) throw new Error('A Q circle needs a value greater than 0.');
        return v;
      };
      const names = project.circles.names || {};
      const key = (v) => `${kind}:${v}`;
      const finish = () => { if (Object.keys(names).length) project.circles.names = names; else delete project.circles.names; };
      if (action === 'add') {
        need(list.length < 24, 'At most 24 circles of one kind.');
        list.push(check(value));
        if (label !== undefined) setOrDrop(names, key(value), label);
        finish();
        return list.length - 1;
      }
      const k = opIndex(spec.index, list.length, collection);
      const old = list[k];
      if (action === 'remove') { list.splice(k, 1); delete names[key(old)]; finish(); return k; }
      need(value !== undefined || label !== undefined, 'Give value and/or label.');
      let now = old;
      if (value !== undefined) { now = check(value); list[k] = now; if (names[key(old)] && now !== old) { names[key(now)] = names[key(old)]; delete names[key(old)]; } }
      if (label !== undefined) setOrDrop(names, key(now), label);
      finish();
      return k;
    }
    if (collection === 'bands') {
      project.bands = project.bands || { on: false, rlGoal: 10, list: [] };
      if (action === 'settings') {
        const s = object(value, 'value');
        if (s.on !== undefined) project.bands.on = Boolean(s.on);
        if (s.rlGoal !== undefined) project.bands.rlGoal = opPos(s.rlGoal, 'rlGoal (dB)');
        return null;
      }
      actions('add', 'update', 'remove', 'settings');
      const list = project.bands.list;
      const apply = (band, src) => {
        for (const key of Object.keys(src)) {
          need(BAND_FIELDS.includes(key), `band field "${key}" is unknown (${BAND_FIELDS.join(', ')}).`);
          if (key === 'start' || key === 'stop') band[key] = opPos(src[key], key);
          else if (key === 'label') setOrDrop(band, 'label', src.label);
          else band[key] = src[key];
        }
      };
      if (action === 'add') {
        need(list.length < 8, 'At most 8 bands.');
        const b = object(value, 'value');
        need(b.start !== undefined && b.stop !== undefined, 'A band needs start and stop (Hz).');
        const band = {};
        apply(band, { ...b, ...(label !== undefined ? { label } : {}) });
        list.push(band);
        return list.length - 1;
      }
      const k = opIndex(spec.index, list.length, 'bands');
      if (action === 'remove') { list.splice(k, 1); return k; }
      need(value !== undefined || label !== undefined, 'Give value and/or label.');
      apply(list[k], { ...(value !== undefined ? object(value, 'value') : {}), ...(label !== undefined ? { label } : {}) });
      return k;
    }
    if (collection === 'sweep') {
      actions('update');
      project.sweep = { ...(project.sweep || {}), ...object(value, 'value') };
      return null;
    }
    if (collection === 'amp') {
      actions('update', 'remove');
      if (action === 'remove') { project.amp = null; return null; }
      const patch = object(value, 'value');
      need(project.amp || patch.s, 'No amplifier yet: give the S parameters in value.s ({ s11, s12, s21, s22 }, each { re, im }).');
      project.amp = { ...(project.amp || {}), ...patch };
      return null;
    }
    throw new Error('collection must be dps, markers, fmarks, circles.vswr, circles.gamma, circles.q, bands, sweep or amp.');
  };

  /** At most `max` points of a list, evenly spread by index, the first and the last kept. */
  const decimate = (points, max) => {
    if (max === undefined || max === null) return points;
    if (!Number.isInteger(max) || max < 2) throw new Error('max_points must be an integer, 2 at least.');
    const n = points.length;
    if (n <= max) return points;
    const out = [];
    for (let k = 0; k < max; k += 1) out.push(points[Math.round(k * (n - 1) / (max - 1))]);
    return out;
  };

  /** Fields of an overlay (comparison trace) that an agent may change:
   *  name (or label), color "#rrggbb", hidden, ref, style { width (0.4 to 4), dash "solid"|"dashed"|"dotted", markers (bool) }. */
  const overlayFields = (values) => {
    if (!values || typeof values !== 'object' || Array.isArray(values)) throw new Error('values must be an object.');
    const out = {};
    for (const [key, v] of Object.entries(values)) {
      if (key === 'name' || key === 'label') { if (typeof v !== 'string') throw new Error('name must be text.'); out.name = v.trim().slice(0, 60); }
      else if (key === 'color') { if (!(typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v))) throw new Error('color must be "#rrggbb".'); out.color = v.toLowerCase(); }
      else if (key === 'hidden' || key === 'ref') out[key] = v === true;
      else if (key === 'style') {
        if (!v || typeof v !== 'object') throw new Error('style must be an object.');
        const st = {};
        if (v.width !== undefined) { if (!(typeof v.width === 'number' && v.width >= 0.4 && v.width <= 4)) throw new Error('style.width is from 0.4 to 4.'); st.width = v.width; }
        if (v.dash !== undefined) { if (!['solid', 'dashed', 'dotted'].includes(v.dash)) throw new Error('style.dash is solid, dashed or dotted.'); st.dash = v.dash; }
        if (v.markers !== undefined) st.markers = v.markers === true;
        out.style = st;
      } else throw new Error(`overlay field "${key}" is unknown (name, color, hidden, ref, style).`);
    }
    return out;
  };
