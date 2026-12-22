/* ============================================================================
 * smith-app - page logic (sections "ui" and "io").
 * ========================================================================== */
(() => {
  'use strict';
  const { cx: K, rf, eng, net, io, match, eseries, amp, ops, analysis, measure, math } = SmithCore;
  const CR = SmithChart;
  const $ = (id) => document.getElementById(id);
  const tr = SmithI18n.t;
  const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

  /* --- Formatting ---------------------------------------------------------------- */

  const sig = (v, n = 4) => {
    if (v == null || Number.isNaN(v)) return '-';
    if (!Number.isFinite(v)) return v < 0 ? '−∞' : '∞';
    return String(Number(v.toPrecision(n))).replace('-', '−');
  };
  const fmtCx = (z, n = 4) => eng.formatCx(z, n).replace(/-/g, '−');
  const fmtZ = (z) => (K.isFinite(z) ? `${fmtCx(z, 5)} Ω` : '∞');
  const fmtY = (y) => (K.isFinite(y) ? `${fmtCx(K.scale(y, 1e3), 5)} mS` : '∞');
  const fmtDb = (v) => (v == null ? '-' : `${sig(v)} dB`);
  /** |Γ| in dB, 20·log10|Γ| (negative for a passive load): 0 -> −∞ dB. */
  const fmtGammaDb = (mag) => (mag == null || Number.isNaN(mag) || mag === Infinity ? '-' : fmtDb(20 * Math.log10(mag)));
  const fmtJ = (x, unit) => `${x < 0 ? '−' : '+'}j${eng.format(Math.abs(x), unit)}`;

  // angle shown = rotation of arg Γ on the chart (twice the electrical angle), as entered in the line editor
  const degAt = (el, f0) => 2 * (el.fref > 0 ? el.deg * f0 / el.fref : el.deg);
  const describe = (el, f0) => {
    switch (el.kind) {
      case 'R': return el.conn === 'shunt' ? `R // ${eng.format(el.value, 'Ω')}` : tr('R series {0}', eng.format(el.value, 'Ω'));
      case 'L': return el.conn === 'shunt' ? `L // ${eng.format(el.value, 'H')}` : tr('L series {0}', eng.format(el.value, 'H'));
      case 'C': return el.conn === 'shunt' ? `C // ${eng.format(el.value, 'F')}` : tr('C series {0}', eng.format(el.value, 'F'));
      case 'RLC':
        if (el.topology === 'parallel') return el.conn === 'shunt' ? tr('Parallel R-L-C, in shunt') : tr('Parallel R-L-C, in series');
        return el.conn === 'shunt' ? tr('Series R-L-C, in shunt') : tr('Series R-L-C, in series');
      case 'TL': return tr('Line {0} Ω, {1}°', sig(el.zc), sig(degAt(el, f0)));
      case 'STUB': return el.term === 'short' ? tr('Short-circuit stub {0} Ω, {1}°', sig(el.zc), sig(degAt(el, f0))) : tr('Open stub {0} Ω, {1}°', sig(el.zc), sig(degAt(el, f0)));
      case 'XFMR': return tr('Transformer n = {0}', sig(el.n));
      default: return '?';
    }
  };
  /** Short text under or above a symbol in the schematic. */
  const shortValue = (el, f0) => {
    switch (el.kind) {
      case 'R': return eng.format(el.value, 'Ω');
      case 'L': return eng.format(el.value, 'H');
      case 'C': return eng.format(el.value, 'F');
      case 'RLC': return el.topology === 'parallel' ? 'R // L // C' : 'R + L + C';
      case 'TL': case 'STUB': return `${sig(el.zc, 3)} Ω · ${sig(degAt(el, f0), 4)}°`;
      case 'XFMR': return `n = ${sig(el.n)}`;
      default: return '';
    }
  };
  const kindName = (el) => {
    switch (el.kind) {
      case 'R': return el.conn === 'shunt' ? tr('shunt resistor') : tr('series resistor');
      case 'L': return el.conn === 'shunt' ? tr('shunt inductor') : tr('series inductor');
      case 'C': return el.conn === 'shunt' ? tr('shunt capacitor') : tr('series capacitor');
      case 'RLC': return el.conn === 'shunt' ? tr('R-L-C in shunt') : tr('R-L-C in series');
      case 'TL': return tr('series line');
      case 'STUB': return el.term === 'short' ? tr('short-circuit stub') : tr('open stub');
      case 'XFMR': return tr('transformer');
      default: return '';
    }
  };
  const rlcParts = (o) => {
    const parts = [];
    if (o.r != null) parts.push(eng.format(o.r, 'Ω'));
    if (o.l != null) parts.push(eng.format(o.l, 'H'));
    if (o.c != null) parts.push(eng.format(o.c, 'F'));
    return parts.join(o.topology === 'parallel' ? ' // ' : ' + ');
  };
  const describeLoad = (load) => {
    if (load.kind === 'z') return tr('Load {0}', fmtZ(load.z));
    if (load.kind === 'rlc') return tr('Load {0}', rlcParts(load));
    return tr('Tabulated load ({0} points)', load.points.length);
  };
  /** Node 0 is the active data point (the load), named after its place in the list. */
  const nodeName = (i) => {
    const p = state.project;
    if (i === 0) return dpName(p.dp);
    const el = p.elements[i - 1];
    return (el && el.label) || `TP${i + 1}`;
  };
  /** Names given by the user (label), else the default ones. */
  const dpName = (k) => (state.project.dps[k] && state.project.dps[k].label) || `DP${k + 1}`;
  const markName = (k) => ((state.project.fmarkLabels && state.project.fmarkLabels[k]) || `M${k + 1}`);
  const overlayName = (k) => ((state.project.overlays[k] && state.project.overlays[k].name) || `T${k + 1}`);
  const ringName = (kind, v, fallback) => ((state.project.circles.names && state.project.circles.names[`${kind}:${v}`]) || fallback);
  /** SVG attributes of the line of an overlay: its colour and its style (width, dash). */
  const overlayStroke = (o) => {
    const st = o.style || {};
    const dash = st.dash === 'dashed' ? '6 4' : st.dash === 'dotted' ? '1.5 4' : '';
    return `stroke:${o.color}${st.width ? `;stroke-width:${st.width}px` : ''}${dash ? `;stroke-dasharray:${dash}` : ''}`;
  };
  const bandName = (k) => ((state.project.bands.list[k] && state.project.bands.list[k].label) || `B${k + 1}`);

  /* --- Empty project ---------------------------------------------------------------------- */

  /* Preferences: kept on this computer, apart from the project. */
  const PREFS_KEY = 'smith.prefs';
  const prefs = (() => {
    try {
      const loaded = io.normalizePrefs(JSON.parse(localStorage.getItem(PREFS_KEY) || 'null'));
      // since 0.5.0 both planes are shown by default and the choice is hidden in the settings: an older choice of a single plane is dropped once
      if (!localStorage.getItem('smith.planes-default')) { loaded.mode = 'zy'; localStorage.setItem('smith.planes-default', '1'); }
      return loaded;
    } catch (err) { return io.normalizePrefs(null); }
  })();
  SmithI18n.setVariant(prefs.shuntWord);

  /** The project the tool starts with, and the one "Nouveau" gives: a matched load, no element. */
  const emptyProject = () => ({
    z0: prefs.z0, f0: prefs.f0, load: { kind: 'z', z: { re: prefs.z0, im: 0 } }, dps: [{ re: prefs.z0, im: 0 }], dp: 0, elements: [],
    markers: [], circles: { vswr: [], gamma: [], q: [] },
    sweep: { on: false, start: 500e6, stop: 1500e6, points: 201, scale: 'lin' },
    bands: { on: false, rlGoal: 10, list: [] },
    fmarks: [],
    overlays: [],
  });

  /* --- State and history ---------------------------------------------------------------- */

  const state = {
    project: emptyProject(),
    plane: 'smith',      // plane drawn: 'smith' | 'z' | 'y' | 'gamma'
    equalAxes: false,    // z and y planes: one scale for both axes, else each axis fills the window
    mode: prefs.mode,    // 'z' | 'y' | 'zy'
    units: prefs.units,  // grid labels: 'norm' | 'abs'
    view: null,
    fitted: true,        // the view follows the size of its container
    hover: null,         // { x, y, gamma, node }
    selected: -1,        // selected node: 0 = load, i + 1 = element i, -1 = none
    sweepIdx: -1,        // highlighted sweep sample
    flip: false,         // schematic: load on the left
    plots: !prefs.hidden.includes('plots'),
    loadFmt: 'z',        // how a fixed load is typed in
    rlcPart: 'r',        // part of an R-L-C element that dragging its point changes
    slider: { ratio: prefs.slider, span: 45, center: null },
    nodePx: [],
  };
  let model = { nodes: [], paths: [], steps: [], sweep: null, bands: null, overlays: null };
  /** Bands of the project that are drawn and assessed, or [] when they are off. */
  const activeBands = (p) => (p.bands && p.bands.on ? p.bands.list : []);
  const measuredLoadHidden = (p = state.project) => p.load.kind === 'table' && p.load.hidden === true;
  const marksOf = (p) => p.fmarks || [];
  /** The selected marker is the one at f0: the match starts from it. */
  const isMarkActive = (p, k) => {
    const trace = p.fmarkSettings?.[k]?.trace;
    return Math.abs(marksOf(p)[k] - p.f0) <= 1e-9 * p.f0
      && (!trace || !p.overlays.some((o) => o.traceId === trace));
  };
  /** New frequency for marker k; f0 follows the selected marker. */
  const setMark = (p, k, f) => {
    if (isMarkActive(p, k)) p.f0 = f;
    p.fmarks[k] = f;
  };
  const history = { undo: [], redo: [], key: null, time: 0 };
  /** Called after every change of the project (project folder: unsaved mark, auto-save). */
  let onEdit = () => {};
  /** Saves at once a change waiting for the automatic save; called before the project or its
   *  folder changes (set by the project section). */
  let flushSave = async () => {};
  /** The project no longer has a folder: the main process closes it (set by the project section). */
  let closeFolder = () => {};
  /** Where the project is saved: its name (file and folder name), its folder in the desktop
   *  application ('' in a browser or before the first save), unsaved changes. */
  const projectFile = { name: '', dir: '', dirty: false, edits: 0, timer: 0, busy: 0, failed: false };
  /** Entries of the File menu that depend on the project folder (set by the project section). */
  let projectMenu = () => [];

  const recompute = () => {
    const p = state.project;
    net.syncDataPoints(p);     // the active data point follows every change of the load
    model = {
      nodes: net.solve(p),
      paths: p.elements.map((_, i) => net.trajectory(p, i)),
      steps: p.elements.map((_, i) => net.stepInfo(p, i)),
      sweep: p.sweep.on && p.sweep.stop > p.sweep.start ? net.sweep(p, p.sweep) : null,
      context: null,
      bands: null,
      overlays: null,
    };
    // a measured load: its whole range, drawn thin when the sweep does not cover it
    const table = p.load.kind === 'table' ? p.load.points : null;
    if (table && table.length > 1) {
      const lo = table[0].f;
      const hi = table[table.length - 1].f;
      if (!model.sweep || p.sweep.start > lo || p.sweep.stop < hi) model.context = net.sweep(p, { start: lo, stop: hi, points: Math.min(2001, table.length) });
    }
    // as many points in a band as the measurement has there, 61 at least
    const inBand = (b) => (table ? table.filter((pt) => pt.f >= b.start && pt.f <= b.stop).length : 0);
    const bands = activeBands(p);
    if (bands.length) {
      model.bands = {
        traces: bands.map((b) => net.sweep(p, { start: b.start, stop: b.stop, points: Math.min(2001, Math.max(61, inBand(b))) })),
        report: net.bandReport(p, bands),
      };
    }
    // comparison traces: read-outs of the shown ones (null when hidden) and their gap to the reference
    const overlays = p.overlays || [];
    if (overlays.length) {
      model.overlays = {
        traces: overlays.map((o) => (o.hidden ? null : net.traceMetrics(o.points, p.z0))),
        report: net.overlayReport(p),
        ref: net.compareReference(p).index,
      };
    }
    // math traces: { ys, complex } or { error } per expression, null without a sweep
    model.maths = (p.maths || []).map(({ expr }) => {
      try {
        if (model.sweep) return math.evaluate(expr, model.sweep, { z0: p.z0, overlays: p.overlays || [] });
        math.parse(expr);
        return null;
      } catch (error) {
        return { error };
      }
    });
    if (state.selected > p.elements.length) state.selected = -1;
    if (!model.sweep || state.sweepIdx >= model.sweep.length) state.sweepIdx = -1;
  };

  /** Apply a change to the project. Changes carrying the same `key` within a
   *  short time (wheel, slider, drag) share a single undo step. */
  const change = (mutate, key = null) => {
    const now = Date.now();
    if (!(key && key === history.key && now - history.time < 900)) {
      history.undo.push(io.stringify(state.project));
      if (history.undo.length > 200) history.undo.shift();
    }
    history.redo.length = 0;
    history.key = key;
    history.time = now;
    state.tolerance = null;    // the spread of the tolerance tool belongs to the network it was computed on
    state.optResult = null;    // the network changed: the last optimizer summary no longer applies
    mutate(state.project);
    refresh();
    onEdit();
  };
  const travel = (from, to) => {
    if (!from.length) return;
    to.push(io.stringify(state.project));
    state.project = io.parse(from.pop());
    closePointMenu();
    state.pointPick = null;
    history.key = null;
    state.optResult = null;
    state.tolerance = null;
    refresh();
    onEdit();
  };
  const undo = () => travel(history.undo, history.redo);
  const redo = () => travel(history.redo, history.undo);

  const select = (node) => {
    state.selected = node;
    state.slider.center = null;
    drawData(); drawSchematic(); drawPanels(); drawEditor(); showReadout();
  };

