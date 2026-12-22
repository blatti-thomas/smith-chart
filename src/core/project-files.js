  /* --- Project files ----------------------------------------------------------------- */

  const posNum = (v, fallback) => (typeof v === 'number' && v > 0 && Number.isFinite(v) ? v : fallback);
  const anyNum = (v, fallback) => (typeof v === 'number' && !Number.isNaN(v) ? v : fallback);
  const cxOf = (z, fallback) => (z && typeof z === 'object' && typeof z.re === 'number' && typeof z.im === 'number' && !hasNaN(z) ? { re: z.re, im: z.im } : fallback);
  /** Optional display name: trimmed text of at most 60 characters, '' when absent. */
  const labelOf = (v) => (typeof v === 'string' ? v.trim().slice(0, 60) : '');
  const traceIdOf = (v) => (typeof v === 'string' && /^(?:sweep|context|[a-z0-9-]{8,64})$/.test(v) ? v : '');
  const part = (v) => (typeof v === 'number' && v >= 0 && !Number.isNaN(v) ? v : null);
  const lineFields = (e) => ({
    zc: posNum(e.zc, 50), deg: typeof e.deg === 'number' && e.deg >= 0 && Number.isFinite(e.deg) ? e.deg : 45, fref: posNum(e.fref, 1e9),
    er: typeof e.er === 'number' && e.er >= 1 && Number.isFinite(e.er) ? e.er : 1,
    alpha: typeof e.alpha === 'number' && e.alpha >= 0 && Number.isFinite(e.alpha) ? e.alpha : 0,
    alphaLaw: e.alphaLaw === 'const' ? 'const' : 'sqrt',
  });
  const cleanElement = (e) => {
    if (!e || typeof e !== 'object') return null;
    const conn = e.conn === 'shunt' ? 'shunt' : 'series';
    let out;
    switch (e.kind) {
      case 'R': out = { kind: 'R', conn, value: typeof e.value === 'number' && !Number.isNaN(e.value) ? e.value : 50 }; break;
      case 'L': case 'C': {
        out = { kind: e.kind, conn, value: typeof e.value === 'number' && e.value >= 0 && !Number.isNaN(e.value) ? e.value : 0 };
        const loss = e.loss;
        if (loss && loss.mode === 'esr' && loss.esr >= 0) out.loss = { mode: 'esr', esr: anyNum(loss.esr, 0) };
        else if (loss && loss.mode === 'q') out.loss = { mode: 'q', q: posNum(loss.q, 100), f: posNum(loss.f, 1e9) };
        break;
      }
      case 'RLC': out = { kind: 'RLC', conn, topology: e.topology === 'parallel' ? 'parallel' : 'series', r: part(e.r), l: part(e.l), c: part(e.c) }; break;
      case 'TL': out = { kind: 'TL', ...lineFields(e) }; break;
      case 'STUB': out = { kind: 'STUB', term: e.term === 'short' ? 'short' : 'open', ...lineFields(e) }; break;
      case 'XFMR': out = { kind: 'XFMR', n: posNum(e.n, 1) }; break;
      default: return null;
    }
    if (e.off) out.off = true;
    if (labelOf(e.label)) out.label = labelOf(e.label);
    if (e.opt === true) out.opt = true;
    if (e.matchCell === true) out.matchCell = true;
    const lim = cleanLimit(e.lim);
    if (lim.min !== null || lim.max !== null) out.lim = lim;
    return out;
  };
  /** Optimizer limit { min, max }; null means no limit. */
  const cleanLimit = (l) => ({ min: l && posNum(l.min, 0) ? l.min : null, max: l && posNum(l.max, 0) ? l.max : null });
  /** Line style of a band, only the fields that differ from the theme. */
  const bandStyle = (x) => ({
    ...(typeof x.color === 'string' && /^#[0-9a-f]{6}$/i.test(x.color) ? { color: x.color.toLowerCase() } : {}),
    ...(typeof x.width === 'number' && x.width >= 0.4 && x.width <= 4 && x.width !== 1 ? { width: x.width } : {}),
    ...(x.dash === 'dashed' || x.dash === 'dotted' ? { dash: x.dash } : {}),
  });
  /** Points [{ f, z }] of a measured table: invalid ones dropped, sorted by frequency. */
  const cleanPoints = (list) => (Array.isArray(list) ? list.slice(0, 20001) : [])
    .map((p) => (p && posNum(p.f, 0) ? { f: p.f, z: cxOf(p.z, null) } : null))
    .filter((p) => p && p.z)
    .sort((a, b) => a.f - b.f);
  const cleanLoad = (l, z0, f0) => {
    if (l && l.kind === 'rlc') return { kind: 'rlc', topology: l.topology === 'parallel' ? 'parallel' : 'series', r: part(l.r), l: part(l.l), c: part(l.c) };
    if (l && l.kind === 'table') {
      const points = cleanPoints(l.points);
      if (points.length) return { kind: 'table', points, ...(labelOf(l.name) ? { name: labelOf(l.name) } : {}), ...(l.hidden === true ? { hidden: true } : {}) };
    }
    return { kind: 'z', z: cxOf(l && l.z, { re: z0, im: 0 }) };
  };
  /** Comparison traces: [{ name, points, color, hidden?, ref? }], at most MAX_OVERLAYS, a colour
   *  for each (by default the first one of OVERLAY_COLORS no other trace uses), one ref at most. */
  const cleanOverlays = (list) => {
    const kept = (Array.isArray(list) ? list : [])
      .map((o) => (o && typeof o === 'object' ? { o, points: cleanPoints(o.points) } : null))
      .filter((x) => x && x.points.length)
      .slice(0, MAX_OVERLAYS);
    const color = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
    const used = kept.map(({ o }) => color(o.color));
    let ref = false;
    return kept.map(({ o, points }, k) => {
      const own = used[k] || OVERLAY_COLORS.find((c) => !used.includes(c)) || OVERLAY_COLORS[k % OVERLAY_COLORS.length];
      used[k] = own;
      const out = { name: typeof o.name === 'string' ? o.name.slice(0, 60) : labelOf(o.label), points, color: own };
      if (traceIdOf(o.traceId)) out.traceId = o.traceId;
      if (o.hidden === true) out.hidden = true;
      const st = o.style && typeof o.style === 'object' ? o.style : {};
      const style = {
        ...(typeof st.width === 'number' && st.width >= 0.4 && st.width <= 4 ? { width: st.width } : {}),
        ...(st.dash === 'dashed' || st.dash === 'dotted' ? { dash: st.dash } : {}),
        ...(st.markers === true ? { markers: true } : {}),
      };
      if (Object.keys(style).length) out.style = style;
      if (o.ref === true && !ref) { out.ref = true; ref = true; }
      return out;
    });
  };
  /** Bands of a multi-band match: { on, rlGoal (dB), list: [{ start, stop }] }. */
  const cleanBands = (b) => {
    const src = b && typeof b === 'object' ? b : {};
    const list = (Array.isArray(src.list) ? src.list.slice(0, 8) : [])
      .map((x) => (x && posNum(x.start, 0) && posNum(x.stop, 0) ? { start: Math.min(x.start, x.stop), stop: Math.max(x.start, x.stop), ...bandStyle(x), ...(traceIdOf(x.traceId) ? { traceId: x.traceId } : {}), ...(labelOf(x.label) ? { label: labelOf(x.label) } : {}) } : null))
      .filter(Boolean);
    return { on: Boolean(src.on) && list.length > 0, rlGoal: posNum(src.rlGoal, 10), list };
  };
  /** Names of circles: { "vswr:2": "spec" }, only for circles that exist. */
  const cleanCircleNames = (raw, circles) => {
    const out = {};
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
      for (const kind of ['vswr', 'gamma', 'q']) {
        for (const v of circles[kind]) {
          const name = labelOf(raw[`${kind}:${v}`]);
          if (name) out[`${kind}:${v}`] = name;
        }
      }
    }
    return out;
  };
  const numberList = (list, ok) => (Array.isArray(list) ? list.filter((v) => typeof v === 'number' && Number.isFinite(v) && ok(v)).slice(0, 24) : []);

  const GAIN_KINDS = ['available', 'operating', 'unilateral-source', 'unilateral-load'];
  const cleanAmp = (a) => {
    if (!a || typeof a !== 'object' || !a.s || typeof a.s !== 'object') return null;
    const s = {};
    for (const key of ['s11', 's12', 's21', 's22']) {
      const v = cxOf(a.s[key], null);
      if (!v || !isFiniteCx(v)) return null;
      s[key] = v;
    }
    const n = a.noise;
    const gopt = n && cxOf(n.gopt, null);
    return {
      s,
      noise: n && typeof n.nfmin === 'number' && Number.isFinite(n.nfmin) && gopt && isFiniteCx(gopt) && n.rn > 0 && Number.isFinite(n.rn) ? { nfmin: n.nfmin, gopt, rn: n.rn } : null,
      stab: { source: Boolean(a.stab && a.stab.source), load: Boolean(a.stab && a.stab.load) },
      gains: (Array.isArray(a.gains) ? a.gains : []).filter((g) => g && GAIN_KINDS.includes(g.kind) && typeof g.db === 'number' && Number.isFinite(g.db)).slice(0, 24).map((g) => ({ kind: g.kind, db: g.db })),
      nfs: numberList(a.nfs, () => true),
    };
  };

  /* Display formats of the three frequency plots, as on a network analyser. */
  const PLOT_FORMATS = ['logmag', 'linmag', 'phase', 'vswr', 'rl', 'ml', 'zre', 'zim', 'zmag', 'gd', 'math'];
  const PLOT_DEFAULT = ['logmag', 'vswr', 'phase'];
  /** Panels that the Panels menu can hide: work area, right-hand column, and each card of the column. */
  const PANELS = ['schematic', 'plots', 'inspector', 'card-cursor', 'card-points', 'card-measure', 'card-math', 'card-match', 'card-eseries', 'card-sweep', 'card-bands', 'card-marks', 'card-circles', 'card-amp', 'card-files', 'card-compare'];
  /** User preferences, kept apart from the project. `normalizePrefs` keeps
   *  only known fields with valid values, so that stored preferences written
   *  by another version (or damaged) can never break the tool. A colour of
   *  null means "the colour of the theme". */
  const normalizePrefs = (raw) => {
    const src = raw && typeof raw === 'object' ? raw : {};
    const sub = (key) => (src[key] && typeof src[key] === 'object' ? src[key] : {});
    const color = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
    const width = (v, fallback = 1) => (typeof v === 'number' && v >= 0.4 && v <= 4 ? v : fallback);
    const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback);
    const flag = (v) => v !== false;
    const colors = sub('colors');
    const widths = sub('widths');
    const labels = sub('labels');
    return {
      z0: posNum(src.z0, 50),
      f0: posNum(src.f0, 1e9),
      colors: { z: color(colors.z), y: color(colors.y), sweep: color(colors.sweep), traj: color(colors.traj), ring: color(colors.ring) },
      widths: { grid: width(widths.grid, 0.5), traj: width(widths.traj), ring: width(widths.ring), sweep: width(widths.sweep) },
      slider: pick(src.slider, [0, 1.2, 2, 10], 0),
      eseries: pick(src.eseries, ['E12', 'E24', 'E96'], 'E24'),
      magnet: src.magnet !== false,
      optLimits: Object.fromEntries(['R', 'L', 'C', 'Z', 'N'].map((k) => [k, cleanLimit(sub('optLimits')[k])])),
      optSeries: Object.fromEntries(['R', 'L', 'C'].map((k) => [k, pick(sub('optSeries')[k], ['E12', 'E24', 'E96'], null)])),
      mode: pick(src.mode, ['z', 'y', 'zy'], 'zy'),
      units: pick(src.units, ['norm', 'abs'], 'norm'),
      labels: { dp: flag(labels.dp), tp: flag(labels.tp), rings: flag(labels.rings) },
      symbols: src.symbols !== false,   // component symbols in the palette instead of letters
      extended: src.extended === true,
      shuntWord: pick(src.shuntWord, ['parallel', 'shunt'], null),   // null: the usual word of the language
      plots: PLOT_DEFAULT.map((d, k) => pick(Array.isArray(src.plots) ? src.plots[k] : undefined, PLOT_FORMATS, d)),
      hidden: Array.isArray(src.hidden) ? PANELS.filter((id) => src.hidden.includes(id)) : [],   // hidden panels
      // folders of the last projects (desktop application), most recent first, no repeat
      recent: Array.isArray(src.recent)
        ? src.recent.filter((p, i, all) => typeof p === 'string' && p.length > 0 && p.length <= 1024 && !/[\u0000-\u001f]/.test(p) && all.indexOf(p) === i).slice(0, RECENT_MAX)
        : [],
    };
  };

  /* --- Project name --------------------------------------------------------------------- */

  const NAME_MAX = 100;
  const RECENT_MAX = 8;
  const NAME_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;
  /** Why a project name cannot be used as a folder and file name on Windows, macOS and Linux,
   *  or '' when it can. The name is used as it is: leading or trailing spaces are refused. */
  const checkProjectName = (name) => {
    const s = typeof name === 'string' ? name : '';
    if (!s.trim()) return t('Enter a project name.');
    if (s.length > NAME_MAX) return t('The name is too long ({0} characters at most).', NAME_MAX);
    const bad = /[<>:"/\\|?*\u0000-\u001f]/.exec(s);
    if (bad) return t('The name contains a character that is not allowed: {0}', bad[0].charCodeAt(0) < 32 ? `U+${bad[0].charCodeAt(0).toString(16).padStart(4, '0')}` : bad[0]);
    if (s !== s.trim() || /\.$/.test(s)) return t('The name cannot start or end with a space, nor end with a dot.');
    if (NAME_RESERVED.test(s)) return t('"{0}" is a name reserved by Windows.', s);
    return '';
  };

  /* --- Zip archive (method "store", no compression) -------------------------------------- */

  const CRC_TABLE = (() => {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n += 1) {
      let c = n;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c >>> 0;
    }
    return table;
  })();
  /** CRC-32 (IEEE 802.3, reflected, as in zip and PNG) of a byte array. */
  const crc32 = (bytes) => {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  };
  const asBytes = (data) => (typeof data === 'string' ? Uint8Array.from(utf8Bytes(data)) : data instanceof Uint8Array ? data : Uint8Array.from(data || []));
  /** MS-DOS time and date of a Date-like object; 1980-01-01 00:00 without one. */
  const dosStamp = (date) => {
    if (!date || typeof date.getFullYear !== 'function' || !Number.isFinite(date.getFullYear())) return { time: 0, date: 0x21 };
    const y = Math.min(2107, Math.max(1980, date.getFullYear()));
    return {
      time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
      date: ((y - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
    };
  };
  /** A zip archive of `entries` ([{ name, data }], data a string written as UTF-8 or bytes):
   *  stored entries (method 0), UTF-8 names (flag bit 11), local headers, central directory
   *  and end record. No zip64: fewer than 65535 entries and 4 GB in all. */
  const zip = (entries, date) => {
    const when = dosStamp(date);
    const parts = [];
    const central = [];
    let offset = 0;
    const u16 = (v) => [v & 0xFF, (v >>> 8) & 0xFF];
    const u32 = (v) => [v & 0xFF, (v >>> 8) & 0xFF, (v >>> 16) & 0xFF, (v >>> 24) & 0xFF];
    for (const entry of entries) {
      const name = Uint8Array.from(utf8Bytes(String(entry.name)));
      const data = asBytes(entry.data);
      const crc = crc32(data);
      const common = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(when.time), ...u16(when.date), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
      const local = Uint8Array.from([...u32(0x04034B50), ...common]);
      parts.push(local, name, data);
      central.push(Uint8Array.from([...u32(0x02014B50), ...u16(20), ...common, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset)]), name);
      offset += local.length + name.length + data.length;
    }
    const size = central.reduce((s, b) => s + b.length, 0);
    const end = Uint8Array.from([...u32(0x06054B50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(size), ...u32(offset), ...u16(0)]);
    const all = [...parts, ...central, end];
    const out = new Uint8Array(all.reduce((s, b) => s + b.length, 0));
    let at = 0;
    for (const b of all) { out.set(b, at); at += b.length; }
    return out;
  };

  /** A well-formed project from anything that was read from a file or a link:
   *  only known fields are kept, and every value is checked. Throws when the
   *  input is not a project at all. */
  const normalizeProject = (raw) => {
    const src = raw && typeof raw === 'object' && raw.project && typeof raw.project === 'object' ? raw.project : raw;
    if (!src || typeof src !== 'object' || Array.isArray(src)) throw new Error(t('This file does not contain a project.'));
    const z0 = posNum(src.z0, 50);
    const f0 = posNum(src.f0, 1e9);
    const sw = src.sweep && typeof src.sweep === 'object' ? src.sweep : {};
    const start = posNum(sw.start, f0 / 2);
    const stop = posNum(sw.stop, f0 * 2);
    // data points: invalid entries dropped; the active index follows its entry
    const rawDps = (Array.isArray(src.dps) ? src.dps.slice(0, MAX_DPS) : []).map((z) => {
      const c = cxOf(z, null);
      if (!c) return null;
      if (labelOf(z.label)) c.label = labelOf(z.label);
      if (typeof z.color === 'string' && /^#[0-9a-f]{6}$/i.test(z.color)) c.color = z.color.toLowerCase();
      if (z.hidden === true) c.hidden = true;
      if (z.locked === true) c.locked = true;
      return c;
    });
    const dp = Number.isInteger(src.dp) && src.dp >= 0 && src.dp < rawDps.length && rawDps[src.dp]
      ? rawDps.slice(0, src.dp).filter(Boolean).length : -1;
    const text = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
    const out = {
      name: text(src.name, NAME_MAX).trim(),
      author: text(src.author, 100),
      description: text(src.description, 2000),
      z0,
      f0,
      load: cleanLoad(src.load, z0, f0),
      dps: rawDps.filter(Boolean),
      dp,
      elements: (Array.isArray(src.elements) ? src.elements.slice(0, 200) : []).map(cleanElement).filter(Boolean).flatMap(splitRLC).slice(0, 200),
      markers: (Array.isArray(src.markers) ? src.markers.slice(0, 50) : [])
        .map((m) => (m && cxOf(m.z, null) ? { label: String(m.label == null ? '' : m.label).slice(0, 60), z: cxOf(m.z), ...(m.locked === true ? { locked: true } : {}) } : null)).filter(Boolean),
      circles: {
        vswr: numberList(src.circles && src.circles.vswr, (v) => v > 1),
        gamma: numberList(src.circles && src.circles.gamma, (v) => v > 0 && v < 1),
        q: numberList(src.circles && src.circles.q, (v) => v > 0),
      },
      sweep: {
        on: Boolean(sw.on), start: Math.min(start, stop), stop: Math.max(start, stop),
        points: Math.round(Math.min(2001, Math.max(2, posNum(sw.points, 201)))),
        scale: sw.scale === 'log' ? 'log' : 'lin',
      },
      amp: cleanAmp(src.amp),
      bands: cleanBands(src.bands),
      fmarks: numberList(src.fmarks, (v) => v > 0).slice(0, MAX_MARKS),
      overlays: cleanOverlays(src.overlays),
    };
    const circleNames = cleanCircleNames(src.circles && src.circles.names, out.circles);
    if (Object.keys(circleNames).length) out.circles.names = circleNames;
    const markSettings = Array.isArray(src.fmarkSettings) ? src.fmarkSettings : [];
    const settings = (Array.isArray(src.fmarks) ? src.fmarks : []).flatMap((f, k) => {
      if (!(posNum(f, 0))) return [];
      const m = markSettings[k] || {};
      const trace = traceIdOf(m.trace);
      return [trace || m.locked === true ? { ...(trace ? { trace } : {}), ...(m.locked === true ? { locked: true } : {}) } : null];
    }).slice(0, MAX_MARKS);
    if (settings.some(Boolean)) out.fmarkSettings = settings;
    const fmLabels = (Array.isArray(src.fmarkLabels) ? src.fmarkLabels : []);
    // frequency markers: the labels follow the markers kept (invalid ones are dropped from the list, so only a clean list is paired)
    if (Array.isArray(src.fmarks) && src.fmarks.length === out.fmarks.length) {
      const labels = out.fmarks.map((_, k) => labelOf(fmLabels[k]));
      if (labels.some(Boolean)) out.fmarkLabels = labels;
    }
    const cursors = cleanCursors(src.cursors);
    if (cursors) out.cursors = cursors;
    const maths = cleanMaths(src.maths);
    if (maths) out.maths = maths;
    return syncDataPoints(out);
  };

  const FILE_TAG = 'abaque-smith';
  const exportProject = (project) => stringify({ app: FILE_TAG, version: 1, project }, 2);
  const importProject = (text) => {
    let raw;
    try { raw = parseJson(text); } catch (err) { throw new Error(t('Unreadable file: it is not JSON.')); }
    return normalizeProject(raw);
  };

  /* --- Link (URL fragment) ------------------------------------------------------------- */

  const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  const utf8Bytes = (text) => {
    const bytes = [];
    const enc = encodeURIComponent(text);
    for (let i = 0; i < enc.length; i += 1) {
      if (enc[i] === '%') { bytes.push(parseInt(enc.slice(i + 1, i + 3), 16)); i += 2; } else bytes.push(enc.charCodeAt(i));
    }
    return bytes;
  };
  const utf8Text = (bytes) => decodeURIComponent(bytes.map((b) => `%${b.toString(16).padStart(2, '0')}`).join(''));
  const toBase64Url = (bytes) => {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const n = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += B64[(n >> 18) & 63] + B64[(n >> 12) & 63] + (i + 1 < bytes.length ? B64[(n >> 6) & 63] : '') + (i + 2 < bytes.length ? B64[n & 63] : '');
    }
    return out;
  };
  const fromBase64Url = (text) => {
    const bytes = [];
    let acc = 0;
    let bits = 0;
    for (const ch of text) {
      const v = B64.indexOf(ch);
      if (v < 0) throw new Error(t('Unreadable link.'));
      acc = (acc << 6) | v;
      bits += 6;
      if (bits >= 8) { bits -= 8; bytes.push((acc >> bits) & 255); acc &= (1 << bits) - 1; }
    }
    return bytes;
  };

  /** Project <-> fragment of a link ("p1." followed by base64url JSON). */
  const encodeLink = (project) => `p1.${toBase64Url(utf8Bytes(stringify(project)))}`;
  const decodeLink = (fragment) => {
    const m = /^#?p1\.([A-Za-z0-9_-]+)$/.exec(String(fragment).trim());
    if (!m) throw new Error(t('Unreadable link.'));
    let raw;
    try { raw = parseJson(utf8Text(fromBase64Url(m[1]))); } catch (err) { throw new Error(t('Unreadable link.')); }
    return normalizeProject(raw);
  };

