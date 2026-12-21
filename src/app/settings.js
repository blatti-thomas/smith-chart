  /* --- Settings ----------------------------------------------------------------------------- */

  const COLOR_PREFS = [['z', 'pc-z', '--z'], ['y', 'pc-y', '--y'], ['sweep', 'pc-sweep', '--sweep'], ['traj', 'pc-traj', '--ink'], ['ring', 'pc-ring', '--ink-2']];
  const WIDTH_PREFS = ['grid', 'traj', 'ring', 'sweep'];
  const OPT_KINDS = [['R', 'Ω'], ['L', 'H'], ['C', 'F'], ['Z', 'Ω'], ['N', '']];
  /** Push the preferences to the style sheet: a custom property per colour and per width. */
  const applyPrefs = () => {
    const setVar = (name, value) => { if (value == null) root.style.removeProperty(name); else root.style.setProperty(name, value); };
    const c = prefs.colors;
    setVar('--z', c.z); setVar('--z-text', c.z);
    setVar('--y', c.y); setVar('--y-text', c.y);
    setVar('--sweep', c.sweep); setVar('--traj-c', c.traj); setVar('--ring-c', c.ring);
    for (const key of WIDTH_PREFS) setVar(`--w-${key}`, prefs.widths[key] === 1 ? null : String(prefs.widths[key]));
    document.body.classList.toggle('schem-v', prefs.schemVertical);
    document.body.classList.toggle('sym', prefs.symbols);
  };
  /* Panels hidden from the Panels menu; the chart takes the space they leave. */
  const CARD_PANELS = io.PANELS.filter((id) => id.startsWith('card-'));
  const isShown = (id) => !prefs.hidden.includes(id);
  const sideShown = () => isShown('inspector') && CARD_PANELS.some(isShown);
  /** What the Panels menu shows as ticked: a card counts as shown only when its column is. */
  const panelShown = (id) => (id === 'inspector' ? sideShown() : isShown(id) && (!id.startsWith('card-') || isShown('inspector')));
  let tab = 'points';
  /** One group of cards of the column at a time; a group with every card hidden has no tab. */
  const showTab = (name) => {
    const cards = CARD_PANELS.map((id) => $(id));
    const used = (t) => CARD_PANELS.some((id) => isShown(id) && $(id).dataset.tab === t);
    tab = used(name) ? name : (['points', 'design', 'file'].find(used) || name);
    for (const card of cards) card.classList.toggle('off-tab', card.dataset.tab !== tab);
    for (const b of $('tabs').children) { b.hidden = !used(b.dataset.tab); b.setAttribute('aria-pressed', String(b.dataset.tab === tab)); }
  };
  $('tabs').addEventListener('click', (ev) => { const b = ev.target.closest('button[data-tab]'); if (b) showTab(b.dataset.tab); });
  const applyPanels = () => {
    state.plots = isShown('plots');
    for (const id of CARD_PANELS) $(id).hidden = !isShown(id);
    document.querySelector('.schem-scroll').hidden = !isShown('schematic');
    $('palette').hidden = !isShown('palette');
    document.querySelector('.strip').hidden = !isShown('schematic') && !isShown('palette');
    // the column goes away when it is hidden or when all its cards are
    document.body.classList.toggle('no-side', !sideShown());
    showTab(tab);
    updateWorkspace();
  };
  /** Show or hide one panel; showing a card also shows the column that holds it, and showing
   *  a column whose cards are all hidden shows them all again. */
  const setPanel = (id, show) => {
    const off = new Set(prefs.hidden);
    if (show) {
      off.delete(id);
      if (id.startsWith('card-')) off.delete('inspector');
      if (id === 'inspector' && CARD_PANELS.every((c) => off.has(c))) CARD_PANELS.forEach((c) => off.delete(c));
    } else off.add(id);
    prefs.hidden = io.PANELS.filter((p) => off.has(p));
    if (show) {
      const dock = id === 'plots' ? 'plots' : id === 'schematic' || id === 'palette' ? 'network' : 'inspector';
      if (compact()) compactPanel = dock;
      else activeDock[panels[dock].side] = dock;
    }
    if (id === 'plots' && !show && plotFocus >= 0) setPlotFocus(-1);
    applyPanels(); if (show && id.startsWith('card-')) showTab($(id).dataset.tab); savePrefs(); drawPanels(); drawPlots(); drawSchematic();
  };
  const showAllPanels = () => { prefs.hidden = []; applyPanels(); savePrefs(); drawPanels(); drawPlots(); drawSchematic(); };
  function savePrefs() {
    prefs.mode = state.mode; prefs.units = state.units; prefs.eseries = state.eseries;
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch (err) { /* storage unavailable */ }
  }
  const themeColor = (name) => { const v = getComputedStyle(root).getPropertyValue(name).trim(); return /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000'; };
  function showPrefs() {
    $('pf-z0').value = eng.format(prefs.z0, 'Ω', 6);
    $('pf-f0').value = eng.format(prefs.f0, 'Hz', 6);
    for (const [key, id, cssVar] of COLOR_PREFS) $(id).value = prefs.colors[key] || themeColor(cssVar);
    for (const key of WIDTH_PREFS) { $(`pw-${key}`).value = prefs.widths[key]; $(`po-${key}`).textContent = `× ${prefs.widths[key]}`; }
    $('pf-slider').value = String(prefs.slider);
    $('pf-eseries').value = prefs.eseries;
    for (const [k, unit] of OPT_KINDS) {
      for (const side of ['min', 'max']) {
        const input = $(`pf-${side}-${k}`);
        const v = prefs.optLimits[k][side];
        input.value = v === null ? '' : eng.format(v, unit, 5);
        input.removeAttribute('aria-invalid');
      }
      if (!(k in prefs.optSeries)) continue;
      $(`pf-os-${k}`).innerHTML = [['', tr('Continuous')], ['E12', 'E12'], ['E24', 'E24'], ['E96', 'E96']].map(([v, name]) => `<option value="${v}">${esc(name)}</option>`).join('');
      $(`pf-os-${k}`).value = prefs.optSeries[k] || '';
    }
    $('pf-vertical').checked = prefs.schemVertical; $('pf-extended').checked = prefs.extended; $('pf-symbols').checked = prefs.symbols;
    $('lab-dp').checked = state.labels.dp; $('lab-tp').checked = state.labels.tp; $('lab-rings').checked = state.labels.rings;
  }
  for (const [id, key, unit] of [['pf-z0', 'z0', 'Ω'], ['pf-f0', 'f0', 'Hz']]) {
    $(id).addEventListener('change', (ev) => {
      const v = eng.parse(ev.target.value, unit);
      if (!(v > 0) || !Number.isFinite(v)) { ev.target.setAttribute('aria-invalid', 'true'); return; }
      ev.target.removeAttribute('aria-invalid');
      prefs[key] = v; savePrefs(); showPrefs();
    });
  }
  for (const [key, id] of COLOR_PREFS) $(id).addEventListener('input', (ev) => { prefs.colors[key] = ev.target.value; applyPrefs(); savePrefs(); });
  for (const key of WIDTH_PREFS) {
    $(`pw-${key}`).addEventListener('input', (ev) => { prefs.widths[key] = Number(ev.target.value); $(`po-${key}`).textContent = `× ${prefs.widths[key]}`; applyPrefs(); savePrefs(); });
  }
  $('pf-slider').addEventListener('change', (ev) => { prefs.slider = Number(ev.target.value); state.slider.ratio = prefs.slider; savePrefs(); drawEditor(true); });
  $('pf-eseries').addEventListener('change', (ev) => { state.eseries = ev.target.value; savePrefs(); drawSide(true); });
  for (const [k, unit] of OPT_KINDS) {
    for (const side of ['min', 'max']) {
      $(`pf-${side}-${k}`).addEventListener('change', (ev) => {
        const text = ev.target.value.trim();
        const v = text ? eng.parse(text, unit) : null;
        if (text && !(v > 0 && Number.isFinite(v))) { ev.target.setAttribute('aria-invalid', 'true'); return; }
        prefs.optLimits[k][side] = v; savePrefs(); showPrefs();
      });
    }
    if (k in prefs.optSeries) $(`pf-os-${k}`).addEventListener('change', (ev) => { prefs.optSeries[k] = ev.target.value || null; savePrefs(); });
  }
  $('pf-vertical').addEventListener('change', (ev) => {
    prefs.schemVertical = ev.target.checked;
    const side = prefs.schemVertical ? 'left' : 'top';
    if (panels.network.side === panels.network.home) dockPanel('network', side);
    panels.network.home = side;
    applyPrefs(); savePrefs(); drawSchematic();
  });
  $('pf-symbols').addEventListener('change', (ev) => { prefs.symbols = ev.target.checked; applyPrefs(); savePrefs(); });
  $('pf-extended').addEventListener('change', (ev) => { prefs.extended = ev.target.checked; savePrefs(); fitView(); drawAll(); });
  $('pf-reset').addEventListener('click', () => {
    Object.assign(prefs, io.normalizePrefs(null));
    state.labels = prefs.labels; state.mode = prefs.mode; state.units = prefs.units; state.eseries = prefs.eseries; state.slider.ratio = prefs.slider; $('btn-magnet').setAttribute('aria-pressed', String(prefs.magnet));
    SmithI18n.setVariant(prefs.shuntWord);
    applyPrefs(); applyPanels(); savePrefs(); showPrefs(); fitView(); relabel();
  });
  applyPrefs();
  applyPanels();
  showPrefs();

  // a project carried by the link takes precedence over the default example
  if (/^#p1\./.test(location.hash)) {
    try { state.project = io.decodeLink(location.hash); } catch (err) { setTimeout(() => say(err.message, true), 0); }
  }
  window.addEventListener('hashchange', () => {
    if (!/^#p1\./.test(location.hash) || location.hash.slice(1) === linkOf()) return;
    try { loadProject(io.decodeLink(location.hash), tr('Project loaded from the link.')); } catch (err) { say(err.message, true); }
  });

  /* --- Language ---------------------------------------------------------------------------- */

  const langSelect = $('sel-lang');
  langSelect.innerHTML = SmithI18n.LANGS.map(([code, name]) => `<option value="${code}">${esc(name)}</option>`).join('');
  const langHooks = [];             // run after each language change (menus, documentation)
  const applyLang = (code) => {
    SmithI18n.setLang(code);
    root.lang = SmithI18n.lang;
    window.smithDesktop?.setTabLanguage(SmithI18n.lang);
    window.smithDesktop?.setTabTheme(root.dataset.theme || 'auto');
    showTitle();
    langSelect.value = SmithI18n.lang;
    SmithI18n.applyStatic(document.body);
    // elements whose content is drawn by the code carry data-i18n-skip: their own label is set here
    $('schem').setAttribute('aria-label', tr('Network schematic'));
    labelPlots();
    updateWorkspace();
    for (const hook of langHooks) hook();
  };
  let savedLang = null;
  try { savedLang = localStorage.getItem('smith.lang'); } catch (err) { /* storage unavailable */ }
  applyLang(SmithI18n.supported(savedLang) ? savedLang : SmithI18n.detect());
  /** Redraw every text after a change of language or wording. */
  function relabel(code = SmithI18n.lang) {
    applyLang(code);
    $('sweep-box').textContent = '';   // rebuilt by drawPanels with the new labels
    $('bands-box').textContent = '';
    refresh();
    drawEditor(true);                  // the editor is cached by editorKey
    drawSide(true);
  }
  langSelect.addEventListener('change', () => {
    try { localStorage.setItem('smith.lang', langSelect.value); } catch (err) { /* storage unavailable */ }
    relabel(langSelect.value);
  });

  window.addEventListener('storage', (ev) => {
    if (ev.key === 'smith.lang' && SmithI18n.supported(ev.newValue) && ev.newValue !== SmithI18n.lang) relabel(ev.newValue);
    if (ev.key === 'smith.theme') {
      if (ev.newValue === 'light' || ev.newValue === 'dark') root.dataset.theme = ev.newValue;
      else delete root.dataset.theme;
      window.smithDesktop?.setTabTheme(root.dataset.theme || 'auto');
      showPrefs();
    }
  });

  // Settings: shunt connections called "parallel" or "shunt"; without a choice, the usual word of the language.
  const shuntSelect = $('pf-shunt');
  const showShuntWord = () => {
    shuntSelect.innerHTML = [['parallel', tr('Parallel')], ['shunt', 'Shunt']].map(([v, label]) => `<option value="${v}">${esc(label)}</option>`).join('');
    shuntSelect.value = prefs.shuntWord || (SmithI18n.lang === 'en' ? 'shunt' : 'parallel');
  };
  showShuntWord();
  langHooks.push(showShuntWord);
  shuntSelect.addEventListener('change', () => {
    prefs.shuntWord = shuntSelect.value;
    SmithI18n.setVariant(prefs.shuntWord);
    savePrefs();
    relabel();
  });

  fitView();
  refresh();
