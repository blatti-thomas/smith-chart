  /* --- Amplifier design from two-port S parameters -------------------------------------
   * s = { s11, s12, s21, s22 }. Circles are returned in the gamma plane of the
   * source (gamma_S) or of the load (gamma_L). Formulas: Gonzalez, "Microwave
   * transistor amplifiers", as summarised in the help of Smith V4.1. */

  const abs2 = (a) => a.re * a.re + a.im * a.im;
  const db10 = (x) => 10 * Math.log10(x);
  const sDelta = (s) => sub(mul(s.s11, s.s22), mul(s.s12, s.s21));

  /** Stability factors and maximum gains. `mag` exists only when K >= 1. */
  const ampFigures = (s) => {
    const delta = sDelta(s);
    const loop = abs(mul(s.s12, s.s21));
    const k = (1 - abs2(s.s11) - abs2(s.s22) + abs2(delta)) / (2 * loop);
    const muLoad = (1 - abs2(s.s11)) / (abs(sub(s.s22, mul(delta, conj(s.s11)))) + loop);
    const muSource = (1 - abs2(s.s22)) / (abs(sub(s.s11, mul(delta, conj(s.s22)))) + loop);
    const ratio = abs(s.s21) / abs(s.s12);
    const mag = k >= 1 ? ratio * (k - Math.sqrt(k * k - 1)) : null;
    return {
      delta, k, muLoad, muSource,
      unconditional: k > 1 && abs(delta) < 1,
      msg: ratio, msgDb: db10(ratio),
      mag, magDb: mag == null ? null : db10(mag),
      s21Db: db10(abs2(s.s21)),
    };
  };

  /** Stability circle in the 'source' or 'load' plane: the terminations for
   *  which the reflection seen at the other port has modulus 1. */
  const stabilityCircle = (s, plane) => {
    const delta = sDelta(s);
    const own = plane === 'source' ? s.s11 : s.s22;
    const other = plane === 'source' ? s.s22 : s.s11;
    const den = abs2(own) - abs2(delta);
    if (den === 0) return null;
    const centre = scale(conj(sub(own, mul(delta, conj(other)))), 1 / den);
    const rad = abs(mul(s.s12, s.s21)) / Math.abs(den);
    // at the centre of the chart the other port shows |S| of that port
    const originStable = abs(other) < 1;
    const containsOrigin = abs(centre) < rad;
    return { cx: centre.re, cy: centre.im, rad, stableInside: originStable === containsOrigin };
  };

  /** Constant-gain circle. kind: 'available' (source plane), 'operating'
   *  (load plane), 'unilateral-source' or 'unilateral-load'. Returns null when
   *  the gain asked for cannot be reached. */
  const gainCircle = (s, kind, gainDb) => {
    const g = 10 ** (gainDb / 10);
    if (kind === 'unilateral-source' || kind === 'unilateral-load') {
      const sii = kind === 'unilateral-source' ? s.s11 : s.s22;
      const m = abs2(sii);
      if (!(m < 1)) return null;
      const gn = g * (1 - m);                       // gain relative to its maximum 1 / (1 - |Sii|²)
      if (!(gn > 0 && gn <= 1)) return null;
      const den = 1 - m * (1 - gn);
      const centre = scale(conj(sii), gn / den);
      return { cx: centre.re, cy: centre.im, rad: (Math.sqrt(1 - gn) * (1 - m)) / den };
    }
    const delta = sDelta(s);
    const own = kind === 'available' ? s.s11 : s.s22;
    const other = kind === 'available' ? s.s22 : s.s11;
    const gn = g / abs2(s.s21);
    const loop = abs(mul(s.s12, s.s21));
    const k = (1 - abs2(s.s11) - abs2(s.s22) + abs2(delta)) / (2 * loop);
    const den = 1 + gn * (abs2(own) - abs2(delta));
    const disc = 1 - 2 * k * loop * gn + loop * loop * gn * gn;
    // at the maximum gain the discriminant is zero: allow for rounding just below it
    if (den === 0 || disc < -1e-9) return null;
    const centre = scale(conj(sub(own, mul(delta, conj(other)))), gn / den);
    return { cx: centre.re, cy: centre.im, rad: Math.sqrt(Math.max(0, disc)) / Math.abs(den) };
  };

  /** Constant noise-figure circle in the source plane.
   *  noise = { nfmin (dB), gopt (complex), rn (normalised to z0) }. */
  const noiseCircle = (noise, nfDb) => {
    const f = 10 ** (nfDb / 10);
    const fmin = 10 ** (noise.nfmin / 10);
    if (!(f >= fmin) || !(noise.rn > 0)) return null;
    const n = ((f - fmin) * abs2(add(ONE, noise.gopt))) / (4 * noise.rn);
    const centre = scale(noise.gopt, 1 / (1 + n));
    return { cx: centre.re, cy: centre.im, rad: Math.sqrt(n * (n + 1 - abs2(noise.gopt))) / (1 + n) };
  };
  /** Noise figure in dB for a source reflection coefficient. */
  const noiseFigure = (noise, gs) => {
    const fmin = 10 ** (noise.nfmin / 10);
    return db10(fmin + (4 * noise.rn * abs2(sub(gs, noise.gopt))) / ((1 - abs2(gs)) * abs2(add(ONE, noise.gopt))));
  };

  /** Source and load reflection coefficients of the simultaneous conjugate
   *  match; null unless the two-port is unconditionally stable. */
  const conjugateMatch = (s) => {
    const fig = ampFigures(s);
    if (!fig.unconditional) return null;
    const d2 = abs2(fig.delta);
    const side = (own, other) => {
      const b = 1 + abs2(own) - abs2(other) - d2;
      const cc = sub(own, mul(fig.delta, conj(other)));
      const root = Math.sqrt(Math.max(0, b * b - 4 * abs2(cc)));
      return scale(inv(cc), (b > 0 ? b - root : b + root) / 2);
    };
    return { gs: side(s.s11, s.s22), gl: side(s.s22, s.s11) };
  };

  /** Transducer, available and operating power gains (linear) for given
   *  source and load reflection coefficients. */
  const powerGains = (s, gs, gl) => {
    const gin = terminated(s, 1, gl);
    const gout = terminated(s, 2, gs);
    const s21 = abs2(s.s21);
    return {
      gin, gout,
      gt: ((1 - abs2(gs)) * s21 * (1 - abs2(gl))) / (abs2(sub(ONE, mul(gs, gin))) * abs2(sub(ONE, mul(s.s22, gl)))),
      ga: ((1 - abs2(gs)) * s21) / (abs2(sub(ONE, mul(s.s11, gs))) * (1 - abs2(gout))),
      gp: (s21 * (1 - abs2(gl))) / ((1 - abs2(gin)) * abs2(sub(ONE, mul(s.s22, gl)))),
    };
  };

  /** S parameters (and noise data) of a parsed two-port Touchstone file at
   *  frequency f, by linear interpolation of the complex values. */
  const deviceAt = (ts, f) => {
    const lerp = (a, b, u) => add(a, scale(sub(b, a), u));
    const pick = (rows, blend) => {
      if (!rows.length) return null;
      if (rows.length === 1 || f <= rows[0].f) return blend(rows[0], rows[0], 0);
      if (f >= rows[rows.length - 1].f) return blend(rows[rows.length - 1], rows[rows.length - 1], 0);
      const k = tableSegment(rows, f);
      return blend(rows[k], rows[k + 1], (f - rows[k].f) / (rows[k + 1].f - rows[k].f));
    };
    const s = pick(ts.points, (a, b, u) => ({ s11: lerp(a.s.s11, b.s.s11, u), s12: lerp(a.s.s12, b.s.s12, u), s21: lerp(a.s.s21, b.s.s21, u), s22: lerp(a.s.s22, b.s.s22, u) }));
    const noise = pick(ts.noise || [], (a, b, u) => ({ nfmin: a.nfmin + (b.nfmin - a.nfmin) * u, gopt: lerp(a.gopt, b.gopt, u), rn: a.rn + (b.rn - a.rn) * u }));
    return { s, noise };
  };

  /** Stability factors, maximum gains and return losses at every frequency of
   *  a parsed two-port Touchstone file. `magDb` is null where K < 1. */
  const ampTable = (ts) => ts.points.map((pt) => {
    const fig = ampFigures(pt.s);
    return {
      f: pt.f, k: fig.k, mu: fig.muLoad, magDb: fig.magDb, msgDb: fig.msgDb, s21Db: fig.s21Db,
      s12Db: db10(abs2(pt.s.s12)), rl11: -db10(abs2(pt.s.s11)), rl22: -db10(abs2(pt.s.s22)),
    };
  });

  /** Every circle of the project as CSV rows: centre and radius in the gamma
   *  plane (unit disc), so that another tool can redraw them. `sep` is the
   *  column separator. A Q locus gives two rows, one per arc. */
  const circlesCsv = (project, sep = ';') => {
    const cell = (v) => (typeof v === 'number' ? String(Number(v.toPrecision(9))) : v);
    const rows = [['type', 'value', 'plane', 'center_re', 'center_im', 'radius', 'note'].join(sep)];
    const put = (kind, value, plane, c, note) => {
      if (c && Number.isFinite(c.rad)) rows.push([kind, value, plane, c.cx, c.cy, c.rad, note].map(cell).join(sep));
    };
    for (const s of project.circles.vswr) put('VSWR', s, '', vswrCircle(s), '');
    for (const g of project.circles.gamma || []) put('|gamma|', g, '', gammaCircle(g), `${Number((20 * Math.log10(g)).toPrecision(4))} dB`);
    for (const q of project.circles.q) {
      put('Q', q, '', qArc(q, true), 'arc Im(gamma) > 0');
      put('Q', q, '', qArc(q, false), 'arc Im(gamma) < 0');
    }
    const a = project.amp;
    if (a) {
      for (const plane of ['source', 'load']) {
        if (!a.stab[plane]) continue;
        const c = stabilityCircle(a.s, plane);
        put('stability', '', plane, c, c && c.stableInside ? 'stable inside' : 'stable outside');
      }
      for (const g of a.gains) put(`gain ${g.kind}`, g.db, g.kind === 'available' || g.kind === 'unilateral-source' ? 'source' : 'load', gainCircle(a.s, g.kind, g.db), 'dB');
      if (a.noise) for (const nf of a.nfs) put('noise', nf, 'source', noiseCircle(a.noise, nf), 'dB');
    }
    return `${rows.join('\n')}\n`;
  };

