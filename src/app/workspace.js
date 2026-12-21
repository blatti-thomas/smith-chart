  /* Panel positions are local to the workstation. Each dock can contain a group of tabs. */
  const workspace = document.querySelector('.work');
  const sides = ['left', 'right', 'top', 'bottom', 'center'];
  const sideNames = () => [tr('Left'), tr('Right'), tr('Top'), tr('Bottom'), tr('Center')];
  const panels = {
    network: { el: document.querySelector('.strip'), name: () => tr('Network'), home: prefs.schemVertical ? 'left' : 'top' },
    inspector: { el: document.querySelector('.inspector'), name: () => tr('Inspector'), home: 'right' },
    plots: { el: $('plots'), name: () => tr('Frequency plots'), home: 'bottom' },
  };
  let savedLayout = {};
  try { savedLayout = JSON.parse(localStorage.getItem('smith.workspace')) || {}; } catch (err) { /* use defaults */ }
  const sizes = { left: 340, right: 340, top: 160, bottom: 185, ...savedLayout.sizes };
  const activeDock = {};
  const dockLimits = {
    network: { width: [230, 460], height: [115, 240] },
    inspector: { width: [310, 520], height: [165, 340] },
    plots: { width: [235, 560], height: [165, 380] },
  };
  const docked = (side) => Object.keys(panels).filter((id) => panels[id].side === side && panelVisible(id));
  const sizeLimits = (side) => {
    const axis = side === 'left' || side === 'right' ? 'width' : 'height';
    const ids = docked(side);
    return [
      Math.max(0, ...ids.map((id) => dockLimits[id][axis][0])),
      Math.max(0, ...ids.map((id) => dockLimits[id][axis][1])),
    ];
  };
  let compactPanel = null;
  let draggedPanel = '';
  const dockAreas = {};
  let snappedHalf = false;
  const compact = () => snappedHalf || compactMedia.matches;
  window.smithDesktop?.onCompactLayout((value) => {
    if (snappedHalf === value) return;
    snappedHalf = value;
    document.body.classList.toggle('snapped-half', value);
    updateWorkspace();
    drawPlots();
  });
  const saveWorkspace = () => {
    const positions = Object.fromEntries(Object.entries(panels).map(([id, v]) => [id, v.side]));
    try { localStorage.setItem('smith.workspace', JSON.stringify({ positions, sizes })); } catch (err) { /* preference storage is optional */ }
  };
  const dockButton = (text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn sm';
    b.textContent = text;
    b.addEventListener('click', fn);
    return b;
  };
  const panelVisible = (id) => id === 'network' ? isShown('palette') || isShown('schematic')
    : id === 'inspector' ? sideShown() : state.plots && plotFocus < 0;
  const dockPanel = (id, side) => {
    if (!panels[id] || !sides.includes(side)) return;
    panels[id].side = side;
    activeDock[side] = id;
    saveWorkspace();
    updateWorkspace();
  };
  for (const side of sides) {
    const region = document.createElement('section');
    region.className = `dock dock-${side}`;
    region.dataset.side = side;
    region.dataset.i18nSkip = '';
    const head = document.createElement('div');
    head.className = 'dock-tabs';
    const body = document.createElement('div');
    body.className = 'dock-body';
    region.append(head, body);
    workspace.append(region);
    let handle;
    if (side !== 'center') {
      handle = document.createElement('div');
      handle.className = `dock-split split-${side}`;
      handle.tabIndex = 0;
      handle.setAttribute('role', 'separator');
      const axis = side === 'left' || side === 'right' ? 'clientX' : 'clientY';
      const dir = side === 'left' || side === 'top' ? 1 : -1;
      const bound = (px) => {
        const [min, max] = sizeLimits(side);
        return Math.max(min, Math.min(max, px));
      };
      let drag;
      handle.addEventListener('pointerdown', (ev) => {
        if (ev.button !== 0) return;
        drag = { origin: ev[axis], size: axis === 'clientX' ? region.clientWidth : region.clientHeight };
        handle.setPointerCapture(ev.pointerId);
      });
      handle.addEventListener('pointermove', (ev) => {
        if (!drag) return;
        sizes[side] = bound(drag.size + dir * (ev[axis] - drag.origin));
        applyDockSizes();
      });
      handle.addEventListener('lostpointercapture', () => { if (drag) saveWorkspace(); drag = null; });
      handle.addEventListener('keydown', (ev) => {
        const inc = axis === 'clientX' ? 'ArrowRight' : 'ArrowDown';
        const dec = axis === 'clientX' ? 'ArrowLeft' : 'ArrowUp';
        if (ev.key !== inc && ev.key !== dec) return;
        ev.preventDefault();
        sizes[side] = bound((axis === 'clientX' ? region.clientWidth : region.clientHeight) + dir * (ev.key === inc ? 20 : -20));
        applyDockSizes();
        saveWorkspace();
      });
      workspace.append(handle);
    }
    dockAreas[side] = { region, head, body, handle };
  }
  const dropOverlay = document.createElement('div');
  dropOverlay.className = 'dock-targets';
  dropOverlay.hidden = true;
  dropOverlay.dataset.i18nSkip = '';
  for (const side of sides) {
    const target = document.createElement('div');
    target.className = `target-${side}`;
    target.addEventListener('dragover', (ev) => { if (draggedPanel) { ev.preventDefault(); ev.dataTransfer.dropEffect = 'move'; } });
    target.addEventListener('drop', (ev) => {
      if (!draggedPanel) return;
      ev.preventDefault();
      dockPanel(draggedPanel, side);
      dropOverlay.hidden = true;
      draggedPanel = '';
    });
    dropOverlay.append(target);
  }
  workspace.append(dropOverlay);
  const compactBar = document.createElement('div');
  compactBar.className = 'compact-panels';
  compactBar.dataset.i18nSkip = '';
  compactBar.hidden = true;
  workspace.append(compactBar);
  for (const [id, p] of Object.entries(panels)) {
    const side = savedLayout.positions?.[id];
    p.side = sides.includes(side) ? side : p.home;
    dockAreas[p.side].body.append(p.el);
  }
  const applyDockSizes = () => {
    const fitPair = (pair, available, chartMin) => {
      const minima = pair.map((side) => dockAreas[side].region.hidden ? 0 : sizeLimits(side)[0]);
      const extras = pair.map((side, i) => {
        if (!minima[i]) return 0;
        const desired = Number.isFinite(sizes[side]) ? sizes[side] : minima[i];
        return Math.max(0, Math.min(desired, sizeLimits(side)[1]) - minima[i]);
      });
      const room = Math.max(0, available - chartMin - minima[0] - minima[1]);
      const extra = extras[0] + extras[1];
      const scale = extra ? Math.min(1, room / extra) : 0;
      pair.forEach((side, i) => {
        workspace.style.setProperty(`--dock-${side}`, `${minima[i] + extras[i] * scale}px`);
      });
    };
    fitPair(['left', 'right'], workspace.clientWidth, 360);
    fitPair(['top', 'bottom'], workspace.clientHeight, 240);
  };
  function updateWorkspace() {
    const small = compact();
    if (!small) compactPanel = null;
    compactBar.hidden = !small || compactPanel === null;
    compactBar.replaceChildren();
    $('btn-compact').setAttribute('aria-pressed', String(small && compactPanel !== null));
    const names = sideNames();
    if (small && compactPanel !== null) {
      for (const [id, p] of Object.entries(panels)) {
        const b = dockButton(p.name(), () => { compactPanel = id; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(compactPanel === id));
        if (panelVisible(id)) compactBar.append(b);
      }
      compactBar.append(dockButton(tr('Close'), () => { compactPanel = null; updateWorkspace(); }));
    }
    for (const side of sides) {
      const area = dockAreas[side];
      const ids = Object.keys(panels).filter((id) => panelVisible(id) && (small ? side === 'center' && compactPanel === id : panels[id].side === side));
      const active = small ? compactPanel : ids.includes(activeDock[side]) ? activeDock[side] : side === 'center' ? 'chart' : ids[0];
      area.region.hidden = !ids.length;
      if (area.handle) {
        area.handle.hidden = !ids.length;
        area.handle.setAttribute('aria-label', names[sides.indexOf(side)]);
        area.handle.setAttribute('aria-orientation', side === 'left' || side === 'right' ? 'vertical' : 'horizontal');
      }
      area.head.replaceChildren();
      if (side === 'center' && ids.length && !small) {
        const b = dockButton(tr('Smith Chart'), () => { activeDock.center = 'chart'; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(active === 'chart'));
        area.head.append(b);
      }
      for (const id of ids) {
        const p = panels[id];
        const b = dockButton(p.name(), () => { activeDock[side] = id; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(active === id));
        b.draggable = !small;
        b.addEventListener('dragstart', (ev) => {
          draggedPanel = id;
          ev.dataTransfer.setData('text/plain', id);
          ev.dataTransfer.effectAllowed = 'move';
          requestAnimationFrame(() => { if (draggedPanel) dropOverlay.hidden = false; });
        });
        b.addEventListener('dragend', () => { draggedPanel = ''; dropOverlay.hidden = true; });
        area.head.append(b);
        b.addEventListener('keydown', (ev) => {
          const destinations = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom', Enter: 'center' };
          if (small || !ev.altKey || !destinations[ev.key]) return;
          ev.preventDefault();
          const side = destinations[ev.key];
          dockPanel(id, side);
          dockAreas[side].head.querySelector(`[data-panel="${id}"]`)?.focus();
        });
        b.dataset.panel = id;
        if (!small && active === id) {
          const hide = dockButton('×', () => {
            if (id === 'network') {
              setPanel('schematic', false);
              setPanel('palette', false);
            } else setPanel(id, false);
          });
          hide.classList.add('dock-hide');
          hide.setAttribute('aria-label', tr('Close') + ' · ' + p.name());
          hide.title = hide.getAttribute('aria-label');
          area.head.append(hide);
        }
      }
      for (const [id, p] of Object.entries(panels)) {
        const target = small && compactPanel === id ? 'center' : p.side;
        if (target !== side) continue;
        if (p.el.parentElement !== area.body) area.body.append(p.el);
        p.el.classList.toggle('dock-inactive', !ids.includes(id) || id !== active);
      }
      if (side === 'center') area.region.classList.toggle('center-tabs-only', active === 'chart');
    }
    applyDockSizes();
  }
  $('btn-compact').addEventListener('click', () => {
    if (!compact()) return;
    compactPanel = compactPanel === null ? (['inspector', 'network', 'plots'].find(panelVisible) || '') : null;
    updateWorkspace();
  });
  const compactMedia = matchMedia('(max-width: 1050px), (max-height: 730px)');
  compactMedia.addEventListener('change', () => { updateWorkspace(); drawPlots(); });
  new ResizeObserver(applyDockSizes).observe(workspace);
