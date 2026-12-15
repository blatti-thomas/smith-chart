  /* ==========================================================================
   * § io (pure part)
   * ======================================================================== */

  /** JSON that survives Infinity and NaN (an open-circuit load is infinite). */
  const stringify = (value, space) => JSON.stringify(value, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? { $num: String(v) } : v), space);
  const parseJson = (text) => JSON.parse(text, (k, v) => (v && typeof v === 'object' && typeof v.$num === 'string' && Object.keys(v).length === 1 ? Number(v.$num) : v));

  /* --- Touchstone 1.x (.s1p, .s2p) ------------------------------------------------- */

  const UNIT_HZ = { HZ: 1, KHZ: 1e3, MHZ: 1e6, GHZ: 1e9 };

  /** Parse a Touchstone 1.x file with one or two ports.
   *  Returns { ports, z0, param, format, points: [{ f, s }], noise: [...] } where
   *  s is a complex number (one port) or { s11, s21, s12, s22 } (two ports).
   *  One-port Z and Y files are converted to S. Throws an Error with a message
   *  meant for the user when the file cannot be used. */
  const parseTouchstone = (text) => {
    let unit = 1e9; let param = 'S'; let format = 'MA'; let z0 = 50;
    let sawOptions = false;
    const rows = [];
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.split('!')[0].trim();
      if (!line) continue;
      if (line[0] === '[') throw new Error(t('Touchstone 2.0 is not supported: export the file as version 1.x.'));
      if (line[0] === '#') {
        if (sawOptions) continue;
        sawOptions = true;
        const tok = line.slice(1).trim().toUpperCase().split(/\s+/).filter(Boolean);
        for (let i = 0; i < tok.length; i += 1) {
          if (tok[i] in UNIT_HZ) unit = UNIT_HZ[tok[i]];
          else if (tok[i] === 'S' || tok[i] === 'Y' || tok[i] === 'Z' || tok[i] === 'H' || tok[i] === 'G') param = tok[i];
          else if (tok[i] === 'MA' || tok[i] === 'DB' || tok[i] === 'RI') format = tok[i];
          else if (tok[i] === 'R' && i + 1 < tok.length) { z0 = Number(tok[i + 1]); i += 1; }
        }
        continue;
      }
      const nums = line.split(/[\s,]+/).filter(Boolean).map(Number);
      if (nums.some((v) => Number.isNaN(v))) throw new Error(t('Unreadable line in the Touchstone file: "{0}"', line.slice(0, 40)));
      rows.push(nums);
    }
    if (!(z0 > 0)) throw new Error(t('Invalid reference impedance in the Touchstone file.'));
    if (!rows.length) throw new Error(t('No data in the Touchstone file.'));
    const width = rows[0].length;
    if (width !== 3 && width !== 9) throw new Error(t('Only 1-port and 2-port files (.s1p, .s2p) are supported.'));
    const ports = width === 3 ? 1 : 2;
    if (param === 'H' || param === 'G' || (ports === 2 && param !== 'S')) throw new Error(t('{0} parameters are not supported for a {1}-port file.', param, ports));
    const pair = (a, b) => {
      if (format === 'RI') return cx(a, b);
      return polar(format === 'DB' ? 10 ** (a / 20) : a, b);
    };
    const points = [];
    const noise = [];
    for (const r of rows) {
      if (r.length === width && !noise.length) {
        const f = r[0] * unit;
        if (ports === 1) {
          let s = pair(r[1], r[2]);
          // Touchstone 1.x normalises Z and Y to the reference resistance
          if (param === 'Z') s = zToGamma(s, 1);
          else if (param === 'Y') s = zToGamma(invZ(s), 1);
          points.push({ f, s });
        } else {
          points.push({ f, s: { s11: pair(r[1], r[2]), s21: pair(r[3], r[4]), s12: pair(r[5], r[6]), s22: pair(r[7], r[8]) } });
        }
      } else if (ports === 2 && r.length === 5) {
        noise.push({ f: r[0] * unit, nfmin: r[1], gopt: polar(r[2], r[3]), rn: r[4] });   // rn normalised to z0
      } else {
        throw new Error(t('Unexpected number of values on a line of the Touchstone file.'));
      }
    }
    points.sort((a, b) => a.f - b.f);
    return { ports, z0, param, format, points, noise };
  };

  /** Parse a CITI file (CITIFILE A.01.xx, as written by network analysers and
   *  ADS) into the same shape as parseTouchstone. Only the first package of the
   *  file is read. Used: S[i,j], PortZ[1] (reference impedance) and, when all
   *  three are present, Sopt, Rn (ohms) and NFmin (dB). Frequencies are in Hz. */
  const parseCiti = (text) => {
    const decl = [];                 // DATA declarations, in file order
    const blocks = [];               // one array of numeric rows per BEGIN ... END
    const freqs = [];
    let seen = false;
    let mode = '';                   // '', 'var', 'seg' or 'data'
    for (const raw of String(text).split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line[0] === '#' || line[0] === '!') continue;
      const tok = line.split(/[\s,]+/).filter(Boolean);
      const key = tok[0].toUpperCase();
      if (key === 'CITIFILE') { if (seen) break; seen = true; continue; }
      if (key === 'VAR_LIST_BEGIN') { mode = 'var'; continue; }
      if (key === 'SEG_LIST_BEGIN') { mode = 'seg'; continue; }
      if (key === 'BEGIN') { mode = 'data'; blocks.push([]); continue; }
      if (key === 'VAR_LIST_END' || key === 'SEG_LIST_END' || key === 'END') { mode = ''; continue; }
      if (mode === 'seg') {
        const [start, stop, count] = tok.slice(1).map(Number);
        if (!(count >= 1) || Number.isNaN(start) || Number.isNaN(stop)) throw new Error(t('Unreadable frequency segment in the CITI file: "{0}"', line.slice(0, 40)));
        for (let i = 0; i < count; i += 1) freqs.push(count === 1 ? start : start + (stop - start) * i / (count - 1));
        continue;
      }
      if (mode === 'var' || mode === 'data') {
        const nums = tok.map(Number);
        if (nums.some((v) => Number.isNaN(v))) throw new Error(t('Unreadable line in the CITI file: "{0}"', line.slice(0, 40)));
        if (mode === 'var') freqs.push(nums[0]); else blocks[blocks.length - 1].push(nums);
        continue;
      }
      if (key === 'DATA') {
        const words = line.split(/\s+/);          // a name such as S[1,1] holds a comma: split on blanks only
        if (words.length >= 2) decl.push({ name: words[1].toUpperCase(), format: (words[2] || 'RI').toUpperCase() });
      }
    }
    if (!seen) throw new Error(t('This is not a CITI file (no CITIFILE line).'));
    if (!freqs.length) throw new Error(t('No frequency in the CITI file.'));
    if (blocks.length < decl.length) throw new Error(t('Incomplete CITI file: data blocks are missing.'));
    const column = (name) => {
      const at = decl.findIndex((d) => d.name === name);
      if (at < 0) return null;
      const rows = blocks[at];
      const fmt = decl[at].format;
      if (rows.length !== freqs.length) throw new Error(t('CITI file: {0} values for {1}, {2} frequencies.', rows.length, name, freqs.length));
      return rows.map((r) => {
        if (r.length < 2) return cx(r[0], 0);
        if (fmt === 'RI') return cx(r[0], r[1]);
        if (fmt === 'MAGANGLE' || fmt === 'LINANGLE') return polar(r[0], r[1]);
        if (fmt === 'DBANGLE') return polar(10 ** (r[0] / 20), r[1]);
        throw new Error(t('CITI format "{0}" is not supported for {1}.', fmt, name));
      });
    };
    const s11 = column('S[1,1]');
    const s12 = column('S[1,2]');
    const s21 = column('S[2,1]');
    const s22 = column('S[2,2]');
    if (!s11) throw new Error(t('The CITI file does not contain S[1,1].'));
    const ports = s12 && s21 && s22 ? 2 : 1;
    const portZ = column('PORTZ[1]');
    const z0 = portZ ? portZ[0].re : 50;
    if (!(z0 > 0)) throw new Error(t('Invalid reference impedance in the CITI file.'));
    const points = freqs.map((f, i) => ({ f, s: ports === 2 ? { s11: s11[i], s21: s21[i], s12: s12[i], s22: s22[i] } : s11[i] }));
    const sopt = column('SOPT');
    const rn = column('RN');
    const nfmin = column('NFMIN');
    const noise = ports === 2 && sopt && rn && nfmin ? freqs.map((f, i) => ({ f, nfmin: nfmin[i].re, gopt: sopt[i], rn: rn[i].re / z0 })) : [];
    points.sort((a, b) => a.f - b.f);
    noise.sort((a, b) => a.f - b.f);
    return { ports, z0, param: 'S', format: 'CITI', points, noise };
  };

  /** Reflection coefficient seen at one port of a two-port whose other port is
   *  closed on a reflection coefficient `gammaOther` (0 = matched). */
  const terminated = (s, port, gammaOther) => {
    const own = port === 2 ? s.s22 : s.s11;
    const far = port === 2 ? s.s11 : s.s22;
    const den = sub(ONE, mul(far, gammaOther));
    if (isZero(den)) return INF();
    return add(own, div(mul(mul(s.s12, s.s21), gammaOther), den));
  };

  /** Turn a parsed Touchstone file into a tabulated load: [{ f, z }].
   *  opts: { port: 1 | 2, zOther: impedance closing the other port (default z0) }. */
  const touchstoneToTable = (ts, opts = {}) => {
    const port = opts.port === 2 ? 2 : 1;
    const gOther = opts.zOther ? zToGamma(opts.zOther, ts.z0) : cx(0, 0);
    return ts.points.map((pt) => {
      const g = ts.ports === 1 ? pt.s : terminated(pt.s, port, gOther);
      const z = isFiniteCx(g) ? gammaToZ(g, ts.z0) : INF();
      return { f: pt.f, z: { re: z.re, im: z.im } };
    });
  };

  /** Parse a table "frequency, R, X" (comma, semicolon, tab or space separated).
   *  The frequency unit is taken from a header when there is one (Hz, kHz, MHz,
   *  GHz; EZNEC's LastZ.txt is recognised), otherwise values below 100 000 are
   *  read as MHz. Returns { points: [{ f, z }], unit }. */
  const parseImpedanceTable = (text) => {
    const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    let unit = null;
    let cols = [0, 1, 2];
    const data = [];
    for (const line of lines) {
      const cells = line.split(/[;,\t]+|\s{1,}(?=[-+.\d"])/).map((c) => c.replace(/"/g, '').trim()).filter((c) => c !== '');
      const nums = cells.map(Number);
      if (nums.length >= 3 && nums.slice(0, 3).every((v) => Number.isFinite(v))) { data.push(nums); continue; }
      const head = line.toLowerCase();
      const m = /\b(ghz|mhz|khz|hz)\b/.exec(head);
      if (m && unit == null) unit = UNIT_HZ[m[1].toUpperCase()];
      if (head.includes('src')) cols = [0, 2, 3];              // EZNEC: Freq MHz, Src #, R, X, ...
    }
    if (!data.length) throw new Error(t('No "frequency, R, X" line found.'));
    if (unit == null) unit = Math.max(...data.map((r) => r[cols[0]])) < 1e5 ? 1e6 : 1;
    const points = data
      .filter((r) => r.length > cols[2] && r[cols[0]] > 0)
      .map((r) => ({ f: r[cols[0]] * unit, z: { re: r[cols[1]], im: r[cols[2]] } }))
      .sort((a, b) => a.f - b.f);
    if (!points.length) throw new Error(t('No usable "frequency, R, X" line.'));
    return { points, unit };
  };

  /** Read a measurement file of any supported kind, told apart by its name and its content:
   *  Touchstone (.s1p, .s2p), CITI or a "frequency, R, X" table. opts.port (1 or 2) picks the
   *  port of a two-port file, the other one closed on its reference impedance. Returns
   *  { points: [{ f, z }], device (the parsed two-port file, or null), ports (0 for a table),
   *  z0 (of the file, null for a table), unit (frequency unit of a table, else null) }. */
  const readDataFile = (text, name, opts = {}) => {
    const citi = /\.c(?:i)?ti$/i.test(name) || /^\s*CITIFILE\b/m.test(text);   // tested first: a CITI file may start with '#'
    if (citi || /\.s\dp$/i.test(name) || /^\s*[#!]/m.test(text)) {
      const ts = citi ? parseCiti(text) : parseTouchstone(text);
      return { points: touchstoneToTable(ts, { port: opts.port }), device: ts.ports === 2 ? ts : null, ports: ts.ports, z0: ts.z0, unit: null };
    }
    const table = parseImpedanceTable(text);
    return { points: table.points, device: null, ports: 0, z0: null, unit: table.unit };
  };

