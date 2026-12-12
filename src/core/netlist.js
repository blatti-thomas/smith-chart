  /* --- Netlists ------------------------------------------------------------------- */

  const sp = (v) => String(Number(v.toPrecision(9)));

  /** LTspice netlist of the network: an AC source of internal resistance z0,
   *  the elements, and the load. Nodes run from `in` (source side) to the load.
   *  A fixed or tabulated load is represented by its series equivalent at f0. */
  const toCir = (project) => {
    const { z0, f0 } = project;
    const out = [
      '* Smith chart - network built from the load towards the source',
      `* f0 = ${sp(f0)} Hz, Z0 = ${sp(z0)} ohm`,
      '* Zin = V(in) / I(Rs) ;  S11 = (Zin - Z0) / (Zin + Z0)',
      'V1 src 0 AC 1',
      `Rs src in ${sp(z0)}`,
    ];
    const models = [];
    const count = {};
    const name = (prefix) => { count[prefix] = (count[prefix] || 0) + 1; return `${prefix}${count[prefix]}`; };
    let extra = 0;
    const fresh = () => { extra += 1; return `x${extra}`; };
    const ser = (v) => (v > 0 ? ` Rser=${sp(v)}` : '');

    const emitRLC = (o, a, b) => {
      const parts = [];
      if (o.r != null) parts.push(['R', o.r]);
      if (o.l != null) parts.push(['L', o.l]);
      if (o.c != null) parts.push(['C', o.c]);
      if (o.topology === 'parallel') {
        if (!parts.length) out.push(`${name('R')} ${a} ${b} 1e12`);
        for (const [k, v] of parts) out.push(`${name(k)} ${a} ${b} ${sp(v)}`);
        return;
      }
      if (!parts.length) { out.push(`${name('R')} ${a} ${b} 1e-9`); return; }
      let from = a;
      parts.forEach(([k, v], i) => {
        const to = i === parts.length - 1 ? b : fresh();
        out.push(`${name(k)} ${from} ${to} ${sp(v)}`);
        from = to;
      });
    };
    const emitLine = (el, a, b) => {
      const len = lineLengths(el);
      if (!(len.delay > 0)) { out.push(`${name('R')} ${a} ${b} 1e-9`); return; }
      if (el.alpha > 0 && len.phys > 0) {
        const v = len.phys / len.delay;
        const model = name('LTRA');
        out.push(`${name('O')} ${a} 0 ${b} 0 ${model}`);
        models.push(`.model ${model} LTRA(len=${sp(len.phys)} R=${sp(2 * el.zc * el.alpha * NP_PER_DB)} L=${sp(el.zc / v)} C=${sp(1 / (el.zc * v))})`);
        if (el.alphaLaw !== 'const') out.push('* loss of the line above: value at the reference frequency, constant in LTspice');
      } else {
        out.push(`${name('T')} ${a} 0 ${b} 0 Td=${sp(len.delay)} Z0=${sp(el.zc)}`);
      }
    };
    const emit = (el, a, b) => {
      switch (el.kind) {
        case 'R': out.push(`${name('R')} ${a} ${b} ${sp(el.value)}`); break;
        case 'L': out.push(`${name('L')} ${a} ${b} ${sp(el.value)}${ser(esrOf(el))}`); break;
        case 'C': out.push(`${name('C')} ${a} ${b} ${sp(el.value)}${ser(esrOf(el))}`); break;
        case 'RLC': emitRLC(el, a, b); break;
        default: break;
      }
    };

    let node = 'in';
    let next = 0;
    for (let i = project.elements.length - 1; i >= 0; i -= 1) {
      const el = project.elements[i];
      if (el.off) continue;
      if (el.kind === 'STUB') {
        if (el.term === 'short') emitLine(el, node, '0');
        else { const far = fresh(); emitLine(el, node, far); out.push(`${name('R')} ${far} 0 1e12`); }
      } else if (el.kind === 'TL') {
        next += 1; emitLine(el, node, `n${next}`); node = `n${next}`;
      } else if (el.kind === 'XFMR') {
        next += 1;
        const b = `n${next}`;
        const mid = fresh();
        const sense = name('Vx');
        out.push(`* ideal transformer, Zin = n^2 * Z, n = ${sp(el.n)}`, `${sense} ${node} ${mid} 0`, `${name('Ex')} ${mid} 0 ${b} 0 ${sp(el.n)}`, `${name('Fx')} 0 ${b} ${sense} ${sp(el.n)}`);
        node = b;
      } else if (isShunt(el)) {
        emit(el, node, '0');
      } else {
        next += 1; emit(el, node, `n${next}`); node = `n${next}`;
      }
    }

    const { load } = project;
    if (load.kind === 'rlc') {
      out.push('* load');
      emitRLC(load, node, '0');
    } else {
      const z = stZ(loadState(load, f0, z0));
      out.push(`* load${load.kind === 'table' ? ' (tabulated)' : ''}: series equivalent at f0`);
      if (!isFiniteCx(z)) out.push(`${name('R')} ${node} 0 1e12`);
      else {
        const react = componentForReactance(z.im, f0);
        if (!react) out.push(`${name('R')} ${node} 0 ${sp(z.re === 0 ? 1e-9 : z.re)}`);
        else {
          const mid = fresh();
          out.push(`${name('R')} ${node} ${mid} ${sp(z.re === 0 ? 1e-9 : z.re)}`, `${name(react.kind)} ${mid} 0 ${sp(react.value)}`);
        }
      }
    }
    const sw = project.sweep;
    if (sw && sw.on && sw.stop > sw.start) {
      if (sw.scale === 'log') out.push(`.ac dec ${Math.max(1, Math.round(sw.points / Math.log10(sw.stop / sw.start)))} ${sp(sw.start)} ${sp(sw.stop)}`);
      else out.push(`.ac lin ${sw.points} ${sp(sw.start)} ${sp(sw.stop)}`);
    } else out.push(`.ac lin 201 ${sp(f0 / 2)} ${sp(f0 * 2)}`);
    return [...out, ...models, '.end', ''].join('\n');
  };

  /** Netlist in the format Smith V4 writes (Touchstone circuit file): only the
   *  network, node 1 on the load side. Units: MHz, ohm, nH, pF, mm. */
  const toCkt = (project) => {
    const out = [
      '! Smith chart - netlist in the Smith (Dellsperger) format',
      '! node 1 = load side; the load itself is not in the circuit',
      'DIM FREQ=1e6 RES=1e0 IND=1e-9 CAP=1e-12 LNG=1e-3',
      '!',
      'CKT',
    ];
    const rlc = (o) => `R=${sp(o.r == null ? (o.topology === 'parallel' ? 1e12 : 0) : o.r)} L=${sp((o.l == null ? (o.topology === 'parallel' ? 1e6 : 0) : o.l) * 1e9)} C=${sp((o.c == null ? (o.topology === 'parallel' ? 0 : 1) : o.c) * 1e12)}`;
    const line = (el) => `Z=${sp(el.zc)} L=${sp(lineLengths(el).elec * 1e3)} K=${sp(el.er > 0 ? el.er : 1)} A=${sp(el.alpha || 0)} F=0`;
    let node = 1;
    for (const el of project.elements) {
      if (el.off) continue;
      const shunt = isShunt(el);
      const b = shunt ? 0 : node + 1;
      if (el.kind === 'R') out.push(`RES ${node} ${b} R=${sp(el.value)}`);
      else if (el.kind === 'L') out.push(`IND ${node} ${b} L=${sp(el.value * 1e9)}`);
      else if (el.kind === 'C') out.push(`CAP ${node} ${b} C=${sp(el.value * 1e12)}`);
      else if (el.kind === 'RLC') out.push(`${el.topology === 'parallel' ? 'PRLC' : 'SRLC'} ${node} ${b} ${rlc(el)}`);
      else if (el.kind === 'TL') out.push(`TLINP ${node} ${b} 0 ${line(el)}`);
      else if (el.kind === 'STUB') out.push(`TLINP ${node} ${el.term === 'short' ? 0 : 99} 0 ${line(el)}`);
      else if (el.kind === 'XFMR') out.push(`TRF ${b} ${node} 0 0 N=${sp(el.n)} R1=0`);
      if ((el.kind === 'L' || el.kind === 'C') && esrOf(el) > 0) out.push(`! ESR of ${sp(esrOf(el))} ohm not represented above`);
      if (!shunt) node += 1;
    }
    out.push(`DEF2P 1 ${node} A`, '!', 'FREQ', `FIXED ${sp(project.f0 / 1e6)}`, '');
    return out.join('\n');
  };

