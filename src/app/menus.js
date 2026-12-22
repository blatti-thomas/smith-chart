  /* --- Menu bar, documentation and about ---------------------------------------------------- */

  const press = (id) => () => $(id).click();
  const openPrefs = () => { closeMenu(); const dlg = $('dlg-prefs'); if (!dlg.open) dlg.showModal(); };
  /** Scroll the documentation to a heading, inside its own pane only. */
  const goToHelp = (anchor) => { const pane = $('help-text'); pane.scrollTop = Math.max(0, $(anchor).offsetTop - 16); };
  const showSheet = (id, anchor) => {
    const dlg = $(id);
    if (!dlg.open) dlg.showModal();
    if (anchor && $(anchor)) goToHelp(anchor);
  };
  const desktop = window.smithDesktop || null;   // set by preload.js in the desktop application only
  const pickSeg = (seg, key, value) => () => document.querySelector(`#${seg} [data-${key}="${value}"]`).click();
  const isDark = () => (root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches);
  /* --- Symbols --------------------------------------------------------------------------- */
  const iconSvg = (box, body) => `<svg viewBox="0 0 ${box} ${box}" aria-hidden="true">${body}</svg>`;
  /** Component symbols of the palette, drawn horizontally in a 24 x 24 box (a shunt element is turned by 90°). */
  const PART_SYMBOLS = {
    R: '<path d="M1 12h5M18 12h5"/><rect x="6" y="9" width="12" height="6"/>',
    L: '<path d="M1 12h3a2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0 2.5 2.5 0 0 1 5 0h4"/>',
    C: '<path d="M1 12h8M9 6v12M15 6v12M15 12h8"/>',
    TL: '<path d="M1 12h4M5 12l3-4h8l3 4-3 4H8zM19 12h4"/>',
    XFMR: '<path d="M1 12h3M20 12h3"/><circle cx="9.5" cy="12" r="5"/><circle cx="14.5" cy="12" r="5"/>',
    'RLC:series': '<path d="M1 12h4M19 12h4M5 5v14M19 5v14M5 5h4M15 5h4M5 12h3.25M8.25 12a1.25 1.25 0 0 1 2.5 0 1.25 1.25 0 0 1 2.5 0 1.25 1.25 0 0 1 2.5 0M15.75 12H19M5 19h6M11 16v6M13 16v6M13 19h6"/><rect x="9" y="3.5" width="6" height="3"/>',
    'RLC:shunt': '<path d="M12 0v2M12 10v2M12 12a2.5 1.67 0 0 1 0 3.33 2.5 1.67 0 0 1 0 3.33 2.5 1.67 0 0 1 0 3.33v2M7 24h10M7 27h10M12 27v3"/><rect x="9" y="2" width="6" height="8"/>',
    'STUB:open': '<path d="M12 1v15"/><circle cx="12" cy="19" r="2.5"/>',
    'STUB:short': '<path d="M12 1v14M5 15h14M7.5 18.5h9M10 22h4"/>',
  };
  const partSymbol = (add) => {
    const [kind, conn] = add.split(':');
    const key = kind === 'RLC' || kind === 'STUB' ? add : kind;
    const body = PART_SYMBOLS[key];
    if (key === 'RLC:shunt') return `<svg viewBox="0 0 24 30" aria-hidden="true">${body}</svg>`;    // drawn upright in a taller box
    return iconSvg(24, conn === 'shunt' && kind !== 'STUB' ? `<g transform="rotate(90 12 12)">${body}</g>` : body);
  };
  for (const b of document.querySelectorAll('.palette button[data-add]')) b.querySelector('.ic').innerHTML = partSymbol(b.dataset.add);
  /** Icons of the menu entries, drawn in a 16 x 16 box. */
  const MENU_ICONS = {
    new: 'M4 1.5h5.5l3 3v10H4zM9.5 1.5v3h3M8 8v4M6 10h4',
    open: 'M1.5 4h4.5l1.5 1.5h7v8h-13z',
    save: 'M2.5 2.5h9l2 2v9h-11zM5 2.5v3.5h5V2.5M5 13.5v-4h6v4',
    link: 'M6.5 9.5l3-3M7.5 5l1-1a2.5 2.5 0 0 1 3.5 3.5l-1 1M8.5 11l-1 1A2.5 2.5 0 0 1 4 8.500l1-1',
    import: 'M8 2v8M5 7l3 3 3-3M2.5 13h11',
    export: 'M8 10V2M5 5l3-3 3 3M2.5 13h11',
    image: 'M2 3h12v10H2zM2 11l3.5-3.5 3 3 2-2L14 12',
    copy: 'M5.5 5.5h8v8h-8zM2.5 10.5v-8h8',
    schematic: 'M1 8h3l1.5-3.5 2 7 2-7L10.5 8H15',
    table: 'M2 3h12v10H2zM2 6.500h12M2 10h12M6 3v10',
    netlist: 'M5 4L1.5 8 5 12M11 4l3.5 4-3.5 4M9 3l-2 10',
    undo: 'M4 6h6a3.5 3.5 0 0 1 0 7H6M6.5 3.500L4 6l2.5 2.5',
    redo: 'M12 6H6a3.5 3.5 0 0 0 0 7h4M9.5 3.500L12 6 9.5 8.5',
    delete: 'M3 4.500h10M6 4.500V3h4v1.500M4.5 4.500l.5 9h6l.5-9',
    deselect: 'M3 3h10v10H3z',
    settings: 'M6.0 3.1L6.9 2.8L7.0 1.1L9.0 1.1L9.1 2.8L10.0 3.1L10.9 3.5L12.2 2.4L13.6 3.8L12.5 5.1L12.9 6.0L13.2 6.9L14.9 7.0L14.9 9.0L13.2 9.1L12.9 10.0L12.5 10.9L13.6 12.2L12.2 13.6L10.9 12.5L10.0 12.9L9.1 13.2L9.0 14.9L7.0 14.9L6.9 13.2L6.0 12.9L5.1 12.5L3.8 13.6L2.4 12.2L3.5 10.9L3.1 10.0L2.8 9.1L1.1 9.0L1.1 7.0L2.8 6.9L3.1 6.0L3.5 5.1L2.4 3.8L3.8 2.4L5.1 3.5zM8 5.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4z',
    reset: 'M13 8a5 5 0 1 1-1.8-3.800M13 2.500v3h-3',
  };
  const menuIcon = (name) => `<svg viewBox="0 0 16 16" aria-hidden="true"${name === 'deselect' ? ' stroke-dasharray="2.5 2"' : ''}><path d="${MENU_ICONS[name]}"/></svg>`;
  // an entry: [label, action, { key, icon, on: () => checked, off: () => disabled, sub: [entries] }] ; null is a separator
  // sub: the entry opens a submenu (its action is not used)
  const exportMenu = () => [
    [tr('Export chart as SVG'), () => FILE_ACTIONS['f-svg'](), { icon: 'image' }],
    [tr('Export chart as PNG'), () => FILE_ACTIONS['f-png'](), { icon: 'image' }],
    [tr('Copy chart image'), () => FILE_ACTIONS['f-copy'](), { icon: 'copy' }],
    [tr('Export schematic as SVG'), () => FILE_ACTIONS['f-schem'](), { icon: 'schematic' }],
    null,
    [tr('Export points (CSV)'), () => FILE_ACTIONS['f-points'](), { icon: 'table' }],
    [tr('Export sweep (CSV)'), () => FILE_ACTIONS['f-sweep'](), { icon: 'table', off: () => !model.sweep }],
    [tr('Export circles (CSV)'), () => FILE_ACTIONS['f-circles'](), { icon: 'table' }],
    null,
    [tr('LTspice netlist (.cir)'), () => FILE_ACTIONS['f-cir'](), { icon: 'netlist' }],
    [tr('Smith-format netlist (.ckt)'), () => FILE_ACTIONS['f-ckt'](), { icon: 'netlist' }],
  ];
  const panelMenuShown = (id) => {
    if (id === 'schematic' || !panelShown(id) || !compact()) return panelShown(id);
    const group = id === 'plots' ? 'plots' : 'inspector';
    return compactPanel === group && (!id.startsWith('card-') || $(id).dataset.tab === tab);
  };
  const buildMenus = () => [
    [tr('File'), [
      [tr('New project'), press('btn-new'), { icon: 'new' }],
      [tr('Open project…'), () => FILE_ACTIONS['f-open'](), { key: 'Ctrl+O', icon: 'open' }],
      [tr('Save project'), () => FILE_ACTIONS['f-save'](), { key: 'Ctrl+S', icon: 'save' }],
      ...projectMenu(),
      [tr('Copy project link'), () => FILE_ACTIONS['f-link'](), { icon: 'link' }],
      null,
      [tr('Import a load file (.s1p, .s2p, CITI, CSV)…'), () => FILE_ACTIONS['f-import'](), { icon: 'import' }],
      [tr('Add a comparison trace…'), () => FILE_ACTIONS['f-overlay'](), { icon: 'import' }],
      null,
      [tr('Export'), null, { icon: 'export', sub: exportMenu() }],
    ]],
    [tr('Edit'), [
      [tr('Undo'), undo, { key: 'Ctrl+Z', icon: 'undo', off: () => !history.undo.length }],
      [tr('Redo'), redo, { key: 'Ctrl+Y', icon: 'redo', off: () => !history.redo.length }],
      null,
      [tr('Delete selected element'), () => removeElement(state.selected - 1), { key: tr('Del'), icon: 'delete', off: () => !(state.selected > 0) }],
      [tr('Deselect'), () => select(-1), { key: tr('Esc'), icon: 'deselect', off: () => state.selected < 0 }],
    ]],
    [tr('View'), [
      [tr('Z plane'), pickSeg('seg-mode', 'mode', 'z'), { on: () => state.mode === 'z' }],
      [tr('Y plane'), pickSeg('seg-mode', 'mode', 'y'), { on: () => state.mode === 'y' }],
      [tr('Z and Y planes'), pickSeg('seg-mode', 'mode', 'zy'), { on: () => state.mode === 'zy' }],
      null,
      [tr('Normalized graduations'), pickSeg('seg-units', 'units', 'norm'), { on: () => state.units === 'norm' }],
      [tr('Graduations in ohms and siemens'), pickSeg('seg-units', 'units', 'abs'), { on: () => state.units === 'abs' }],
      null,
      [tr('Smith chart'), pickSeg('seg-plane', 'plane', 'smith'), { on: () => state.plane === 'smith' }],
      [tr('Impedance plane (R, X)'), pickSeg('seg-plane', 'plane', 'z'), { on: () => state.plane === 'z' }],
      [tr('Admittance plane (G, B)'), pickSeg('seg-plane', 'plane', 'y'), { on: () => state.plane === 'y' }],
      [tr('Polar (Re Γ, Im Γ, angle)'), pickSeg('seg-plane', 'plane', 'gamma'), { on: () => state.plane === 'gamma' }],
      [tr('Same scale on both axes'), () => setEqualAxes(!state.equalAxes), { on: () => state.equalAxes, off: () => !projOf() }],
      null,
      [tr('Extended chart'), press('pf-extended'), { on: () => prefs.extended }],
      [tr('Flip schematic'), press('btn-flip'), { on: () => Boolean(state.flip) }],
      [tr('Course mode'), toggleCourse, { on: () => Boolean(state.course) }],
      null,
      [tr('Measurement cursors'), toggleCursors, { on: () => cursorsOf().on }],
      [tr('Fit view'), () => { fitView(); drawAll(); }, { key: '0' }],
      [tr('Dark theme'), toggleTheme, { on: isDark }],
    ]],
    [tr('Panels'), [
      ...[['schematic', tr('Schematic')], ['plots', tr('Frequency plots')], ['inspector', tr('Inspector')]]
        .map(([id, label]) => [label, () => setPanel(id, !panelMenuShown(id)), { on: () => panelMenuShown(id) }]),
      null,
      ...[['card-cursor', tr('Cursor')], ['card-points', tr('Points')], ['card-measure', tr('Measurements')], ['card-math', tr('Math')], ['card-match', tr('Automatic matching')],
        ['card-eseries', tr('Preferred values')], ['card-sweep', tr('Frequency sweep')], ['card-bands', tr('Multi-band')], ['card-marks', tr('Markers')], ['card-circles', tr('Circles')],
        ['card-amp', tr('Amplifier (S-parameters)')], ['card-files', tr('Files and exports')], ['card-compare', tr('Comparison')]]
        .map(([id, label]) => [label, () => setPanel(id, !panelMenuShown(id)), { on: () => panelMenuShown(id) }]),
      null,
      [tr('Show all panels'), showAllPanels, { off: () => !prefs.hidden.length }],
    ]],
    [tr('Options'), [
      [tr('Settings…'), openPrefs, { key: 'Ctrl+,', icon: 'settings' }],
      [tr('Language'), null, { sub: SmithI18n.LANGS.map(([code, name]) => [name, () => chooseLanguage(code), { on: () => SmithI18n.lang === code }]) }],
      [tr('Reset to defaults'), press('pf-reset'), { icon: 'reset' }],
    ]],
    [tr('Help'), [
      [tr('Documentation'), () => showSheet('dlg-help', 'h-start'), { key: 'F1' }],
      [tr('Keyboard shortcuts'), () => showSheet('dlg-help', 'h-keys')],
      [tr('RF conventions'), () => showSheet('dlg-help', 'h-rf')],
      null,
      [tr("What's new…"), () => showSheet('dlg-news')],
      ...(desktop ? [[tr('Check for updates…'), () => desktop.checkForUpdates()]] : []),
      [tr('About Smith Chart'), () => showSheet('dlg-about')],
    ]],
  ];
  let MENUS = buildMenus();
  const menubar = $('menubar');
  const menuPop = $('menu-pop');
  let menuOpen = -1;
  const menuSub = $('menu-sub');
  let subItems = null;
  let standaloneMenuOwner = null;      // entries shown in the submenu (an entry's sub, or the export list of the panel)
  const itemsHtml = (items) => items.map((item, n) => {
    if (!item) return '<hr>';
    const [label, , opt = {}] = item;
    const on = opt.on ? opt.on() : false;
    const mark = on ? '✓' : (opt.icon ? menuIcon(opt.icon) : '');
    const popup = opt.sub ? ' aria-haspopup="true" aria-expanded="false"' : '';
    return `<button type="button" role="${opt.on ? 'menuitemcheckbox' : 'menuitem'}" data-item="${n}"${popup}${opt.on ? ` aria-checked="${on}"` : ''}${opt.off && opt.off() ? ' disabled' : ''}><span class="tick">${mark}</span><span class="lbl">${esc(label)}</span><span class="key${opt.sub ? ' sub-arrow' : ''}">${opt.sub ? '›' : esc(opt.key || '')}</span></button>`;
  }).join('');
  const closeSub = () => {
    menuSub.hidden = true;
    subItems = null;
    for (const b of menuPop.querySelectorAll('[aria-haspopup]')) b.setAttribute('aria-expanded', 'false');
    standaloneMenuOwner?.setAttribute('aria-expanded', 'false');
    standaloneMenuOwner = null;
  };
  const placeSub = (items, left, top, focusFirst) => {
    subItems = items;
    menuSub.innerHTML = itemsHtml(items);
    menuSub.style.maxHeight = `${Math.max(120, Math.round(window.innerHeight - top - 10))}px`;
    menuSub.style.top = `${Math.round(top)}px`;
    menuSub.style.left = '0px';
    menuSub.hidden = false;
    menuSub.style.left = `${Math.round(Math.max(4, Math.min(left, window.innerWidth - menuSub.offsetWidth - 4)))}px`;
    if (focusFirst) { const first = menuSub.querySelector('button:not(:disabled)'); if (first) first.focus(); }
  };
  const closeMenu = () => {
    closeSub();
    if (menuOpen < 0) return;
    menubar.children[menuOpen].setAttribute('aria-expanded', 'false');
    menuPop.hidden = true;
    menuOpen = -1;
  };
  /** Open the submenu of the entry button `b` of the open menu, to its right. */
  const openSubOf = (b, focusFirst = false) => {
    const entry = MENUS[menuOpen][1][Number(b.dataset.item)];
    if (!entry || !entry[2] || !entry[2].sub) return;
    closeSub();
    b.setAttribute('aria-expanded', 'true');
    const r = b.getBoundingClientRect();
    const pr = menuPop.getBoundingClientRect();
    placeSub(entry[2].sub, pr.right - 2, r.top - 4, focusFirst);
  };
  const paletteMenu = () => [
    [tr('Snap'), press('btn-magnet'), { on: () => prefs.magnet }],
    [tr('Flip schematic'), press('btn-flip'), { on: () => state.flip }],
  ];
  const openControlMenu = (button, items, focusFirst = false) => {
    closeMenu();
    standaloneMenuOwner = button;
    const r = button.getBoundingClientRect();
    button.setAttribute('aria-expanded', 'true');
    placeSub(items, r.left, r.bottom + 2, false);
    const below = window.innerHeight - r.bottom - 8;
    if (menuSub.scrollHeight > below && r.top > below) {
      menuSub.style.maxHeight = `${Math.max(0, r.top - 8)}px`;
      menuSub.style.top = `${Math.max(4, r.top - menuSub.offsetHeight - 2)}px`;
    }
    if (focusFirst) menuSub.querySelector('button:not(:disabled)')?.focus();
  };
  const controlMenus = { 'btn-export': exportMenu, 'btn-palette-more': paletteMenu };
  const openMenu = (index, focusFirst = false) => {
    closeMenu();
    const head = menubar.children[index];
    const items = MENUS[index][1];
    menuPop.innerHTML = itemsHtml(items);
    const r = head.getBoundingClientRect();
    menuPop.style.top = `${Math.round(r.bottom + 2)}px`;
    menuPop.style.maxHeight = `${Math.max(120, Math.round(window.innerHeight - r.bottom - 10))}px`;
    menuPop.style.left = '0px';
    menuPop.hidden = false;
    menuPop.style.left = `${Math.round(Math.max(4, Math.min(r.left, window.innerWidth - menuPop.offsetWidth - 4)))}px`;
    head.setAttribute('aria-expanded', 'true');
    menuOpen = index;
    if (focusFirst) { const first = menuPop.querySelector('button:not(:disabled)'); if (first) first.focus(); }
  };
  menubar.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-menu]');
    if (!b) return;
    const i = Number(b.dataset.menu);
    if (menuOpen === i) closeMenu(); else openMenu(i);
  });
  menubar.addEventListener('pointerover', (ev) => {
    const b = ev.target.closest('button[data-menu]');
    if (b && menuOpen >= 0 && Number(b.dataset.menu) !== menuOpen) openMenu(Number(b.dataset.menu));
  });
  menuPop.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-item]');
    if (!b || b.disabled) return;
    const entry = MENUS[menuOpen][1][Number(b.dataset.item)];
    if (entry[2] && entry[2].sub) { openSubOf(b); return; }
    closeMenu();
    entry[1]();
  });
  menuPop.addEventListener('pointerover', (ev) => {
    const b = ev.target.closest('button[data-item]');
    if (!b || b.disabled) return;
    const entry = MENUS[menuOpen][1][Number(b.dataset.item)];
    if (entry[2] && entry[2].sub) { if (b.getAttribute('aria-expanded') !== 'true') openSubOf(b); } else if (!menuSub.hidden) closeSub();
  });
  menuSub.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-item]');
    if (!b || b.disabled || !subItems) return;
    const action = subItems[Number(b.dataset.item)][1];
    closeMenu();
    action();
  });
  for (const [id, entries] of Object.entries(controlMenus)) {
    const b = $(id);
    b.addEventListener('click', () => {
      if (standaloneMenuOwner === b) closeMenu();
      else openControlMenu(b, entries());
    });
  }
  document.addEventListener('pointerdown', (ev) => { if ((menuOpen >= 0 || !menuSub.hidden) && !ev.target.closest('#menubar, #menu-pop, #menu-sub, #btn-export, #btn-palette-more')) closeMenu(); });
  window.addEventListener('blur', closeMenu);
  window.addEventListener('resize', closeMenu);
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'F1') { ev.preventDefault(); closeMenu(); showSheet('dlg-help', 'h-start'); return; }
    if (menuOpen < 0) {
      if (!menuSub.hidden) {   // the export list of the Files panel
        const subLive = [...menuSub.querySelectorAll('button:not(:disabled)')];
        const i = subLive.indexOf(document.activeElement);
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); const owner = standaloneMenuOwner; closeMenu(); owner?.focus(); }
        else if (ev.key === 'ArrowDown') { ev.preventDefault(); (subLive[(i + 1) % subLive.length] || subLive[0]).focus(); }
        else if (ev.key === 'ArrowUp') { ev.preventDefault(); (subLive[(i - 1 + subLive.length) % subLive.length] || subLive[0]).focus(); }
        return;
      }
      if (ev.target.closest && ev.target.closest('#menubar') && (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ')) { ev.preventDefault(); openMenu(Number(ev.target.dataset.menu), true); }
      else if (Object.hasOwn(controlMenus, ev.target.id) && ev.key === 'ArrowDown') { ev.preventDefault(); openControlMenu(ev.target, controlMenus[ev.target.id](), true); }
      return;
    }
    if (!menuSub.hidden) {     // keyboard inside a submenu
      const subLive = [...menuSub.querySelectorAll('button:not(:disabled)')];
      const i = subLive.indexOf(document.activeElement);
      if (i >= 0) {
        if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); const head = menubar.children[menuOpen]; closeMenu(); head.focus(); }
        else if (ev.key === 'ArrowDown') { ev.preventDefault(); subLive[(i + 1) % subLive.length].focus(); }
        else if (ev.key === 'ArrowUp') { ev.preventDefault(); subLive[(i - 1 + subLive.length) % subLive.length].focus(); }
        else if (ev.key === 'ArrowLeft') { ev.preventDefault(); const owner = menuPop.querySelector('[aria-expanded="true"]'); closeSub(); if (owner) owner.focus(); }
        return;
      }
    }
    const live = [...menuPop.querySelectorAll('button:not(:disabled)')];
    const at = live.indexOf(document.activeElement);
    if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); const head = menubar.children[menuOpen]; closeMenu(); head.focus(); }
    else if (ev.key === 'ArrowDown') { ev.preventDefault(); (live[(at + 1) % live.length] || live[0]).focus(); }
    else if (ev.key === 'ArrowUp') { ev.preventDefault(); (live[(at - 1 + live.length) % live.length] || live[0]).focus(); }
    else if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      const cur = document.activeElement;
      if (cur && cur.hasAttribute && cur.hasAttribute('aria-haspopup') && menuPop.contains(cur)) openSubOf(cur, true);
      else openMenu((menuOpen + 1) % MENUS.length, true);
    }
    else if (ev.key === 'ArrowLeft') { ev.preventDefault(); openMenu((menuOpen - 1 + MENUS.length) % MENUS.length, true); }
  }, true);

