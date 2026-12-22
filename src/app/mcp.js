  /* --- MCP (desktop application only, see mcp-host.js and mcp-bridge.js) --------------------- */

  // Every tool an agent can call is one entry of MCP_TOOLS: name, description, JSON schema of the
  // arguments, write (true: refused unless the user allowed changes), covers (the FILE_ACTIONS
  // entries it replaces), run(args). The bridge and the host know no tool: a new feature of the
  // application is exposed by adding an entry here. tests.mjs fails when a FILE_ACTIONS entry is
  // neither covered by a tool nor listed in MCP_NOT_EXPOSED with its reason.
  const MCP_NOT_EXPOSED = {
    'f-open': 'opens a file dialog: the user chooses what an agent may read',
    'f-copy': 'writes to the clipboard of the user; export_data returns the image instead',
  };
  const MCP_SCHEMA_TEXT = [
    'Units are SI: Hz, ohm, henry, farad, degrees. Complex numbers are { re, im }.',
    'Project: { z0, f0, load, dps, dp, elements, markers, circles, sweep, amp, bands, fmarks, overlays, cursors, maths, name, author, description }.',
    'load: { kind: "z", z: {re, im} } | { kind: "rlc", topology: "series"|"parallel", r, l, c } | { kind: "table", points: [{ f, z }] }.',
    'elements go from the load to the source, each with conn "series" or "shunt":',
    '  { kind: "R"|"L"|"C", conn, value } (L and C may carry loss: { mode: "esr", esr } or { mode: "q", q, f });',
    '  { kind: "RLC", conn, topology, r, l, c }; { kind: "TL", zc, deg, fref, er?, alpha?, alphaLaw? } (series line);',
    '  { kind: "STUB", term: "open"|"short", zc, deg, fref, ... } (shunt stub); { kind: "XFMR", n } (ideal transformer).',
    'Any element may carry off: true (bypassed) and opt: true (tuned by optimize).',
    'sweep: { on, start, stop, points, scale: "lin"|"log" }. bands: { on, rlGoal, list: [{ start, stop }] } (return-loss goal in dB).',
    'circles: { vswr: [..], gamma: [..], q: [..] }. fmarks: frequencies of the markers, Hz.',
    'overlays: comparison traces drawn over the chart and the plots, the load is not changed (at most 16):',
    '  [{ name, points: [{ f, z }], color: "#rrggbb", hidden?: true, ref?: true }]. Their gaps are taken to the overlay',
    '  with ref: true, else to the input of the network; get_results returns them in "comparison".',
    'cursors (optional, measurement cursors A and B): { on, snap, trace: "sweep"|"context"|traceId|"math:0".."math:3", plot: 0|1|2, level,',
    '  a: { f }, b: { f } }; snap: false allows a free point of the chart, a: { g: {re, im} } (Gamma). level: threshold of the band. See measure.',
    'maths (optional, at most 4 math traces, drawn on the plots set to the Math format): [{ expr, color: "#rrggbb", hidden?: true }].',
    '  Names in expr: S11, Z, Y (input of the network), f, Z0, pi, j, T1, T2.. (S11 of the comparison traces, from 1). Operators + - * / ^.',
    '  Functions: abs, re, im, phase (degrees, unwrapped), db (20 log10), conj, sqrt, log, log10, exp, min, max, deriv (per hertz). Example: "abs(S11 - T1)".',
    'Lines (TL, STUB) can be given by length_mm with er or eps_eff (effective relative permittivity) and fref instead of deg; they are',
    '  stored as deg at fref, and the tools return both (deg, lengthMm, velocityFactor, epsEff). L and C loss: esr (ohm) or q with qf (Hz, default f0).',
    'Overlays also carry style: { width: 0.4 to 4, dash: "solid"|"dashed"|"dotted", markers: boolean }.',
    'Windows: list_windows, new_window, close_window; open_project and save_project (with path) work inside the folder shared with agents. batch runs several calls as one undo step, all or nothing.',
    'Tools that change the project answer { ok, ... } in a few lines; pass verbose: true to get the computed values too.',
    'Names: every item may carry an optional label (60 characters), shown on the chart, the plots, the tables and the exports:',
    '  elements and dps entries { ..., label } (an element label names the point after it, TP2 by default; dps[k].label names DPk+1),',
    '  A measured load (kind: table) may carry name and hidden; hidden controls display only.',
    '  dps entries accept label, color (#rrggbb), hidden and locked; elements may have matchCell: true for automatic π/T.',
    '  fmarkSettings: [null | { trace?: "sweep" | "context" | traceId, locked?: boolean }], aligned with fmarks. Bands and overlays can carry a traceId.',
    '  bands.list[k].label, fmarkLabels: [..] (same order as fmarks, M1.. by default), circles.names: { "vswr:2": "spec" }',
    '  (key = kind:value), markers[k].label, overlays[k].name (T1.. by default; "label" is accepted as an alias on input).',
    'Values the application cannot read are dropped or corrected.',
  ].join('\n');
  const mcpNumber = (v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v);
  /** JSON-safe copy: Infinity and NaN become strings. */
  const mcpClean = (x) => JSON.parse(JSON.stringify(x, (k, v) => mcpNumber(v)));
  const mcpNode = (m, i) => {
    const p = state.project;
    return {
      point: nodeName(i),
      element: i === 0 ? describeLoad(p.load) : describe(p.elements[i - 1], p.f0),
      z: m.z, y: m.y, gammaMag: m.mag, gammaAngDeg: m.ang, vswr: m.vswr, returnLossDb: m.rl, q: m.q,
    };
  };
  /** filter: { nodes: [index], freqs: [Hz], f_range: [from, to], max_points, only: [section] } (all validated by the caller). */
  const mcpResults = (withSweep, filter = {}) => {
    const p = state.project;
    const pick = filter.nodes ? new Set(filter.nodes) : null;
    const wanted = (name) => !filter.only || filter.only.includes(name);
    const nodeList = (list) => list.map((m, i) => ({ index: i, ...mcpNode(m, i) })).filter((n) => !pick || pick.has(n.index));
    const out = { f0: p.f0, z0: p.z0 };
    if (wanted('nodes')) out.nodes = nodeList(model.nodes);
    if (filter.freqs) out.atFrequencies = filter.freqs.map((f) => ({ f, nodes: nodeList(net.solve(p, f)) }));
    if (model.bands && wanted('bands')) out.bands = { goalDb: p.bands.rlGoal, report: model.bands.report.map((r, k) => ({ band: k + 1, start: p.bands.list[k].start, stop: p.bands.list[k].stop, minReturnLossDb: r.rlMin, maxVswr: r.vswrMax, worstFrequency: r.fWorst })) };
    if (model.overlays && model.overlays.report.length && wanted('comparison')) {
      const gap = (d) => (d ? { gammaDelta: d.dGamma, magnitudeDeltaDb: d.dDb, phaseDeltaDeg: d.dPhase, zDelta: d.dZ } : null);
      const ref = model.overlays.ref;
      out.comparison = {
        reference: ref >= 0 ? { overlay: ref, name: p.overlays[ref].name } : 'network input',
        traces: model.overlays.report.map((r) => ({
          overlay: r.index,
          name: p.overlays[r.index].name,
          atF0: gap(r.f0),
          atMarkers: r.marks.map((d, j) => ({ f: p.fmarks[j], gap: gap(d) })),
          overall: r.overall && { frequencies: r.overall.count, maxGammaDelta: r.overall.maxGamma, frequencyOfMax: r.overall.fMax, rmsGammaDelta: r.overall.rmsGamma, maxMagnitudeDeltaDb: r.overall.maxDb, maxPhaseDeltaDeg: r.overall.maxPhase },
        })),
      };
    }
    if ((withSweep || (filter.only && filter.only.includes('sweep'))) && model.sweep) {
      const range = filter.f_range || [null, null];
      const rows = ops.decimate(analysis.rowsInRange(model.sweep, range[0], range[1]), filter.max_points);
      out.sweep = rows.map((m) => ({ f: m.f, z: m.z, gammaMag: m.mag, gammaAngDeg: m.ang, vswr: m.vswr, returnLossDb: m.rl, q: m.q }));
    }
    return mcpClean(out);
  };
  /** Applies an edit to a copy of the project, lets the application check it, then one undo step. */
  /** The answer of a tool that changes the project: small by default ({ ok, ...what it did }), the computed
   *  values too with verbose: true. */
  const mcpDone = (args, extra) => ({ ok: true, ...(extra || {}), ...(args && args.verbose === true ? { results: mcpResults(false) } : {}) });
  /** `extra(next, at)` describes what the edit did, from the project after the check; `at` is what mutate returned. */
  const mcpEdit = (mutate, args, extra) => {
    const copy = io.parse(io.stringify(state.project));
    const at = mutate(copy);
    const next = io.normalizeProject(copy);
    state.selected = -1;
    change(() => { state.project = next; });
    return mcpDone(args, extra ? extra(next, at) : null);
  };
  const MCP_VERBOSE = { type: 'boolean', description: 'Also return the computed values (as get_results). Default: a short answer.' };
  const mcpElementInfo = (next, i) => ({ index: i, element: mcpClean(ops.describeElementFields(next.elements[i], next)), point: nodeNameOf(next, i + 1) });
  const nodeNameOf = (p, i) => (i === 0 ? (p.dps[p.dp] && p.dps[p.dp].label) || `DP${p.dp + 1}` : (p.elements[i - 1] && p.elements[i - 1].label) || `TP${i + 1}`);
  const mcpIndex = (args, max) => {
    const i = args.index;
    if (!Number.isInteger(i) || i < 0 || i >= max) throw new Error(`index must be an integer from 0 to ${max - 1} (elements go from the load to the source).`);
    return i;
  };
  const mcpBase64 = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Cannot encode the image.'));
    reader.readAsDataURL(blob);
  });
  const MCP_EXPORTS = {
    points_csv: () => pointsCsv(),
    sweep_csv: () => { if (!model.sweep) throw new Error('The frequency sweep is off: turn it on with update_project (sweep.on).'); return sweepCsv(); },
    circles_csv: () => io.circlesCsv(state.project),
    cir: () => io.toCir(state.project),
    ckt: () => io.toCkt(state.project),
    chart_svg: () => chartSvg().text,
    schematic_svg: () => standaloneSvg($('schem'), '.s-hit', '--panel').text,
    link: () => { const frag = linkOf(); if (!frag) throw new Error('Project too large for a link.'); return `${location.href.split('#')[0]}#${frag}`; },
  };
  const MCP_OBJ = { type: 'object' };
  const MCP_TOOLS = [
    {
      name: 'get_schema', write: false, covers: [],
      description: 'Describes the project format (units, load, elements, sweep, bands). Read it before editing a project.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: () => ({ _mcp: [{ type: 'text', text: MCP_SCHEMA_TEXT }] }),
    },
    {
      name: 'get_project', write: false, covers: [],
      description: 'The whole project of the window as JSON (see get_schema), with its name and unsaved state.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: () => mcpClean({ name: projectFile.name, folder: projectFile.dir || null, unsaved: projectFile.dirty, project: state.project }),
    },
    {
      name: 'get_results', write: false, covers: [],
      description: 'Computed values: impedance, admittance, reflection coefficient, VSWR, return loss and Q at every point of the network at f0, the report of the bands, the gaps of the comparison traces (overlays), and optionally the whole frequency sweep. Filters keep the answer small: nodes (point indices, 0 = load), freqs (the same read-outs at these frequencies), f_range and max_points for the sweep, only (sections to return).',
      inputSchema: {
        type: 'object',
        properties: {
          sweep: { type: 'boolean', description: 'Also return the sweep samples (up to 2001).' },
          nodes: { type: 'array', items: { type: 'integer', minimum: 0 }, description: 'Only these points: 0 is the load, i the output of element i-1.' },
          freqs: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, maxItems: 200, description: 'Frequencies in Hz: the points are also computed there (atFrequencies).' },
          f_range: { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2, description: 'Sweep samples between these two frequencies (Hz).' },
          max_points: { type: 'integer', minimum: 2, description: 'At most this many sweep samples, evenly spread, the ends kept.' },
          only: { type: 'array', items: { type: 'string', enum: ['nodes', 'bands', 'comparison', 'sweep'] }, description: 'Return only these sections.' },
        },
        additionalProperties: false,
      },
      run: (args) => {
        const n = model.nodes.length;
        if (args.nodes !== undefined && !(Array.isArray(args.nodes) && args.nodes.every((i) => Number.isInteger(i) && i >= 0 && i < n))) throw new Error(`nodes: integers from 0 to ${n - 1}.`);
        if (args.freqs !== undefined && !(Array.isArray(args.freqs) && args.freqs.length <= 200 && args.freqs.every((f) => Number.isFinite(f) && f > 0))) throw new Error('freqs: up to 200 frequencies in Hz, above 0.');
        if (args.f_range !== undefined && !(Array.isArray(args.f_range) && args.f_range.length === 2 && args.f_range.every(Number.isFinite) && args.f_range[0] <= args.f_range[1])) throw new Error('f_range: [from, to] in Hz, from <= to.');
        if (args.sweep !== true && (args.f_range !== undefined || args.max_points !== undefined) && !(args.only && args.only.includes('sweep'))) throw new Error('f_range and max_points go with sweep: true.');
        return mcpResults(args.sweep === true, args);
      },
    },
    {
      name: 'set_project', write: true, covers: [],
      description: 'Replaces the whole project (format of get_project). One undo step. Values the application cannot read are dropped or corrected: check the result.',
      inputSchema: { type: 'object', properties: { project: { ...MCP_OBJ, description: 'The project, as in get_project.project.' } }, required: ['project'], additionalProperties: false },
      run: (args) => {
        const next = io.normalizeProject(args.project);
        state.selected = -1;
        change(() => { state.project = next; });
        return mcpDone(args);
      },
    },
    {
      name: 'update_project', write: true, covers: [],
      description: 'Changes top-level fields of the project (z0, f0, load, sweep, bands, circles, markers, fmarks, overlays, cursors, maths, amp, name, author, description) by replacing each field given. One undo step.',
      inputSchema: { type: 'object', properties: { patch: { ...MCP_OBJ, description: 'Fields to replace, e.g. { "f0": 868e6, "sweep": { "on": true, "start": 8e8, "stop": 9e8, "points": 101, "scale": "lin" } }.' } }, required: ['patch'], additionalProperties: false },
      run: (args) => {
        if (!args.patch || typeof args.patch !== 'object' || Array.isArray(args.patch)) throw new Error('patch must be an object.');
        if ('elements' in args.patch) throw new Error('Use add_element, update_element, remove_element or set_project for the elements.');
        return mcpEdit((p) => { Object.assign(p, args.patch); }, args);
      },
    },
    {
      name: 'add_element', write: true, covers: [],
      description: 'Adds an element with default values for the project (R, L, C, RLC, TL, STUB, XFMR), then sets the fields of "values" if given. variant: "series" or "shunt" (R, L, C, RLC); "open" or "short" (STUB); ignored for TL and XFMR. index: position from the load (default: at the end).',
      inputSchema: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['R', 'L', 'C', 'RLC', 'TL', 'STUB', 'XFMR'] },
          variant: { type: 'string', enum: ['series', 'shunt', 'open', 'short'] },
          index: { type: 'integer', minimum: 0 },
          values: { ...MCP_OBJ, description: 'Fields to set, e.g. { "value": 2.2e-9, "label": "Lmatch" }. TL and STUB: length_mm with er (or eps_eff) and fref, instead of deg. L and C loss: esr (ohm) or q with qf (Hz).' },
          verbose: MCP_VERBOSE,
        },
        required: ['kind'],
        additionalProperties: false,
      },
      run: (args) => mcpEdit((p) => {
        const el = net.defaultElement(args.kind, args.variant || 'series', p);
        if (!el) throw new Error('Unknown kind: use R, L, C, RLC, TL, STUB or XFMR.');
        if (args.values !== undefined) Object.assign(el, ops.elementFields(args.values, el, p));
        const at = args.index === undefined ? p.elements.length : mcpIndex({ index: args.index }, p.elements.length + 1);
        p.elements.splice(at, 0, el);
        return at;
      }, args, mcpElementInfo),
    },
    {
      name: 'update_element', write: true, covers: [],
      description: 'Changes fields of one element (index 0 is the element next to the load), e.g. { "value": 3.3e-12 } or { "off": true } or { "opt": true }.',
      inputSchema: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, values: { ...MCP_OBJ, description: 'Fields to change, also label, length_mm + er / eps_eff (TL, STUB), esr or q + qf (L, C); loss: null removes the loss.' }, verbose: MCP_VERBOSE }, required: ['index', 'values'], additionalProperties: false },
      run: (args) => mcpEdit((p) => {
        const i = mcpIndex(args, p.elements.length);
        Object.assign(p.elements[i], ops.elementFields(args.values, p.elements[i], p));
        if (p.elements[i].loss === undefined) delete p.elements[i].loss;
        return i;
      }, args, mcpElementInfo),
    },
    {
      name: 'move_element', write: true, covers: [],
      description: 'Moves one element to another place: from and to are indices (0 is next to the load); the element ends at index to.',
      inputSchema: { type: 'object', properties: { from: { type: 'integer', minimum: 0 }, to: { type: 'integer', minimum: 0 }, verbose: MCP_VERBOSE }, required: ['from', 'to'], additionalProperties: false },
      run: (args) => mcpEdit((p) => { ops.moveElementTo(p, args.from, args.to); return args.to; }, args, mcpElementInfo),
    },
    {
      name: 'reorder_elements', write: true, covers: [],
      description: 'Gives the elements a new order: order[k] is the current index of the element that ends at position k (each index once).',
      inputSchema: { type: 'object', properties: { order: { type: 'array', items: { type: 'integer', minimum: 0 } }, verbose: MCP_VERBOSE }, required: ['order'], additionalProperties: false },
      run: (args) => mcpEdit((p) => { ops.reorderElements(p, args.order); }, args),
    },
    {
      name: 'duplicate_element', write: true, covers: [],
      description: 'Inserts a copy of an element (without its label), by default right after it; at is the index of the copy.',
      inputSchema: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, at: { type: 'integer', minimum: 0 }, verbose: MCP_VERBOSE }, required: ['index'], additionalProperties: false },
      run: (args) => mcpEdit((p) => ops.duplicateElement(p, args.index, args.at), args, mcpElementInfo),
    },
    {
      name: 'remove_element', write: true, covers: [],
      description: 'Removes one element (index 0 is the element next to the load).',
      inputSchema: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, verbose: MCP_VERBOSE }, required: ['index'], additionalProperties: false },
      run: (args) => mcpEdit((p) => { p.elements.splice(mcpIndex(args, p.elements.length), 1); }, args),
    },
    {
      name: 'optimize', write: true, covers: [],
      description: 'Runs the optimizer: finds the values that maximize the worst return loss over the bands. By default the elements marked opt: true and the bands of the project. Or choose: variables [{ index, min, max }] (the elements to tune, with bounds: the value of R, L, C, the characteristic impedance of a line or stub, the ratio of a transformer), band { start, stop } (one band to match, instead of the project bands, which stay as they are), series { R, L, C } = "E12" | "E24" | "E96" to end on preferred values. Applied as one undo step only if it improves; returns the worst return loss before and after and the changes. For values from a given list use optimize_discrete.',
      inputSchema: {
        type: 'object',
        properties: {
          variables: { type: 'array', items: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, min: { type: 'number', exclusiveMinimum: 0 }, max: { type: 'number', exclusiveMinimum: 0 } }, required: ['index'], additionalProperties: false }, description: 'Elements to tune. Replaces the opt flags for this run; they are not changed.' },
          band: { type: 'object', properties: { start: { type: 'number', exclusiveMinimum: 0 }, stop: { type: 'number', exclusiveMinimum: 0 } }, required: ['start', 'stop'], additionalProperties: false, description: 'The band to match (Hz).' },
          series: { type: 'object', properties: { R: { type: 'string', enum: ['E12', 'E24', 'E96'] }, L: { type: 'string', enum: ['E12', 'E24', 'E96'] }, C: { type: 'string', enum: ['E12', 'E24', 'E96'] } }, additionalProperties: false },
          verbose: MCP_VERBOSE,
        },
        additionalProperties: false,
      },
      run: (args) => {
        const p = state.project;
        let bands = p.bands ? p.bands.list : [];
        if (args.band) {
          if (!(args.band.start > 0 && args.band.stop >= args.band.start)) throw new Error('band: 0 < start <= stop.');
          bands = [{ start: args.band.start, stop: args.band.stop }];
        }
        let indices = optimisable(p);
        let source = p;
        if (args.variables !== undefined) {
          if (!Array.isArray(args.variables) || !args.variables.length) throw new Error('variables must list at least one element.');
          const els = p.elements.map((e) => ({ ...e }));
          indices = [];
          for (const v of args.variables) {
            const i = mcpIndex(v, els.length);
            if (!net.optParams(els[i], p).length) throw new Error(`Element ${i} has nothing to tune (kind ${els[i].kind}${els[i].off ? ', bypassed' : ''}).`);
            if (v.min !== undefined && !(v.min > 0)) throw new Error('min must be above 0.');
            if (v.max !== undefined && !(v.max > 0)) throw new Error('max must be above 0.');
            if (v.min !== undefined && v.max !== undefined && v.min > v.max) throw new Error('min is above max.');
            els[i].lim = { ...(v.min !== undefined ? { min: v.min } : {}), ...(v.max !== undefined ? { max: v.max } : {}) };
            if (!indices.includes(i)) indices.push(i);
          }
          source = { ...p, elements: els };
        }
        if (!bands.length) throw new Error('Give a band, or add at least one band (update_project, bands).');
        if (!indices.length) throw new Error('Give variables, or set opt: true on at least one element (update_element).');
        const r = net.optimize(source, { bands, indices, limits: prefs.optLimits, series: { ...prefs.optSeries, ...(args.series || {}) } });
        if (r.reason) throw new Error(r.reason);
        const worst = (list) => Math.min(...list.map((x) => x.rlMin));
        const before = worst(r.before);
        const after = worst(r.after);
        const forced = (r.outOfRange || r.ideal) && r.changes.length;
        const changes = r.changes.map((c) => ({ ...c, point: nodeNameOf(p, c.index + 1) }));
        if (!forced && !(after > before + 1e-9)) return mcpClean({ applied: false, worstReturnLossDbBefore: before, note: 'No improvement found.' });
        change((q) => {
          // the choice of variables and their bounds belong to this run: the flags and limits of the project stay
          q.elements = r.elements.map((e, i) => { const o = p.elements[i]; const out = { ...e }; for (const key of ['opt', 'lim']) { if (key in o) out[key] = o[key]; else delete out[key]; } return out; });
          if (!args.band) bandsOf(q).on = true;
        });
        return mcpClean({ applied: true, worstReturnLossDbBefore: before, worstReturnLossDbAfter: after, changes, ...(args.verbose === true ? mcpResults(false) : {}) });
      },
    },
    {
      name: 'optimize_discrete', write: true, covers: [],
      description: 'Picks the best values from lists (a series or your own kit) for chosen elements, trying every combination (up to 20000) or one element at a time beyond. The objective is the worst return loss over a band (or the bands of the project) at points frequencies. Applied as one undo step only if it improves. variables: [{ index, series: "E12"|"E24"|"E96" | values: [..], min, max }]: values are SI (F, H, ohm) and come from the kit the user has (a datasheet list you were given); nothing is assumed about any product.',
      inputSchema: {
        type: 'object',
        properties: {
          variables: {
            type: 'array', minItems: 1,
            items: {
              type: 'object',
              properties: {
                index: { type: 'integer', minimum: 0 },
                field: { type: 'string', description: 'Field to choose, default value (deg for a line, zc, n).' },
                series: { type: 'string', enum: ['E12', 'E24', 'E96'] },
                values: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 1, maxItems: 2000 },
                min: { type: 'number', exclusiveMinimum: 0 }, max: { type: 'number', exclusiveMinimum: 0 },
              },
              required: ['index'], additionalProperties: false,
            },
          },
          band: { type: 'object', properties: { start: { type: 'number', exclusiveMinimum: 0 }, stop: { type: 'number', exclusiveMinimum: 0 } }, required: ['start', 'stop'], additionalProperties: false },
          points: { type: 'integer', minimum: 2, maximum: 201, description: 'Frequencies per band. Default 21.' },
          verbose: MCP_VERBOSE,
        },
        required: ['variables'],
        additionalProperties: false,
      },
      run: (args) => {
        const p = state.project;
        let bands = p.bands ? p.bands.list : [];
        if (args.band) { if (!(args.band.start > 0 && args.band.stop >= args.band.start)) throw new Error('band: 0 < start <= stop.'); bands = [{ start: args.band.start, stop: args.band.stop }]; }
        if (!bands.length) throw new Error('Give a band, or add at least one band (update_project, bands).');
        const choices = args.variables.map((v) => {
          const i = mcpIndex(v, p.elements.length);
          const key = v.field || 'value';
          if (typeof p.elements[i][key] !== 'number') throw new Error(`Element ${i} has no numeric field "${key}".`);
          if (Boolean(v.series) === Boolean(v.values)) throw new Error('Give series or values for each variable, not both.');
          const lo = v.min !== undefined ? v.min : 0;
          const hi = v.max !== undefined ? v.max : Infinity;
          let values;
          if (v.series) {
            const base = p.elements[i][key];
            values = eseries.within(v.series, Math.max(lo, base * 1e-3), Math.min(hi, base * 1e3));
          } else values = [...new Set(v.values)].filter((x) => Number.isFinite(x) && x >= lo && x <= hi).sort((x, y) => x - y);
          if (!values.length) throw new Error(`No value left for element ${i} between min and max.`);
          return { index: i, key, values };
        });
        const freqs = bands.flatMap((b) => net.bandFrequencies(b, args.points || 21));
        const r = analysis.optimizeDiscrete(p, { choices, freqs });
        const improved = r.worstReturnLossDbAfter > r.worstReturnLossDbBefore + 1e-9;
        const changes = r.changes.map((c) => ({ ...c, point: nodeNameOf(p, c.index + 1) }));
        if (!improved) return mcpClean({ applied: false, worstReturnLossDbBefore: r.worstReturnLossDbBefore, evaluated: r.evaluated, note: 'No better value in the lists.' });
        change((q) => { q.elements = r.elements; if (!args.band) bandsOf(q).on = true; });
        return mcpClean({ applied: true, worstReturnLossDbBefore: r.worstReturnLossDbBefore, worstReturnLossDbAfter: r.worstReturnLossDbAfter, combinations: r.combinations, changes, ...(args.verbose === true ? mcpResults(false) : {}) });
      },
    },
    {
      name: 'analyze', write: false, covers: [],
      description: 'Reads the return loss of the network or of a comparison trace over frequency: S11 in dB and VSWR at the best match and at the worst point, the frequency of the minimum of S11, and with rl_goal the bands where the return loss is at least that many dB (fmin, fmax, width, ends interpolated; the widest one). source: "network" (default, over f_range, else the sweep, else the bands) or { overlay: index }. series: true also returns S11 dB and VSWR per frequency (max_points to thin).',
      inputSchema: {
        type: 'object',
        properties: {
          source: { description: '"network", or { "overlay": index } for a comparison trace.', anyOf: [{ type: 'string', enum: ['network'] }, { type: 'object', properties: { overlay: { type: 'integer', minimum: 0 } }, required: ['overlay'], additionalProperties: false }] },
          f_range: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2, description: 'From and to, Hz.' },
          points: { type: 'integer', minimum: 2, maximum: 5001, description: 'Frequencies computed for the network when f_range is given. Default 401.' },
          rl_goal: { type: 'number', exclusiveMinimum: 0, description: 'Return loss in dB (10 = S11 below -10 dB).' },
          series: { type: 'boolean' },
          max_points: { type: 'integer', minimum: 2 },
        },
        additionalProperties: false,
      },
      run: (args) => {
        const p = state.project;
        const src = args.source === undefined ? 'network' : args.source;
        let range = args.f_range;
        if (range !== undefined && !(Array.isArray(range) && range.length === 2 && range.every((f) => Number.isFinite(f) && f > 0) && range[0] < range[1])) throw new Error('f_range: [from, to] in Hz, from < to.');
        if (args.rl_goal !== undefined && !(Number.isFinite(args.rl_goal) && args.rl_goal > 0)) throw new Error('rl_goal must be above 0 dB.');
        let rows;
        let source;
        if (src === 'network') {
          if (!range) {
            if (p.sweep.on && p.sweep.stop > p.sweep.start) range = [p.sweep.start, p.sweep.stop];
            else if (p.bands && p.bands.list.length) range = [Math.min(...p.bands.list.map((b) => b.start)), Math.max(...p.bands.list.map((b) => b.stop))];
            else throw new Error('Give f_range, or turn on the sweep (update_project, sweep).');
          }
          rows = net.sweep(p, { start: range[0], stop: range[1], points: args.points || 401 });
          source = 'network';
        } else if (src && typeof src === 'object' && Number.isInteger(src.overlay)) {
          const o = p.overlays[src.overlay];
          if (!o) throw new Error(`No overlay ${src.overlay} (there are ${p.overlays.length}).`);
          rows = analysis.rowsInRange(net.traceMetrics(o.points, p.z0), range ? range[0] : null, range ? range[1] : null);
          source = { overlay: src.overlay, name: overlayName(src.overlay) };
        } else throw new Error('source: "network" or { overlay: index }.');
        if (!rows.length) throw new Error('No frequency in this range.');
        const stats = analysis.traceStats(rows, { rlGoal: args.rl_goal === undefined ? null : args.rl_goal, f0: p.f0 });
        const out = { source, ...stats };
        if (args.series === true) out.series = ops.decimate(rows, args.max_points).map((m) => ({ f: m.f, s11Db: m.mag === 0 ? null : 20 * Math.log10(m.mag), vswr: m.vswr }));
        return mcpClean(out);
      },
    },
    {
      name: 'measure', write: false, covers: [],
      description: 'Oscilloscope-style measurement of one curve between two frequencies a and b: value at a and b, difference, slope (per hertz), minimum, maximum, mean, peak to peak, and with level the band around the extreme (openLo / openHi: the band goes beyond a or b). The curve is a quantity of the network or of a comparison trace, or expr, a math expression (see maths in get_schema). a and b default to the measurement cursors of the project. The phase is unwrapped. Computed on the sweep of the project when it is on and holds a and b, else from a to b.',
      inputSchema: {
        type: 'object',
        properties: {
          quantity: { type: 'string', enum: ['logmag', 'linmag', 'phase', 'vswr', 'rl', 'ml', 'zre', 'zim', 'zmag', 'gd'], description: 'S11 in dB (default), |Gamma|, phase in degrees, VSWR, return loss and mismatch loss in dB, real part, imaginary part and magnitude of Z in ohms, group delay in ns.' },
          expr: { type: 'string', maxLength: 200, description: 'Math expression instead of quantity, e.g. "re(Z) - 50". The real part is measured.' },
          source: { description: '"network" (default), or { "overlay": index } for a comparison trace (not with expr: use T1, T2...).', anyOf: [{ type: 'string', enum: ['network'] }, { type: 'object', properties: { overlay: { type: 'integer', minimum: 0 } }, required: ['overlay'], additionalProperties: false }] },
          a: { type: 'number', exclusiveMinimum: 0, description: 'Hz.' },
          b: { type: 'number', exclusiveMinimum: 0, description: 'Hz.' },
          points: { type: 'integer', minimum: 2, maximum: 5001, description: 'Frequencies computed when the sweep of the project is not used. Default 401.' },
          level: { type: 'number', description: 'Threshold of the band, in the unit of the curve.' },
          above: { type: 'boolean', description: 'Band at or above the level (default for rl), else at or below.' },
        },
        additionalProperties: false,
      },
      run: (args) => {
        const p = state.project;
        const { expr, a, b, level } = args;
        const src = args.source === undefined ? 'network' : args.source;
        const quantity = args.quantity === undefined ? 'logmag' : args.quantity;
        const fmt = Object.hasOwn(FORMATS, quantity) ? FORMATS[quantity] : null;
        if (!fmt || fmt.math) throw new Error(`quantity: ${io.PLOT_FORMATS.filter((k) => k !== 'math').join(', ')}.`);
        if (expr !== undefined && (typeof expr !== 'string' || args.quantity !== undefined || src !== 'network')) throw new Error('expr is a text, given without quantity and source.');
        for (const [name, f] of [['a', a], ['b', b]]) if (f !== undefined && !(Number.isFinite(f) && f > 0)) throw new Error(`${name} must be a frequency in Hz, above 0.`);
        if (level !== undefined && !Number.isFinite(level)) throw new Error('level must be a number.');
        const points = args.points === undefined ? 401 : args.points;
        if (!(Number.isInteger(points) && points >= 2 && points <= 5001)) throw new Error('points: 2 to 5001.');
        let rows;
        let source = 'network';
        if (src === 'network') {
          const [lo, hi] = [p.sweep.start, p.sweep.stop];
          const held = (f) => f === undefined || (f >= lo && f <= hi);
          if (p.sweep.on && model.sweep && model.sweep.length && held(a) && held(b)) rows = model.sweep;
          else if (a !== undefined && b !== undefined && a !== b) rows = net.sweep(p, { start: Math.min(a, b), stop: Math.max(a, b), points });
          else throw new Error('Give a and b (different), or turn on the sweep (update_project, sweep).');
        } else if (src && typeof src === 'object' && Number.isInteger(src.overlay)) {
          const o = p.overlays[src.overlay];
          if (!o) throw new Error(`No overlay ${src.overlay} (there are ${p.overlays.length}).`);
          rows = net.traceMetrics(o.points, p.z0);
          source = { overlay: src.overlay, name: overlayName(src.overlay) };
        } else throw new Error('source: "network" or { overlay: index }.');
        const fs = rows.map((m) => m.f);
        for (const [name, f] of [['a', a], ['b', b]]) if (f !== undefined && !(f >= fs[0] && f <= fs[fs.length - 1])) throw new Error(`${name} is outside the curve (${fs[0]} to ${fs[fs.length - 1]} Hz).`);
        let ys;
        let complex = false;
        if (expr !== undefined) {
          try { ({ ys, complex } = math.evaluate(expr, rows, { z0: p.z0, overlays: p.overlays })); } catch (err) {
            throw new Error(`expr: ${err.code === 'empty' ? 'empty' : err.code === 'end' ? 'incomplete' : `${err.code} "${err.what}" at position ${err.at + 1}`}.`);
          }
        } else ys = fmt.series ? fmt.series(rows) : rows.map(fmt.value);
        const phase = expr === undefined && fmt.range === 'phase';
        const above = args.above === undefined ? expr === undefined && fmt.range === 'rl' : args.above === true;
        const m = measure.between(fs, ys, a === undefined ? cursorF('a', fs) : a, b === undefined ? cursorF('b', fs) : b, { level: level === undefined ? null : level, above, phase });
        return mcpClean({ source, ...(expr === undefined ? { quantity } : { expr }), ...(complex ? { note: 'Complex result: its real part is measured.' } : {}), ...m });
      },
    },
    {
      name: 'tolerance', write: false, covers: [],
      description: 'Spread of the response when component values vary (display only, the project is not changed). variations: [{ index, field (default value), rel (0.05 = +-5 %) or abs (same unit as the field, e.g. 0.1e-12 for +-0.1 pF) }]. mode "corners" (every combination of the extremes, 12 variables at most) or "montecarlo" (n draws, uniform or gaussian with sigma = tolerance / 3, seed for a repeatable answer). Over f_range, else the sweep. Returns the envelope per frequency (worst and best return loss, largest |Gamma|, worst VSWR) and, with rl_goal, whether every run meets it. show: true draws the runs on the chart and the band on the plots until the next change of the project; show: false clears them.',
      inputSchema: {
        type: 'object',
        properties: {
          variations: {
            type: 'array', minItems: 1,
            items: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, field: { type: 'string' }, rel: { type: 'number', exclusiveMinimum: 0, maximum: 1 }, abs: { type: 'number', exclusiveMinimum: 0 } }, required: ['index'], additionalProperties: false },
          },
          mode: { type: 'string', enum: ['corners', 'montecarlo'] },
          n: { type: 'integer', minimum: 1, maximum: 2000, description: 'Monte-Carlo draws, default 200.' },
          seed: { type: 'integer' },
          distribution: { type: 'string', enum: ['uniform', 'gaussian'] },
          f_range: { type: 'array', items: { type: 'number', exclusiveMinimum: 0 }, minItems: 2, maxItems: 2 },
          points: { type: 'integer', minimum: 2, maximum: 1001, description: 'Frequencies when f_range is given. Default 101.' },
          rl_goal: { type: 'number', exclusiveMinimum: 0 },
          show: { type: 'boolean', description: 'Draw the spread (default true). false clears it.' },
          max_points: { type: 'integer', minimum: 2, description: 'Thin the envelope returned.' },
        },
        additionalProperties: false,
      },
      run: (args) => {
        if (args.show === false && args.variations === undefined) { state.tolerance = null; drawAll(); return { ok: true }; }
        const p = state.project;
        if (!Array.isArray(args.variations) || !args.variations.length) throw new Error('variations must list at least one element.');
        const variations = args.variations.map((v) => {
          const i = mcpIndex(v, p.elements.length);
          const key = v.field || 'value';
          if (typeof p.elements[i][key] !== 'number') throw new Error(`Element ${i} has no numeric field "${key}".`);
          if ((v.rel === undefined) === (v.abs === undefined)) throw new Error('Give rel or abs for each variation.');
          return { index: i, key, ...(v.rel !== undefined ? { rel: v.rel } : { abs: v.abs }) };
        });
        let spec;
        if (args.f_range !== undefined) {
          if (!(Array.isArray(args.f_range) && args.f_range.length === 2 && args.f_range.every((f) => Number.isFinite(f) && f > 0) && args.f_range[0] < args.f_range[1])) throw new Error('f_range: [from, to] in Hz, from < to.');
          spec = { start: args.f_range[0], stop: args.f_range[1], points: args.points || 101, scale: 'lin' };
        } else if (p.sweep.on && p.sweep.stop > p.sweep.start) spec = p.sweep;
        else throw new Error('Give f_range, or turn on the sweep (update_project, sweep).');
        const freqs = net.frequencyList(spec);
        const r = analysis.toleranceRun(p, { variations, freqs, mode: args.mode || 'montecarlo', n: args.n === undefined ? 200 : args.n, seed: args.seed === undefined ? 1 : args.seed, distribution: args.distribution });
        if (args.show !== false) { state.tolerance = { freqs: r.freqs, runs: r.runs }; drawAll(); }
        const rows = ops.decimate(r.envelope, args.max_points);
        const out = {
          runs: r.runs.length, mode: args.mode || 'montecarlo',
          worstReturnLossDb: Math.min(...r.envelope.map((e) => e.rlMin)),
          bestReturnLossDb: Math.max(...r.envelope.map((e) => e.rlMax)),
          worstVswr: Math.max(...r.envelope.map((e) => e.vswrMax)),
          envelope: rows.map((e) => ({ f: e.f, returnLossDbMin: e.rlMin, returnLossDbMax: e.rlMax, gammaMagMin: e.magMin, gammaMagMax: e.magMax, vswrMax: e.vswrMax })),
        };
        if (args.rl_goal !== undefined) { out.rlGoalDb = args.rl_goal; out.meetsGoalEverywhere = out.worstReturnLossDb >= args.rl_goal; }
        return mcpClean(out);
      },
    },
    {
      name: 'undo', write: true, covers: [],
      description: 'Undoes the last change of the window (also the changes of the user).',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: () => { undo(); return mcpResults(false); },
    },
    {
      name: 'redo', write: true, covers: [],
      description: 'Redoes the last undone change.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: () => { redo(); return mcpResults(false); },
    },
    {
      name: 'export_data', write: false, covers: ['f-svg', 'f-png', 'f-schem', 'f-points', 'f-sweep', 'f-circles', 'f-cir', 'f-ckt', 'f-link'],
      description: 'An export of the project: points_csv, sweep_csv, circles_csv, cir (LTspice), ckt (Smith format), link (shareable address), and images: image_svg, image_png, image_pdf (vector, for LaTeX) of a layer (chart, plot1, plot2, plot3, schematic); chart_svg, chart_png and schematic_svg are shortcuts. Without path the export is returned to you (not the PDF); with path it is written in the folder the user shares with agents (.png .svg .pdf .csv .cir .ckt .txt) and only the path and size come back. Image options: width and height in pixels (one of them keeps the ratio), scale or dpi (PNG, default 2), transparent background, crop to what is drawn, legend with the names of the comparison traces, plot_format to choose what plot1..3 shows for this export.',
      inputSchema: {
        type: 'object',
        properties: {
          format: { type: 'string', enum: [...Object.keys(MCP_EXPORTS), 'chart_png', 'image_svg', 'image_png', 'image_pdf'] },
          layer: { type: 'string', enum: ['chart', 'plot1', 'plot2', 'plot3', 'schematic'], description: 'What the image shows (image_* formats). Default chart.' },
          width: { type: 'number', minimum: 16, maximum: 8192 },
          height: { type: 'number', minimum: 16, maximum: 8192 },
          scale: { type: 'number', minimum: 0.25, maximum: 8, description: 'PNG pixels per drawn pixel. Default 2.' },
          dpi: { type: 'number', minimum: 24, maximum: 768, description: 'PNG resolution, 96 dpi is scale 1. Replaces scale.' },
          transparent: { type: 'boolean', description: 'No background (SVG, PNG, PDF).' },
          crop: { type: 'boolean', description: 'Crop to what is drawn, a few pixels around.' },
          legend: { type: 'boolean', description: 'Add the names of the visible comparison traces with their colours.' },
          plot_format: { type: 'string', enum: io.PLOT_FORMATS, description: 'For plot1..3: the format shown, only for this export.' },
          path: { type: 'string', description: 'File to write in the shared folder, relative to it or absolute inside it.' },
        },
        required: ['format'],
        additionalProperties: false,
      },
      run: async (args) => {
        const IMAGE = { chart_svg: ['svg', 'chart'], chart_png: ['png', 'chart'], schematic_svg: ['svg', 'schematic'], image_svg: ['svg', null], image_png: ['png', null], image_pdf: ['pdf', null] };
        const image = IMAGE[args.format];
        if (!image && !MCP_EXPORTS[args.format]) throw new Error(`Unknown format: ${args.format}`);
        const out = typeof args.output === 'string' ? args.output : null;       // the extension, given by the host when a path is written
        if (!image) {
          if (out && !['csv', 'cir', 'ckt', 'txt'].includes(out)) throw new Error(`${args.format} goes in a .csv, .cir, .ckt or .txt file.`);
          const text = MCP_EXPORTS[args.format]();
          return out ? { encoding: 'utf8', data: text } : { _mcp: [{ type: 'text', text }] };
        }
        const [kind, fixed] = image;
        const layer = fixed || args.layer || 'chart';
        if (fixed && args.layer && args.layer !== fixed) throw new Error(`${args.format} is the ${fixed}: use image_${kind} for another layer.`);
        if (out && out !== kind) throw new Error(`${args.format} goes in a .${kind} file.`);
        if (kind === 'pdf' && !out) throw new Error('A PDF is written to a file: give path (in the folder the user shares with agents).');
        for (const key of ['width', 'height', 'scale', 'dpi']) if (args[key] !== undefined && !(Number.isFinite(args[key]) && args[key] > 0)) throw new Error(`${key} must be a positive number.`);
        const opts = { width: args.width, height: args.height, transparent: args.transparent === true, crop: args.crop === true, legend: args.legend === true ? state.project.overlays.map((o, k) => ({ name: overlayName(k), color: o.color, hidden: o.hidden })).filter((o) => !o.hidden) : null };
        const slot = /^plot([123])$/.exec(layer);
        const saved = prefs.plots.slice();
        if (args.plot_format !== undefined) {
          if (!slot) throw new Error('plot_format goes with layer plot1, plot2 or plot3.');
          if (!io.PLOT_FORMATS.includes(args.plot_format)) throw new Error(`Unknown plot_format: ${args.plot_format}`);
          prefs.plots[Number(slot[1]) - 1] = args.plot_format;
          drawAll();
        }
        let svgOut;
        try {
          if (layer === 'chart') svgOut = chartSvg(opts);
          else if (layer === 'schematic') svgOut = standaloneSvg($('schem'), '.s-hit', '--panel', opts);
          else if (slot) { const id = PLOTS[Number(slot[1]) - 1].id; svgOut = standaloneSvg($(id), `#cur-${id} *`, '--panel', opts); }
          else throw new Error(`Unknown layer: ${layer}`);
        } finally {
          if (args.plot_format !== undefined) { saved.forEach((f, n) => { prefs.plots[n] = f; }); drawAll(); }
        }
        if (kind === 'pdf') return { svg: svgOut.text, w: svgOut.w, h: svgOut.h };
        if (kind === 'svg') return out ? { encoding: 'utf8', data: svgOut.text } : { _mcp: [{ type: 'text', text: svgOut.text }] };
        const scale = args.dpi !== undefined ? args.dpi / 96 : (args.scale !== undefined ? args.scale : 2);
        if (svgOut.w * scale > 16384 || svgOut.h * scale > 16384) throw new Error('The image is too large: lower width, height, scale or dpi.');
        const data = await mcpBase64(await svgToPng(svgOut, scale));
        return out ? { encoding: 'base64', data } : { _mcp: [{ type: 'image', data, mimeType: 'image/png' }] };
      },
    },
    {
      name: 'set_view', write: false, covers: [],
      description: 'Drives the display, not the project (nothing to undo, nothing saved): the plane (Smith chart, or Cartesian impedance or admittance plane, or polar Gamma plane), fit the chart to its window, zoom (1 = fitted) and centre (a Gamma value, whatever the plane), Z / Y / both grids, normalised or absolute labels, which labels are drawn, the extended chart, the theme, the plots panel. Returns the view as it is now.',
      inputSchema: {
        type: 'object',
        properties: {
          plane: { type: 'string', enum: ['smith', 'z', 'y', 'gamma'], description: 'Smith chart, impedance plane (R, X), admittance plane (G, B) or gamma: polar grid, markers as Re, Im and angle of Gamma. A new plane is fitted.' },
          equal_axes: { type: 'boolean', description: 'Impedance and admittance planes: one scale for both axes (circles stay circles). Default false: each axis fills the window. The chart is fitted again.' },
          fit: { type: 'boolean', description: 'Fit the chart to its window (done first, before zoom and centre).' },
          zoom: { type: 'number', minimum: 0.3, maximum: 600, description: 'Zoom relative to the fitted view.' },
          center: { type: 'object', properties: { re: { type: 'number' }, im: { type: 'number' } }, required: ['re', 'im'], additionalProperties: false, description: 'Gamma at the centre of the chart.' },
          grids: { type: 'string', enum: ['z', 'y', 'zy'], description: 'Impedance grid, admittance grid, or both.' },
          units: { type: 'string', enum: ['norm', 'abs'], description: 'Grid labels normalised or in ohms / siemens.' },
          labels: { type: 'object', properties: { dp: { type: 'boolean' }, tp: { type: 'boolean' }, rings: { type: 'boolean' } }, additionalProperties: false, description: 'Show or hide the labels of the load, of the transformed points, of the circles.' },
          extended: { type: 'boolean', description: 'Chart extended to |Gamma| = 2.' },
          theme: { type: 'string', enum: ['light', 'dark'] },
          plots: { type: 'boolean', description: 'Show or hide the frequency plots.' },
        },
        additionalProperties: false,
      },
      run: (args) => {
        const num = (v, name) => { if (!Number.isFinite(v)) throw new Error(`${name} must be a number.`); return v; };
        if (args.plane !== undefined) { if (!['smith', 'z', 'y', 'gamma'].includes(args.plane)) throw new Error('plane: smith, z, y or gamma.'); setPlane(args.plane); }
        if (args.equal_axes !== undefined) setEqualAxes(args.equal_axes === true);
        if (args.extended !== undefined) { prefs.extended = args.extended === true; savePrefs(); fitView(); }
        else if (args.fit === true) fitView();
        if (args.grids !== undefined) { if (!['z', 'y', 'zy'].includes(args.grids)) throw new Error('grids: z, y or zy.'); state.mode = args.grids; }
        if (args.units !== undefined) { if (!['norm', 'abs'].includes(args.units)) throw new Error('units: norm or abs.'); state.units = args.units; }
        if (args.labels !== undefined) {
          const next = { ...state.labels };
          for (const key of ['dp', 'tp', 'rings']) if (args.labels[key] !== undefined) next[key] = args.labels[key] === true;
          state.labels = next;
        }
        if (args.theme !== undefined) {
          if (!['light', 'dark'].includes(args.theme)) throw new Error('theme: light or dark.');
          root.dataset.theme = args.theme;
        }
        if (args.plots !== undefined) {
          setPanel('plots', args.plots === true);
        }
        if (args.zoom !== undefined) {
          const v = state.view;
          const k = Math.min(fitScale() * 600, Math.max(fitScale() * 0.3, fitScale() * num(args.zoom, 'zoom')));
          state.view = scaledView(v, k, v.w / 2, v.h / 2);
          state.fitted = false;
        }
        if (args.center !== undefined) {
          const v = state.view;
          const mid = CR.toPlane(v, K.make(num(args.center.re, 'center.re'), num(args.center.im, 'center.im')));
          state.view = { ...v, ox: v.w / 2 - mid.re * v.k, oy: v.h / 2 + mid.im * CR.kyOf(v) };
          state.fitted = false;
        }
        drawAll();
        const v = state.view;
        const mid = CR.toGamma(v, v.w / 2, v.h / 2);
        return {
          ok: true, plane: state.plane, equal_axes: state.equalAxes, fitted: state.fitted, zoom: Number((v.k / fitScale()).toPrecision(6)), center: { re: Number(mid.re.toPrecision(6)), im: Number(mid.im.toPrecision(6)) },
          grids: state.mode, units: state.units, labels: { ...state.labels }, extended: prefs.extended, plots: state.plots,
          theme: root.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'), size: { width: v.w, height: v.h },
        };
      },
    },
    {
      name: 'import_measurement', write: true, covers: ['f-import'],
      description: 'Uses a measurement as the load (a table of impedances): a Touchstone file (.s1p, .s2p), a CITI file or an impedance table (CSV), given as text or as a path in the shared folder. name is the file name, which tells the format apart.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The content of the file. Or give path.' },
          path: { type: 'string', description: 'A file in the folder the user shares with agents (settings, MCP): relative to it, or absolute inside it. Replaces text; name defaults to the file name.' },
          name: { type: 'string', description: 'File name with its extension, e.g. antenna.s1p' },
          port: { type: 'integer', enum: [1, 2], description: 'Port of a two-port file (S11 or S22), the other one closed on its reference impedance. Default 1.' },
          max_points: { type: 'integer', minimum: 2, description: 'Keep at most this many points, evenly spread, the ends kept.' },
          verbose: MCP_VERBOSE,
        },
        additionalProperties: false,
      },
      run: (args) => {
        if (typeof args.text !== 'string' || typeof args.name !== 'string') throw new Error('Give text and name, or path.');
        importDataText(args.text, args.name.slice(0, 200), { port: args.port === 2 ? 2 : args.port === 1 ? 1 : undefined, maxPoints: args.max_points });
        return mcpDone(args, { points: state.project.load.kind === 'table' ? state.project.load.points.length : 0 });
      },
    },
    {
      name: 'add_overlay', write: true, covers: ['f-overlay'],
      description: 'Adds a comparison trace (overlay) without changing the load: the text of a Touchstone file (.s1p, .s2p), a CITI file or an impedance table (CSV), drawn over the chart and the plots. get_results then gives its gaps to the input of the network, or to the overlay marked ref. At most 16; change or remove them with update_overlay and remove_overlay. name is the file name, which tells the format apart.',
      inputSchema: {
        type: 'object',
        properties: {
          text: { type: 'string', description: 'The content of the file. Or give path.' },
          path: { type: 'string', description: 'A file in the folder the user shares with agents (settings, MCP): relative to it, or absolute inside it. Replaces text; name defaults to the file name.' },
          name: { type: 'string', description: 'File name with its extension, e.g. measured.s1p (tells the format apart)' },
          max_points: { type: 'integer', minimum: 2, description: 'Keep at most this many points, evenly spread, the ends kept.' },
          port: { type: 'integer', enum: [1, 2], description: 'Port of a two-port file (S11 or S22), the other one closed on its reference impedance. Default 1.' },
          ref: { type: 'boolean', description: 'Take the gaps of the other overlays to this one instead of the network input.' },
          label: { type: 'string', description: 'Name shown in the legends (default: the file name without its extension).' },
          color: { type: 'string', description: '"#rrggbb"' },
          style: { ...MCP_OBJ, description: '{ width: 0.4 to 4, dash: "solid"|"dashed"|"dotted", markers: boolean }' },
          verbose: MCP_VERBOSE,
        },
        additionalProperties: false,
      },
      run: (args) => {
        if (typeof args.text !== 'string' || typeof args.name !== 'string') throw new Error('Give text and name, or path.');
        const extra = ops.overlayFields({ ...(args.color !== undefined ? { color: args.color } : {}), ...(args.style !== undefined ? { style: args.style } : {}) });
        const k = addOverlayText(args.text, args.name.slice(0, 200), { port: args.port === 2 ? 2 : 1, maxPoints: args.max_points, ref: args.ref === true, label: args.label, color: extra.color, style: extra.style });
        return mcpDone(args, { overlay: k, name: overlayName(k) });
      },
    },
    {
      name: 'update_overlay', write: true, covers: [],
      description: 'Changes a comparison trace: values { name (or label), color "#rrggbb", hidden, ref (the reference of the gaps), style { width, dash, markers } }.',
      inputSchema: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, values: MCP_OBJ, verbose: MCP_VERBOSE }, required: ['index', 'values'], additionalProperties: false },
      run: (args) => mcpEdit((p) => {
        const list = p.overlays || [];
        if (!Number.isInteger(args.index) || args.index < 0 || args.index >= list.length) throw new Error(`index must be an integer from 0 to ${list.length - 1} (overlays).`);
        const fields = ops.overlayFields(args.values);
        const o = list[args.index];
        if ('ref' in fields) { list.forEach((x, j) => { if (j !== args.index) delete x.ref; }); if (!fields.ref) delete o.ref; }
        for (const key of ['hidden']) if (key in fields && !fields[key]) { delete o[key]; delete fields[key]; }
        Object.assign(o, fields.ref === false ? { ...fields, ref: undefined } : fields);
        if (o.ref === undefined) delete o.ref;
        return args.index;
      }, args, (next, k) => ({ overlay: k, name: next.overlays[k].name || `T${k + 1}` })),
    },
    {
      name: 'remove_overlay', write: true, covers: [],
      description: 'Removes a comparison trace.',
      inputSchema: { type: 'object', properties: { index: { type: 'integer', minimum: 0 }, verbose: MCP_VERBOSE }, required: ['index'], additionalProperties: false },
      run: (args) => mcpEdit((p) => {
        const list = p.overlays || [];
        if (!Number.isInteger(args.index) || args.index < 0 || args.index >= list.length) throw new Error(`index must be an integer from 0 to ${list.length - 1} (overlays).`);
        list.splice(args.index, 1);
      }, args),
    },
    {
      name: 'edit_collection', write: true, covers: [],
      description: 'Adds, changes or removes an item of a list of the project, or changes a section. collection: dps (data points: add, update, remove, activate; value { re, im }), markers (chart markers: value { z: { re, im }, label }), fmarks (frequency markers, Hz), circles.vswr, circles.gamma (magnitude between 0 and 1) or circles.q (add, update, remove; value is the number), bands (add, update, remove: value { start, stop, label, color, width, dash }; settings: value { on, rlGoal }), sweep (update: value { on, start, stop, points, scale }), amp (update, remove: value { s: { s11, s12, s21, s22 }, noise, stab, gains, nfs }). index: the item (not for a section). label: its name, shown on the chart, the plots and the exports.',
      inputSchema: {
        type: 'object',
        properties: {
          collection: { type: 'string', enum: ['dps', 'markers', 'fmarks', 'circles.vswr', 'circles.gamma', 'circles.q', 'bands', 'sweep', 'amp'] },
          action: { type: 'string', enum: ['add', 'update', 'remove', 'activate', 'settings'] },
          index: { type: 'integer', minimum: 0 },
          value: { description: 'A number, or an object, depending on the collection.' },
          label: { type: 'string' },
          verbose: MCP_VERBOSE,
        },
        required: ['collection', 'action'],
        additionalProperties: false,
      },
      run: (args) => mcpEdit((p) => ops.editCollection(p, args), args, (next, k) => (k === null || k === undefined ? null : { collection: args.collection, index: k })),
    },
    {
      name: 'save_project', write: true, covers: ['f-save'],
      description: 'Saves the project in its folder (Name.json and the exports). The application saves by itself a moment after every change. With path (inside the folder shared with agents, absolute or relative to it; its parent folder must exist) the project gets a new folder of that name there, named after it, and is saved in it. Without path the project must already have a folder.',
      inputSchema: { type: 'object', properties: { path: { type: 'string', description: 'Folder of the new project, inside the shared folder.' } }, additionalProperties: false },
      run: async (args) => {
        if (args.parent !== undefined) {                  // set by the host after it checked the path
          await flushSave();
          const res = await desktop.project.create(args.parent, args.name);
          if (!res || !res.ok) throw new Error(fileError(res));
          change((p) => { p.name = args.name; });
          setProjectFile(args.name, res.dir);
          await saveProject();
          return { saved: true, folder: res.dir };
        }
        if (!projectFile.name || !projectFile.dir) throw new Error('This project has no folder yet: the user creates it in the application (File, New project).');
        await saveProject();
        return { saved: true, folder: projectFile.dir };
      },
    },
    {
      name: '_open_project', write: true, covers: [],
      description: 'Internal: opens a project read by the host (open_project).',
      inputSchema: { type: 'object', properties: { dir: { type: 'string' }, name: { type: 'string' }, text: { type: 'string' } }, required: ['dir', 'name', 'text'], additionalProperties: false },
      run: async (args) => {
        const r = await openFromDisk(async () => ({ ok: true, dir: args.dir, name: args.name, text: args.text }));
        if (r !== true) throw new Error(r === 'open' ? 'This project is already open in another window.' : `The project could not be opened (${r}).`);
        return mcpDone(args, { opened: true, name: args.name, folder: args.dir });
      },
    },
    {
      name: 'batch', write: true, covers: [],
      description: 'Runs several tool calls one after the other as ONE undo step, all or nothing: if a call fails, the project is put back as it was and the error names the call. calls: [{ tool, args }] (50 at most). Not allowed inside: batch, undo, redo, save_project, export_data and the window tools. Each call answers as it would alone (add verbose to the last one only if you want the values).',
      inputSchema: {
        type: 'object',
        properties: {
          calls: { type: 'array', minItems: 1, maxItems: 50, items: { type: 'object', properties: { tool: { type: 'string' }, args: { type: 'object' } }, required: ['tool'], additionalProperties: false } },
        },
        required: ['calls'],
        additionalProperties: false,
      },
      run: async (args) => {
        const REFUSED = ['batch', 'undo', 'redo', 'save_project', 'open_project', '_open_project', 'export_data', 'new_window', 'close_window', 'list_windows'];
        if (!Array.isArray(args.calls) || !args.calls.length || args.calls.length > 50) throw new Error('calls: 1 to 50 calls of { tool, args }.');
        const todo = args.calls.map((c, k) => {
          const tool = c && MCP_TOOLS.find((t) => t.name === c.tool);
          if (!tool || REFUSED.includes(c.tool)) throw new Error(`Call ${k + 1}: ${c && c.tool} cannot be used in a batch.`);
          return { tool, args: c.args && typeof c.args === 'object' ? c.args : {} };
        });
        const before = io.stringify(state.project);
        const undoCopy = history.undo.slice();
        const redoCopy = history.redo.slice();
        const selected = state.selected;
        const results = [];
        let k = 0;
        try {
          for (; k < todo.length; k += 1) results.push(await todo[k].tool.run(todo[k].args));
        } catch (err) {
          state.project = io.parse(before);
          history.undo.length = 0; history.undo.push(...undoCopy);
          history.redo.length = 0; history.redo.push(...redoCopy);
          history.key = null;
          state.selected = selected;
          state.optResult = null;
          state.tolerance = null;
          refresh();
          onEdit();
          throw new Error(`Call ${k + 1} (${todo[k].tool.name}) failed, nothing was changed: ${err.message}`);
        }
        // the calls made one undo step each: they become a single one
        history.undo.length = 0; history.undo.push(...undoCopy);
        if (io.stringify(state.project) !== before) { history.undo.push(before); if (history.undo.length > 200) history.undo.shift(); }
        history.key = null;
        return { ok: true, count: results.length, results };
      },
    },
  ];

  if (desktop && desktop.mcp) {
    const byName = new Map(MCP_TOOLS.map((t) => [t.name, t]));
    desktop.mcp.onRequest(async (message) => {
      if (message.op === 'list') {
        return { tools: MCP_TOOLS.filter((t) => !t.name.startsWith('_')).map(({ name, description, inputSchema, write }) => ({ name, description: write ? `${description} (changes the project)` : description, inputSchema, write })) };
      }
      const tool = byName.get(message.tool);
      if (!tool || (message.tool.startsWith('_') && message.internal !== true)) throw new Error(`Unknown tool: ${message.tool}`);
      if (tool.write && !message.allowWrite) throw new Error('Changes by agents are not allowed: the user turns this on in the settings of Smith Chart (MCP).');
      return tool.run(message.args || {});
    });

    /* Settings: the main process keeps them (mcp-settings.json), the page only shows them. */
    const mcpBox = $('mcp-box');
    mcpBox.hidden = false;
    let mcpState = null;
    const showMcp = (s) => {
      if (!s) return;
      mcpState = s;
      $('pf-mcp').checked = s.enabled;
      $('pf-mcp-write').checked = s.allowWrite;
      $('pf-mcp-write').disabled = !s.enabled;
      $('mcp-dir-status').textContent = s.allowedDir ? tr('Folder shared with agents: {0}', s.allowedDir) : tr('No folder shared with agents (they cannot read or write files).');
      $('mcp-dir-pick').disabled = !s.enabled;
      $('mcp-dir-clear').disabled = !s.enabled || !s.allowedDir;
      for (const id of ['mcp-claude', 'mcp-codex', 'mcp-json']) $(id).disabled = !s.running;
      $('mcp-status').textContent = s.running ? tr('MCP server listening on 127.0.0.1:{0}.', s.port) : tr('MCP server off.');
    };
    desktop.mcp.get().then(showMcp);
    const setMcp = async (patch) => {
      const s = await desktop.mcp.set(patch);
      showMcp(s);
      if (s && s.error) say(s.error, true);
    };
    $('pf-mcp').addEventListener('change', (ev) => setMcp({ enabled: ev.target.checked }));
    $('mcp-dir-pick').addEventListener('click', async () => {
      const dir = await desktop.mcp.chooseDir();
      if (dir) setMcp({ allowedDir: dir });
    });
    $('mcp-dir-clear').addEventListener('click', () => setMcp({ allowedDir: '' }));
    $('pf-mcp-write').addEventListener('change', (ev) => setMcp({ allowWrite: ev.target.checked }));
    for (const [id, key] of [['mcp-claude', 'claude'], ['mcp-codex', 'codex'], ['mcp-json', 'json']]) {
      $(id).addEventListener('click', async () => {
        if (!mcpState) return;
        say((await copyText(mcpState.snippets[key])) ? tr('Configuration copied.') : tr('Copy failed.'), false);
      });
    }
  }

