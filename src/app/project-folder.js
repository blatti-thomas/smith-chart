  /* --- Project folder ------------------------------------------------------------------------ */
  // A project has a name. In the desktop application it also has a folder "Name/" (see
  // project-files.js) that every full save fills: Name.json, images/, data/, netlists/; Name.json
  // alone is saved again a few seconds after each change. In a browser the same tree is
  // downloaded as Name.zip, and there is no automatic save.

  const AUTOSAVE_MS = 3000;
  const dlgProject = $('dlg-project');
  let projectMode = 'new';            // 'new' | 'save' (choose name and folder) | 'props'
  let projectDir = '';                // location chosen in the dialog (desktop)

  const fileError = (res) => ({
    exists: tr('A project with this name already exists in this folder.'),
    name: tr('This name cannot be used for a folder.'),
    parent: tr('Choose the location with the Browse button.'),
    path: tr('Path refused: it leaves the project folder.'),
    none: tr('No project found there.'),
    denied: tr('Access refused.'),
    root: tr('The project folder has changed: the file was not written.'),
    write: tr('The file could not be written.'),
    open: tr('This project is already open in another window.'),
  }[res && res.error] || tr('File error: {0}', (res && res.message) || '?'));

  const refreshMenus = () => { closeMenu(); MENUS = buildMenus(); renderMenubar(); };
  const rememberRecent = (dir) => {
    if (!desktop || !dir) return;
    prefs.recent = [dir, ...prefs.recent.filter((d) => d !== dir)].slice(0, io.RECENT_MAX);
    savePrefs();
  };
  const setProjectFile = (name, dir) => {
    clearTimeout(projectFile.timer);
    projectFile.timer = 0;
    Object.assign(projectFile, { name, dir: dir || '', dirty: false, failed: false });
    rememberRecent(projectFile.dir);
    showTitle();
    refreshMenus();
  };

  const projectJson = () => io.exportProject({ ...state.project, name: projectFile.name });
  /** Writes Name.json alone (automatic save). Every write names the folder it is meant for: the
   *  main process refuses it if another folder was opened meanwhile. The unsaved mark goes only
   *  if nothing changed meanwhile. */
  const autoSave = async () => {
    projectFile.timer = 0;
    if (!desktop || !projectFile.dir || !projectFile.dirty) return;
    const { edits, dir, name } = projectFile;
    projectFile.busy += 1;
    showTitle();
    let res;
    try { res = await desktop.project.write(dir, `${name}.json`, projectJson()); } finally { projectFile.busy -= 1; }
    if (!res || !res.ok) { projectFile.failed = true; showTitle(); say(tr('Automatic save failed: {0}', fileError(res)), true); return; }
    projectFile.failed = false;
    if (projectFile.dir === dir && projectFile.edits === edits) projectFile.dirty = false;
    showTitle();
  };
  const scheduleSave = () => {
    clearTimeout(projectFile.timer);
    projectFile.timer = setTimeout(autoSave, AUTOSAVE_MS);
  };
  flushSave = async () => {
    clearTimeout(projectFile.timer);
    projectFile.timer = 0;
    await autoSave();
  };
  if (desktop) closeFolder = () => { desktop.project.close(); };
  onEdit = () => {
    projectFile.edits += 1;
    if (!projectFile.name) return;
    projectFile.dirty = true;
    showTitle();
    if (desktop && projectFile.dir) scheduleSave();
  };
  // The window closes less than AUTOSAVE_MS after a change: the last Name.json is written
  // synchronously, so that it is on disk before the page goes away.
  if (desktop) {
    window.addEventListener('beforeunload', () => {
      clearTimeout(projectFile.timer);
      projectFile.timer = 0;
      if (!projectFile.dir || !projectFile.dirty) return;
      try { desktop.project.writeSync(projectFile.dir, `${projectFile.name}.json`, projectJson()); } catch (err) { /* the window closes anyway */ }
    });
  }

  /** Every file of a full save, as [{ path, data }] relative to the project folder, and the
   *  outputs that could not be made (no sweep, hidden panel, refused conversion). */
  const projectOutputs = async (name) => {
    const files = [];
    const skipped = [];
    const add = (path, data) => files.push({ path, data });
    const shown = (el) => Boolean(el) && el.getBoundingClientRect().width > 0;
    const image = async (base, make) => {
      let img = null;
      try { img = make(); } catch (err) { img = null; }
      if (!img || !img.w || !img.h) { skipped.push(`${base}.svg`, `${base}.png`); return; }
      add(`${base}.svg`, img.text);
      try { add(`${base}.png`, new Uint8Array(await (await svgToPng(img)).arrayBuffer())); } catch (err) { skipped.push(`${base}.png`); }
    };
    add(`${name}.json`, io.exportProject({ ...state.project, name }));
    await image('images/chart', chartSvg);
    if (shown($('schem'))) await image('images/schematic', () => standaloneSvg($('schem'), '.s-hit', '--panel'));
    else skipped.push('images/schematic.svg', 'images/schematic.png');
    if (model.sweep && PLOTS.every((pl) => shown($(pl.id)))) {
      for (const [n, pl] of PLOTS.entries()) {
        await image(`images/plot-${n + 1}-${String(prefs.plots[n]).replace(/[^A-Za-z0-9-]+/g, '-')}`, () => standaloneSvg($(pl.id), `#cur-${pl.id} *`, '--panel'));
      }
    } else skipped.push('images/plot-*');
    if (state.device) {
      for (const [id, base] of [['af-gain', 'amp-gain'], ['af-k', 'amp-stability'], ['af-rl', 'amp-return-loss']]) {
        if (shown($(id))) await image(`images/${base}`, () => standaloneSvg($(id), '.af-cur', '--panel'));
        else skipped.push(`images/${base}.*`);
      }
    }
    add('data/points.csv', pointsCsv());
    if (model.sweep) add('data/sweep.csv', sweepCsv()); else skipped.push('data/sweep.csv');
    const circles = io.circlesCsv(state.project);
    if (circles.trim().includes('\n')) add('data/circles.csv', circles); else skipped.push('data/circles.csv');
    try { add(`netlists/${name}.cir`, io.toCir(state.project)); } catch (err) { skipped.push(`netlists/${name}.cir`); }
    try { add(`netlists/${name}.ckt`, io.toCkt(state.project)); } catch (err) { skipped.push(`netlists/${name}.ckt`); }
    return { files, skipped };
  };
  const saveSummary = (where, count, skipped) => say(skipped.length
    ? tr('{0} files saved in {1}. Not written: {2}.', count, where, skipped.join(', '))
    : tr('{0} files saved in {1}.', count, where));

  /** Full save: the project folder (desktop) or Name.zip (browser). */
  let saving = false;
  const saveProject = async () => {
    if (saving) return;
    saving = true;
    projectFile.busy += 1;
    showTitle();
    try {
      const { name, dir, edits } = projectFile;
      // a change made while the outputs are generated arms the timer again (onEdit)
      clearTimeout(projectFile.timer);
      projectFile.timer = 0;
      const { files, skipped } = await projectOutputs(name);
      if (desktop) {
        const failed = [];
        let cause = null;                                  // why the first file was refused
        for (const f of files) {
          const res = await desktop.project.write(dir, f.path, f.data);
          if (!res || !res.ok) { failed.push(f.path); if (!cause) cause = res; }
        }
        if (failed.includes(`${name}.json`)) { projectFile.failed = true; say(tr('Save failed: {0}', `${failed.join(', ')} (${fileError(cause)})`), true); return; }
        projectFile.failed = false;
        saveSummary(`${name}/`, files.length - failed.length, [...failed, ...skipped]);
      } else {
        const bytes = io.zip(files.map((f) => ({ name: `${name}/${f.path}`, data: f.data })), new Date());
        download(`${name}.zip`, new Blob([bytes], { type: 'application/zip' }));
        saveSummary(`${name}.zip`, files.length, skipped);
      }
      if (projectFile.edits === edits) { projectFile.dirty = false; showTitle(); }
      else if (desktop && projectFile.dir && projectFile.dir === dir && !projectFile.timer) scheduleSave();
    } finally {
      saving = false;
      projectFile.busy -= 1;
      showTitle();
    }
  };

  /** Opens a project read by the main process ({ dir, name, text }). The change waiting for
   *  the automatic save is written first; the folder is opened (activate) only once the
   *  project could be read, so a failure leaves the current project and its folder as they are. */
  const openFromDisk = async (read) => {
    await flushSave();
    const res = await read();
    if (!res || !res.ok) {
      if (res && res.error !== 'cancel') say(fileError(res), true);
      return res ? res.error : 'none';
    }
    let project;
    try { project = io.importProject(res.text); } catch (err) { say(err.message, true); return 'read'; }
    await flushSave();                       // a change made while the dialog was open
    const act = await desktop.project.activate(res.dir);
    if (!act || !act.ok) { say(fileError(act), true); return act ? act.error : 'denied'; }
    loadProject(project, tr('Project "{0}" opened.', res.name));
    setProjectFile(res.name, act.dir);
    return true;
  };
  const openRecent = async (dir) => {
    const result = await openFromDisk(() => desktop.project.openPath(dir));
    if (result !== 'none' && result !== 'denied') return;   // opened, or a failure worth retrying
    prefs.recent = prefs.recent.filter((d) => d !== dir);   // moved, deleted or unknown: forget it
    savePrefs();
    refreshMenus();
  };

  FILE_ACTIONS['f-save'] = () => {
    if (!projectFile.name || (desktop && !projectFile.dir)) { openProjectDialog('save'); return; }
    saveProject();
  };
  if (desktop) FILE_ACTIONS['f-open'] = () => openFromDisk(() => desktop.project.open(false));
  const folderLabel = (dir) => dir.split(/[\\/]/).filter(Boolean).pop() || dir;
  projectMenu = () => [
    [tr('Project properties…'), () => openProjectDialog('props'), { off: () => !projectFile.name }],
    ...(desktop ? [
      [tr('New window'), () => desktop.newWindow(), { key: 'Ctrl+Shift+N' }],
      [tr('Open project folder…'), () => openFromDisk(() => desktop.project.open(true))],
      [tr('Show project folder'), () => desktop.project.reveal(), { off: () => !projectFile.dir }],
      ...(prefs.recent.length ? [null, ...prefs.recent.map((dir) => [`${folderLabel(dir)}  ·  ${dir}`, () => openRecent(dir)]),
        [tr('Clear recent projects'), async () => { await desktop.project.clearRecent(); prefs.recent = []; savePrefs(); refreshMenus(); }]] : []),
      null,
    ] : []),
  ];

  /* The dialog: a new project, the name and folder of the current one, or its properties. */
  const pj = (id) => $(`pj-${id}`);
  const showPath = () => {
    const name = pj('name').value;
    const sep = projectDir.includes('\\') ? '\\' : '/';
    pj('path').textContent = projectDir && name ? `${projectDir.replace(/[\\/]+$/, '')}${sep}${name}${sep}` : '';
  };
  const checkName = () => {
    const msg = projectMode === 'props' && pj('name').value === projectFile.name ? '' : io.checkProjectName(pj('name').value);
    pj('name-msg').textContent = msg;
    if (msg) pj('name').setAttribute('aria-invalid', 'true'); else pj('name').removeAttribute('aria-invalid');
    showPath();
    return !msg;
  };
  function openProjectDialog(mode) {
    projectMode = mode;
    const p = state.project;
    dlgProject.classList.toggle('desk', Boolean(desktop));
    for (const m of ['new', 'save', 'props']) dlgProject.classList.toggle(`mode-${m}`, m === mode);
    $('project-title').textContent = { new: tr('New project'), save: tr('Save project'), props: tr('Project properties') }[mode];
    pj('ok').textContent = { new: tr('Create'), save: tr('Save'), props: tr('Apply') }[mode];
    pj('name').value = mode === 'new' ? '' : projectFile.name || p.name || '';
    pj('author').value = mode === 'new' ? '' : p.author || '';
    pj('desc').value = mode === 'new' ? '' : p.description || '';
    pj('z0').value = eng.format(prefs.z0, 'Ω', 6);
    pj('f0').value = eng.format(prefs.f0, 'Hz', 6);
    pj('r').value = sig(prefs.z0, 6);
    pj('x').value = '0';
    pj('template').value = 'empty';
    pj('msg').textContent = '';
    for (const id of ['z0', 'f0', 'r', 'x']) pj(id).removeAttribute('aria-invalid');
    pj('name-msg').textContent = '';
    pj('name').removeAttribute('aria-invalid');
    if (desktop && !projectDir) desktop.project.defaultDir().then((res) => { if (res && res.ok && !projectDir) { projectDir = res.dir; pj('dir').value = projectDir; showPath(); } });
    pj('dir').value = projectDir;
    showPath();
    if (!dlgProject.open) dlgProject.showModal();
    pj(mode === 'props' ? 'author' : 'name').focus();
  }
  pj('name').addEventListener('input', checkName);
  // Enter in a field goes to the next one: the project is created only by the Create / Save / Apply button.
  pj('form').addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.isComposing || !(ev.target instanceof HTMLInputElement)) return;
    ev.preventDefault();
    const fields = [...pj('form').querySelectorAll('input, select, textarea')].filter((el) => !el.readOnly && el.offsetParent !== null);
    const next = fields[fields.indexOf(ev.target) + 1];
    if (next) { next.focus(); if (next.select) next.select(); }
  });
  pj('template').addEventListener('change', () => { if (pj('template').value === 'amp') pj('f0').value = eng.format(2e9, 'Hz', 6); });
  pj('browse').addEventListener('click', async () => {
    const res = await desktop.project.pickDir(projectDir);
    if (res && res.ok) { projectDir = res.dir; pj('dir').value = projectDir; showPath(); }
  });
  /** Reads a number of the dialog; marks the field and returns NaN when it is not valid. */
  const pjNumber = (id, unit, valid) => {
    const v = eng.parse(pj(id).value, unit);
    const good = Number.isFinite(v) && valid(v);
    if (good) pj(id).removeAttribute('aria-invalid'); else pj(id).setAttribute('aria-invalid', 'true');
    return good ? v : NaN;
  };
  pj('form').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    pj('msg').textContent = '';
    if (!checkName()) { pj('name').focus(); return; }
    const name = pj('name').value;
    const author = pj('author').value;
    const description = pj('desc').value;
    if (projectMode === 'props') {
      if (name !== projectFile.name) {
        let dir = projectFile.dir;
        if (desktop && dir) {
          await flushSave();                         // the last change is written under the old name
          const res = await desktop.project.rename(dir, projectFile.name, name);
          if (!res || !res.ok) { pj('msg').textContent = fileError(res); return; }
          dir = res.dir;
        }
        dlgProject.close();
        prefs.recent = prefs.recent.filter((d) => d !== projectFile.dir);
        setProjectFile(name, dir);
        change((p) => { p.name = name; p.author = author; p.description = description; });
        if (desktop && dir) await saveProject();      // the exports are made again under the new name
        else say(tr('Project renamed to "{0}".', name));
        return;
      }
      dlgProject.close();
      change((p) => { p.author = author; p.description = description; });
      return;
    }
    let project = null;
    if (projectMode === 'new') {
      const z0 = pjNumber('z0', 'Ω', (v) => v > 0);
      const f0 = pjNumber('f0', 'Hz', (v) => v > 0);
      const r = pjNumber('r', 'Ω', (v) => v >= 0);
      const x = pjNumber('x', 'Ω', () => true);
      if ([z0, f0, r, x].some(Number.isNaN)) { pj('msg').textContent = tr('Check the values marked in red.'); return; }
      project = emptyProject();
      Object.assign(project, { z0, f0, load: { kind: 'z', z: { re: r, im: x } }, dps: [{ re: r, im: x }] });
      if (pj('template').value === 'amp') project.amp = exampleDevice();
    }
    let dir = '';
    if (desktop) {
      await flushSave();
      const res = await desktop.project.create(projectDir, name);
      if (!res || !res.ok) { pj('msg').textContent = fileError(res); return; }
      dir = res.dir;
    }
    dlgProject.close();
    if (project) {
      state.selected = -1;
      change(() => { state.project = io.normalizeProject({ ...project, name, author, description }); });
    } else change((p) => { p.name = name; p.author = author; p.description = description; });
    setProjectFile(name, dir);
    if (desktop) await saveProject();
    else if (projectMode === 'save') await saveProject();
    else say(tr('Project "{0}" created. Save downloads {0}.zip.', name));
    if (projectMode === 'new' && project.amp && !panelShown('card-amp')) setPanel('card-amp', true);
  });
  langHooks.push(showTitle);
  refreshMenus();
  // first start: no project in the link and, in the desktop application, no recent project
  if (!/^#p1\./.test(location.hash) && !(desktop && prefs.recent.length)) openProjectDialog('new');

