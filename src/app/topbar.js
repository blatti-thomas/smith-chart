  /* --- Top bar ---------------------------------------------------------------------- */

  $('seg-mode').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    state.mode = b.dataset.mode; savePrefs();
    drawGrid(); drawPanels();
  });
  $('seg-units').addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    state.units = b.dataset.units; savePrefs();
    drawGrid(); drawPanels();
  });

  /** Top-bar field holding one positive quantity, committed on Enter or blur,
   *  tuned with the wheel or the arrow keys. */
  const bindQuantity = (id, unit, get, set) => {
    const input = $(id);
    const step = (dir) => { input.dataset.dirty = ''; change(() => set(get() * (1 + 0.01 * dir)), `tune:${id}`); };
    input.addEventListener('input', () => { input.dataset.dirty = '1'; });
    input.addEventListener('change', () => {
      const v = eng.parse(input.value, unit);
      input.dataset.dirty = '';
      if (v > 0 && Number.isFinite(v)) { input.removeAttribute('aria-invalid'); change(() => set(v)); } else input.setAttribute('aria-invalid', 'true');
    });
    input.addEventListener('wheel', (ev) => { ev.preventDefault(); step((ev.deltaY < 0 ? 1 : -1) * tuneFactor(ev)); }, { passive: false });
    input.addEventListener('keydown', (ev) => {
      if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') { ev.preventDefault(); step((ev.key === 'ArrowUp' ? 1 : -1) * tuneFactor(ev)); }
      else if (ev.key === 'Escape') { input.dataset.dirty = ''; input.removeAttribute('aria-invalid'); input.value = eng.format(get(), unit, 6); }
    });
  };
  bindQuantity('in-z0', 'Ω', () => state.project.z0, (v) => { state.project.z0 = v; });
  bindQuantity('in-f0', 'Hz', () => state.project.f0, (v) => { state.project.f0 = v; });

  const bindRing = (inputId, chipsId, list, valid, unit = '', stored = (x) => x) => {
    const input = $(inputId);
    input.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter') return;
      const typed = eng.parse(input.value, unit);
      const v = stored(typed);
      if (valid(typed) && !list().includes(v)) { input.value = ''; input.removeAttribute('aria-invalid'); change(() => list().push(v)); } else input.setAttribute('aria-invalid', 'true');
    });
    $(chipsId).addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (b) change(() => list().splice(Number(b.dataset.i), 1));
    });
  };
  for (const [id, key] of [['pre-vswr', 'vswr'], ['pre-gamma', 'gamma'], ['pre-q', 'q']]) {
    $(id).addEventListener('click', (ev) => {
      const b = ev.target.closest('button');
      if (!b) return;
      const v = key === 'gamma' ? dbGamma(Number(b.dataset.v)) : Number(b.dataset.v);
      change((p) => { const list = p.circles[key]; const at = list.indexOf(v); if (at < 0) list.push(v); else list.splice(at, 1); });
    });
  }
  for (const [id, key] of [['lab-dp', 'dp'], ['lab-tp', 'tp'], ['lab-rings', 'rings']]) {
    $(id).addEventListener('change', (ev) => { state.labels[key] = ev.target.checked; savePrefs(); drawData(); });
  }
  bindRing('in-vswr', 'chips-vswr', () => state.project.circles.vswr, (v) => v > 1 && Number.isFinite(v));
  bindRing('in-gamma', 'chips-gamma', () => state.project.circles.gamma, (db) => db < 0 && Number.isFinite(db), 'dB', dbGamma);
  bindRing('in-q', 'chips-q', () => state.project.circles.q, (v) => v > 0 && Number.isFinite(v));

  $('tbl-points').addEventListener('click', (ev) => {
    const row = ev.target.closest('tr');
    if (!row) return;
    const i = Number(row.dataset.node);
    if (state.selected === i && !pop.hidden) select(-1);
    else edit(i, ev);
  });
  $('tbl-dps').addEventListener('click', (ev) => {
    const controls = ev.target.closest('button[data-dp-edit]');
    if (controls) { openDataControls(Number(controls.dataset.dpEdit), ev.clientX, ev.clientY); return; }
    const del = ev.target.closest('button[data-del]');
    if (del) {
      const k = Number(del.dataset.del);
      if (state.project.dps.length > 1) change((p) => { net.removeDataPoint(p, k); });
      return;
    }
    const row = ev.target.closest('tr[data-dp]');
    if (row) activateDataPoint(Number(row.dataset.dp), ev);
  });

  $('btn-new').addEventListener('click', () => openProjectDialog('new'));

  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  document.addEventListener('keydown', (ev) => {
    const t = ev.target;
    const typing = t instanceof HTMLElement && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox'));
    const dirty = typing && (t.tagName === 'TEXTAREA' || t.dataset.dirty === '1');
    const mod = ev.ctrlKey || ev.metaKey;
    if (mod && !dirty && (ev.key === 'z' || ev.key === 'Z') && !ev.shiftKey) { ev.preventDefault(); undo(); }
    else if (mod && !dirty && (ev.key === 'y' || ev.key === 'Y' || ((ev.key === 'z' || ev.key === 'Z') && ev.shiftKey))) { ev.preventDefault(); redo(); }
    else if (mod && (ev.key === 's' || ev.key === 'S')) { ev.preventDefault(); FILE_ACTIONS['f-save'](); }
    else if (mod && (ev.key === 'o' || ev.key === 'O')) { ev.preventDefault(); FILE_ACTIONS['f-open'](); }
    else if (mod && ev.key === ',') { ev.preventDefault(); openPrefs(); }
    else if (mod && ev.shiftKey && (ev.key === 'n' || ev.key === 'N') && desktop) { ev.preventDefault(); desktop.newTab(); }
    else if (!typing && !ev.defaultPrevented && !t.closest('#point-menu, dialog') && (ev.key === 'Delete' || ev.key === 'Backspace') && state.selected > 0) { ev.preventDefault(); removeElement(state.selected - 1); }
    else if (!typing && ev.key === 'Escape' && !pop.hidden) closePop();
    else if (!typing && ev.key === 'Escape' && state.selected >= 0) select(-1);
  });

  const root = document.documentElement;
  try { const saved = localStorage.getItem('smith.theme'); if (saved === 'light' || saved === 'dark') root.dataset.theme = saved; } catch (err) { /* storage unavailable */ }
  $('btn-theme').addEventListener('click', () => {
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('smith.theme', root.dataset.theme); } catch (err) { /* storage unavailable */ }
    showPrefs();
  });

