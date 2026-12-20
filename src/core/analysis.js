  /* ==========================================================================
   * § analysis: read-outs of a trace over frequency, discrete values, tolerances
   * Pure functions over the metrics of net.sweep / net.traceMetrics (used by the MCP tools).
   * ======================================================================== */

  /** Statistics of return loss over frequency. `rows`: metrics sorted by frequency ({ f, rl, vswr }).
   *  Returns the frequency of the best match, and the intervals where the return loss is at least
   *  `rlGoal` dB, their ends found by linear interpolation of the dB value between two samples. */
  const traceStats = (rows, { rlGoal = null, f0 = null } = {}) => {
    const ok = rows.filter((m) => m && Number.isFinite(m.f) && typeof m.rl === 'number' && !Number.isNaN(m.rl));
    if (!ok.length) return { count: 0 };
    const rl = (m) => Math.min(m.rl, 200);                  // a perfect match is finite
    let best = ok[0];
    let worst = ok[0];
    for (const m of ok) { if (rl(m) > rl(best)) best = m; if (rl(m) < rl(worst)) worst = m; }
    const out = {
      count: ok.length, fStart: ok[0].f, fStop: ok[ok.length - 1].f,
      best: { f: best.f, s11Db: -rl(best), rlDb: rl(best), vswr: best.vswr },
      worst: { f: worst.f, s11Db: -rl(worst), rlDb: rl(worst), vswr: worst.vswr },
    };
    if (f0 !== null) {
      const at = ok.reduce((a, m) => (Math.abs(m.f - f0) < Math.abs(a.f - f0) ? m : a), ok[0]);
      out.nearest = { f: at.f, s11Db: -rl(at), vswr: at.vswr };
    }
    if (rlGoal !== null) {
      const bands = [];
      let open = null;
      const cross = (a, b) => a.f + (b.f - a.f) * ((rlGoal - rl(a)) / (rl(b) - rl(a)));
      ok.forEach((m, k) => {
        const good = rl(m) >= rlGoal;
        if (good && !open) open = { fmin: k > 0 ? cross(ok[k - 1], m) : m.f, clippedLow: k === 0 };
        if (!good && open) { bands.push({ fmin: open.fmin, fmax: cross(ok[k - 1], m), clippedLow: open.clippedLow, clippedHigh: false }); open = null; }
      });
      if (open) bands.push({ fmin: open.fmin, fmax: ok[ok.length - 1].f, clippedLow: open.clippedLow, clippedHigh: true });
      for (const b of bands) b.width = b.fmax - b.fmin;
      out.rlGoalDb = rlGoal;
      out.bands = bands;
      out.widest = bands.reduce((a, b) => (!a || b.width > a.width ? b : a), null);
    }
    return out;
  };

  /** The rows of a sweep inside [fMin, fMax] (either may be null). */
  const rowsInRange = (rows, fMin, fMax) => rows.filter((m) => (fMin === null || m.f >= fMin) && (fMax === null || m.f <= fMax));

  /** Worst |gamma| at the input of a copy of the project whose elements got new values. */
  const gammaWorst = (project, elements, freqs) => {
    const proj = { ...project, elements };
    let worst = 0;
    for (const f of freqs) worst = Math.max(worst, inputGammaMag(proj, f));
    return worst;
  };

  /** Best combination of listed values. `choices`: [{ index, key, values }] (the element index, its
   *  field, the allowed values). All combinations when they are at most 20000, else one choice at a
   *  time from the value nearest to the present one, until nothing improves. */
  const optimizeDiscrete = (project, { choices, freqs }) => {
    if (!choices.length) throw new Error('Nothing to choose: give at least one variable with values.');
    if (!freqs.length) throw new Error('No frequency to optimize on.');
    const els = project.elements.map((e) => ({ ...e }));
    const before = gammaWorst(project, project.elements, freqs);
    let evaluated = 0;
    const score = () => { evaluated += 1; return gammaWorst(project, els, freqs); };
    const total = choices.reduce((n, c) => n * c.values.length, 1);
    let best = null;
    let bestScore = Infinity;
    if (total <= 20000) {
      const walk = (k) => {
        if (k === choices.length) { const s = score(); if (s < bestScore) { bestScore = s; best = choices.map((c) => els[c.index][c.key]); } return; }
        for (const v of choices[k].values) { els[choices[k].index][choices[k].key] = v; walk(k + 1); }
      };
      walk(0);
    } else {
      for (const c of choices) {
        const own = project.elements[c.index][c.key];
        els[c.index][c.key] = c.values.reduce((a, v) => (Math.abs(Math.log(v / own)) < Math.abs(Math.log(a / own)) ? v : a), c.values[0]);
      }
      bestScore = score();
      for (let again = true; again;) {
        again = false;
        for (const c of choices) for (const v of c.values) {
          const keep = els[c.index][c.key];
          els[c.index][c.key] = v;
          const s = score();
          if (s < bestScore - 1e-12) { bestScore = s; again = true; } else els[c.index][c.key] = keep;
        }
      }
      best = choices.map((c) => els[c.index][c.key]);
    }
    choices.forEach((c, k) => { els[c.index][c.key] = best[k]; });
    const changes = choices.map((c, k) => ({ index: c.index, key: c.key, from: project.elements[c.index][c.key], to: best[k] })).filter((x) => x.from !== x.to);
    const db = (g) => (g > 0 ? -20 * Math.log10(g) : Infinity);
    return { elements: els, changes, evaluated, combinations: total, worstReturnLossDbBefore: db(before), worstReturnLossDbAfter: db(bestScore) };
  };

  /** Spread of the response when component values vary. `variations`: [{ index, key, rel (fraction) | abs (same unit
   *  as the field) }]. mode 'corners' (every combination of the two extremes, at most 12 variables) or 'montecarlo'
   *  (n draws, uniform or gaussian with sigma = tolerance / 3, clipped to the tolerance; seeded, so repeatable).
   *  Returns the frequencies, the runs (one list of metrics per run, the nominal first) and the envelope per
   *  frequency { f, rlMin, rlMax, magMin, magMax, vswrMax }. */
  const toleranceRun = (project, { variations, freqs, mode = 'montecarlo', n = 200, seed = 1, distribution = 'uniform' }) => {
    if (!variations.length) throw new Error('Give at least one variation.');
    if (!freqs.length) throw new Error('No frequency to compute on.');
    const half = (v) => {
      const el = project.elements[v.index];
      const own = el[v.key];
      const d = v.abs !== undefined ? v.abs : own * v.rel;
      if (!(d >= 0) || !Number.isFinite(d)) throw new Error('The tolerance must be a positive number (rel) or an absolute amount (abs).');
      return d;
    };
    const spans = variations.map(half);
    const draws = [];
    if (mode === 'corners') {
      if (variations.length > 12) throw new Error('corners: 12 variables at most (use montecarlo).');
      for (let m = 0; m < 2 ** variations.length; m += 1) draws.push(variations.map((_, k) => ((m >> k) & 1 ? 1 : -1)));
    } else if (mode === 'montecarlo') {
      if (!Number.isInteger(n) || n < 1 || n > 2000) throw new Error('n must be an integer from 1 to 2000.');
      const rnd = randomFrom(seed);
      const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
      for (let i = 0; i < n; i += 1) draws.push(variations.map(() => (distribution === 'gaussian' ? Math.max(-1, Math.min(1, gauss() / 3)) : 2 * rnd() - 1)));
    } else throw new Error('mode: corners or montecarlo.');
    const run = (unit) => {
      const els = project.elements.map((e) => ({ ...e }));
      variations.forEach((v, k) => { els[v.index][v.key] = project.elements[v.index][v.key] + unit[k] * spans[k]; });
      const proj = { ...project, elements: els };
      return freqs.map((f) => inputAt(proj, f));
    };
    const runs = [run(variations.map(() => 0)), ...draws.map(run)];
    const envelope = freqs.map((f, i) => {
      const e = { f, rlMin: Infinity, rlMax: -Infinity, magMin: Infinity, magMax: -Infinity, vswrMax: 0 };
      for (const r of runs) {
        const m = r[i];
        if (!m || !Number.isFinite(m.mag)) continue;
        e.rlMin = Math.min(e.rlMin, m.rl); e.rlMax = Math.max(e.rlMax, m.rl);
        e.magMin = Math.min(e.magMin, m.mag); e.magMax = Math.max(e.magMax, m.mag);
        if (m.vswr !== null && Number.isFinite(m.vswr)) e.vswrMax = Math.max(e.vswrMax, m.vswr);
      }
      return e;
    });
    return { freqs, runs, envelope, count: draws.length };
  };

