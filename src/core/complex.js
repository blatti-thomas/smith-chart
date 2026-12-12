/* ============================================================================
 * smith-core - numerical engine.
 *
 * Pure code: no access to the page, no I/O, no logging. tests.mjs extracts this
 * block verbatim and runs it in a bare VM context, so what is tested is exactly
 * what ships.
 *
 * Sections: complex · rf-math · network
 * Units: SI everywhere (Hz, ohm, siemens, henry, farad, metre). Angles are in
 * degrees at the API surface.
 * Convention: networks are built from the LOAD towards the SOURCE. Element 0
 * touches the load; the input impedance is seen after the last element.
 * ========================================================================== */
const SmithCore = (() => {
  // Messages go through the page's translator when there is one; the bare engine (tests) falls back to English.
  const t = typeof SmithI18n !== 'undefined' ? SmithI18n.t : (s, ...a) => s.replace(/\{(\d+)\}/g, (m, i) => a[i]);
  'use strict';

  /* ==========================================================================
   * § complex
   * ======================================================================== */

  const cx = (re = 0, im = 0) => ({ re, im });
  const ZERO = Object.freeze(cx(0, 0));
  const ONE = Object.freeze(cx(1, 0));

  const add = (a, b) => cx(a.re + b.re, a.im + b.im);
  const sub = (a, b) => cx(a.re - b.re, a.im - b.im);
  const mul = (a, b) => cx(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
  const scale = (a, k) => cx(a.re * k, a.im * k);
  const neg = (a) => cx(-a.re, -a.im);
  const conj = (a) => cx(a.re, -a.im);
  const abs = (a) => Math.hypot(a.re, a.im);
  const arg = (a) => Math.atan2(a.im, a.re);
  const isZero = (a) => a.re === 0 && a.im === 0;
  const isFiniteCx = (a) => Number.isFinite(a.re) && Number.isFinite(a.im);
  const hasNaN = (a) => Number.isNaN(a.re) || Number.isNaN(a.im);

  /** Complex division (Smith's algorithm, avoids intermediate overflow).
   *  Dividing by exactly zero yields NaN/Infinity parts: callers that can meet
   *  a zero divisor test for it first (see the homogeneous forms below). */
  const div = (a, b) => {
    if (Math.abs(b.re) >= Math.abs(b.im)) {
      const r = b.im / b.re;
      const d = b.re + b.im * r;
      return cx((a.re + a.im * r) / d, (a.im - a.re * r) / d);
    }
    const r = b.re / b.im;
    const d = b.re * r + b.im;
    return cx((a.re * r + a.im) / d, (a.im * r - a.re) / d);
  };
  const inv = (a) => div(ONE, a);

  /** Principal square root. */
  const sqrt = (a) => {
    const m = abs(a);
    if (m === 0) return cx(0, 0);
    const t = Math.sqrt((m + Math.abs(a.re)) / 2);
    if (a.re >= 0) return cx(t, a.im / (2 * t));
    return cx(Math.abs(a.im) / (2 * t), a.im >= 0 ? t : -t);
  };

  const DEG = Math.PI / 180;
  /** sin/cos of an angle in degrees, exact at multiples of 90° so that
   *  quarter-wave and half-wave lines hit their ideal values exactly. */
  const sind = (d) => {
    const r = ((d % 360) + 360) % 360;
    if (r === 0 || r === 180) return 0;
    if (r === 90) return 1;
    if (r === 270) return -1;
    return Math.sin(d * DEG);
  };
  const cosd = (d) => sind(d + 90);
  const polar = (mag, deg) => cx(mag * cosd(deg), mag * sind(deg));

