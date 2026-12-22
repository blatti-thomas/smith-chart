  /* ==========================================================================
   * Public surface
   * ======================================================================== */
  return {
    VERSION: '0.1.0',
    cx: { make: cx, ZERO, ONE, add, sub, mul, div, inv, scale, neg, conj, abs, arg, sqrt, polar, sind, cosd, isZero, isFinite: isFiniteCx },
    rf: {
      C0, NP_PER_DB,
      stFromZ, stFromY, stFromGamma, stZ, stY, stGamma, ST_SHORT, ST_OPEN,
      zToGamma, gammaToZ, gammaToY, invZ, metrics,
      componentForReactance, componentForSusceptance, seriesEquivalent, parallelEquivalent, rlcResonance,
      rCircle, xArc, gCircle, bArc, vswrCircle, gammaCircle, qArc, circlePoint,
      lineLengths, rereferenceLine,
    },
    eng: { parse: parseEng, format: formatEng, formatCx },
    net: { applyElement, branchOf, loadState, loadCovers, evaluate, solve, inputAt, frequencyList, sweep, groupDelay, trajectory, stepInfo, defaultElement, moveElement, replaceElement, rlcTopology, splitRLC, primaryKey, tuneToward, rlcPartsOf, partLocus, inputLocus, nearestDip, MAX_MARKS, MAX_DPS, dataPointAt, loadImpedance, syncDataPoints, activateDataPoint, addDataPoint, removeDataPoint, bandFrequencies, bandReport, optParams, optimize, MAX_OVERLAYS, OVERLAY_COLORS, traceMetrics, traceAt, compareMetrics, compareTrace, compareReference, overlayReport },
    match: { synthesize, assess, character, throughLine, stubLength },
    eseries: { values: (name) => E_SERIES[name], within: seriesWithin, snap: snapValue, detent, snapElements },
    amp: { figures: ampFigures, stabilityCircle, gainCircle, noiseCircle, noiseFigure, conjugateMatch, powerGains, deviceAt, table: ampTable },
    analysis: { traceStats, rowsInRange, optimizeDiscrete, toleranceRun },
    measure: { at: curveAt, between: measureCurve, nearestMin, unwrapDeg, cleanCursors },
    math: { parse: parseMath, evaluate: evalMath, clean: cleanMaths, MAX_MATHS, COLORS: MATH_COLORS },
    ops: { elementFields, describeElementFields, moveElementTo, reorderElements, duplicateElement, editCollection, overlayFields, decimate },
    io: { stringify, parse: parseJson, parseTouchstone, parseCiti, terminated, touchstoneToTable, parseImpedanceTable, readDataFile, toCir, toCkt, circlesCsv, normalizeProject, normalizePrefs, PANELS, PLOT_FORMATS, exportProject, importProject, encodeLink, decodeLink, checkProjectName, NAME_MAX, RECENT_MAX, crc32, zip },
  };
})();
