  /* --- Files, exports, link (section "io") -------------------------------------------------- */

  /* Activating or adding a data point turns an R-L-C or Z(f) load into a fixed
   * impedance: the note that says so, or '' when the load is already fixed. */
  const replacedLoadNote = () => {
    const kind = state.project.load.kind;
    if (kind === 'z') return '';
    return ' ' + tr('The {0} load was replaced by a fixed impedance. Undo restores it.', kind === 'rlc' ? 'R-L-C' : 'Z(f)');
  };
  const say = (text, bad = false) => {
    const el = $('status');
    el.textContent = text;
    el.classList.toggle('bad', bad);
  };
  const download = (name, data, mime) => {
    const blob = data instanceof Blob ? data : new Blob([data], { type: mime });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    say(tr('File "{0}" saved.', name));
  };
  const stamp = () => {
    const p = state.project;
    return `smith-${eng.format(p.f0, 'Hz', 4).replace(/\s/g, '')}`;
  };

  const STYLE_PROPS = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'font-family', 'font-size', 'font-weight', 'paint-order', 'text-anchor', 'dominant-baseline'];
  /** A self-contained copy of an on-screen SVG: computed styles written on every
   *  element, interactive parts removed, a background added. */
  const standaloneSvg = (source, drop, background, opts = {}) => {
    const clone = source.cloneNode(true);
    const live = source.querySelectorAll('*');
    const copy = clone.querySelectorAll('*');
    const remove = [];
    live.forEach((el, i) => {
      if (drop && el.matches(drop)) { remove.push(copy[i]); return; }
      const cs = getComputedStyle(el);
      let style = '';
      for (const prop of STYLE_PROPS) { const val = cs.getPropertyValue(prop); if (val) style += `${prop}:${val};`; }
      copy[i].setAttribute('style', style);
      copy[i].removeAttribute('class');
    });
    remove.forEach((el) => el.remove());
    const box = source.getBoundingClientRect();
    let w = Math.round(box.width);
    let h = Math.round(box.height);
    let view = null;
    if (opts.crop) {                       // the box of what is drawn, a few pixels around
      const b = source.getBBox();
      const pad = 6;
      view = [Math.floor(b.x - pad), Math.floor(b.y - pad), Math.ceil(b.width + 2 * pad), Math.ceil(b.height + 2 * pad)];
      [, , w, h] = view;
    }
    const own = (source.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    const base = view || (own.length === 4 && own.every(Number.isFinite) && own[2] > 0 && own[3] > 0 ? own : [0, 0, w, h]);
    if (opts.legend && opts.legend.length) {   // a colour line and a name per comparison trace
      const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#000000';
      const [x0, y0] = base;
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      opts.legend.forEach((item, i) => {
        const y = y0 + 14 + i * 16;
        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        for (const [k, v] of [['x1', x0 + 8], ['x2', x0 + 28], ['y1', y - 4], ['y2', y - 4], ['stroke', item.color], ['stroke-width', 2]]) line.setAttribute(k, v);
        const label = document.createElementNS('http://www.w3.org/2000/svg', 'text');
        for (const [k, v] of [['x', x0 + 34], ['y', y], ['font-size', 12], ['font-family', 'sans-serif'], ['fill', ink]]) label.setAttribute(k, v);
        label.textContent = item.name;
        g.append(line, label);
      });
      clone.appendChild(g);
    }
    const outW = Number.isFinite(opts.width) && opts.width > 0 ? opts.width : null;
    const outH = Number.isFinite(opts.height) && opts.height > 0 ? opts.height : null;
    const vw = base[2];
    const vh = base[3];
    const ratioW = w;
    const ratioH = h;
    if (outW && outH) { w = outW; h = outH; } else if (outW) { h = Math.round(ratioH * outW / ratioW); w = outW; } else if (outH) { w = Math.round(ratioW * outH / ratioH); h = outH; }
    for (const attr of ['tabindex', 'role', 'aria-label', 'class', 'id']) clone.removeAttribute(attr);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    clone.setAttribute('width', w);
    clone.setAttribute('height', h);
    if (view) clone.setAttribute('viewBox', view.join(' '));
    else if (!clone.getAttribute('viewBox')) clone.setAttribute('viewBox', base.join(' '));
    if (!opts.transparent) {
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      const [rx, ry] = base;
      rect.setAttribute('x', rx); rect.setAttribute('y', ry);
      rect.setAttribute('width', vw); rect.setAttribute('height', vh);
      rect.setAttribute('fill', getComputedStyle(document.documentElement).getPropertyValue(background).trim() || '#ffffff');
      clone.insertBefore(rect, clone.firstChild);
    }
    return { text: `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`, w, h };
  };
  const chartSvg = (opts) => standaloneSvg(svg, '#l-cursor *, #l-preview *', '--panel', opts);
  const svgToPng = ({ text, w, h }, scale = 2) => new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = w * scale;
      canvas.height = h * scale;
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('conversion failed'))), 'image/png');
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('conversion failed')); };
    img.src = url;
  });

  const csvCell = (v) => (v == null || Number.isNaN(v) ? '' : Number.isFinite(v) ? String(Number(v.toPrecision(9))) : (v < 0 ? '-inf' : 'inf'));
  const csvRow = (m) => [m.z.re, m.z.im, m.y.re, m.y.im, m.mag, m.ang, m.vswr, m.rl, m.q].map(csvCell).join(';');
  const pointsCsv = () => {
    const p = state.project;
    const rows = model.nodes.map((m, i) => `${nodeName(i)};${i === 0 ? describeLoad(p.load) : describe(p.elements[i - 1], p.f0)};${csvCell(p.f0)};${csvRow(m)}`);
    return `point;element;f_Hz;R_ohm;X_ohm;G_S;B_S;gamma_module;gamma_phase_deg;VSWR;return_loss_dB;Q\n${rows.join('\n')}\n`;
  };
  const sweepCsv = () => `f_Hz;R_ohm;X_ohm;G_S;B_S;gamma_module;gamma_phase_deg;VSWR;return_loss_dB;Q\n${model.sweep.map((m) => `${csvCell(m.f)};${csvRow(m)}`).join('\n')}\n`;

  const loadProject = (project, message) => {
    closePointMenu();
    state.pointPick = null;
    plotZoom = null;
    plotVertical.length = 0;
    state.selected = -1;
    change(() => { state.project = project; });
    if (projOf()) { fitView(); drawAll(); }
    say(message);
  };
  const readFile = (input, handler) => {
    const file = input.files && input.files[0];
    input.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      Promise.resolve().then(() => handler(String(reader.result), file.name)).catch((err) => say(err.message, true));
    };
    reader.onerror = () => say(tr('Cannot read the file.'), true);
    reader.readAsText(file);
  };
  /** Window title: the project name, followed by a dot while changes are not saved. */
  const showTitle = () => {
    document.title = projectFile.name ? `${projectFile.name}${projectFile.dirty ? ' •' : ''} - ${tr('Smith Chart')}` : tr('Smith Chart');
    window.smithDesktop?.setTabProject(projectFile.name || state.project.name || '', projectFile.dirty);
    const box = $('save-state');
    box.hidden = !projectFile.name;
    if (!projectFile.name) return;
    const status = projectFile.failed ? 'error' : projectFile.busy ? 'saving' : projectFile.dirty ? 'dirty' : 'saved';
    const label = { error: tr('Save failed'), saving: tr('Saving…'), dirty: tr('Unsaved changes'), saved: tr('Saved') }[status];
    box.dataset.state = status;
    box.title = `${projectFile.dir || projectFile.name}: ${label}`;
    box.innerHTML = `<i></i><b>${esc(projectFile.name)}</b><span>${esc(label)}</span>`;
  };
  /** Open a project read from a file (browser, or a file dropped on the window): its name
   *  becomes the project name; it has no folder until it is saved. */
  const openProjectText = async (text, name) => {
    const project = io.importProject(text);   // a file that cannot be read changes nothing
    await flushSave();                         // the previous project keeps its last change
    loadProject(project, tr('Project "{0}" opened.', name));
    clearTimeout(projectFile.timer);
    projectFile.timer = 0;
    const base = String(name).replace(/\.json$/i, '');
    Object.assign(projectFile, { name: io.checkProjectName(base) ? state.project.name || '' : base, dir: '', dirty: false });
    closeFolder();
    showTitle();
  };
  $('file-project').addEventListener('change', (ev) => readFile(ev.target, openProjectText));
  /** How a measurement file was read, for the status line. */
  const dataNote = (r, port) => {
    if (r.ports === 2) return tr('S{0} of the file, other port terminated on {1} Ω', `${port}${port}`, sig(r.z0));
    if (r.ports === 1) return tr('one-port file');
    return tr('frequencies read in {0}', r.unit === 1 ? 'Hz' : r.unit === 1e3 ? 'kHz' : r.unit === 1e6 ? 'MHz' : 'GHz');
  };
  const importDataText = (text, name, opts = {}) => {
    const port = opts.port === 1 || opts.port === 2 ? opts.port : Number($('sel-port').value);
    const r = io.readDataFile(text, name, { port });
    const points = ops.decimate(r.points, opts.maxPoints);
    const note = dataNote(r, port);
    if (r.ports) state.device = r.device;
    state.selected = 0;
    change((p) => {
      p.load = { kind: 'table', points, name: String(name || '').slice(0, 60) };
      const lo = points[0].f;
      const hi = points[points.length - 1].f;
      if (p.f0 < lo || p.f0 > hi) p.f0 = points[Math.floor(points.length / 2)].f;
      // one sweep point per measured point (equally spaced files fall exactly on them)
      if (hi > lo) p.sweep = { ...p.sweep, on: true, start: lo, stop: hi, points: Math.min(2001, Math.max(2, points.length)), scale: 'lin' };
    });
    say(tr('"{0}": {1} points imported as load ({2}).', name, points.length, note));
  };
  $('file-data').addEventListener('change', (ev) => readFile(ev.target, importDataText));

  /* A file dropped anywhere on the page: a .json is a project, anything else is measured data. */
  const hasFiles = (ev) => Boolean(ev.dataTransfer) && Array.from(ev.dataTransfer.types || []).includes('Files');
  document.addEventListener('dragover', (ev) => { if (hasFiles(ev)) { ev.preventDefault(); document.body.classList.add('dropping'); } });
  document.addEventListener('dragleave', (ev) => { if (!ev.relatedTarget) document.body.classList.remove('dropping'); });
  document.addEventListener('drop', (ev) => {
    document.body.classList.remove('dropping');
    const dropped = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
    if (!dropped) return;
    ev.preventDefault();
    // dropped on the Comparison card: a comparison trace instead of the load
    const onCompare = ev.target instanceof Element && Boolean(ev.target.closest('#card-compare'));
    const reader = new FileReader();
    reader.onload = () => {
      const open = /\.json$/i.test(dropped.name) ? openProjectText : onCompare ? addOverlayText : importDataText;
      Promise.resolve().then(() => open(String(reader.result), dropped.name)).catch((err) => say(err.message, true));
      if (!panelShown('card-files')) setPanel('card-files', true);
      showTab('file');
      $('card-files').open = true;
    };
    reader.onerror = () => say(tr('Could not read the file.'), true);
    reader.readAsText(dropped);
  });

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch (err) { /* fall through */ }
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    let done = false;
    try { done = document.execCommand('copy'); } catch (err) { done = false; }
    ta.remove();
    return done;
  };
  const LINK_LIMIT = 6000;
  const linkOf = () => { const frag = io.encodeLink(state.project); return frag.length <= LINK_LIMIT ? frag : null; };
  let linkTimer = 0;
  /** Keep the address bar shareable: the project lives in the URL fragment. */
  const scheduleLink = () => {
    clearTimeout(linkTimer);
    linkTimer = setTimeout(() => {
      const frag = linkOf();
      try { window.history.replaceState(null, '', frag ? `#${frag}` : location.pathname + location.search); } catch (err) { /* some hosts forbid it */ }
    }, 400);
  };

  const FILE_ACTIONS = {
    'f-open': () => $('file-project').click(),
    'f-save': () => download(`${stamp()}.json`, io.exportProject(state.project), 'application/json'),
    'f-link': async () => {
      const frag = linkOf();
      if (!frag) { say(tr('Project too large to fit in a link: save the file instead.'), true); return; }
      const url = `${location.href.split('#')[0]}#${frag}`;
      say((await copyText(url)) ? tr('Link copied to the clipboard.') : tr('Copy failed: the link is in the address bar.'), false);
    },
    'f-import': () => $('file-data').click(),
    'f-overlay': () => $('file-overlay').click(),
    'f-svg': () => download(`${stamp()}-chart.svg`, chartSvg().text, 'image/svg+xml'),
    'f-png': async () => { try { download(`${stamp()}-chart.png`, await svgToPng(chartSvg())); } catch (err) { say(tr('PNG export is not possible in this browser.'), true); } },
    'f-copy': async () => {
      try {
        const blob = await svgToPng(chartSvg());
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        say(tr('Chart image copied to the clipboard.'));
      } catch (err) { say(tr('Image copy refused by the browser: use the PNG export.'), true); }
    },
    'f-schem': () => download(`${stamp()}-schematic.svg`, standaloneSvg($('schem'), '.s-hit', '--panel').text, 'image/svg+xml'),
    'f-points': () => download(`${stamp()}-points.csv`, pointsCsv(), 'text/csv'),
    'f-sweep': () => { if (model.sweep) download(`${stamp()}-sweep.csv`, sweepCsv(), 'text/csv'); else say(tr('Turn on the frequency sweep first.'), true); },
    'f-circles': () => {
      const text = io.circlesCsv(state.project);
      if (text.trim().includes('\n')) download(`${stamp()}-circles.csv`, text, 'text/csv'); else say(tr('No circle to export: add a VSWR, |Γ|, Q or amplifier circle.'), true);
    },
    'f-cir': () => download(`${stamp()}.cir`, io.toCir(state.project), 'text/plain'),
    'f-ckt': () => download(`${stamp()}.ckt`, io.toCkt(state.project), 'text/plain'),
  };
  // the Files card and the Comparison card both carry buttons with a data-file action
  ['files-box', 'card-compare'].forEach((id) => $(id).addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-file]');
    if (b && FILE_ACTIONS[b.dataset.file]) FILE_ACTIONS[b.dataset.file]();
  }));

