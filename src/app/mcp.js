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
    'Project: { z0, f0, load, dps, dp, elements, markers, circles, sweep, amp, bands, fmarks, overlays, name, author, description }.',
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
    'Lines (TL, STUB) can be given by length_mm with er or eps_eff (effective relative permittivity) and fref instead of deg; they are',
    '  stored as deg at fref, and the tools return both (deg, lengthMm, velocityFactor, epsEff). L and C loss: esr (ohm) or q with qf (Hz, default f0).',
    'Overlays also carry style: { width: 0.4 to 4, dash: "solid"|"dashed"|"dotted", markers: boolean }.',
    'Tools that change the project answer { ok, ... } in a few lines; pass verbose: true to get the computed values too.',
    'Names: every item may carry an optional label (60 characters), shown on the chart, the plots, the tables and the exports:',
    '  elements and dps entries { ..., label } (an element label names the point after it, TP2 by default; dps[k].label names DPk+1),',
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
  const mcpResults = (withSweep) => {
    const p = state.project;
    const out = { f0: p.f0, z0: p.z0, nodes: model.nodes.map(mcpNode) };
    if (model.bands) out.bands = { goalDb: p.bands.rlGoal, report: model.bands.report.map((r, k) => ({ band: k + 1, start: p.bands.list[k].start, stop: p.bands.list[k].stop, minReturnLossDb: r.rlMin, maxVswr: r.vswrMax, worstFrequency: r.fWorst })) };
    if (model.overlays && model.overlays.report.length) {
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
    if (withSweep && model.sweep) out.sweep = model.sweep.map((m) => ({ f: m.f, z: m.z, gammaMag: m.mag, gammaAngDeg: m.ang, vswr: m.vswr, returnLossDb: m.rl, q: m.q }));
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
      description: 'Computed values: impedance, admittance, reflection coefficient, VSWR, return loss and Q at every point of the network at f0, the report of the bands, the gaps of the comparison traces (overlays), and optionally the whole frequency sweep.',
      inputSchema: { type: 'object', properties: { sweep: { type: 'boolean', description: 'Also return the sweep samples (up to 2001).' } }, additionalProperties: false },
      run: (args) => mcpResults(args.sweep === true),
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
      description: 'Changes top-level fields of the project (z0, f0, load, sweep, bands, circles, markers, fmarks, overlays, amp, name, author, description) by replacing each field given. One undo step.',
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
      description: 'Runs the optimizer: finds the values of the elements marked opt: true that maximize the worst return loss over all the bands. Needs at least one band and one such element. Applied as one undo step only if it improves; returns the worst return loss before and after.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: () => {
        const p = state.project;
        const bands = p.bands ? p.bands.list : [];
        const indices = optimisable(p);
        if (!bands.length) throw new Error('Add at least one band (update_project, bands).');
        if (!indices.length) throw new Error('Set opt: true on at least one element (update_element).');
        const r = net.optimize(p, { bands, indices, limits: prefs.optLimits, series: prefs.optSeries });
        if (r.reason) throw new Error(r.reason);
        const worst = (list) => Math.min(...list.map((x) => x.rlMin));
        const before = worst(r.before);
        const after = worst(r.after);
        const forced = (r.outOfRange || r.ideal) && r.changes.length;
        if (!forced && !(after > before + 1e-9)) return mcpClean({ applied: false, worstReturnLossDbBefore: before, note: 'No improvement found.' });
        change((q) => { q.elements = r.elements; bandsOf(q).on = true; });
        return mcpClean({ applied: true, worstReturnLossDbBefore: before, worstReturnLossDbAfter: after, ...mcpResults(false) });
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
      description: 'Drives the display, not the project (nothing to undo, nothing saved): fit the chart to its window, zoom (1 = fitted) and centre (a point of the Gamma plane), Z / Y / both grids, normalised or absolute labels, which labels are drawn, the extended chart, the theme, the plots panel. Returns the view as it is now.',
      inputSchema: {
        type: 'object',
        properties: {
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
          const mid = CR.toGamma(v, v.w / 2, v.h / 2);
          state.view = { ...v, k, ox: v.w / 2 - mid.re * k, oy: v.h / 2 + mid.im * k };
          state.fitted = false;
        }
        if (args.center !== undefined) {
          const v = state.view;
          state.view = { ...v, ox: v.w / 2 - num(args.center.re, 'center.re') * v.k, oy: v.h / 2 + num(args.center.im, 'center.im') * v.k };
          state.fitted = false;
        }
        drawAll();
        const v = state.view;
        const mid = CR.toGamma(v, v.w / 2, v.h / 2);
        return {
          ok: true, fitted: state.fitted, zoom: Number((v.k / fitScale()).toPrecision(6)), center: { re: Number(mid.re.toPrecision(6)), im: Number(mid.im.toPrecision(6)) },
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
      description: 'Saves the project in its folder (Name.json and the exports). The project must already have a folder: the application saves by itself a moment after every change.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => {
        if (!projectFile.name || !projectFile.dir) throw new Error('This project has no folder yet: the user creates it in the application (File, New project).');
        await saveProject();
        return { saved: true, folder: projectFile.dir };
      },
    },
  ];

  if (desktop && desktop.mcp) {
    const byName = new Map(MCP_TOOLS.map((t) => [t.name, t]));
    desktop.mcp.onRequest(async (message) => {
      if (message.op === 'list') {
        return { tools: MCP_TOOLS.map(({ name, description, inputSchema, write }) => ({ name, description: write ? `${description} (changes the project)` : description, inputSchema, write })) };
      }
      const tool = byName.get(message.tool);
      if (!tool) throw new Error(`Unknown tool: ${message.tool}`);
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

