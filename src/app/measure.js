  /* --- Cursors A and B: measurements on the chart and on the plots ----------------------- */

  const CURSOR_KEYS = ['a', 'b'];
  const cursorsOf = (p = state.project) => p.cursors || measure.cleanCursors({});
  /** One undoable edit of the cursors. */
  const setCursors = (mutate, key) => change((p) => { p.cursors = cursorsOf(p); mutate(p.cursors, p); }, key);

  /** Trace of the chart that the cursors follow. */
  const cursorTrace = () => {
    const traces = markerTraces();
    return traces.find((t) => t.id && t.id === cursorsOf().trace) || traces[0] || null;
  };
  /** Curve of plot n that the cursors follow: { fs, ys, fmt, name }. */
  const curveOfPlot = (n) => {
    const fmt = formatOf(n);
    if (fmt.math) {
      const lines = mathLines();
      const line = lines.find((l) => cursorsOf().trace === `math:${l.k}`) || lines[0];
      return line ? { fs: line.ms.map((m) => m.f), ys: line.vals, fmt, name: line.name } : null;
    }
    const t = cursorTrace();
    if (!t) return null;
    const ys = fmt.series ? fmt.series(t.samples) : t.samples.map(fmt.value);
    return { fs: t.samples.map((m) => m.f), ys, fmt, name: t.name };
  };
  /** Frequency of a cursor, kept on a curve; one and two thirds of it by default. */
  const cursorF = (key, fs) => {
    const f = cursorsOf()[key].f;
    const [lo, hi] = [fs[0], fs[fs.length - 1]];
    return f > 0 ? Math.max(lo, Math.min(hi, f)) : lo + (hi - lo) * (key === 'a' ? 1 : 2) / 3;
  };
  /** Point of a cursor on the chart: { gamma, f } (f absent when it is free). */
  const cursorPoint = (key) => {
    const c = cursorsOf()[key];
    if (c.g) return { gamma: c.g };
    const t = cursorTrace();
    if (!t) return { gamma: key === 'a' ? model.nodes[model.nodes.length - 1].gamma : K.make(0, 0) };
    const fs = t.samples.map((m) => m.f);
    const f = cursorF(key, fs);
    const part = (get) => measure.at(fs, t.samples.map((m) => get(m.gamma)), f);
    return { f, gamma: K.make(part((g) => g.re), part((g) => g.im)) };
  };
  /** Levels Y1 and Y2 of the free cursors, in the unit of plot n. */
  const cursorLevels = (n, lo, hi) => {
    const y = cursorsOf().y;
    return y && y.format === prefs.plots[n] ? { y1: y.y1, y2: y.y2 } : { y1: lo + (hi - lo) * 2 / 3, y2: lo + (hi - lo) / 3 };
  };
  const measurePlot = (n) => {
    const curve = curveOfPlot(n);
    if (!curve) return null;
    const { fs, ys, fmt } = curve;
    return { ...curve, m: measure.between(fs, ys, cursorF('a', fs), cursorF('b', fs), { level: cursorsOf().level, above: fmt.range === 'rl', phase: fmt.range === 'phase' }) };
  };
  const wrapDeg = (d) => d - Math.round(d / 360) * 360;
  const argDeg = (g) => K.arg(g) * 180 / Math.PI;

  /** Cursors on the chart. */
  const cursorLayer = () => {
    state.cursorPx = {};
    if (!cursorsOf().on) return '';
    const v = state.view;
    const px = CURSOR_KEYS.map((key) => {
      const { gamma } = cursorPoint(key);
      return K.isFinite(gamma) ? CR.toPx(v, gamma) : null;
    });
    let out = '';
    const inGamma = !v.proj;
    if (px[0] && px[1]) out += `<line class="meas-link" x1="${px[0].x.toFixed(1)}" y1="${px[0].y.toFixed(1)}" x2="${px[1].x.toFixed(1)}" y2="${px[1].y.toFixed(1)}"/>`;
    px.forEach((q, i) => {
      if (!q) return;
      const key = CURSOR_KEYS[i];
      state.cursorPx[key] = q;
      const [x, y] = [q.x.toFixed(1), q.y.toFixed(1)];
      if (inGamma) out += `<line class="meas-ray" x1="${v.ox}" y1="${v.oy}" x2="${x}" y2="${y}"/>`;
      out += `<g class="meas-point"><circle cx="${x}" cy="${y}" r="8"/><path d="M${x} ${(q.y - 12).toFixed(1)}v24M${(q.x - 12).toFixed(1)} ${y}h24"/><text x="${(q.x + 11).toFixed(1)}" y="${(q.y + 18).toFixed(1)}">${key.toUpperCase()}</text></g>`;
    });
    return out;
  };
  const cursorNear = (x, y) => CURSOR_KEYS.map((key) => ({ key, q: state.cursorPx && state.cursorPx[key] }))
    .filter(({ q }) => q && cursorsOf().on && Math.hypot(q.x - x, q.y - y) <= 10)
    .sort((a, b) => Math.hypot(a.q.x - x, a.q.y - y) - Math.hypot(b.q.x - x, b.q.y - y))[0]?.key;
  /** Cursor dragged on the chart: along the curve, or anywhere when Snap is off or Alt is held. */
  const moveCursorTo = (key, x, y, { altKey = false, shiftKey = false } = {}) => {
    const t = cursorTrace();
    const free = !t || cursorsOf().snap === altKey;
    const place = free ? null : placeOnCurve(x, y, [t]);
    if (!free && !place) return;
    let f = place?.f;
    if (shiftKey && place) { const dip = net.nearestDip(t.samples, f); if (Number.isFinite(dip)) f = dip; }
    const g = CR.toGamma(state.view, x, y);
    setCursors((c) => { c[key] = free ? { ...c[key], g } : { f }; }, `cursor:${key}`);
  };

  const cursorDelta = (m, fmt) => (Number.isFinite(m.dy) ? fmt.text(m.dy) : '-');
  /** Cursors on plot n, for drawPlots. */
  const plotCursors = (n, { W, H, mg, fx, fy, lo, hi, spec }) => {
    const c = cursorsOf();
    const got = c.on ? measurePlot(n) : null;
    if (!got) return '';
    const { m, fmt } = got;
    const inView = (f) => f >= spec.start && f <= spec.stop;
    const yPx = (y) => Math.max(mg.t, Math.min(H - mg.b, fy(y)));
    let out = '';
    CURSOR_KEYS.forEach((key) => {
      const { f, y } = m[key];
      if (!inView(f)) return;
      const x = fx(f).toFixed(1);
      out += `<line class="meas-line" x1="${x}" x2="${x}" y1="${mg.t}" y2="${H - mg.b}"/><text class="meas-tag" x="${x}" y="${H - mg.b + 10}" text-anchor="middle">${key.toUpperCase()}</text>`;
      if (c.snap && Number.isFinite(y)) out += `<line class="meas-level" x1="${mg.l}" x2="${W - mg.r}" y1="${yPx(y).toFixed(1)}" y2="${yPx(y).toFixed(1)}"/><circle class="meas-dot" cx="${x}" cy="${yPx(y).toFixed(1)}" r="4"/>`;
    });
    let text = `A ${Number.isFinite(m.a.y) ? fmt.text(m.a.y) : '-'} · B ${Number.isFinite(m.b.y) ? fmt.text(m.b.y) : '-'} · Δ ${cursorDelta(m, fmt)}`;
    if (!c.snap) {
      const { y1, y2 } = cursorLevels(n, lo, hi);
      [y1, y2].forEach((y, i) => { out += `<line class="meas-level free" x1="${mg.l}" x2="${W - mg.r}" y1="${yPx(y).toFixed(1)}" y2="${yPx(y).toFixed(1)}"/><text class="meas-tag" x="${W - mg.r + 2}" y="${(yPx(y) + 3).toFixed(1)}">Y${i + 1}</text>`; });
      text = `Y1 ${fmt.text(y1)} · Y2 ${fmt.text(y2)} · ΔY ${fmt.text(y2 - y1)}`;
    }
    return `${out}<text class="meas-read" x="${mg.l + 4}" y="${mg.t - 3}">${esc(`${text} · Δf ${eng.format(m.df, 'Hz', 4)}`)}</text>`;
  };
  /** Part of a cursor under the pointer of plot n: 'a', 'b', 'y1', 'y2' or null. */
  const plotCursorNear = (n, x, y) => {
    const c = cursorsOf();
    const curve = c.on ? curveOfPlot(n) : null;
    if (!curve) return null;
    const { fx, fy, lo, hi } = plotGeo[n];
    const near = CURSOR_KEYS.map((key) => ({ key, d: Math.abs(fx(cursorF(key, curve.fs)) - x) }));
    if (!c.snap) { const l = cursorLevels(n, lo, hi); near.push({ key: 'y1', d: Math.abs(fy(l.y1) - y) }, { key: 'y2', d: Math.abs(fy(l.y2) - y) }); }
    return near.filter((o) => o.d <= 6).sort((a, b) => a.d - b.d)[0]?.key || null;
  };
  /** Part `key` of the cursors of plot n moved to frequency f or height y (px). */
  const movePlotCursor = (n, key, f, y, dip) => {
    const { fy, lo, hi, mg, H } = plotGeo[n];
    if (key === 'a' || key === 'b') {
      const curve = curveOfPlot(n);
      if (!curve) return;
      let at = f;
      if (dip) { const d = curve.fmt.math ? measure.nearestMin(curve.fs, curve.ys, f) : net.nearestDip(cursorTrace().samples, f); if (Number.isFinite(d)) at = d; }
      at = Math.max(curve.fs[0], Math.min(curve.fs.at(-1), at));
      setCursors((c) => { c.plot = n; c[key] = { f: at }; }, `cursor:${key}`);
      return;
    }
    const v = hi - (y - mg.t) / (H - mg.t - mg.b) * (hi - lo);
    if (!Number.isFinite(fy(v))) return;
    const now = cursorLevels(n, lo, hi);
    setCursors((c) => { c.plot = n; c.y = { ...now, [key]: Math.max(lo, Math.min(hi, v)), format: prefs.plots[n] }; }, `cursor:${key}`);
  };

  /* The Measurements card. */
  const slopeText = (m, fmt) => {
    if (!Number.isFinite(m.slope)) return '-';
    const [k, unit] = [[1e9, 'GHz'], [1e6, 'MHz'], [1e3, 'kHz'], [1, 'Hz']].find(([v]) => Math.abs(m.df) >= v / 10) || [1, 'Hz'];
    return `${fmt.text(m.slope * k)}/${unit}`;
  };
  const drawMeasureBox = () => {
    const c = cursorsOf();
    for (const id of ['btn-cursors', 'ms-on']) $(id).setAttribute('aria-pressed', String(c.on));
    $('ms-snap').setAttribute('aria-pressed', String(c.snap));
    const traces = markerTraces();
    const lines = mathLines();
    $('ms-trace').innerHTML = [...traces.map((t, i) => [i, t.name]), ...lines.map((l) => [`math:${l.k}`, `${mathName(l.k)} · ${l.name}`])]
      .map(([v, name]) => `<option value="${v}">${esc(name)}</option>`).join('');
    $('ms-trace').value = lines.some((l) => c.trace === `math:${l.k}`) ? c.trace : String(Math.max(0, traces.findIndex((t) => t.id && t.id === c.trace)));
    $('ms-trace').disabled = !traces.length && !lines.length;
    $('ms-plot').innerHTML = PLOTS.map((_, n) => `<option value="${n}">${n + 1} · ${esc(formatOf(n).title)}</option>`).join('');
    $('ms-plot').value = String(c.plot);
    const level = $('ms-level');
    if (document.activeElement !== level) level.value = sig(c.level);
    const box = $('measure-table');
    if (!c.on) { box.innerHTML = `<p class="info">${esc(tr('Two cursors, A and B, on the chart and on the plots. Drag them; they follow the chosen curve while Snap is on (Alt: the opposite on the chart, Shift: nearest minimum).'))}</p>`; return; }
    const [a, b] = CURSOR_KEYS.map(cursorPoint);
    const z0 = state.project.z0;
    const cell = (v) => `<td class="num">${esc(v)}</td>`;
    const row = (name, ...cells) => `<tr><td>${esc(name)}</td>${cells.map(cell).join('')}</tr>`;
    const f = (v) => (v == null ? '-' : eng.format(v, 'Hz', 5));
    const [za, zb] = [a, b].map((p) => rf.gammaToZ(p.gamma, z0));
    const ohms = (name, part) => row(name, ...[za[part], zb[part], zb[part] - za[part]].map((v) => (Number.isFinite(v) ? sig(v) : '-')));
    const mag = (g) => `${sig(gammaDb(K.abs(g)))} dB`;
    let out = '<table class="bands-table"><thead><tr><th></th><th class="num">A</th><th class="num">B</th><th class="num">B − A</th></tr></thead><tbody>'
      + row('f', f(a.f), f(b.f), a.f != null && b.f != null ? f(b.f - a.f) : '-')
      + ohms('R (Ω)', 're') + ohms('X (Ω)', 'im')
      + row('|Γ|', mag(a.gamma), mag(b.gamma), '')
      + row('∠Γ', `${sig(argDeg(a.gamma), 5)}°`, `${sig(argDeg(b.gamma), 5)}°`, `${sig(wrapDeg(argDeg(b.gamma) - argDeg(a.gamma)), 5)}°`)
      + row('|ΔΓ|', '', '', sig(K.abs(K.sub(b.gamma, a.gamma))));
    const got = measurePlot(c.plot);
    if (got) {
      const { m, fmt } = got;
      const text = (v) => (Number.isFinite(v) ? fmt.text(v) : '-');
      const at = (p) => (p ? [text(p.y), `@ ${f(p.f)}`] : ['-', '']);
      const wide = (name, value) => `<tr><td>${esc(name)}</td><td class="num" colspan="3">${esc(value)}</td></tr>`;
      out += row(fmt.title, text(m.a.y), text(m.b.y), text(m.dy));
      const span = m.band && `${f(m.band.width)} (${m.band.openLo ? '≤ ' : ''}${f(m.band.lo)} … ${m.band.openHi ? '≥ ' : ''}${f(m.band.hi)})`;
      out += wide(tr('Slope'), slopeText(m, fmt)) + wide(tr('Minimum'), at(m.min).join(' ')) + wide(tr('Maximum'), at(m.max).join(' '))
        + wide(tr('Mean'), text(m.mean)) + wide(tr('Peak to peak'), text(m.pp))
        + wide(tr('Band {0} {1}', fmt.range === 'rl' ? '≥' : '≤', fmt.text(c.level)), span || '-');
    }
    box.innerHTML = `${out}</tbody></table><p class="info">${esc(tr('Between A and B, on the curve of the chosen plot. The phase is unwrapped. Frequencies marked ≤ or ≥: the band goes beyond the cursors.'))}</p>`;
  };
  const toggleCursors = () => setCursors((c) => { c.on = !c.on; });
  $('btn-cursors').addEventListener('click', toggleCursors);
  $('ms-on').addEventListener('click', toggleCursors);
  $('ms-snap').addEventListener('click', () => setCursors((c) => {
    c.snap = !c.snap;
    if (c.snap) for (const key of CURSOR_KEYS) delete c[key].g;
  }));
  $('ms-trace').addEventListener('change', (ev) => {
    if (ev.target.value.startsWith('math:')) {
      const trace = ev.target.value;
      showMathPlot();
      setCursors((c) => { c.trace = trace; if (!formatOf(c.plot).math) c.plot = prefs.plots.indexOf('math'); });
      return;
    }
    const t = markerTraces()[Number(ev.target.value)];
    if (!t) return;
    setCursors((c) => {
      if (t.owner) t.owner.traceId ||= 'trace-' + crypto.randomUUID();
      c.trace = t.owner?.traceId || t.id;
    });
  });
  $('ms-plot').addEventListener('change', (ev) => setCursors((c) => { c.plot = Number(ev.target.value); }));
  $('ms-level').addEventListener('change', (ev) => {
    const v = eng.parse(ev.target.value);
    if (Number.isFinite(v)) setCursors((c) => { c.level = v; });
    else drawMeasureBox();
  });

