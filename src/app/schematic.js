  /* --- Schematic ---------------------------------------------------------------------------- */

  const SYM = {
    R: '<rect x="-18" y="-7" width="36" height="14"/><path d="M-22 0H-18M18 0H22"/>',
    L: '<path d="M-22 0H-20a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0a5 5 0 0 1 10 0H22"/>',
    C: '<path d="M-22 0H-4M4 0H22M-4 -12V12M4 -12V12"/>',
    RLC: '<rect x="-20" y="-9" width="40" height="18" rx="2"/><path d="M-22 0H-20M20 0H22"/>',
    TL: '<rect x="-22" y="-6" width="44" height="12" rx="6"/>',
  };

  const drawSchematic = () => {
    const p = state.project;
    const n = p.elements.length;
    const W = 96; const H = 134; const TOP = 48; const BOT = 106; const MID = 77; const PORT = 78; const LOADW = 132;
    const total = PORT + n * W + LOADW;
    const flip = state.flip;
    const xPort = flip ? total - 30 : 30;
    const xLoad = flip ? LOADW / 2 : total - LOADW / 2;
    // slot 0 is next to the port when the load is on the right
    const xCell = (i) => {
      const slot = flip ? i : n - 1 - i;
      return (flip ? LOADW : PORT) + slot * W + W / 2;
    };
    const had = document.activeElement && document.activeElement.closest && document.activeElement.closest('#schem')
      ? document.activeElement.dataset.node : null;

    let hits = '';
    let body = '';
    let dels = '';
    const gaps = [];
    const hit = (node, x0, w, label) => {
      hits += `<rect class="s-hit${state.selected === node ? ' sel' : ''}" x="${x0}" y="4" width="${w}" height="${H - 8}" rx="8" data-node="${node}" tabindex="0" role="button" aria-pressed="${state.selected === node}" aria-label="${esc(label)}"/>`;
    };

    p.elements.forEach((el, i) => {
      const x = xCell(i);
      const off = el.off ? ' s-off' : '';
      const value = esc(shortValue(el, p.f0));
      hit(i + 1, x - W / 2 + 2, W - 4, `${nodeName(i + 1)}, ${describe(el, p.f0)}`);
      let g = '';
      if (el.kind === 'STUB') {
        g += `<path class="s-wire" d="M${x} ${TOP}V${TOP + 8}${el.term === 'short' ? `M${x} ${TOP + 46}V${BOT}` : ''}"/>`;
        g += `<rect class="s-sym" x="${x - 6}" y="${TOP + 8}" width="12" height="38" rx="6"/><circle class="s-dot" cx="${x}" cy="${TOP}" r="2.6"/>`;
        g += `<text class="s-val" x="${x}" y="${BOT + 18}" text-anchor="middle">${value}</text><text class="s-name" x="${x}" y="${TOP - 10}" text-anchor="middle">${nodeName(i + 1)}</text>`;
      } else if (el.kind === 'XFMR') {
        gaps.push([x - 22, x + 22]);
        const coil = (dir) => `M${22 * dir} 0H${9 * dir}V13${`a4 4 0 0 ${dir < 0 ? 1 : 0} 0 8`.repeat(4)}V${BOT - TOP}`;
        g += `<g class="s-sym" transform="translate(${x} ${TOP})"><path d="${coil(-1)}"/><path d="${coil(1)}"/><path d="M-1.5 12V46M1.5 12V46"/></g>`;
        g += `<text class="s-val" x="${x}" y="${TOP - 16}" text-anchor="middle">${value}</text><text class="s-name" x="${x}" y="${BOT + 18}" text-anchor="middle">${nodeName(i + 1)}</text>`;
      } else if (el.kind === 'TL' || el.conn !== 'shunt') {
        gaps.push([x - 22, x + 22]);
        g += `<g class="s-sym" transform="translate(${x} ${TOP})">${SYM[el.kind]}</g>`;
        if (el.kind === 'RLC') g += `<text class="s-in" x="${x}" y="${TOP + 3.5}" text-anchor="middle">RLC</text>`;
        g += `<text class="s-val" x="${x}" y="${TOP - 16}" text-anchor="middle">${value}</text><text class="s-name" x="${x}" y="${TOP + 24}" text-anchor="middle">${nodeName(i + 1)}</text>`;
      } else {
        g += `<path class="s-wire" d="M${x} ${TOP}V${MID - 22}M${x} ${MID + 22}V${BOT}"/>`;
        g += `<g class="s-sym" transform="translate(${x} ${MID}) rotate(90)">${SYM[el.kind]}</g><circle class="s-dot" cx="${x}" cy="${TOP}" r="2.6"/>`;
        if (el.kind === 'RLC') g += `<text class="s-in" x="${x}" y="${MID + 3.5}" text-anchor="middle" transform="rotate(-90 ${x} ${MID})">RLC</text>`;
        g += `<text class="s-val" x="${x}" y="${BOT + 18}" text-anchor="middle">${value}</text><text class="s-name" x="${x}" y="${TOP - 10}" text-anchor="middle">${nodeName(i + 1)}</text>`;
      }
      body += `<g class="${off.trim()}">${g}</g>`;
      if (state.selected === i + 1) {
        const cx = x + W / 2 - 12;
        dels += `<g class="s-del" data-remove="${i}" role="button" aria-label="${esc(tr('Delete'))}"><circle cx="${cx}" cy="14" r="8"/><path d="M${cx - 3} 11l6 6M${cx + 3} 11l-6 6"/></g>`;
      }
    });

    // load: an impedance box between the rails
    hit(0, xLoad - LOADW / 2 + 2, LOADW - 4, `${nodeName(0)}, ${describeLoad(p.load)}`);
    const loadText = p.load.kind === 'z' ? fmtZ(p.load.z) : p.load.kind === 'rlc' ? rlcParts(p.load) : tr('Z(f), {0} points', p.load.points.length);
    body += `<path class="s-wire" d="M${xLoad} ${TOP}V${TOP + 12}M${xLoad} ${BOT - 12}V${BOT}"/><rect class="s-sym" x="${xLoad - 8}" y="${TOP + 12}" width="16" height="${BOT - TOP - 24}"/>`;
    body += `<text class="s-val" x="${xLoad + (flip ? -14 : 14)}" y="${MID + 4}" text-anchor="${flip ? 'end' : 'start'}">Z<tspan font-size="8" dy="3">L</tspan></text>`;
    body += `<text class="s-val" x="${xLoad}" y="${BOT + 18}" text-anchor="middle">${esc(loadText)}</text><text class="s-name" x="${xLoad}" y="${TOP - 10}" text-anchor="middle">${tr('{0} · load', nodeName(0))}</text>`;

    // rails, with gaps where series elements sit
    const x0 = Math.min(xPort, xLoad);
    const x1 = Math.max(xPort, xLoad);
    gaps.sort((a, b) => a[0] - b[0]);
    let rail = '';
    let pen = x0;
    for (const [a, b] of gaps) { rail += `M${pen} ${TOP}H${a}`; pen = b; }
    rail += `M${pen} ${TOP}H${x1}M${x0} ${BOT}H${x1}`;
    body = `<path class="s-wire" d="${rail}"/>${body}`;
    body += `<circle class="s-port" cx="${xPort}" cy="${TOP}" r="3.2"/><circle class="s-port" cx="${xPort}" cy="${BOT}" r="3.2"/>`;
    body += `<text class="s-val" x="${xPort}" y="${MID + 4}" text-anchor="middle">${flip ? '← Z' : 'Z'}<tspan font-size="8" dy="3">in</tspan><tspan dy="-3">${flip ? '' : ' →'}</tspan></text>`;
    body += `<text class="s-name" x="${xPort}" y="${TOP - 10}" text-anchor="middle">${tr('input')}</text>`;

    const el = $('schem');
    if (prefs.schemVertical) {
      // Quarter turn: the chain runs downwards, the top rail ends up on the right.
      // Every text is turned back; what was above the top rail now extends to the
      // right, what was below the bottom rail to the left.
      const LEFT = 104; const RIGHT = 74;
      const upright = body.replace(/<text ([^>]*?)x="(-?[\d.]+)" y="(-?[\d.]+)"([^>]*)>/g, (m, pre, x, y, post) => {
        const side = Number(y) < TOP ? 'start' : Number(y) > BOT ? 'end' : 'middle';
        const rest = `${pre}${post}`.replace(/\s*text-anchor="[^"]*"/, '').replace(/\s*transform="[^"]*"/, '');
        return `<text ${rest.trim()} x="${x}" y="${y}" text-anchor="${side}" dominant-baseline="central" transform="rotate(-90 ${x} ${y})">`;
      });
      el.setAttribute('width', H + LEFT + RIGHT);
      el.setAttribute('height', total);
      el.setAttribute('viewBox', `0 0 ${H + LEFT + RIGHT} ${total}`);
      el.innerHTML = `<g transform="matrix(0 1 -1 0 ${H + LEFT} 0)">${hits}<g pointer-events="none">${upright}</g>${dels}</g>`;
    } else {
      el.setAttribute('width', total);
      el.setAttribute('height', H);
      el.setAttribute('viewBox', `0 0 ${total} ${H}`);
      // the drawing sits above the hit areas but lets the pointer through to them
      el.innerHTML = `${hits}<g pointer-events="none">${body}</g>${dels}`;
    }
    if (had != null) {
      const again = el.querySelector(`[data-node="${had}"]`);
      if (again) again.focus();
    }
  };

