  /* Panel positions are local to the workstation. Each dock can contain a group of tabs. */
  const workspace = document.querySelector('.work');
  const sides = ['left', 'right', 'top', 'bottom', 'center'];
  const sideNames = () => [tr('Left'), tr('Right'), tr('Top'), tr('Bottom'), tr('Center')];
  const panels = {
    network: { el: document.querySelector('.strip'), name: () => tr('Schematic'), home: 'top' },
    inspector: { el: document.querySelector('.inspector'), name: () => tr('Inspector'), home: 'right' },
    plots: { el: $('plots'), name: () => tr('Frequency plots'), home: 'bottom' },
  };
  let savedLayout = {};
  try { savedLayout = JSON.parse(localStorage.getItem('smith.workspace')) || {}; } catch (err) { /* use defaults */ }
  const sizes = { left: 340, right: 340, top: 226, bottom: 185, ...savedLayout.sizes };
  const activeDock = {};
  const panelOrder = [...new Set([
    ...(Array.isArray(savedLayout.order) ? savedLayout.order.filter((id) => Object.hasOwn(panels, id)) : []),
    ...Object.keys(panels),
  ])];
  const dockLimits = {
    network: { height: [226, 310] },
    inspector: { width: [310, 520] },
    plots: { width: [235, 560], height: [165, 380] },
  };
  const panelPlacement = (moving, destination) =>
    Object.fromEntries(panelOrder.map((id) => [id, id === moving ? destination : panels[id].side]));
  const docked = (side, positions = panelPlacement()) => panelOrder
    .filter((id) => positions[id] === side && panelVisible(id));
  const networkMinHeight = () => {
    const strip = panels.network.el;
    const dock = strip.closest('.dock');
    if (!dock || !strip.offsetHeight) return dockLimits.network.height[0];
    const vertical = (style, names) => names.reduce((sum, name) => sum + Number.parseFloat(style[name]), 0);
    const frame = vertical(getComputedStyle(dock), ['paddingTop', 'paddingBottom']);
    const surround = vertical(getComputedStyle(strip), ['marginTop', 'marginBottom', 'borderTopWidth', 'borderBottomWidth']);
    const scroller = strip.querySelector('.schem-scroll');
    const drawing = Number($('schem').getAttribute('height'));
    if (!drawing) return dockLimits.network.height[0];
    const scrollbar = scroller.offsetHeight - scroller.clientHeight;
    const palette = $('palette').getBoundingClientRect().height;
    const header = dock.querySelector('.dock-tabs').getBoundingClientRect().height;
    return Math.ceil(frame + surround + drawing + scrollbar + palette + header);
  };
  const networkHeightLimits = () => {
    const min = networkMinHeight();
    return [min, Math.max(min, dockLimits.network.height[1])];
  };
  const sizeLimits = (side, ids = docked(side)) => {
    const axis = side === 'left' || side === 'right' ? 'width' : 'height';
    const limits = ids.map((id) => id === 'network' ? networkHeightLimits() : dockLimits[id][axis]);
    return [Math.max(0, ...limits.map(([min]) => min)), Math.max(0, ...limits.map(([, max]) => max))];
  };
  let compactPanel = null;
  let draggedPanel = '';
  let hoverDock = '';
  let settleTimer = 0;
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
    try { localStorage.setItem('smith.workspace', JSON.stringify({ positions, sizes, order: panelOrder })); } catch (err) { /* preference storage is optional */ }
  };
  const dockButton = (text, fn) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn sm';
    b.textContent = text;
    b.addEventListener('click', fn);
    return b;
  };
  const panelVisible = (id) => id === 'network' ? isShown('schematic') : id === 'inspector' ? sideShown() : state.plots && plotFocus < 0;
  const canDock = (id, side) => {
    if (!panels[id] || !sides.includes(side)) return false;
    if (id === 'network') return side === 'top' || side === 'bottom';
    if (id === 'inspector') return side === 'left' || side === 'right' || side === 'center';
    return true;
  };
  const selectDockNeighbor = (side, id) => {
    const ids = docked(side);
    const index = ids.indexOf(id);
    activeDock[side] = ids[index + 1] || ids[index - 1] || (side === 'center' ? 'chart' : undefined);
  };
  const dockPanel = (id, side) => {
    if (!canDock(id, side)) return;
    const previous = panels[id].side;
    if (previous !== side) {
      if (activeDock[previous] === id) selectDockNeighbor(previous, id);
      panelOrder.splice(panelOrder.indexOf(id), 1);
      panelOrder.push(id);
      const positions = panelPlacement(id, side);
      for (const [panel, position] of Object.entries(positions)) panels[panel].side = position;
    }
    activeDock[side] = id;
    saveWorkspace();
    updateWorkspace();
  };
  for (const side of sides) {
    const region = document.createElement('section');
    region.className = `dock dock-${side}`;
    region.dataset.side = side;
    const head = document.createElement('div');
    head.dataset.i18nSkip = '';
    head.className = 'dock-tabs';
    const tabs = document.createElement('div');
    tabs.className = 'dock-tab-list';
    head.append(tabs);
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
        const [min, max] = compact() && side === 'top' ? networkHeightLimits() : sizeLimits(side);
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
    dockAreas[side] = { region, head, tabs, body, handle };
  }
  const dropOverlay = document.createElement('div');
  dropOverlay.className = 'dock-targets';
  dropOverlay.hidden = true;
  dropOverlay.dataset.i18nSkip = '';
  const dockPreview = document.createElement('div');
  dockPreview.className = 'dock-preview';
  dockPreview.hidden = true;
  dockPreview.setAttribute('aria-hidden', 'true');
  const clearDockPreview = () => {
    hoverDock = '';
    applyDockSizes();
  };
  const endDockDrag = () => {
    if (!draggedPanel) return;
    draggedPanel = '';
    dropOverlay.hidden = true;
    dockPreview.hidden = true;
    clearDockPreview();
    settleTimer = setTimeout(() => { workspace.classList.remove('dock-animating'); }, 260);
  };
  for (const side of sides) {
    const target = document.createElement('div');
    target.className = `target-${side}`;
    target.addEventListener('dragover', (ev) => {
      if (!canDock(draggedPanel, side)) return;
      ev.preventDefault();
      ev.dataTransfer.dropEffect = 'move';
      if (hoverDock !== side) {
        hoverDock = side;
        applyDockSizes();
      }
    });
    target.addEventListener('dragleave', () => { if (hoverDock === side) clearDockPreview(); });
    target.addEventListener('drop', (ev) => {
      if (!canDock(draggedPanel, side)) return;
      ev.preventDefault();
      dockPanel(draggedPanel, side);
      endDockDrag();
    });
    dropOverlay.append(target);
  }
  workspace.append(dropOverlay, dockPreview);
  const compactBar = document.createElement('div');
  compactBar.className = 'compact-panels';
  compactBar.dataset.i18nSkip = '';
  compactBar.hidden = true;
  workspace.append(compactBar);
  for (const [id, p] of Object.entries(panels)) {
    const side = savedLayout.positions?.[id];
    p.side = canDock(id, side) ? side : p.home;
  }
  for (const [id, side] of Object.entries(panelPlacement())) {
    panels[id].side = side;
    dockAreas[side].body.append(panels[id].el);
  }
  const dockSizes = (width, height, members) => {
    const fitPair = (pair, available, chartMin) => {
      const limits = pair.map((side) => sizeLimits(side, members[side]));
      const minima = limits.map(([min]) => min);
      const extras = pair.map((side, i) => {
        const [min, max] = limits[i];
        const desired = Number.isFinite(sizes[side]) ? sizes[side] : min;
        return Math.max(0, Math.min(desired, max) - min);
      });
      const room = Math.max(0, available - chartMin - minima[0] - minima[1]);
      const extra = extras[0] + extras[1];
      const scale = extra ? Math.min(1, room / extra) : 0;
      return minima.map((min, i) => min + extras[i] * scale);
    };
    const [left, right] = fitPair(['left', 'right'], width, 360);
    const [top, bottom] = fitPair(['top', 'bottom'], height, 240);
    return { left, right, top, bottom };
  };
  const positionDockPreview = (side, size, width, height) => {
    const wide = side === 'left' || side === 'right';
    const x = side === 'left' ? 0 : side === 'right' ? width - size.right : size.left;
    const y = wide || side === 'top' ? 0 : side === 'bottom' ? height - size.bottom : size.top;
    const w = wide ? size[side] : width - size.left - size.right;
    const h = wide ? height : side === 'center' ? height - size.top - size.bottom : size[side];
    Object.assign(dockPreview.style, {
      left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px`,
    });
  };
  const applyDockSizes = () => {
    const w = workspace.clientWidth;
    const h = workspace.clientHeight;
    const previewing = !compact() && canDock(draggedPanel, hoverDock);
    const positions = panelPlacement(previewing ? draggedPanel : '', hoverDock);
    const [min, max] = compact() ? networkHeightLimits() : [0, 0];
    const savedTop = Number.isFinite(sizes.top) ? sizes.top : min;
    const boxes = compact()
      ? { left: 0, right: 0, top: panelVisible('network') ? Math.max(min, Math.min(savedTop, max, Math.floor(h * 0.42))) : 0, bottom: 0 }
      : dockSizes(w, h, Object.fromEntries(sides.map((side) => [side, docked(side, positions)])));
    for (const [side, size] of Object.entries(boxes)) workspace.style.setProperty(`--dock-${side}`, `${size}px`);
    dockPreview.classList.toggle('visible', previewing);
    if (draggedPanel) positionDockPreview(previewing ? hoverDock : panels[draggedPanel].side, boxes, w, h);
  };
  function updateWorkspace() {
    const small = compact();
    if (!small) compactPanel = null;
    else if (draggedPanel) endDockDrag();
    workspace.classList.toggle('compact-layout', small);
    compactBar.hidden = !small || compactPanel === null;
    compactBar.replaceChildren();
    $('btn-compact').setAttribute('aria-pressed', String(small && compactPanel !== null));
    const names = sideNames();
    if (small && compactPanel !== null) {
      for (const [id, p] of Object.entries(panels)) {
        const b = dockButton(p.name(), () => { compactPanel = id; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(compactPanel === id));
        if (id !== 'network' && panelVisible(id)) compactBar.append(b);
      }
      compactBar.append(dockButton(tr('Close'), () => { compactPanel = null; updateWorkspace(); }));
    }
    for (const side of sides) {
      const area = dockAreas[side];
      const compactIds = side === 'top' && panelVisible('network') ? ['network'] : side === 'center' && compactPanel && panelVisible(compactPanel) ? [compactPanel] : [];
      const ids = small ? compactIds : docked(side);
      const active = small ? ids[0] : ids.includes(activeDock[side]) ? activeDock[side] : side === 'center' ? 'chart' : ids[0];
      area.region.hidden = !ids.length;
      if (area.handle) {
        area.handle.hidden = !ids.length || (small && side !== 'top');
        area.handle.setAttribute('aria-label', names[sides.indexOf(side)]);
        area.handle.setAttribute('aria-orientation', side === 'left' || side === 'right' ? 'vertical' : 'horizontal');
      }
      area.head.replaceChildren(area.tabs);
      area.tabs.replaceChildren();
      if (side === 'center' && ids.length && !small) {
        const b = dockButton(tr('Smith Chart'), () => { activeDock.center = 'chart'; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(active === 'chart'));
        b.classList.add('dock-chart-tab');
        area.tabs.append(b);
      }
      for (const id of ids) {
        const p = panels[id];
        const b = dockButton(p.name(), () => { activeDock[side] = id; updateWorkspace(); });
        b.setAttribute('aria-pressed', String(active === id));
        b.draggable = !small;
        b.addEventListener('dragstart', (ev) => {
          clearTimeout(settleTimer);
          draggedPanel = id;
          hoverDock = '';
          workspace.classList.add('dock-animating');
          applyDockSizes();
          dockPreview.hidden = false;
          sides.forEach((side, i) => { dropOverlay.children[i].hidden = !canDock(id, side); });
          ev.dataTransfer.setData('text/plain', id);
          ev.dataTransfer.effectAllowed = 'move';
          requestAnimationFrame(() => { if (draggedPanel) dropOverlay.hidden = false; });
        });
        b.addEventListener('dragend', endDockDrag);
        const tab = document.createElement('div');
        tab.className = 'dock-tab';
        tab.dataset.active = String(active === id);
        tab.append(b);
        const close = dockButton('', () => {
          if (active === id) selectDockNeighbor(side, id);
          if (compactPanel === id) compactPanel = null;
          setPanel(id === 'network' ? 'schematic' : id, false);
          const next = area.tabs.querySelector('[aria-pressed="true"]');
          if (next?.getClientRects().length) next.focus();
          else if (small) $('btn-compact').focus();
        });
        close.classList.add('dock-hide');
        close.innerHTML = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="m3 3 6 6m0-6L3 9"/></svg>';
        const label = tr('Close') + ' · ' + p.name();
        close.setAttribute('aria-label', label);
        close.title = label;
        tab.append(close);
        area.tabs.append(tab);
        b.addEventListener('keydown', (ev) => {
          const destinations = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'top', ArrowDown: 'bottom', Enter: 'center' };
          if (small || !ev.altKey || !canDock(id, destinations[ev.key])) return;
          ev.preventDefault();
          const side = destinations[ev.key];
          dockPanel(id, side);
          dockAreas[side].head.querySelector(`[data-panel="${id}"]`)?.focus();
        });
        b.dataset.panel = id;
      }
      for (const [id, p] of Object.entries(panels)) {
        const target = small && id === 'network' ? 'top' : small && compactPanel === id ? 'center' : p.side;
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
    compactPanel = compactPanel === null ? (['inspector', 'plots'].find(panelVisible) || '') : null;
    updateWorkspace();
  });
  const compactMedia = matchMedia('(max-width: 1050px), (max-height: 730px)');
  compactMedia.addEventListener('change', () => { updateWorkspace(); drawPlots(); });
  const dockResize = new ResizeObserver(perFrame(applyDockSizes));
  dockResize.observe(workspace);
  dockResize.observe(panels.network.el);
  dockResize.observe(panels.network.el.querySelector('.schem-scroll'));
  dockResize.observe($('palette'));
