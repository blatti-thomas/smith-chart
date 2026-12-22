// tests.mjs — non-regression tests for the smith-core engine.
// Run with:  node tests.mjs        (Node >= 18, no dependency)
//
// The engine is NOT duplicated here: the <script id="smith-core"> block is read
// out of index.html and evaluated in a bare VM context (no page objects, no
// console). What is tested is exactly what ships.
//
// Independent paths. The engine propagates a homogeneous (V, I) pair. The
// reference implementations below deliberately work differently: plain complex
// impedances reduced in series/parallel, the closed-form tanh line equation,
// and explicit ABCD matrices cascaded from the input towards the load.
//
// Tolerances. Course and Smith V3.10 values: relative error 1e-3, measured on
// the complex modulus |actual - expected| / |expected|. Engine vs independent
// reference: 1e-9. Values that a screenshot shows rounded to n decimals and
// that are too coarse for 1e-3 are checked to half a unit of the last digit.

import { readFileSync } from 'node:fs';
import fs from 'node:fs';
import os from 'node:os';
import path, { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'index.html'), 'utf8');
const grab = (id) => {
  const found = new RegExp(`<script id="${id}">([\\s\\S]*?)<\\/script>`).exec(html);
  if (!found) {
    console.error(`Block <script id="${id}"> not found in index.html`);
    process.exit(2);
  }
  return found[1];
};
const coreSource = grab('smith-core');
const chartSource = grab('smith-chart');     // pure geometry, depends on smith-core only
const { SmithCore: Core, SmithChart: Chart } = vm.runInNewContext(
  `${coreSource}\n${chartSource}\n;({ SmithCore, SmithChart });`, {}, { filename: 'index.html' },
);
const { cx: K, rf, eng, net } = Core;

/* ------------------------------------------------------------------ harness */

let passed = 0;
const failures = [];
const group = (title) => console.log(`\n${title}`);
const test = (name, fn) => {
  try {
    fn();
    passed += 1;
    console.log(`  ok    ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
};

const TOL = 1e-3;      // course / screenshot values
const EXACT = 1e-9;    // engine vs independent reference

const isC = (x) => x !== null && typeof x === 'object' && 're' in x;
const show = (x) => (isC(x) ? `${x.re} ${x.im < 0 ? '-' : '+'} j${Math.abs(x.im)}` : String(x));
const relErr = (a, e) => {
  const d = isC(e) ? Math.hypot(a.re - e.re, a.im - e.im) : Math.abs(a - e);
  const m = isC(e) ? Math.hypot(e.re, e.im) : Math.abs(e);
  return m > 0 ? d / m : d;
};
const close = (actual, expected, tol = TOL, label = '') => {
  const err = relErr(actual, expected);
  if (!(err <= tol)) {
    throw new Error(`${label} expected ${show(expected)}, got ${show(actual)} (relative error ${err.toExponential(2)} > ${tol})`);
  }
};
/** Value shown rounded to `decimals` on a screenshot: half a unit of the last digit. */
const shown = (actual, displayed, decimals, label = '') => {
  const tol = 0.5 * 10 ** -decimals * (1 + 1e-9);
  if (!(Math.abs(actual - displayed) <= tol)) {
    throw new Error(`${label} displayed ${displayed}, got ${actual} (outside ±${tol})`);
  }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const same = (actual, expected, label = '') => {
  if (!Object.is(actual, expected) && actual !== expected) throw new Error(`${label} expected ${expected}, got ${actual}`);
};
/** No NaN anywhere in a read-out (null means "undefined on purpose"). */
const noNaN = (obj, path = 'metrics') => {
  if (typeof obj === 'number') ok(!Number.isNaN(obj), `NaN in ${path}`);
  else if (obj && typeof obj === 'object') for (const k of Object.keys(obj)) noNaN(obj[k], `${path}.${k}`);
};

/* ------------------------------------------------ independent reference math */

const c = (re, im = 0) => ({ re, im });
const cadd = (a, b) => c(a.re + b.re, a.im + b.im);
const csub = (a, b) => c(a.re - b.re, a.im - b.im);
const cmul = (a, b) => c(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
const cdiv = (a, b) => {
  const d = b.re * b.re + b.im * b.im;
  return c((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
};
const cinv = (a) => cdiv(c(1), a);
const cscale = (a, k) => c(a.re * k, a.im * k);
const w = (f) => 2 * Math.PI * f;
const zInd = (f, l, esr = 0) => c(esr, w(f) * l);
const zCap = (f, cap, esr = 0) => c(esr, -1 / (w(f) * cap));
const serZ = (z, ze) => cadd(z, ze);
const parZ = (z, ze) => cinv(cadd(cinv(z), cinv(ze)));

// ABCD matrices [A, B, C, D]
const mMul = (m, n) => [
  cadd(cmul(m[0], n[0]), cmul(m[1], n[2])), cadd(cmul(m[0], n[1]), cmul(m[1], n[3])),
  cadd(cmul(m[2], n[0]), cmul(m[3], n[2])), cadd(cmul(m[2], n[1]), cmul(m[3], n[3])),
];
const mSeries = (z) => [c(1), z, c(0), c(1)];
const mShunt = (z) => [c(1), c(0), cinv(z), c(1)];
const mZin = (m, zl) => cdiv(cadd(cmul(m[0], zl), m[1]), cadd(cmul(m[2], zl), m[3]));
/** Line matrix from cosh/sinh of gamma·l = a + jb (radians, nepers). */
const mLine = (zc, a, b) => {
  const ch = c(Math.cosh(a) * Math.cos(b), Math.sinh(a) * Math.sin(b));
  const sh = c(Math.sinh(a) * Math.cos(b), Math.cosh(a) * Math.sin(b));
  return [ch, cscale(sh, zc), cscale(sh, 1 / zc), ch];
};
/** tanh(a + jb) through exponentials. */
const ctanh = (a, b) => {
  const e = c(Math.exp(-2 * a) * Math.cos(2 * b), -Math.exp(-2 * a) * Math.sin(2 * b));
  return cdiv(csub(c(1), e), cadd(c(1), e));
};
/** Closed-form input impedance of a line. */
const lineZin = (zl, zc, a, b) => {
  const t = ctanh(a, b);
  return cscale(cdiv(cadd(zl, cscale(t, zc)), cadd(c(zc), cmul(zl, t))), zc);
};
const NEPER = Math.LN10 / 20;
const LIGHT = 299792458;

/* ------------------------------------------------------------------ builders */

const project = (z0, f0, load, elements = []) => ({
  z0, f0, elements,
  load: 'kind' in load ? load : { kind: 'z', z: load },
});
const R = (conn, value) => ({ kind: 'R', conn, value });
const L = (conn, value, loss) => ({ kind: 'L', conn, value, ...(loss ? { loss } : {}) });
const C = (conn, value, loss) => ({ kind: 'C', conn, value, ...(loss ? { loss } : {}) });
const TL = (zc, deg, fref, extra = {}) => ({ kind: 'TL', zc, deg, fref, ...extra });
const STUB = (term, zc, deg, fref, extra = {}) => ({ kind: 'STUB', term, zc, deg, fref, ...extra });
const zin = (p, f = p.f0) => net.inputAt(p, f).z;

// Small deterministic generator, so a failure can be reproduced.
const prng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const between = (rnd, lo, hi) => lo + (hi - lo) * rnd();
const logBetween = (rnd, lo, hi) => lo * (hi / lo) ** rnd();

/* ========================================================================== */
group('0. Engine extraction');

test('smith-core and smith-chart run in a bare context (no page, no console)', () => {
  ok(Core && typeof Core.VERSION === 'string', 'SmithCore not exposed');
  ok(Chart && typeof Chart.grid === 'function', 'SmithChart not exposed');
});
test('neither the engine nor the geometry references a page object', () => {
  for (const [name, source] of [['smith-core', coreSource], ['smith-chart', chartSource]]) {
    const hit = /\b(document|window|navigator|localStorage|console|fetch|alert)\b/.exec(source);
    ok(!hit, `forbidden identifier in ${name}: ${hit && hit[0]}`);
  }
});

/* ========================================================================== */
group('1. Complex numbers');

test('division, inverse, root', () => {
  close(K.div(c(1, 2), c(3, -4)), c(-0.2, 0.4), EXACT);
  close(K.inv(c(0, 2)), c(0, -0.5), EXACT);
  close(K.sqrt(c(-4, 0)), c(0, 2), EXACT);
  close(K.sqrt(c(3, 4)), c(2, 1), EXACT);
  close(K.sqrt(c(3, -4)), c(2, -1), EXACT);
});
test('sin/cos exact at multiples of 90°', () => {
  same(K.sind(180), 0); same(K.sind(360), 0); same(K.cosd(90), 0); same(K.cosd(270), 0);
  same(K.sind(90), 1); same(K.sind(-90), -1); same(K.cosd(180), -1); same(K.cosd(0), 1);
  close(K.sind(30), 0.5, EXACT);
});

/* ========================================================================== */
group('2. Course vectors (slides 6 to 17)');

test('V1  z = 0.6 + j0.8 ↔ Z = 30 + j40 Ω; z = 1 ↔ centre', () => {
  const m = net.solve(project(50, 1e9, c(30, 40)))[0];
  close(m.zn, c(0.6, 0.8));
  close(rf.gammaToZ(rf.zToGamma(c(0.6, 0.8), 1), 50), c(30, 40));
  close(m.gamma, c(0, 0.5), EXACT, 'Γ');
  const centre = rf.zToGamma(c(50, 0), 50);
  same(centre.re, 0); same(centre.im, 0);
});
test('V1  configurable Z0: 75 Ω at the centre of a 75 Ω chart', () => {
  const g = rf.zToGamma(c(75, 0), 75);
  same(g.re, 0); same(g.im, 0);
  close(rf.zToGamma(c(50, 0), 75), c(-0.2, 0), EXACT);
});
test('V1  the point lies on the circle r = 0.6 and the arc x = 0.8', () => {
  const g = rf.zToGamma(c(0.6, 0.8), 1);
  for (const circle of [rf.rCircle(0.6), rf.xArc(0.8)]) {
    close(Math.hypot(g.re - circle.cx, g.im - circle.cy), circle.rad, EXACT);
  }
});
test('V2  z = 0.6 + j1.4 → y = 0.259 − j0.603, symmetric about the centre', () => {
  const y = rf.invZ(c(0.6, 1.4));
  close(y, c(0.259, -0.603));
  close(y, cinv(c(0.6, 1.4)), EXACT);
  close(net.solve(project(50, 1e9, c(30, 70)))[0].yn, c(0.259, -0.603));
  close(rf.zToGamma(y, 1), K.neg(rf.zToGamma(c(0.6, 1.4), 1)), EXACT, 'symmetry');
});
test('V3  z = 1.2 − j1.4 → y = 0.353 + j0.412', () => {
  const y = rf.invZ(c(1.2, -1.4));
  close(y, c(0.353, 0.412));
  close(y, cinv(c(1.2, -1.4)), EXACT);
  close(rf.zToGamma(y, 1), K.neg(rf.zToGamma(c(1.2, -1.4), 1)), EXACT, 'symmetry');
});
test('V4  series C, Δx = −j1.1: 0.6 + j0.8 → 0.6 − j0.3 (circle r, downwards)', () => {
  const f = 1e9;
  const cap = rf.componentForReactance(-1.1 * 50, f);
  same(cap.kind, 'C');
  const p = project(50, f, c(30, 40), [C('series', cap.value)]);
  const [a, b] = net.solve(p);
  close(b.zn, c(0.6, -0.3));
  const info = net.stepInfo(p, 0);
  same(info.locus.type, 'r');
  close(info.locus.value, 0.6); close(info.locus.delta, -1.1);
  ok(b.gamma.im < a.gamma.im, 'a series C must move down on the chart');
});
test('V5  series L, Δx = +j1.8: 1.2 − j1.4 → 1.2 + j0.4 (circle r, upwards)', () => {
  const f = 1e9;
  const ind = rf.componentForReactance(1.8 * 50, f);
  same(ind.kind, 'L');
  const p = project(50, f, c(60, -70), [L('series', ind.value)]);
  const [a, b] = net.solve(p);
  close(b.zn, c(1.2, 0.4));
  const info = net.stepInfo(p, 0);
  same(info.locus.type, 'r');
  close(info.locus.value, 1.2); close(info.locus.delta, 1.8);
  ok(b.gamma.im > a.gamma.im, 'a series L must move up on the chart');
});
test('V6  shunt C, Δb = +j1.4: y = 1.2 − j0.4 → 1.2 + j1.0 (circle g)', () => {
  const f = 1e9;
  const cap = rf.componentForSusceptance(1.4 / 50, f);
  same(cap.kind, 'C');
  const p = project(50, f, cscale(cinv(c(1.2, -0.4)), 50), [C('shunt', cap.value)]);
  const [a, b] = net.solve(p);
  close(a.yn, c(1.2, -0.4)); close(b.yn, c(1.2, 1.0));
  const info = net.stepInfo(p, 0);
  same(info.locus.type, 'g');
  close(info.locus.value, 1.2); close(info.locus.delta, 1.4);
});
test('V6b shunt L, Δb = −j1.4: y = 1.2 + j1.0 → 1.2 − j0.4 (slide 14)', () => {
  const f = 1e9;
  const ind = rf.componentForSusceptance(-1.4 / 50, f);
  same(ind.kind, 'L');
  const p = project(50, f, cscale(cinv(c(1.2, 1.0)), 50), [L('shunt', ind.value)]);
  close(net.solve(p)[1].yn, c(1.2, -0.4));
  close(net.stepInfo(p, 0).locus.delta, -1.4);
});
test('V7  series RLC 30 Ω / 5.5 nH / 6.11 pF: Q = 1, resonance ≈ 868 MHz', () => {
  const res = rf.rlcResonance({ r: 30, l: 5.5e-9, c: 6.11e-12, topology: 'series' });
  close(res.q, 1); close(res.f0, 868e6);
  close(res.f0, 1 / (2 * Math.PI * Math.sqrt(5.5e-9 * 6.11e-12)), EXACT);
  const load = { kind: 'rlc', topology: 'series', r: 30, l: 5.5e-9, c: 6.11e-12 };
  const m = net.solve(project(50, res.f0, load))[0];
  close(m.zn.re, 0.6);
  ok(Math.abs(m.z.im) < 1e-6, `non-zero reactance at resonance: ${m.z.im}`);
  close(w(res.f0) * 5.5e-9 / 50, 0.6);                              // z_L = +j0.6
  close(net.solve(project(50, res.f0, { ...load, c: null }))[0].q, 1);   // Q of the R + L node
});

const F869 = 869e6;
const ladder = [C('shunt', 22e-12), L('series', 15e-9), C('shunt', 3.9e-12), C('series', 6.8e-12)];
/** Slide 16/17 ladder, reduced by hand from the load towards the input. */
const ladderReduction = (zLoad) => {
  const pts = [zLoad];
  pts.push(parZ(pts[0], zCap(F869, 22e-12)));
  pts.push(serZ(pts[1], zInd(F869, 15e-9)));
  pts.push(parZ(pts[2], zCap(F869, 3.9e-12)));
  pts.push(serZ(pts[3], zCap(F869, 6.8e-12)));
  return pts;
};
/** Same ladder as an ABCD cascade from the input towards the load. */
const ladderAbcd = (zLoad) => {
  let m = mSeries(zCap(F869, 6.8e-12));
  m = mMul(m, mShunt(zCap(F869, 3.9e-12)));
  m = mMul(m, mSeries(zInd(F869, 15e-9)));
  m = mMul(m, mShunt(zCap(F869, 22e-12)));
  return mZin(m, zLoad);
};

test('V8  slide 16 at 869 MHz (load 92 nH + 2 Ω): Zin ≈ 0.0018 − j157.19 Ω', () => {
  const load = { kind: 'rlc', topology: 'series', r: 2, l: 92e-9, c: null };
  const z = zin(project(50, F869, load, ladder));
  const zLoad = zInd(F869, 92e-9, 2);
  close(z, c(0.0018, -157.19), TOL, 'reference given');
  close(z, ladderReduction(zLoad)[4], EXACT, 'series/parallel reduction');
  close(z, ladderAbcd(zLoad), EXACT, 'ABCD cascade');
  // same circuit, with the 92 nH as the first element of the network instead of part of the load
  close(zin(project(50, F869, c(2, 0), [L('series', 92e-9), ...ladder])), z, EXACT, 'load 2 Ω + series L');
});
test('V9  slide 17 (Smith V3.10, load 2 + j10 Ω): the 5 points and their Q', () => {
  const nodes = net.solve(project(50, F869, c(2, 10), ladder));
  const displayed = [
    [c(2.000, 10.000), 5.000], [c(20.365, -25.382), 1.246], [c(20.365, 56.519), 2.775],
    [c(88.740, -88.611), 0.999], [c(88.740, -115.544), 1.302],
  ];
  const reference = ladderReduction(c(2, 10));
  displayed.forEach(([z, q], k) => {
    close(nodes[k].z, z, TOL, `point ${k + 1}`);
    close(nodes[k].q, q, TOL, `Q of point ${k + 1}`);
    close(nodes[k].z, reference[k], EXACT, `point ${k + 1} (reduction)`);
  });
  close(nodes[4].z, ladderAbcd(c(2, 10)), EXACT, 'ABCD cascade');
});
test('V9  slide 17, Cursor panel for Z = 33.22 − j42.08 Ω', () => {
  const m = rf.metrics(rf.stFromZ(c(33.22, -42.08)), 50, F869);
  close(m.mag, 0.486, TOL, '|Γ|');
  close(m.ang, -84.920, TOL, 'arg Γ');
  close(m.rl, 6.27, TOL, 'return loss');
  close(m.vswr, 2.89, TOL, 'VSWR');
  shown(m.q, 1.27, 2, 'Q');
  close(m.y, c(11.56e-3, 14.64e-3), TOL, 'Y');
});
test('|Γ| in dB: VSWR = 2 is |Γ| = 1/3, i.e. −9.54 dB, the opposite of the return loss', () => {
  const m = rf.metrics(rf.stFromZ(c(100, 0)), 50, F869);
  close(m.vswr, 2, EXACT, 'VSWR');
  close(m.mag, 1 / 3, EXACT, '|Γ|');
  close(20 * Math.log10(m.mag), -9.5424, 1e-4, '|Γ| (dB)');
  close(20 * Math.log10(m.mag), -m.rl, EXACT, '|Γ| (dB) = −RL');
});
test('V10 Dellsperger ex. 1: 10 + j7 Ω at 150 MHz, series C 39.2 pF then shunt L 26.6 nH', () => {
  const nodes = net.solve(project(50, 150e6, c(10, 7), [C('series', 39.2e-12), L('shunt', 26.6e-9)]));
  close(nodes[1].z, c(10.000, -20.067));
  close(nodes[2].z, c(50.269, -0.078));
  close(nodes[1].q, 2.007);
});
test('Plausibility (3 %): Dellsperger ex. 4, 9 and 10 (rounded schematic values)', () => {
  const ex4 = net.solve(project(50, 500e6, c(100, -50), [C('shunt', 1.9e-12), L('series', 19.4e-9)]));
  close(ex4[1].z, c(49.914, -61.220), 0.03); close(ex4[2].z, c(49.914, -0.273), 0.03);
  const f = 430e6;
  const line = TL(50, 0.208 * 360, f);
  const ex9 = net.solve(project(50, f, c(30, -40), [line, STUB('open', 50, 0.138 * 360, f)]));
  close(ex9[1].z, c(21.398, 24.666), 0.03); close(ex9[2].z, c(49.831, 0), 0.03);
  const ex10 = net.solve(project(50, f, c(30, -40), [line, STUB('short', 50, 0.388 * 360, f)]));
  close(ex10[2].z, c(49.831, 0.029), 0.03);
});

/* ========================================================================== */
group('3. Independent path: (V, I) engine against series/parallel reduction');

test('300 random R/L/C ladder networks', () => {
  const rnd = prng(12345);
  for (let n = 0; n < 300; n += 1) {
    const f = logBetween(rnd, 10e6, 3e9);
    const zl = c(between(rnd, 5, 500), between(rnd, -300, 300));
    const elements = [];
    let ref = zl;
    const count = 1 + Math.floor(rnd() * 6);
    for (let k = 0; k < count; k += 1) {
      const conn = rnd() < 0.5 ? 'series' : 'shunt';
      const pick = rnd();
      let ze;
      if (pick < 0.2) { const v = logBetween(rnd, 5, 500); elements.push(R(conn, v)); ze = c(v); }
      else if (pick < 0.6) { const v = logBetween(rnd, 0.5e-9, 100e-9); elements.push(L(conn, v)); ze = zInd(f, v); }
      else { const v = logBetween(rnd, 0.5e-12, 100e-12); elements.push(C(conn, v)); ze = zCap(f, v); }
      ref = conn === 'series' ? serZ(ref, ze) : parZ(ref, ze);
    }
    close(zin(project(50, f, zl, elements), f), ref, EXACT, `network #${n}`);
  }
});
test('finite-Q components: given ESR, or Q at a frequency', () => {
  const f = 400e6;
  const fq = 100e6;
  const zl = c(25, -15);
  const lv = 22e-9;
  const cv = 8.2e-12;
  const esrL = w(fq) * lv / 40;
  const esrC = 1 / (w(fq) * cv * 200);
  const elements = [
    L('series', lv, { mode: 'q', q: 40, f: fq }),
    C('shunt', cv, { mode: 'q', q: 200, f: fq }),
    L('shunt', lv, { mode: 'esr', esr: 0.7 }),
    C('series', cv, { mode: 'esr', esr: 0.3 }),
  ];
  let ref = serZ(zl, zInd(f, lv, esrL));
  ref = parZ(ref, zCap(f, cv, esrC));
  ref = parZ(ref, zInd(f, lv, 0.7));
  ref = serZ(ref, zCap(f, cv, 0.3));
  close(zin(project(50, f, zl, elements)), ref, EXACT);
  // a lossy component does not stay on the circle r
  same(net.stepInfo(project(50, f, zl, elements), 0).locus, null);
});
test('compound R-L-C elements, in series and in parallel', () => {
  const f = 500e6;
  const zl = c(40, 30);
  const zs = cadd(c(33), cadd(zInd(f, 22e-9), zCap(f, 18e-12)));                       // series R-L-C
  const zp = cinv(cadd(cinv(c(330)), cadd(cinv(zInd(f, 12e-9)), cinv(zCap(f, 4.7e-12)))));  // parallel R-L-C
  const elements = [
    { kind: 'RLC', conn: 'shunt', topology: 'series', r: 33, l: 22e-9, c: 18e-12 },
    { kind: 'RLC', conn: 'series', topology: 'parallel', r: 330, l: 12e-9, c: 4.7e-12 },
    { kind: 'RLC', conn: 'series', topology: 'series', r: null, l: 22e-9, c: 18e-12 },
    { kind: 'RLC', conn: 'shunt', topology: 'parallel', r: 330, l: null, c: 4.7e-12 },
  ];
  let ref = parZ(zl, zs);
  ref = serZ(ref, zp);
  ref = serZ(ref, cadd(zInd(f, 22e-9), zCap(f, 18e-12)));
  ref = parZ(ref, parZ(c(330), zCap(f, 4.7e-12)));
  close(zin(project(50, f, zl, elements)), ref, EXACT);
});
test('ideal transformer: Zin = n²·Z', () => {
  close(zin(project(50, 1e8, c(12.5, 5), [{ kind: 'XFMR', n: 2 }])), c(50, 20), EXACT);
  close(zin(project(50, 1e8, c(200, -80), [{ kind: 'XFMR', n: 0.5 }])), c(50, -20), EXACT);
});

/* ========================================================================== */
group('4. Transmission lines');

test('λ/2 line = identity, whatever Zc', () => {
  for (const zc of [20, 50, 93]) close(zin(project(50, 1e9, c(30, -40), [TL(zc, 180, 1e9)])), c(30, -40), 1e-12);
});
test('λ/4 line = inverter: Zin = Zc²/Z', () => {
  close(zin(project(50, 1e9, c(100, 0), [TL(70.7107, 90, 1e9)])), c(50, 0), 1e-6);
  close(zin(project(50, 1e9, c(30, -40), [TL(75, 90, 1e9)])), cdiv(c(75 * 75), c(30, -40)), EXACT);
});
test('lossless line with Zc = Z0: |Γ| preserved, Γ rotates by −2θ', () => {
  const p = project(50, 1e9, c(30, -40), [TL(50, 37, 1e9)]);
  const [a, b] = net.solve(p);
  close(b.mag, a.mag, EXACT);
  close(b.gamma, cmul(a.gamma, c(Math.cos(-74 * Math.PI / 180), Math.sin(-74 * Math.PI / 180))), EXACT);
  const info = net.stepInfo(p, 0);
  same(info.locus.type, 'gamma');
});
test('200 random lines (with and without loss): closed-form tanh and ABCD matrix', () => {
  const rnd = prng(777);
  for (let n = 0; n < 200; n += 1) {
    const fref = logBetween(rnd, 50e6, 5e9);
    const f = fref * between(rnd, 0.4, 2.5);
    const zc = between(rnd, 20, 120);
    const deg = between(rnd, 1, 700);
    const er = between(rnd, 1, 10);
    const alpha = n % 3 === 0 ? 0 : between(rnd, 0.1, 30);
    const alphaLaw = rnd() < 0.5 ? 'sqrt' : 'const';
    const zl = c(between(rnd, 5, 300), between(rnd, -200, 200));
    const phys = (deg / 360) * LIGHT / fref / Math.sqrt(er);
    const a = alpha * phys * NEPER * (alphaLaw === 'sqrt' ? Math.sqrt(f / fref) : 1);
    const b = deg * (f / fref) * Math.PI / 180;
    const z = zin(project(50, fref, zl, [TL(zc, deg, fref, { er, alpha, alphaLaw })]), f);
    close(z, lineZin(zl, zc, a, b), 1e-8, `line #${n} (tanh)`);
    close(z, mZin(mLine(zc, a, b), zl), 1e-8, `line #${n} (ABCD)`);
  }
});
test('shorted lossy line: return loss = 2 × attenuation (ex. 15: 2 dB/m, 2 λ, 500 MHz)', () => {
  const f = 500e6;
  const line = TL(50, 720, f, { alpha: 2 });
  const lengths = rf.lineLengths(line);
  close(lengths.phys, 2 * LIGHT / f, EXACT);
  const oneWay = 2 * lengths.phys;                                   // dB
  close(net.inputAt(project(50, f, c(0, 0), [line])).rl, 2 * oneWay, EXACT);
  // sqrt(f) law: loss doubled at 4·f; constant law: unchanged
  close(net.inputAt(project(50, f, c(0, 0), [line]), 4 * f).rl, 4 * oneWay, EXACT);
  close(net.inputAt(project(50, f, c(0, 0), [{ ...line, alphaLaw: 'const' }]), 4 * f).rl, 2 * oneWay, EXACT);
});
test('very lossy line: Zin → Zc, without numerical overflow', () => {
  const m = net.inputAt(project(50, 1e9, c(3, 400), [TL(75, 3600, 1e9, { alpha: 5000 })]));
  noNaN(m);
  close(m.z, c(75, 0), 1e-9);
});
test('the physical length is fixed: 90° at f_ref = 180° at 2·f_ref', () => {
  const p = project(50, 1e9, c(30, -40), [TL(75, 90, 1e9)]);
  close(zin(p, 2e9), c(30, -40), 1e-12);
});
test('lengths: λ, electrical, physical, velocity factor', () => {
  const air = rf.lineLengths(TL(50, 0.208 * 360, 430e6));
  close(air.lambda, 0.208, EXACT);
  close(air.elec, 0.1451, TOL, 'electrical length shown by Smith (145.1 mm)');
  close(air.phys, air.elec, EXACT);
  const fr4 = rf.lineLengths(TL(50, 90, 1e9, { er: 4 }));
  close(fr4.phys, LIGHT / 1e9 / 4 / 2, EXACT);
  close(fr4.vf, 0.5, EXACT);
  close(fr4.delay, 0.25e-9, EXACT);
});
test('changing the reference frequency describes the same line', () => {
  const zl = c(18, 33);
  for (const alphaLaw of ['sqrt', 'const']) {
    const line = TL(62, 131, 700e6, { er: 3.2, alpha: 4, alphaLaw });
    const moved = rf.rereferenceLine(line, 1.9e9);
    close(rf.lineLengths(moved).phys, rf.lineLengths(line).phys, EXACT);
    for (const f of [300e6, 700e6, 1.9e9, 2.4e9]) {
      close(zin(project(50, 1e9, zl, [moved]), f), zin(project(50, 1e9, zl, [line]), f), EXACT, `${alphaLaw} at ${f} Hz`);
    }
  }
});

/* ========================================================================== */
group('5. Stubs');

test('shorted λ/4 stub = open circuit (no effect on the node)', () => {
  const h = net.branchOf(STUB('short', 50, 90, 1e9), 1e9);
  ok(K.isZero(h.d), 'the branch should be exactly an open circuit');
  close(zin(project(50, 1e9, c(30, -40), [STUB('short', 50, 90, 1e9)])), c(30, -40), 1e-12);
});
test('open λ/4 stub = short circuit', () => {
  const m = net.inputAt(project(50, 1e9, c(30, -40), [STUB('open', 50, 90, 1e9)]));
  same(m.z.re, 0); same(m.z.im, 0);
  close(m.gamma, c(-1, 0), EXACT);
});
test('λ/8 stub: open = −jZc, shorted = +jZc', () => {
  const z = (term) => { const h = net.branchOf(STUB(term, 75, 45, 1e9), 1e9); return K.div(h.n, h.d); };
  close(z('open'), c(0, -75), EXACT);
  close(z('short'), c(0, 75), EXACT);
});
test('lossless stubs: Y = j·tan(βl)/Zc (open), −j·cot(βl)/Zc (shorted)', () => {
  const rnd = prng(99);
  for (let n = 0; n < 100; n += 1) {
    const zc = between(rnd, 20, 120);
    const deg = between(rnd, 2, 178);
    const zl = c(between(rnd, 5, 300), between(rnd, -200, 200));
    const t = Math.tan(deg * Math.PI / 180);
    close(zin(project(50, 1e9, zl, [STUB('open', zc, deg, 1e9)])), cinv(cadd(cinv(zl), c(0, t / zc))), EXACT);
    close(zin(project(50, 1e9, zl, [STUB('short', zc, deg, 1e9)])), cinv(cadd(cinv(zl), c(0, -1 / (t * zc)))), EXACT);
    same(net.stepInfo(project(50, 1e9, zl, [STUB('open', zc, deg, 1e9)]), 0).locus.type, 'g');
  }
});
test('lossy stubs: Zc·coth(γl) and Zc·tanh(γl)', () => {
  const stub = (term) => STUB(term, 60, 70, 1e9, { er: 2.2, alpha: 12 });
  const phys = rf.lineLengths(stub('open')).phys;
  const t = ctanh(12 * phys * NEPER, 70 * Math.PI / 180);
  const zl = c(80, 25);
  close(zin(project(50, 1e9, zl, [stub('short')])), parZ(zl, cscale(t, 60)), EXACT);
  close(zin(project(50, 1e9, zl, [stub('open')])), parZ(zl, cscale(cinv(t), 60)), EXACT);
});
test('zero-length stub: open has no effect, shorted = short circuit', () => {
  close(zin(project(50, 1e9, c(30, -40), [STUB('open', 50, 0, 1e9)])), c(30, -40), 1e-12);
  const m = net.inputAt(project(50, 1e9, c(30, -40), [STUB('short', 50, 0, 1e9)]));
  same(m.z.re, 0); same(m.z.im, 0);
});

/* ========================================================================== */
group('6. Chart geometry');

const angles = [20, 75, 130, 200, 260, 325];
test('circles r = const and arcs x = const', () => {
  for (const r of [0, 0.2, 0.6, 1, 5]) {
    for (const a of angles) close(rf.gammaToZ(rf.circlePoint(rf.rCircle(r), a), 1).re, r, 1e-9, `r = ${r}`);
  }
  for (const x of [-5, -1, -0.3, 0.3, 0.8, 2]) {
    for (const a of angles) close(rf.gammaToZ(rf.circlePoint(rf.xArc(x), a), 1).im, x, 1e-9, `x = ${x}`);
  }
});
test('slide 4: the circle r crosses the real axis at (r − 1)/(r + 1) and at 1', () => {
  for (const r of [0.2, 0.5, 1, 2]) {
    const circle = rf.rCircle(r);
    close(circle.cx - circle.rad, (r - 1) / (r + 1), EXACT);
    close(circle.cx + circle.rad, 1, EXACT);
    close(circle.rad, 1 / (r + 1), EXACT);
  }
  const arc = rf.xArc(0.5);
  same(arc.cx, 1); close(arc.cy, 2, EXACT); close(arc.rad, 2, EXACT);
});
test('circles g = const and arcs b = const; Y chart = Z chart rotated by 180°', () => {
  for (const g of [0, 0.35, 1.2, 4]) {
    for (const a of angles) close(rf.gammaToY(rf.circlePoint(rf.gCircle(g), a), 1).re, g, 1e-9, `g = ${g}`);
    close(rf.gCircle(g).cx, -rf.rCircle(g).cx, EXACT);
  }
  for (const b of [-3, -0.6, 0.412, 1.4]) {
    for (const a of angles) close(rf.gammaToY(rf.circlePoint(rf.bArc(b), a), 1).im, b, 1e-9, `b = ${b}`);
    close(rf.bArc(b).cx, -rf.xArc(b).cx, EXACT); close(rf.bArc(b).cy, -rf.xArc(b).cy, EXACT);
  }
});
test('constant-Q loci: |x|/r = Q, pass through Γ = ±1 (slide 9)', () => {
  for (const q of [0.5, 1, 3]) {
    for (const upper of [true, false]) {
      const arc = rf.qArc(q, upper);
      close(Math.hypot(1 - arc.cx, 0 - arc.cy), arc.rad, EXACT);
      close(Math.hypot(-1 - arc.cx, 0 - arc.cy), arc.rad, EXACT);
      let inside = 0;
      for (let a = 0; a < 360; a += 7) {
        const g = rf.circlePoint(arc, a);
        if (Math.hypot(g.re, g.im) >= 0.999) continue;
        inside += 1;
        const z = rf.gammaToZ(g, 1);
        close(Math.abs(z.im) / z.re, q, 1e-9, `Q = ${q}`);
        ok(upper ? z.im > 0 : z.im < 0, 'wrong half-plane');
      }
      ok(inside > 5, 'no point of the locus inside the disc');
    }
  }
  // the series RLC points of slide 9 (r = 0.6, x = ±0.6) lie on the Q = 1 locus
  for (const x of [0.6, -0.6]) {
    const arc = rf.qArc(1, x > 0);
    const g = rf.zToGamma(c(0.6, x), 1);
    close(Math.hypot(g.re - arc.cx, g.im - arc.cy), arc.rad, EXACT);
  }
});
test('VSWR circles', () => {
  for (const s of [1.2, 2, 2.89, 10]) {
    for (const a of angles) close(rf.metrics(rf.stFromGamma(rf.circlePoint(rf.vswrCircle(s), a), 50), 50).vswr, s, 1e-9);
  }
});

/* ========================================================================== */
group('7. Trajectories and sweep');

test('element trajectory: endpoints, circle followed, maximum step', () => {
  const p = project(50, F869, c(2, 10), ladder);
  const nodes = net.solve(p);
  ladder.forEach((el, k) => {
    const path = net.trajectory(p, k);
    close(path[0].gamma, nodes[k].gamma, EXACT, `start of element ${k}`);
    close(path[path.length - 1].gamma, nodes[k + 1].gamma, EXACT, `end of element ${k}`);
    let longest = 0;
    for (let i = 1; i < path.length; i += 1) {
      ok(path[i].t > path[i - 1].t, 'non-increasing parameter');
      longest = Math.max(longest, Math.hypot(path[i].gamma.re - path[i - 1].gamma.re, path[i].gamma.im - path[i - 1].gamma.im));
      const value = el.conn === 'series' ? rf.gammaToZ(path[i].gamma, 1).re : rf.gammaToY(path[i].gamma, 1).re;
      const expected = el.conn === 'series' ? nodes[k].zn.re : nodes[k].yn.re;
      close(value, expected, 1e-7, `element ${k} off its circle`);
    }
    ok(longest <= 0.0201, `step of ${longest} > 0.02`);
  });
});
test('trajectory of a one-wavelength line: two full turns', () => {
  const p = project(50, 1e9, c(100, 0), [TL(50, 360, 1e9)]);
  const path = net.trajectory(p, 0);
  let length = 0;
  for (let i = 1; i < path.length; i += 1) {
    length += Math.hypot(path[i].gamma.re - path[i - 1].gamma.re, path[i].gamma.im - path[i - 1].gamma.im);
    close(Math.hypot(path[i].gamma.re, path[i].gamma.im), 1 / 3, 1e-9);
  }
  close(length, 2 * (2 * Math.PI / 3), 1e-3);
});
test('linear and logarithmic frequency lists', () => {
  const lin = net.frequencyList({ start: 300e6, stop: 800e6, points: 6 });
  same(lin.length, 6); same(lin[0], 300e6); same(lin[5], 800e6); close(lin[1], 400e6, EXACT);
  const log = net.frequencyList({ start: 1e6, stop: 1e9, points: 4, scale: 'log' });
  close(log[1], 1e7, EXACT); close(log[2], 1e8, EXACT); same(log[3], 1e9);
  same(net.frequencyList({ start: 5, stop: 5, points: 10 }).length, 1);
});
test('sweep: same values as the point-by-point computation', () => {
  const p = project(50, F869, { kind: 'rlc', topology: 'series', r: 2, l: 92e-9, c: null }, ladder);
  const spec = { start: 700e6, stop: 1000e6, points: 31 };
  const trace = net.sweep(p, spec);
  same(trace.length, 31);
  net.frequencyList(spec).forEach((f, k) => {
    same(trace[k].f, f);
    close(trace[k].gamma, net.inputAt(p, f).gamma, EXACT);
  });
  close(net.sweep(p, spec, 2)[7].z, net.solve(p, trace[7].f)[2].z, EXACT, 'intermediate node');
});
test('slide 15: increasing f makes z(f) and y(f) rotate clockwise', () => {
  const clockwise = (trace, centre) => {
    for (let k = 1; k < trace.length; k += 1) {
      const a = csub(trace[k - 1].gamma, centre);
      const b = csub(trace[k].gamma, centre);
      ok(a.re * b.im - a.im * b.re < 0, `counter-clockwise rotation at point ${k}`);
    }
  };
  const spec = { start: 200e6, stop: 3e9, points: 40 };
  // z = 0.5 + j·f(ω): series R-L-C, on the circle r = 0.5
  const zTrace = net.sweep(project(50, 1e9, { kind: 'rlc', topology: 'series', r: 25, l: 8e-9, c: 3e-12 }), spec);
  zTrace.forEach((m) => close(m.zn.re, 0.5, 1e-9));
  clockwise(zTrace, c(rf.rCircle(0.5).cx, 0));
  // y = 0.6 + j·g(ω): parallel R-L-C, on the circle g = 0.6
  const yTrace = net.sweep(project(50, 1e9, { kind: 'rlc', topology: 'parallel', r: 50 / 0.6, l: 8e-9, c: 3e-12 }), spec);
  yTrace.forEach((m) => close(m.yn.re, 0.6, 1e-9));
  clockwise(yTrace, c(rf.gCircle(0.6).cx, 0));
});

/* ========================================================================== */
group('8. Edge cases');

const OPEN = c(Infinity, 0);
const zero = (z) => z.re === 0 && z.im === 0;
const infinite = (z) => !Number.isFinite(z.re);

test('open circuit and short circuit as load', () => {
  const open = net.solve(project(50, 1e9, OPEN))[0];
  noNaN(open);
  ok(infinite(open.z) && zero(open.y), 'open circuit wrongly represented');
  close(open.gamma, c(1, 0), EXACT); same(open.vswr, Infinity); same(open.q, null); same(open.active, false);
  const short = net.solve(project(50, 1e9, c(0, 0)))[0];
  noNaN(short);
  ok(zero(short.z) && infinite(short.y), 'short circuit wrongly represented');
  close(short.gamma, c(-1, 0), EXACT); same(short.vswr, Infinity); same(short.rl, 0);
});
test('1/z without NaN: 1/0 = ∞ and 1/∞ = 0', () => {
  ok(infinite(rf.invZ(c(0, 0))), '1/0');
  ok(zero(rf.invZ(OPEN)), '1/∞');
  ok(infinite(rf.gammaToZ(c(1, 0), 50)) && zero(rf.gammaToZ(c(-1, 0), 50)), 'Γ = ±1');
});
test('elements on an open circuit or a short circuit', () => {
  const f = 1e9;
  const x50 = 50 / w(f);                       // inductance of +j50 Ω
  const b50 = 1 / (50 * w(f));                 // capacitance of −j50 Ω
  ok(infinite(zin(project(50, f, OPEN, [L('series', x50)]))), 'open + series L');
  close(zin(project(50, f, OPEN, [C('shunt', b50)])), c(0, -50), EXACT);
  ok(zero(zin(project(50, f, c(0, 0), [C('shunt', b50)]))), 'short circuit + shunt C');
  close(zin(project(50, f, c(0, 0), [L('series', x50)])), c(0, 50), EXACT);
  close(zin(project(50, f, OPEN, [TL(50, 90, f)])), c(0, 0), EXACT, 'open seen through λ/4');
  ok(infinite(zin(project(50, f, c(0, 0), [TL(50, 90, f)]))), 'short circuit seen through λ/4');
  net.solve(project(50, f, OPEN, [L('series', x50), C('shunt', b50), TL(75, 33, f)])).forEach((m) => noNaN(m));
});
test('zero frequency', () => {
  const zl = c(30, 0);
  const at0 = (el) => net.inputAt(project(50, 1e9, zl, [el]), 0);
  close(at0(L('series', 10e-9)).z, zl, EXACT);
  ok(infinite(at0(C('series', 10e-12)).z), 'series C at DC = open circuit');
  ok(zero(at0(L('shunt', 10e-9)).z), 'shunt L at DC = short circuit');
  close(at0(C('shunt', 10e-12)).z, zl, EXACT);
  close(at0(TL(75, 90, 1e9, { alpha: 3 })).z, zl, EXACT);
  close(at0(STUB('open', 75, 90, 1e9)).z, zl, EXACT);
  ok(zero(at0(STUB('short', 75, 90, 1e9)).z), 'shorted stub at DC');
  for (const el of [L('series', 1e-9), C('series', 1e-12), L('shunt', 1e-9), C('shunt', 1e-12), TL(75, 90, 1e9)]) noNaN(at0(el));
  noNaN(net.inputAt(project(50, 1e9, { kind: 'rlc', topology: 'series', r: 10, l: 1e-9, c: 1e-12 }), 0));
});
test('zero or infinite values', () => {
  const zl = c(30, -40);
  const z = (el) => zin(project(50, 1e9, zl, [el]));
  close(z(L('series', 0)), zl, EXACT); close(z(C('shunt', 0)), zl, EXACT);
  close(z(R('series', 0)), zl, EXACT); close(z(R('shunt', Infinity)), zl, EXACT);
  ok(infinite(z(C('series', 0))), 'zero series C'); ok(infinite(z(R('series', Infinity))), 'infinite series R');
  ok(infinite(z(L('series', Infinity))), 'infinite series L');
  ok(zero(z(L('shunt', 0))), 'zero shunt L'); ok(zero(z(R('shunt', 0))), 'zero shunt R');
  close(z(C('series', Infinity)), zl, EXACT);
  for (const el of [L('series', 0), C('series', 0), L('shunt', 0), C('shunt', 0), R('shunt', 0), R('series', Infinity)]) {
    noNaN(net.inputAt(project(50, 1e9, zl, [el])));
  }
  noNaN(net.inputAt(project(50, 1e9, zl, [C('series', 0, { mode: 'q', q: 100, f: 1e9 })])));
});
test('|Γ| = 1: purely reactive load', () => {
  const p = project(50, 1e9, c(0, 50), [L('series', 3e-9), C('shunt', 2e-12), TL(50, 77, 1e9), C('series', 5e-12)]);
  for (const m of net.solve(p)) {
    noNaN(m);
    same(m.mag, 1); same(m.vswr, Infinity); same(m.ml, Infinity); same(m.rl, 0); same(m.active, false);
  }
  same(net.solve(p)[0].q, Infinity);
});
test('r < 0: point outside the disc, flagged active', () => {
  const m = net.solve(project(50, 1e9, c(-25, 10)))[0];
  noNaN(m);
  ok(m.mag > 1 && m.active, 'not flagged active');
  same(m.vswr, null); same(m.ml, null);
  ok(m.rl < 0, 'return loss should be negative');
  close(m.zn, c(-0.5, 0.2), EXACT);
});
test('Z = −Z0: infinite Γ, without NaN', () => {
  const m = net.solve(project(50, 1e9, c(-50, 0)))[0];
  noNaN(m);
  same(m.mag, Infinity); same(m.vswr, null); same(m.active, true); same(m.ang, null);
});
test('tabulated load: exact at the points, interpolated on Γ, frozen outside the range', () => {
  const load = { kind: 'table', points: [
    { f: 140e6, z: c(100.8, 24.2) }, { f: 145e6, z: c(106.9, 41.7) }, { f: 150e6, z: c(121.2, 60) },
  ] };
  const p = project(50, 145e6, load);
  load.points.forEach((pt) => close(net.solve(p, pt.f)[0].z, pt.z, EXACT));
  const mid = cscale(cadd(rf.zToGamma(c(100.8, 24.2), 50), rf.zToGamma(c(106.9, 41.7), 50)), 0.5);
  close(net.solve(p, 142.5e6)[0].gamma, mid, EXACT);
  close(net.solve(p, 100e6)[0].z, c(100.8, 24.2), EXACT);
  close(net.solve(p, 900e6)[0].z, c(121.2, 60), EXACT);
  same(net.loadCovers(load, 142e6), true); same(net.loadCovers(load, 151e6), false);
  noNaN(net.solve(project(50, 1e9, { kind: 'table', points: [{ f: 1e9, z: OPEN }, { f: 2e9, z: c(0, 0) }] }), 1.5e9)[0]);
});
test('disabled element (off): ignored', () => {
  const p = project(50, 1e9, c(30, -40), [{ ...L('series', 10e-9), off: true }, C('shunt', 1e-12)]);
  close(net.solve(p)[1].z, c(30, -40), EXACT);
  close(zin(p), zin(project(50, 1e9, c(30, -40), [C('shunt', 1e-12)])), EXACT);
});

/* ========================================================================== */
group('9. Engineering notation');

test('free input', () => {
  const cases = [
    ['6.8p', '', 6.8e-12], ['15n', '', 15e-9], ['869M', '', 869e6],
    ['6,8 pF', 'F', 6.8e-12], ['15nH', 'H', 15e-9], ['869MHz', 'Hz', 869e6], ['869 mhz', 'Hz', NaN],
    ['2k2', '', 2200], ['4n7', '', 4.7e-9], ['4R7', '', 4.7], ['1e-9', '', 1e-9], ['2.5E3', '', 2500],
    ['50', 'Ω', 50], ['50Ω', 'Ω', 50], ['50 ohm', 'Ω', 50], ['1.5k', 'Ω', 1500],
    ['10mm', 'm', 0.01], ['10m', 'm', 10], ['5m', '', 5e-3], ['1meg', '', 1e6], ['3.3u', '', 3.3e-6], ['3.3µ', '', 3.3e-6],
    ['-12.5', '', -12.5], ['.5n', '', 0.5e-9], ['10fF', 'F', 10e-15], ['90°', '°', 90], ['90deg', '°', 90],
    ['inf', '', Infinity], ['abc', '', NaN], ['', '', NaN], ['1.2.3', '', NaN], ['p', '', NaN],
  ];
  for (const [text, unit, expected] of cases) {
    const got = eng.parse(text, unit);
    if (Number.isNaN(expected)) ok(Number.isNaN(got), `"${text}" should be rejected, got ${got}`);
    else if (!Number.isFinite(expected)) same(got, expected, `"${text}"`);
    else close(got, expected, 1e-12, `"${text}"`);
  }
  same(eng.parse(42), 42);
});
test('display', () => {
  const cases = [
    [6.8e-12, 'F', '6.8 pF'], [15e-9, 'H', '15 nH'], [869e6, 'Hz', '869 MHz'], [50, 'Ω', '50 Ω'],
    [0.02, 'm', '20 mm'], [0, 'Ω', '0 Ω'], [999.96e3, 'Hz', '1 MHz'], [1234.5, 'Ω', '1.234 kΩ'],
    [-3.3e-6, 'F', '-3.3 µF'], [Infinity, 'Ω', '∞ Ω'], [NaN, 'Ω', '-'], [12.5, '', '12.5'],
  ];
  for (const [value, unit, expected] of cases) same(eng.format(value, unit), expected);
  same(eng.formatCx(c(0.6, 0.8)), '0.6 + j0.8');
  same(eng.formatCx(c(1.2, -1.4)), '1.2 - j1.4');
  same(eng.formatCx(c(Infinity, 0)), '∞');
});
test('round trip display → input', () => {
  const rnd = prng(4242);
  for (let n = 0; n < 200; n += 1) {
    const value = logBetween(rnd, 1e-14, 1e11);
    close(eng.parse(eng.format(value, 'F', 9), 'F'), value, 1e-8);
  }
});

/* ========================================================================== */
group('10. SVG chart geometry (smith-chart)');

const ARC = /^M(-?[\d.]+) (-?[\d.]+)A(-?[\d.]+) (-?[\d.]+) 0 ([01]) ([01]) (-?[\d.]+) (-?[\d.]+)$/;
/** Centre and swept angle of an SVG arc, from its endpoint form (SVG 1.1, F.6.5). */
const svgArc = (d) => {
  const m = ARC.exec(d);
  ok(m, `unexpected path: ${d}`);
  const [x1, y1, r, , large, sweep, x2, y2] = m.slice(1).map(Number);
  const hx = (x1 - x2) / 2;
  const hy = (y1 - y2) / 2;
  const coef = (large !== sweep ? 1 : -1) * Math.sqrt(Math.max(0, (r * r - hx * hx - hy * hy) / (hx * hx + hy * hy)));
  const cxp = coef * hy;
  const cyp = -coef * hx;
  const centre = { x: cxp + (x1 + x2) / 2, y: cyp + (y1 + y2) / 2 };
  const t1 = Math.atan2(hy - cyp, hx - cxp);
  let dt = Math.atan2(-hy - cyp, -hx - cxp) - t1;
  if (sweep && dt < 0) dt += 2 * Math.PI;
  if (!sweep && dt > 0) dt -= 2 * Math.PI;
  return { centre, r, t1, dt, chord: 2 * Math.hypot(hx, hy) };
};
/** True when pixel point p lies on the arc (within tol pixels). */
const onArc = (arc, p, tol = 0.6) => {
  if (Math.abs(Math.hypot(p.x - arc.centre.x, p.y - arc.centre.y) - arc.r) > tol) return false;
  let t = Math.atan2(p.y - arc.centre.y, p.x - arc.centre.x) - arc.t1;
  if (arc.dt >= 0) { while (t < -1e-6) t += 2 * Math.PI; return t <= arc.dt + 1e-6; }
  while (t > 1e-6) t -= 2 * Math.PI;
  return t >= arc.dt - 1e-6;
};
const view600 = Chart.makeView(600, 600, 262);

test('screen frame ↔ Γ plane', () => {
  const v = Chart.makeView(800, 500, 200, 410, 240);
  const p = Chart.toPx(v, c(0.25, 0.5));
  close(p.x, 460, EXACT); close(p.y, 140, EXACT);            // Im(Γ) upwards = screen y downwards
  close(Chart.toGamma(v, p.x, p.y), c(0.25, 0.5), EXACT);
});
test('arcs r = const: the SVG path goes through the right points, on both planes', () => {
  const rnd = prng(2024);
  let checked = 0;
  for (let n = 0; n < 400; n += 1) {
    const sign = n % 2 ? 1 : -1;
    const r = logBetween(rnd, 0.03, 8);
    const xa = between(rnd, -8, 6);
    const xb = xa + logBetween(rnd, 0.05, 12);
    const arc = svgArc(Chart.rSeg(view600, r, xa, xb, sign));
    if (arc.chord < 12) continue;
    checked += 1;
    for (const u of [0.1, 0.35, 0.5, 0.8]) {
      const x = Math.tan(Math.atan(xa) + (Math.atan(xb) - Math.atan(xa)) * u);
      ok(onArc(arc, Chart.toPx(view600, Chart.planePoint(r, x, sign))), `r = ${r}, x from ${xa} to ${xb}, plane ${sign}: point off the arc`);
    }
    // and not beyond: a point of the same curve outside the interval is not on the arc
    const beyond = Chart.toPx(view600, Chart.planePoint(r, Math.tan(Math.atan(xb) + (Math.PI / 2 - Math.atan(xb)) * 0.5), sign));
    const end = Chart.toPx(view600, Chart.planePoint(r, xb, sign));
    if (Math.hypot(beyond.x - end.x, beyond.y - end.y) > 3) ok(!onArc(arc, beyond, 0.3), 'the arc overshoots its end');
  }
  ok(checked > 200, `too few cases checked (${checked})`);
});
test('arcs x = const: the SVG path goes through the right points, on both planes', () => {
  const rnd = prng(31337);
  let checked = 0;
  for (let n = 0; n < 400; n += 1) {
    const sign = n % 2 ? 1 : -1;
    const x = (rnd() < 0.5 ? -1 : 1) * logBetween(rnd, 0.05, 8);
    const ra = between(rnd, 0, 3);
    const rb = rnd() < 0.2 ? Infinity : ra + logBetween(rnd, 0.05, 20);
    const arc = svgArc(Chart.xSeg(view600, x, ra, rb, sign));
    if (arc.chord < 12) continue;
    checked += 1;
    for (const u of [0.1, 0.5, 0.9]) {
      const r = Math.tan(Math.atan(ra) + (Math.atan(rb) - Math.atan(ra)) * u);
      ok(onArc(arc, Chart.toPx(view600, Chart.planePoint(r, x, sign))), `x = ${x}, r from ${ra} to ${rb}, plane ${sign}: point off the arc`);
    }
  }
  ok(checked > 200, `too few cases checked (${checked})`);
});
test('real axis, full circle and Q loci', () => {
  same(Chart.xSeg(view600, 0, 0, Infinity, 1), 'M38 300L562 300');
  const full = /^M(-?[\d.]+) (-?[\d.]+)a/.exec(Chart.rSeg(view600, 1, -Infinity, Infinity, 1));
  close(Number(full[1]), 300, EXACT); close(Number(full[2]), 300, EXACT);    // circle r = 1: starts at the centre
  for (const q of [0.5, 1, 4]) {
    for (const upper of [true, false]) {
      const arc = svgArc(Chart.qArcD(view600, q, upper));
      const circle = rf.qArc(q, upper);
      const centre = Chart.toPx(view600, c(circle.cx, circle.cy));
      ok(Math.hypot(arc.centre.x - centre.x, arc.centre.y - centre.y) < 0.6, `centre of the Q = ${q} locus`);
      for (const x of [0.3, 1, 5]) {
        const g = rf.zToGamma(c(x / q, upper ? x : -x), 1);     // |x| / r = Q
        ok(onArc(arc, Chart.toPx(view600, g)), `point Q = ${q} off the locus`);
      }
    }
  }
});
test('visible range: overview and zoomed view around z = 1', () => {
  const whole = Chart.visibleRange(view600, 1);
  same(whole.rMin, 0); same(whole.rMax, Infinity); same(whole.pole, true); same(whole.modMin, 0);
  const near = Chart.visibleRange(Chart.makeView(600, 600, 3000), 1);       // half-width 0.1 in Γ
  // extremes reached on the frame edge: corners Γ = ±0.1 ± j0.1 and middle of the right edge Γ = 0.1
  close(near.rMin, 0.98 / 1.22, EXACT); close(near.rMax, 1.1 / 0.9, EXACT);
  close(near.xMax, 0.2 / 0.82, EXACT); close(near.xMin, -0.2 / 0.82, EXACT);
  same(near.pole, false);
  same(Chart.visibleRange(Chart.makeView(600, 600, 3000, -9000, 300), 1), null);   // disc outside the view
});
test('adaptive grid: line count bounded at every zoom, labels without overlap', () => {
  const rnd = prng(8);
  const views = [view600, Chart.makeView(300, 300, 112), Chart.makeView(1400, 900, 410), Chart.makeView(600, 600, 80)];
  for (let n = 0; n < 60; n += 1) {
    const k = 262 * logBetween(rnd, 1.5, 600);
    const a = between(rnd, 0, 2 * Math.PI);
    const rho = n % 6 === 0 ? 1 : n % 6 === 1 ? 0.999 : Math.sqrt(rnd());       // stresses the edge and the poles
    const g = n % 12 === 0 ? c(1, 0) : n % 12 === 7 ? c(-1, 0) : c(rho * Math.cos(a), rho * Math.sin(a));
    views.push(Chart.makeView(600, 600, k, 300 - g.re * k, 300 + g.im * k));
  }
  views.forEach((v, n) => {
    const placed = [];
    for (const sign of [1, -1]) {
      for (const units of ['norm', 'abs']) {
        const g = Chart.grid(v, sign, { units, z0: 50, placed: units === 'norm' ? placed : [] });
        const all = g.d.maj + g.d.med + g.d.min;
        ok(!/NaN|Infinity|undefined/.test(all), `view ${n}: invalid path`);
        ok(g.count <= 400, `view ${n}: ${g.count} lines`);
        ok(g.count >= 6, `view ${n} (k = ${v.k.toFixed(0)}): only ${g.count} lines`);
        for (const l of g.labels) {
          ok(l.box.x0 >= 0 && l.box.x1 <= v.w && l.box.y0 >= 0 && l.box.y1 <= v.h, `view ${n}: label "${l.text}" outside the frame`);
          ok(!/NaN|undefined/.test(l.text), `view ${n}: label "${l.text}"`);
        }
      }
    }
    for (let i = 0; i < placed.length; i += 1) {
      for (let j = i + 1; j < placed.length; j += 1) {
        const a = placed[i];
        const b = placed[j];
        ok(!(a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0), `view ${n}: two labels overlap`);
      }
    }
  });
});
test('overview: classic graduations, same lines on the Z and Y planes', () => {
  const z = Chart.grid(view600, 1, { units: 'norm', z0: 50 });
  const y = Chart.grid(view600, -1, { units: 'norm', z0: 50 });
  same(z.count, y.count);
  const texts = new Set(z.labels.map((l) => l.text));
  for (const t of ['0.2', '0.5', '1', '2', '5', '−1', '−2', '−0.5']) ok(texts.has(t), `graduation ${t} missing`);
  // graduations in ohms and siemens, as in Smith V3.10: 50 Ω and 20 mS at the centre
  const zAbs = new Set(Chart.grid(view600, 1, { units: 'abs', z0: 50 }).labels.map((l) => l.text));
  const yAbs = new Set(Chart.grid(view600, -1, { units: 'abs', z0: 50 }).labels.map((l) => l.text));
  for (const t of ['50', '25', '100', '250']) ok(zAbs.has(t), `graduation ${t} Ω missing`);
  for (const t of ['20m', '10m', '40m', '4m']) ok(yAbs.has(t), `graduation ${t}S missing`);
});
test('polylines and arrows', () => {
  same(Chart.polyD(view600, [c(0, 0), c(0.5, 0), c(NaN, 0), c(0.5, 0.5), c(1, 0.5)]), 'M300 300L431 300M431 169L562 169');
  const at = Chart.pointAlong(view600, [c(0, 0), c(1, 0)], 0.25);
  close(at.x, 365.5, EXACT); close(at.y, 300, EXACT); close(at.dx, 1, EXACT); close(at.length, 262, EXACT);
  same(Chart.pointAlong(view600, [c(0.2, 0.2)], 0.5), null);
  ok(/^M[\d. -]+L[\d. -]+L[\d. -]+Z$/.test(Chart.arrowD(at)), 'malformed arrow');
});

/* ========================================================================== */
group('11. Network editing');

const { io } = Core;

test('default elements: reactances of ±Z0 at f₀, 45° line and stub at Z0', () => {
  const p = project(75, 433e6, c(75, 0));
  const z = (el) => { const h = net.branchOf(el, p.f0); return K.div(h.n, h.d); };
  close(z(net.defaultElement('L', 'series', p)), c(0, 75), EXACT);
  close(z(net.defaultElement('C', 'shunt', p)), c(0, -75), EXACT);
  close(z(net.defaultElement('R', 'series', p)), c(75, 0), EXACT);
  close(z(net.defaultElement('RLC', 'shunt', p)), c(75, 0), 1e-9);      // series R-L-C at resonance
  close(z(net.defaultElement('RLC', 'series', p)), c(75, 0), 1e-9);     // parallel R-L-C at resonance
  same(net.defaultElement('RLC', 'shunt', p).topology, 'series');
  same(net.defaultElement('RLC', 'series', p).topology, 'parallel');
  const line = net.defaultElement('TL', 'series', p);
  same(line.zc, 75); same(line.deg, 45); same(line.fref, 433e6);
  same(net.defaultElement('STUB', 'short', p).term, 'short');
  same(net.defaultElement('STUB', 'open', p).term, 'open');
  for (const [kind, variant] of [['R', 'series'], ['L', 'shunt'], ['C', 'series'], ['RLC', 'series'], ['RLC', 'shunt'], ['TL', 'series'], ['STUB', 'open'], ['STUB', 'short'], ['XFMR', 'series']]) {
    const m = net.inputAt({ ...p, load: { kind: 'z', z: c(20, 35) }, elements: [net.defaultElement(kind, variant, p)] });
    noNaN(m);
    ok(m.valid, `${kind} ${variant}: invalid result`);
  }
});
test('dragging a point: the recovered value brings the point back onto the target', () => {
  const f = 869e6;
  const cases = [
    [L('series', 15e-9), 'value'], [C('series', 6.8e-12), 'value'], [R('series', 33), 'value'],
    [L('shunt', 12e-9), 'value'], [C('shunt', 3.9e-12), 'value'], [R('shunt', 180), 'value'],
    [TL(50, 67, f), 'deg'], [TL(75, 112, 500e6, { er: 3.4, alpha: 3 }), 'deg'],
    [STUB('open', 50, 49.7, f), 'deg'], [STUB('short', 80, 139.7, f), 'deg'], [{ kind: 'XFMR', n: 1.7 }, 'n'],
  ];
  for (const [el, key] of cases) {
    const before = [C('shunt', 2e-12), L('series', 4e-9)];
    const truth = project(50, f, c(20, 35), [...before, el]);
    const target = net.inputAt(truth).gamma;
    // R, L, C, n: start from a very different value, the search does not depend on the starting point.
    // Lines and stubs: the search stays within half a wavelength of the current length, so that
    // a line longer than λ/2 (here 112° at 500 MHz, i.e. 195° at 869 MHz) keeps its turns.
    const start = project(50, f, c(20, 35), [...before, { ...el, [key]: key === 'deg' ? el.deg * 0.8 : el[key] * 37 }]);
    same(net.primaryKey(el), key);
    const found = net.tuneToward(start, 2, target);
    const landed = net.inputAt(project(50, f, c(20, 35), [...before, { ...el, [key]: found }])).gamma;
    ok(Math.hypot(landed.re - target.re, landed.im - target.im) < 1e-7, `${el.kind} ${el.conn || el.term || ''} : target missed (${found} instead of ${el[key]})`);
  }
});
test('dragging off the locus: we get the locus point closest to the target', () => {
  const f = 869e6;
  const p = project(50, f, c(20.365, -25.382), [L('series', 15e-9)]);
  const target = c(0.05, 0.35);                              // not on the circle r = 0.407
  const best = net.tuneToward(p, 0, target);
  const dist = (v) => { const g = net.inputAt(project(50, f, c(20.365, -25.382), [L('series', v)])).gamma; return Math.hypot(g.re - target.re, g.im - target.im); };
  for (const k of [0.9, 0.99, 1.01, 1.1, 3, 0.2]) ok(dist(best) <= dist(best * k) + 1e-12, `an inductance ${k} times larger is closer`);
  close(net.inputAt(project(50, f, c(20.365, -25.382), [L('series', best)])).zn.re, 20.365 / 50, EXACT);   // stays on its circle r
  same(net.tuneToward(project(50, f, c(50, 0), [{ kind: 'RLC', conn: 'series', topology: 'series', r: 1, l: 1e-9, c: 1e-12 }]), 0, target), null);
});
test('dragging an R-L-C point: only the chosen part changes and is recovered', () => {
  const f = 869e6;
  for (const [conn, topology] of [['series', 'parallel'], ['shunt', 'series']]) {
    const el = { kind: 'RLC', conn, topology, r: 40, l: 8e-9, c: 3e-12 };
    const truth = project(50, f, c(20, 35), [el]);
    const target = net.inputAt(truth).gamma;
    for (const part of ['r', 'l', 'c']) {
      const start = project(50, f, c(20, 35), [{ ...el, [part]: el[part] * 7 }]);
      close(net.tuneToward(start, 0, target, f, part) / el[part], 1, 1e-6, `${conn} ${part}`);
      const locus = net.partLocus(start, 0, part);
      ok(locus.every((g) => Number.isFinite(g.re) && Number.isFinite(g.im)), `${conn} ${part} locus finite`);
    }
  }
  const noC = project(50, f, c(20, 35), [{ kind: 'RLC', conn: 'shunt', topology: 'series', r: 10, l: 1e-9, c: null }]);
  same(net.tuneToward(noC, 0, c(0, 0), f, 'c'), null);
});

test('dragging a frequency marker: the input at its frequency lands on the target', () => {
  const f = 2.4e9;
  const elements = [L('series', 5e-9), C('shunt', 2e-12), TL(50, 40, 869e6)];
  const truth = project(50, 869e6, c(20, 35), elements);
  const target = net.inputAt(truth, f).gamma;
  const start = project(50, 869e6, c(20, 35), [elements[0], C('shunt', 7e-12), elements[2]]);
  const found = net.tuneToward(start, 1, target, f, null, true);
  close(found / 2e-12, 1, 1e-6, 'element behind a line');
  const locus = net.inputLocus(start, 1, f);
  ok(locus.length === 361 && locus.every((g) => Number.isFinite(g.re) && Number.isFinite(g.im)), 'locus');
  same(net.inputLocus(start, 1, f, null).length, 361);
});
test('markers: nearest dip of a sweep, and the round trip of their frequencies', () => {
  const trace = [0.9, 0.2, 0.5, 0.8, 0.1, 0.6].map((m, i) => ({ f: i + 1, gamma: c(m, 0) }));
  same(net.nearestDip(trace, 1), 2); same(net.nearestDip(trace, 6), 5); same(net.nearestDip(trace, 3), 2);
  ok(Number.isNaN(net.nearestDip(trace.slice(1, 4), 2)), 'no interior minimum');
  const p = { ...project(50, 1e9, c(50, 0), []), fmarks: [869e6, -1, 'x', 2.4e9] };
  same(JSON.stringify(Core.io.normalizeProject(p).fmarks), JSON.stringify([869e6, 2.4e9]));
});

test('schematic editing: moving and replacing elements', () => {
  const list = ['a', 'b', 'c', 'd'];
  same(net.moveElement(list, 0, 3).join(''), 'bcad'); same(net.moveElement(list, 3, 0).join(''), 'dabc');
  same(net.moveElement(list, 1, 4).join(''), 'acdb'); same(list.join(''), 'abcd');
  const p = project(50, 1e9, c(50, 0), []);
  const shunt = net.replaceElement({ kind: 'L', conn: 'series', value: 7e-9 }, 'L', 'shunt', p);
  same(shunt.conn, 'shunt'); same(shunt.value, 7e-9);
  same(net.replaceElement(shunt, 'C', 'series', p).kind, 'C');
  same(net.replaceElement({ kind: 'STUB', term: 'open', deg: 12 }, 'STUB', 'short', p).deg, 12);
});

test('magnetic steps of hand-tuned values', () => {
  const { eseries } = Core;
  same(eseries.detent('value', 5.3e-9, 'E12'), 5.6e-9); same(eseries.detent('c', 2.05e-12, 'E24'), 2e-12);
  same(eseries.detent('deg', 47, 'E24'), 45); same(eseries.detent('deg', 1, 'E24'), 0);
  same(eseries.detent('n', 1.27, 'E24'), 1.3); same(eseries.detent('n', 0.01, 'E24'), 0.1);
});

test('serialisation: a project with an open circuit survives the round trip', () => {
  const p = project(50, 869e6, OPEN, [L('series', 15e-9), TL(50, 90, 869e6)]);
  const back = io.parse(io.stringify(p));
  same(back.load.z.re, Infinity); same(back.load.z.im, 0);
  same(io.stringify(back), io.stringify(p));
  close(net.inputAt(back).gamma, net.inputAt(p).gamma, EXACT);
  const odd = io.parse(io.stringify({ a: -Infinity, b: NaN, c: [1, Infinity], d: { $num: 'x', other: 1 }, e: 'Infinity' }));
  same(odd.a, -Infinity); ok(Number.isNaN(odd.b), 'NaN lost'); same(odd.c[1], Infinity); same(odd.d.other, 1); same(odd.e, 'Infinity');
});
test('typographic minus sign accepted on input; chart graduations', () => {
  close(eng.parse('−12.5'), -12.5, EXACT);
  close(eng.parse('−j'.slice(0, 1) + '3n'), -3e-9, EXACT);
  same(JSON.stringify(Chart.ticks(700e6, 1000e6, 4)), JSON.stringify([700e6, 800e6, 900e6, 1000e6]));
  same(JSON.stringify(Chart.ticks(-40, 0, 4)), JSON.stringify([-40, -30, -20, -10, 0]));
  same(JSON.stringify(Chart.ticks(1, 6, 4)), JSON.stringify([2, 4, 6]));
  same(JSON.stringify(Chart.ticks(5, 5)), JSON.stringify([5]));
});

/* ========================================================================== */
group('12. Matching network synthesis');

const { match, eseries } = Core;
const Z50 = c(50, 0);
/** Every solution is put back into the direct engine: Zin must be the target. */
const verify = (res, zl, zt, f, label, tol = 1e-7) => {
  ok(res.solutions.length > 0, `${label}: no solution (${res.reason || ''})`);
  res.solutions.forEach((s, k) => close(zin(project(50, f, zl, s.elements)), zt, tol, `${label}, solution ${k + 1}`));
};

test('L network: all solutions match, 300 random loads', () => {
  const rnd = prng(606);
  for (let n = 0; n < 300; n += 1) {
    const f = logBetween(rnd, 50e6, 5e9);
    const zl = c(logBetween(rnd, 2, 800), between(rnd, -400, 400));
    const zt = n % 3 === 0 ? c(logBetween(rnd, 5, 300), between(rnd, -100, 100)) : Z50;
    const res = match.synthesize('L', { zl, zt, f });
    verify(res, zl, zt, f, `L #${n}`);
    ok(res.solutions.length === 2 || res.solutions.length === 4, `L #${n}: ${res.solutions.length} solutions`);
    res.solutions.forEach((s) => ok(s.elements.length <= 2, 'an L network has at most two elements'));
  }
});
test('L network: 2 solutions inside the circle r = 1 or g = 1, 4 elsewhere', () => {
  const count = (zl) => match.synthesize('L', { zl, zt: Z50, f: 1e9 }).solutions.length;
  same(count(c(100, -50)), 2);     // r > 1: inside the circle r = 1
  same(count(c(10, 7)), 2);        // g > 1: inside the circle g = 1
  same(count(c(20, 60)), 4);       // outside both circles
  same(count(c(20, -60)), 4);
  const already = match.synthesize('L', { zl: Z50, zt: Z50, f: 1e9 });
  same(already.solutions.length, 0);
  ok(/Already matched/.test(already.reason), 'already matched load not reported');
  same(match.synthesize('L', { zl: c(0, 0), zt: Z50, f: 1e9 }).solutions.length, 0);
  same(match.synthesize('L', { zl: c(Infinity, 0), zt: Z50, f: 1e9 }).solutions.length, 0);
});
test('L network: finds Dellsperger examples 1 and 4 (within 3 %)', () => {
  const has = (res, a, b) => res.solutions.some((s) => s.elements.length === 2 && a(s.elements[0]) && b(s.elements[1]));
  const near = (v, ref) => Math.abs(v / ref - 1) < 0.03;
  // ex. 1, high-pass: series C 39.2 pF then shunt L 26.6 nH
  const ex1 = match.synthesize('L', { zl: c(10, 7), zt: Z50, f: 150e6 });
  ok(has(ex1, (e) => e.kind === 'C' && e.conn === 'series' && near(e.value, 39.2e-12), (e) => e.kind === 'L' && e.conn === 'shunt' && near(e.value, 26.6e-9)), 'solution of example 1 missing');
  // ex. 4, low-pass: shunt C 1.9 pF then series L 19.4 nH
  const ex4 = match.synthesize('L', { zl: c(100, -50), zt: Z50, f: 500e6 });
  ok(has(ex4, (e) => e.kind === 'C' && e.conn === 'shunt' && near(e.value, 1.9e-12), (e) => e.kind === 'L' && e.conn === 'series' && near(e.value, 19.4e-9)), 'solution of example 4 missing');
  same(match.character(ex4.solutions.find((s) => s.elements[0].kind === 'C').elements), 'lowpass');
});
test('π and T networks: they match, and the node Q equals the requested Q', () => {
  const rnd = prng(31);
  for (let n = 0; n < 120; n += 1) {
    const f = logBetween(rnd, 50e6, 3e9);
    const zl = c(logBetween(rnd, 5, 500), n % 2 ? between(rnd, -150, 150) : 0);
    const zt = n % 5 === 0 ? c(logBetween(rnd, 10, 200), between(rnd, -40, 40)) : Z50;
    for (const family of ['pi', 'T']) {
      const probe = match.synthesize(family, { zl, zt, f, q: 0.01 });
      same(probe.solutions.length, 0);
      ok(probe.qMin >= 0, `${family}: minimum Q missing`);
      const q = probe.qMin + between(rnd, 0.3, 8);
      const res = match.synthesize(family, { zl, zt, f, q });
      verify(res, zl, zt, f, `${family} #${n}`, 1e-6);
      same(res.solutions.length, 2);
      for (const s of res.solutions) {
        same(s.elements.length, 3);
        ok(family === 'pi' ? s.elements[0].conn === 'shunt' && s.elements[1].conn === 'series' : s.elements[0].conn === 'series' && s.elements[1].conn === 'shunt', `${family}: wrong topology`);
        close(match.assess(project(50, f, zl), s.elements, { zt }).qMax, q, 1e-6, `${family} #${n}: node Q`);
      }
    }
  }
});
test('π and T: minimum Q = that of the L network', () => {
  const pi = match.synthesize('pi', { zl: c(200, 0), zt: Z50, f: 1e9, q: 1 });
  same(pi.solutions.length, 0);
  close(pi.qMin, Math.sqrt(3), EXACT);
  ok(/Q too low/.test(pi.reason), 'reason missing');
  close(match.synthesize('T', { zl: c(5, 0), zt: Z50, f: 1e9, q: 1 }).qMin, 3, EXACT);
  // low-pass and high-pass
  const kinds = match.synthesize('pi', { zl: c(200, 0), zt: Z50, f: 1e9, q: 4 }).solutions.map((s) => match.character(s.elements)).sort();
  same(kinds.join(), 'highpass,lowpass');
});
test('single stub: 4 solutions, including those of Dellsperger examples 9 and 10', () => {
  const f = 430e6;
  const zl = c(30, -40);
  const res = match.synthesize('stub', { zl, zt: Z50, f, zcLine: 50, zcStub: 50 });
  verify(res, zl, Z50, f, 'stub');
  same(res.solutions.length, 4);
  const pick = (term, line, stub) => res.solutions.some((s) => s.elements[1].term === term && Math.abs(s.elements[0].deg - line) < 1.5 && Math.abs(s.elements[1].deg - stub) < 1.5);
  ok(pick('open', 0.208 * 360, 0.138 * 360), 'example 9 (0.208 λ then open stub 0.138 λ) missing');
  ok(pick('short', 0.208 * 360, 0.388 * 360), 'example 10 (shorted stub 0.388 λ) missing');
  // Line of arbitrary impedance: the load describes a circle |Γ| = ρ on the line's chart.
  // It crosses the target conductance circle (g' = Gt·Zc) if and only if ρ ≥ |1 − g'| / (1 + g').
  const rnd = prng(5);
  let none = 0;
  for (let n = 0; n < 200; n += 1) {
    const z = c(logBetween(rnd, 3, 600), between(rnd, -300, 300));
    const zt = n % 4 === 0 ? c(between(rnd, 20, 120), between(rnd, -30, 30)) : Z50;
    const zcLine = n % 3 === 0 ? 50 : between(rnd, 30, 100);
    const res = match.synthesize('stub', { zl: z, zt, f, zcLine, zcStub: between(rnd, 30, 100) });
    const gn = cinv(zt).re * zcLine;
    const rho = Math.hypot(...Object.values(cdiv(csub(z, c(zcLine)), cadd(z, c(zcLine)))));
    const reachable = rho >= Math.abs(1 - gn) / (1 + gn);
    if (reachable) { verify(res, z, zt, f, `stub #${n}`); same(res.solutions.length, 4); }
    else { none += 1; same(res.solutions.length, 0); ok(/No line length/.test(res.reason), 'absence of solution not explained'); }
  }
  ok(none >= 1, 'the no-solution case was not exercised');
  // no-solution case built on purpose: 70 Ω behind a 75 Ω line, target 50 Ω (ρ = 0.034 < 0.2)
  const far = match.synthesize('stub', { zl: c(70, 0), zt: Z50, f, zcLine: 75, zcStub: 50 });
  same(far.solutions.length, 0);
  ok(/No line length/.test(far.reason), 'absence of solution not explained');
});
test('double stub: solutions of example 11, forbidden region reported', () => {
  const f = 430e6;
  const spacing = 80e-3 / (LIGHT / f) * 360;                  // 80 mm in air
  const zl = c(30, -40);
  const res = match.synthesize('stub2', { zl, zt: Z50, f, zcLine: 50, zcStub: 50, spacing });
  verify(res, zl, Z50, f, 'double stub');
  same(res.solutions.length, 4);
  res.solutions.forEach((s) => { same(s.elements.length, 3); close(s.elements[1].deg, spacing, EXACT); });
  // λ/8 spacing: forbidden as soon as g > 1/sin²(45°) = 2
  const blocked = match.synthesize('stub2', { zl: c(10, 0), zt: Z50, f, zcLine: 50, zcStub: 50, spacing: 45 });
  same(blocked.solutions.length, 0);
  ok(/Forbidden region/.test(blocked.reason), 'forbidden region not reported');
  verify(match.synthesize('stub2', { zl: c(30, 0), zt: Z50, f, zcLine: 50, zcStub: 50, spacing: 45 }), c(30, 0), Z50, f, 'g = 1.67 < 2');
});
test('quarter-wave transformer, single line, line + reactance', () => {
  const f = 2.4e9;
  const real = match.synthesize('quarter', { zl: c(100, 0), zt: Z50, f, zcLine: 50 });
  same(real.solutions.length, 1);
  close(real.solutions[0].elements[0].zc, Math.sqrt(5000), EXACT); same(real.solutions[0].elements[0].deg, 90);
  verify(real, c(100, 0), Z50, f, 'real λ/4');
  const zl = c(30, 20);
  const res = match.synthesize('quarter', { zl, zt: Z50, f, zcLine: 50 });
  verify(res, zl, Z50, f, 'complex λ/4');
  same(res.solutions.filter((s) => s.type === 'quarter').length, 2);
  const single = res.solutions.find((s) => s.type === 'line');
  ok(single && single.elements.length === 1, 'single line missing');
  close(single.elements[0].zc, Math.sqrt(500), 1e-9);          // Zc² = 50·30 − 50·20²/(50 − 30)
  ok(/real target/.test(match.synthesize('quarter', { zl, zt: c(50, 10), f, zcLine: 50 }).reason), 'complex target wrongly accepted');
  const both = match.synthesize('line', { zl: c(10, -12), zt: Z50, f, zcLine: 50 });
  verify(both, c(10, -12), Z50, f, 'line + reactance');
  same(both.solutions.filter((s) => s.type === 'line+shunt').length, 2);
  same(both.solutions.filter((s) => s.type === 'line+series').length, 2);
});
test('bandwidth: edges at the requested limit, a higher Q narrows the band', () => {
  const f = 1e9;
  const p = project(50, f, c(10, 0));
  const lNet = match.synthesize('L', { zl: c(10, 0), zt: Z50, f }).solutions;
  same(lNet.length, 2);
  const limit = 10 ** (-10 / 20);
  for (const s of lNet) {
    const a = match.assess(p, s.elements, { rlMin: 10 });
    ok(a.error < 1e-9, 'network not matched at f0');
    ok(a.fLow < f && a.fHigh > f && a.bw > 0, 'empty band');
    for (const edge of [a.fLow, a.fHigh]) close(net.inputAt({ ...p, elements: s.elements }, edge).mag, limit, 1e-6, 'band edge');
    close(a.qMax, 2, EXACT, 'Q of the L network: sqrt(50/10 − 1)');
  }
  const bwL = Math.max(...lNet.map((s) => match.assess(p, s.elements).fbw));
  const bwPi = Math.max(...match.synthesize('pi', { zl: c(10, 0), zt: Z50, f, q: 10 }).solutions.map((s) => match.assess(p, s.elements).fbw));
  ok(bwPi < bwL / 2, `π at Q = 10: band ${bwPi} not reduced against the L (${bwL})`);
  // stricter threshold, narrower band
  ok(match.assess(p, lNet[0].elements, { rlMin: 20 }).bw < match.assess(p, lNet[0].elements, { rlMin: 10 }).bw, '20 dB threshold');
  // transparent network: no cut-off within the explored range
  const flat = match.assess(project(50, f, Z50), [TL(50, 30, f)]);
  ok(flat.openLow && flat.openHigh, 'open band not reported');
  same(match.character([TL(50, 30, f)]), 'lines');
});

/* ========================================================================== */
group('13. Standard series');

test('E12, E24, E96 series', () => {
  same(eseries.values('E12').join(), '1,1.2,1.5,1.8,2.2,2.7,3.3,3.9,4.7,5.6,6.8,8.2');
  same(eseries.values('E24').length, 24);
  const e96 = eseries.values('E96');
  same(e96.length, 96);
  same(e96.slice(0, 12).join(), '1,1.02,1.05,1.07,1.1,1.13,1.15,1.18,1.21,1.24,1.27,1.3');
  same(e96.slice(-4).join(), '9.09,9.31,9.53,9.76');
  for (const v of [4.99, 1.5, 2.21, 3.32, 6.81, 8.25]) ok(e96.includes(v), `${v} missing from E96`);
  for (const v of eseries.values('E12')) ok(eseries.values('E24').includes(v), `${v} of E12 missing from E24`);
});
test('rounding to the nearest value, as a ratio', () => {
  close(eseries.snap(6.6e-12, 'E12'), 6.8e-12, EXACT);
  close(eseries.snap(9.6e-9, 'E12'), 10e-9, EXACT);            // moves to the next decade
  close(eseries.snap(39.3e-12, 'E24'), 39e-12, EXACT);
  close(eseries.snap(26.5e-9, 'E24'), 27e-9, EXACT);
  close(eseries.snap(19.4e-9, 'E96'), 19.6e-9, EXACT);
  const mid = Math.sqrt(1.0 * 1.2);                           // geometric midpoint
  close(eseries.snap(mid * 0.999, 'E12'), 1.0, EXACT); close(eseries.snap(mid * 1.001, 'E12'), 1.2, EXACT);
  same(eseries.snap(0, 'E12'), 0); same(eseries.snap(Infinity, 'E12'), Infinity);
  for (const s of ['E12', 'E24', 'E96']) for (const v of eseries.values(s)) close(eseries.snap(v * 1e-9, s), v * 1e-9, EXACT);
});
test('network rounding: R, L, C and R-L-C touched, lines untouched', () => {
  const elements = [C('series', 39.3e-12), L('shunt', 26.5e-9), TL(51.3, 44.2, 1e9), R('series', 47), { kind: 'RLC', conn: 'shunt', topology: 'series', r: 31, l: null, c: 5.4e-12 }];
  const { elements: out, changes } = eseries.snapElements(elements, 'E12');
  close(out[0].value, 39e-12, EXACT); close(out[1].value, 27e-9, EXACT);
  same(out[2].zc, 51.3); same(out[2].deg, 44.2);
  same(out[3].value, 47); close(out[4].r, 33, EXACT); same(out[4].l, null); close(out[4].c, 5.6e-12, EXACT);
  same(changes.length, 4);
  same(elements[0].value, 39.3e-12);                          // the original is not modified
});

/* ========================================================================== */
group('14. Touchstone and impedance tables');

/** S parameters of a two-port from its ABCD matrix (independent reference). */
const abcdToS = (m, z0) => {
  const [A, B, Cc, D] = m;
  const bz = cscale(B, 1 / z0);
  const cz = cscale(Cc, z0);
  const den = cadd(cadd(A, bz), cadd(cz, D));
  return {
    s11: cdiv(csub(cadd(A, bz), cadd(cz, D)), den),
    s12: cdiv(cscale(csub(cmul(A, D), cmul(B, Cc)), 2), den),
    s21: cdiv(c(2), den),
    s22: cdiv(cadd(csub(bz, A), csub(D, cz)), den),
  };
};
/** Zin of a two-port given by S parameters, through its ABCD matrix (independent reference). */
const sToZin = (s, z0, zl) => {
  const two = cscale(s.s21, 2);
  const A = cdiv(cadd(cmul(cadd(c(1), s.s11), csub(c(1), s.s22)), cmul(s.s12, s.s21)), two);
  const B = cscale(cdiv(csub(cmul(cadd(c(1), s.s11), cadd(c(1), s.s22)), cmul(s.s12, s.s21)), two), z0);
  const Cc = cscale(cdiv(csub(cmul(csub(c(1), s.s11), csub(c(1), s.s22)), cmul(s.s12, s.s21)), two), 1 / z0);
  const D = cdiv(cadd(cmul(csub(c(1), s.s11), cadd(c(1), s.s22)), cmul(s.s12, s.s21)), two);
  return mZin([A, B, Cc, D], zl);
};
const twoPortFreqs = [400e6, 700e6, 1e9, 1.6e9, 2.5e9];
/** Port 1 — series 10 nH — shunt 3 pF — port 2. */
const twoPort = (f, z0) => abcdToS(mMul(mSeries(zInd(f, 10e-9)), mShunt(zCap(f, 3e-12))), z0);
const fmtPair = (z, format) => {
  if (format === 'RI') return `${z.re} ${z.im}`;
  const mag = Math.hypot(z.re, z.im);
  return `${format === 'DB' ? 20 * Math.log10(mag) : mag} ${Math.atan2(z.im, z.re) * 180 / Math.PI}`;
};
const s2pText = (format, unitName, unit, z0) => [
  '! test file', `# ${unitName} S ${format} R ${z0}`, '! f  S11  S21  S12  S22',
  ...twoPortFreqs.map((f) => { const s = twoPort(f, z0); return `${f / unit} ${fmtPair(s.s11, format)} ${fmtPair(s.s21, format)} ${fmtPair(s.s12, format)} ${fmtPair(s.s22, format)}  ! comment`; }),
].join('\r\n');

test('.s2p in MA, DB and RI, all units, reference 50 or 75 Ω', () => {
  for (const [format, unitName, unit, z0] of [['MA', 'GHz', 1e9, 50], ['DB', 'mhz', 1e6, 50], ['RI', 'Hz', 1, 75], ['ma', 'kHz', 1e3, 50]]) {
    const ts = io.parseTouchstone(s2pText(format.toUpperCase(), unitName, unit, z0));
    same(ts.ports, 2); same(ts.z0, z0); same(ts.points.length, twoPortFreqs.length);
    ts.points.forEach((pt, k) => {
      close(pt.f, twoPortFreqs[k], 1e-12);
      const s = twoPort(twoPortFreqs[k], z0);
      for (const key of ['s11', 's21', 's12', 's22']) close(pt.s[key], s[key], 1e-9, `${format} ${key}`);
    });
  }
});
test('loaded .s2p: formula S11 + S12·S21·ΓL/(1 − S22·ΓL), ABCD matrix and engine', () => {
  const ts = io.parseTouchstone(s2pText('MA', 'GHz', 1e9, 50));
  const zLoad = c(20, 35);
  const table = io.touchstoneToTable(ts, { port: 1, zOther: zLoad });
  table.forEach((pt, k) => {
    const f = twoPortFreqs[k];
    close(pt.z, sToZin(ts.points[k].s, 50, zLoad), 1e-9, 'ABCD');
    close(pt.z, zin(project(50, f, zLoad, [C('shunt', 3e-12), L('series', 10e-9)]), f), 1e-9, 'engine');
  });
  // port 2 closed on Z0: Γin = S11; seen from port 2: S22
  io.touchstoneToTable(ts).forEach((pt, k) => close(rf.zToGamma(pt.z, 50), ts.points[k].s.s11, 1e-9));
  io.touchstoneToTable(ts, { port: 2 }).forEach((pt, k) => close(rf.zToGamma(pt.z, 50), ts.points[k].s.s22, 1e-9));
  const back = io.touchstoneToTable(ts, { port: 2, zOther: zLoad });
  close(back[2].z, zin(project(50, 1e9, zLoad, [L('series', 10e-9), C('shunt', 3e-12)]), 1e9), 1e-9, 'seen from port 2');
});
test('.s1p: S, Z and Y parameters; default values; noise in a .s2p', () => {
  const s1 = io.parseTouchstone('# MHz S MA R 50\n100 0.5 90\n200 0.25 -45\n');
  same(s1.ports, 1); close(s1.points[0].s, c(0, 0.5), 1e-12);
  close(io.touchstoneToTable(s1)[0].z, rf.gammaToZ(c(0, 0.5), 50), EXACT);
  const zf = io.parseTouchstone('# Hz Z RI R 50\n1e9 0.6 0.8\n');           // Z normalised to R
  close(io.touchstoneToTable(zf)[0].z, c(30, 40), 1e-12);
  const yf = io.parseTouchstone('# Hz Y RI R 50\n1e9 1.2 -0.4\n');
  close(io.touchstoneToTable(yf)[0].z, cscale(cinv(c(1.2, -0.4)), 50), 1e-12);
  const bare = io.parseTouchstone('1.5 0.3 10\n');                          // no options line: GHz S MA R 50
  close(bare.points[0].f, 1.5e9, EXACT); same(bare.z0, 50);
  const noisy = io.parseTouchstone(`${s2pText('MA', 'GHz', 1e9, 50)}\n! NOISE\n0.9 1.60 0.63 26 0.98\n1.8 1.90 0.52 51 0.72\n`);
  same(noisy.points.length, 5); same(noisy.noise.length, 2);
  close(noisy.noise[0].f, 0.9e9, EXACT); same(noisy.noise[0].nfmin, 1.6); same(noisy.noise[1].rn, 0.72);
  close(K.abs(noisy.noise[1].gopt), 0.52, 1e-12);
});
test('files rejected with a clear message', () => {
  const refused = (text, pattern) => {
    let message = '';
    try { io.parseTouchstone(text); } catch (err) { message = err.message; }
    ok(pattern.test(message), `unexpected message: "${message}"`);
  };
  refused('[Version] 2.0\n# GHz S MA R 50\n', /2\.0/);
  refused('# GHz S MA R 50\n1 0.1 0 0.2 0 0.3 0\n', /1-port and 2-port/);
  refused('# GHz H MA R 50\n1 0.1 0 0.2 0 0.3 0 0.4 0\n', /not supported/);
  refused('# GHz S MA R 50\n1 abc 0\n', /Unreadable/);
  refused('! nothing\n', /No data/);
});
test('"frequency, R, X" tables: EZNEC, unit header, bare values', () => {
  const eznec = '"EZNEC+ ver. 5.0"\n"Vert13m h=2,5m 4xRad6m Hut4x7m","10.09.2008 12:48:36"\n"Alt Z0: ",75\n"Freq MHz","Src #","R","X","SWR (50 ohms)","SWR (alt. Z0)"\n3.4,1,30.0344,-104.4704,9.427082,7.611355\n3.45,1,31.09572,-87.45639,7.006533,5.937705\n';
  const a = io.parseImpedanceTable(eznec);
  same(a.points.length, 2); close(a.points[0].f, 3.4e6, EXACT); close(a.points[0].z, c(30.0344, -104.4704), EXACT);
  const b = io.parseImpedanceTable('f (GHz); R; X\n1.9; 42; -13\n1.7; 38; -21\n');
  close(b.points[0].f, 1.7e9, EXACT); close(b.points[1].z, c(42, -13), EXACT);      // sorted by frequency
  close(io.parseImpedanceTable('869e6\t2\t10\n').points[0].f, 869e6, EXACT);          // value ≥ 1e5: hertz
  close(io.parseImpedanceTable('140 100.8 24.2\n145 106.9 41.7\n').points[1].f, 145e6, EXACT);   // no unit: MHz
  let message = '';
  try { io.parseImpedanceTable('hello\n'); } catch (err) { message = err.message; }
  ok(/No "frequency, R, X" line/.test(message), 'empty table accepted');
});

/* ========================================================================== */
group('15. Netlists');

/** Small AC circuit solver (modified nodal analysis) for the element types the
 *  LTspice export writes: R, L, C (with Rser), T, V, E, F. Independent of the engine. */
const solveCir = (text, f) => {
  const nodeIds = new Map([['0', -1]]);
  const id = (n) => { if (!nodeIds.has(n)) nodeIds.set(n, nodeIds.size - 1); return nodeIds.get(n); };
  const parts = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line || line[0] === '*' || line[0] === '.') continue;
    const tok = line.split(/\s+/);
    const opt = Object.fromEntries(tok.filter((t) => t.includes('=')).map((t) => { const [k, v] = t.split('='); return [k.toLowerCase(), Number(v)]; }));
    parts.push({ name: tok[0], type: tok[0][0].toUpperCase(), tok, opt });
    for (const n of tok.slice(1, tok[0][0].toUpperCase() === 'T' || tok[0][0].toUpperCase() === 'E' ? 5 : 3)) id(n);
  }
  const branches = parts.filter((p) => p.type === 'V' || p.type === 'E');
  const N = nodeIds.size - 1;
  const size = N + branches.length;
  const M = Array.from({ length: size }, () => Array.from({ length: size + 1 }, () => c(0)));
  const stamp = (r, col, v) => { if (r >= 0 && col >= 0) M[r][col] = cadd(M[r][col], v); };
  const admit = (a, b, y) => { stamp(a, a, y); stamp(b, b, y); stamp(a, b, cscale(y, -1)); stamp(b, a, cscale(y, -1)); };
  const omega = 2 * Math.PI * f;
  for (const p of parts) {
    const t = p.tok;
    if (p.type === 'R') admit(id(t[1]), id(t[2]), c(1 / Number(t[3])));
    else if (p.type === 'L') admit(id(t[1]), id(t[2]), cinv(c(p.opt.rser || 0, omega * Number(t[3]))));
    else if (p.type === 'C') admit(id(t[1]), id(t[2]), cinv(c(p.opt.rser || 0, -1 / (omega * Number(t[3])))));
    else if (p.type === 'T') {
      ok(t[2] === '0' && t[4] === '0', 'line without return to ground');
      const theta = omega * p.opt.td;
      const y11 = cinv(c(0, p.opt.z0 * Math.tan(theta)));
      const y12 = cscale(cinv(c(0, p.opt.z0 * Math.sin(theta))), -1);
      const a = id(t[1]); const b = id(t[3]);
      stamp(a, a, y11); stamp(b, b, y11); stamp(a, b, y12); stamp(b, a, y12);
    }
  }
  branches.forEach((p, k) => {
    const row = N + k;
    const a = id(p.tok[1]); const b = id(p.tok[2]);
    stamp(a, row, c(1)); stamp(b, row, c(-1));              // the branch current leaves a and enters b
    stamp(row, a, c(1)); stamp(row, b, c(-1));
    if (p.type === 'V') M[row][size] = c(p.tok.includes('AC') ? Number(p.tok[p.tok.indexOf('AC') + 1]) : Number(p.tok[3]));
    else { const gain = Number(p.tok[5]); stamp(row, id(p.tok[3]), c(-gain)); stamp(row, id(p.tok[4]), c(gain)); }
  });
  for (const p of parts.filter((q) => q.type === 'F')) {
    const col = N + branches.findIndex((b) => b.name === p.tok[3]);
    ok(col >= N, `control source ${p.tok[3]} not found`);
    const gain = Number(p.tok[4]);
    stamp(id(p.tok[1]), col, c(gain)); stamp(id(p.tok[2]), col, c(-gain));
  }
  for (let i = 0; i < size; i += 1) {                         // Gauss elimination with partial pivoting
    let piv = i;
    for (let r = i + 1; r < size; r += 1) if (Math.hypot(M[r][i].re, M[r][i].im) > Math.hypot(M[piv][i].re, M[piv][i].im)) piv = r;
    [M[i], M[piv]] = [M[piv], M[i]];
    for (let r = 0; r < size; r += 1) {
      if (r === i) continue;
      const k = cdiv(M[r][i], M[i][i]);
      for (let col = i; col <= size; col += 1) M[r][col] = csub(M[r][col], cmul(k, M[i][col]));
    }
  }
  const volt = (n) => (id(n) < 0 ? c(0) : cdiv(M[id(n)][size], M[id(n)][id(n)]));
  const rs = Number(parts.find((p) => p.name === 'Rs').tok[3]);
  return cdiv(volt('in'), cscale(csub(volt('src'), volt('in')), 1 / rs));       // Zin = V(in) / I(Rs)
};

test('LTspice netlist: re-read by an independent nodal solver, identical Zin', () => {
  const load = { kind: 'rlc', topology: 'series', r: 2, l: 92e-9, c: null };
  const elements = [
    C('shunt', 22e-12), L('series', 15e-9, { mode: 'q', q: 40, f: 869e6 }), C('shunt', 3.9e-12, { mode: 'esr', esr: 0.4 }),
    TL(62, 57, 869e6), STUB('open', 50, 33, 869e6), { kind: 'XFMR', n: 1.6 }, STUB('short', 75, 71, 869e6),
    { kind: 'RLC', conn: 'shunt', topology: 'series', r: 33, l: 22e-9, c: 18e-12 },
    { kind: 'RLC', conn: 'series', topology: 'parallel', r: 330, l: 12e-9, c: 4.7e-12 },
    { ...R('shunt', 10), off: true }, C('series', 6.8e-12),
  ];
  const p = { ...project(50, 869e6, load, elements), sweep: { on: true, start: 700e6, stop: 1e9, points: 101, scale: 'lin' } };
  const cir = io.toCir(p);
  ok(/^\.ac lin 101 700000000 1000000000$/m.test(cir), '.ac directive missing');
  ok(/\.end\s*$/.test(cir), '.end missing');
  ok(!/[^\x00-\x7f]/.test(cir), 'non-ASCII character in the netlist');
  for (const f of [700e6, 869e6, 1.1e9]) close(solveCir(cir, f), zin(p, f), 1e-7, `Zin at ${f} Hz`);
});
test('LTspice netlist: fixed load = series equivalent at f0, open or shorted', () => {
  const p = project(50, 869e6, c(2, 10), ladder);
  close(solveCir(io.toCir(p), 869e6), c(88.740, -115.544), TOL);
  close(solveCir(io.toCir(project(50, 1e9, c(30, -40), [L('series', 5e-9)])), 1e9), zin(project(50, 1e9, c(30, -40), [L('series', 5e-9)])), 1e-9);
  close(solveCir(io.toCir(project(50, 1e9, OPEN, [C('shunt', 2e-12), L('series', 5e-9)])), 1e9), zin(project(50, 1e9, OPEN, [C('shunt', 2e-12), L('series', 5e-9)])), 1e-6);
  ok(/\.ac lin 201/.test(io.toCir(p)), 'default sweep missing');
});
test('LTspice netlist: lossy line in a consistent LTRA model', () => {
  const line = TL(60, 200, 500e6, { er: 2.5, alpha: 2 });
  const cir = io.toCir(project(50, 500e6, c(50, 0), [line]));
  const m = /LTRA\(len=(\S+) R=(\S+) L=(\S+) C=(\S+)\)/.exec(cir);
  ok(m, 'LTRA model missing');
  const [len, r, l, cap] = m.slice(1).map(Number);
  close(len, rf.lineLengths(line).phys, 1e-8);
  close(Math.sqrt(l / cap), 60, 1e-8);                                  // Zc
  close(1 / Math.sqrt(l * cap), LIGHT / Math.sqrt(2.5), 1e-8);          // phase velocity
  close(r / (2 * 60), 2 * NEPER, 1e-8);                                 // alpha = R / (2·Zc), in Np/m
});
test('Smith-format netlist (.ckt): re-read, identical Zin', () => {
  const elements = [C('shunt', 22e-12), L('series', 15e-9), TL(62, 57, 869e6, { er: 2.2 }), STUB('open', 50, 33, 869e6), STUB('short', 75, 71, 869e6), R('series', 4.7), { kind: 'RLC', conn: 'shunt', topology: 'series', r: 33, l: 22e-9, c: 18e-12 }, { kind: 'RLC', conn: 'series', topology: 'parallel', r: 330, l: 12e-9, c: 4.7e-12 }, C('series', 6.8e-12)];
  const p = project(50, 869e6, c(2, 10), elements);
  const ckt = io.toCkt(p);
  const f = 869e6;
  let z = c(2, 10);
  let node = 1;
  for (const raw of ckt.split('\n')) {
    const t = raw.trim().split(/\s+/);
    const o = Object.fromEntries(t.filter((s) => s.includes('=')).map((s) => { const [k, v] = s.split('='); return [k, Number(v)]; }));
    let ze = null;
    if (t[0] === 'RES') ze = c(o.R);
    else if (t[0] === 'IND') ze = zInd(f, o.L * 1e-9);
    else if (t[0] === 'CAP') ze = zCap(f, o.C * 1e-12);
    else if (t[0] === 'SRLC') ze = cadd(c(o.R), cadd(zInd(f, o.L * 1e-9), zCap(f, o.C * 1e-12)));
    else if (t[0] === 'PRLC') ze = cinv(cadd(cinv(c(o.R)), cadd(cinv(zInd(f, o.L * 1e-9)), cinv(zCap(f, o.C * 1e-12)))));
    else if (t[0] === 'TLINP') {
      const theta = 2 * Math.PI * (o.L * 1e-3) / (LIGHT / f);            // electrical length in mm
      if (t[2] === '99') ze = c(0, -o.Z / Math.tan(theta));              // open stub
      else if (t[2] === '0') ze = c(0, o.Z * Math.tan(theta));           // shorted stub
      else { same(Number(t[1]), node); z = lineZin(z, o.Z, 0, theta); node += 1; continue; }
    } else if (t[0] === 'DEF2P') { same(Number(t[2]), node); continue; } else continue;
    same(Number(t[1]), node);
    if (t[2] === '0' || t[2] === '99') z = parZ(z, ze); else { z = serZ(z, ze); node += 1; }
  }
  close(z, zin(p), 1e-7);
  ok(/^DIM FREQ=1e6 RES=1e0 IND=1e-9 CAP=1e-12 LNG=1e-3$/m.test(ckt) && /^FIXED 869$/m.test(ckt), 'header or frequency missing');
});

/* ========================================================================== */
group('16. Project and shareable link');

const fullProject = () => ({
  ...project(50, 869e6, { kind: 'rlc', topology: 'series', r: 2, l: 92e-9, c: null }, [...ladder, TL(50, 45, 869e6, { er: 1, alpha: 0, alphaLaw: 'sqrt' })]),
  markers: [{ label: 'z = 1.2 − j1.4 “µ ß” Ω', z: c(60, -70) }],
  circles: { vswr: [2], gamma: [0.33], q: [1, 3] },
  sweep: { on: true, start: 700e6, stop: 1e9, points: 201, scale: 'lin' },
});

test('project file: lossless round trip', () => {
  const p = fullProject();
  const back = io.importProject(io.exportProject(p));
  same(io.stringify(back), io.stringify(io.normalizeProject(p)));
  close(net.inputAt(back).z, net.inputAt(p).z, EXACT);
  same(back.markers[0].label, 'z = 1.2 − j1.4 “µ ß” Ω');
  const open = io.importProject(io.exportProject({ ...p, load: { kind: 'z', z: OPEN } }));
  same(open.load.z.re, Infinity);
});
test('R-L-C macro-component: topology follows the connection, older combinations split into R, L, C', () => {
  same(net.rlcTopology('series'), 'parallel');
  same(net.rlcTopology('shunt'), 'series');
  const kept = [
    { kind: 'RLC', conn: 'shunt', topology: 'series', r: 33, l: 22e-9, c: 18e-12 },
    { kind: 'RLC', conn: 'series', topology: 'parallel', r: 330, l: 12e-9, c: 4.7e-12 },
  ];
  const legacy = [
    { kind: 'RLC', conn: 'series', topology: 'series', r: null, l: 22e-9, c: 18e-12 },
    { kind: 'RLC', conn: 'shunt', topology: 'parallel', r: 330, l: null, c: 4.7e-12, off: true },
    { kind: 'RLC', conn: 'shunt', topology: 'parallel', r: 120, l: 8.2e-9, c: 2.2e-12 },
    { kind: 'RLC', conn: 'series', topology: 'series', r: null, l: null, c: null },
  ];
  const p = project(50, 500e6, c(40, 30), [...kept, ...legacy]);
  const back = io.normalizeProject(p);
  same(back.elements.map((e) => `${e.kind}:${e.conn}${e.off ? ':off' : ''}`).join(' '),
    'RLC:shunt RLC:series L:series C:series R:shunt:off C:shunt:off R:shunt L:shunt C:shunt');
  same(io.stringify(back.elements.slice(0, 2)), io.stringify(kept));
  for (const f of [200e6, 500e6, 1.3e9]) close(net.inputAt(back, f).z, net.inputAt(p, f).z, EXACT, `Zin at ${f} Hz`);
});
test('project file: doubtful content cleaned, foreign content rejected', () => {
  const messy = io.normalizeProject({
    z0: -5, f0: 'abc', load: { kind: 'z', z: { re: 'x', im: 0 } },
    elements: [{ kind: 'C', conn: 'bogus', value: 1e-12 }, { kind: 'EVIL', run: 'alert(1)' }, null, { kind: 'TL', zc: -1, deg: NaN, fref: 0, er: 0.2, alpha: -3 }, { kind: 'L', value: 1e-9, loss: { mode: 'q', q: -1, f: 0 }, extra: '<script>' }],
    markers: [{ label: { toString: () => 'x'.repeat(500) }, z: c(1, 2) }, { label: 'no z' }],
    circles: { vswr: [0.5, 2, 'a', Infinity], gamma: [0, 0.2, 1, 1.5, 'b'], q: [-1, 3] },
    sweep: { on: 1, start: 9e9, stop: 1e9, points: 1e9, scale: 'cubic' },
  });
  same(messy.z0, 50); same(messy.f0, 1e9);
  same(io.stringify(messy.load), io.stringify({ kind: 'z', z: c(50, 0) }));
  same(messy.elements.length, 3);
  same(messy.elements[0].conn, 'series');
  same(io.stringify(messy.elements[1]), io.stringify({ kind: 'TL', zc: 50, deg: 45, fref: 1e9, er: 1, alpha: 0, alphaLaw: 'sqrt' }));
  same(Object.keys(messy.elements[2]).join(), 'kind,conn,value,loss');
  same(messy.elements[2].loss.q, 100);
  same(messy.markers.length, 1); same(messy.markers[0].label.length, 60);
  same(messy.circles.vswr.join(), '2'); same(messy.circles.gamma.join(), '0.2'); same(messy.circles.q.join(), '3');
  same(io.normalizeProject({ circles: { vswr: [2] } }).circles.gamma.length, 0);   // projects saved before the |gamma| circles
  same(messy.sweep.start, 1e9); same(messy.sweep.stop, 9e9); same(messy.sweep.points, 2001); same(messy.sweep.scale, 'lin'); same(messy.sweep.on, true);
  net.solve(messy).forEach((m) => noNaN(m));
  for (const bad of ['[1, 2]', '"text"', 'null', '{not json']) {
    let message = '';
    try { io.importProject(bad); } catch (err) { message = err.message; }
    ok(message.length > 0, `content wrongly accepted: ${bad}`);
  }
});
test('project file: point settings, marker curves and generated matching cells survive a save', () => {
  const project = io.normalizeProject({
    z0: 50, f0: 1e9, load: { kind: 'z', z: c(25, 10) },
    dps: [{ ...c(25, 10), label: 'Feed', color: '#12AB34', hidden: true, locked: true }],
    dp: 0,
    elements: [{ kind: 'R', value: 15 }, { kind: 'L', value: 2e-9, matchCell: true }],
    fmarks: [900e6, -7, 1100e6],
    fmarkSettings: [{ trace: 'trace-example', locked: true }, { trace: 'lost-curve' }, { trace: 'sweep' }],
    overlays: [{ name: 'Measurement', traceId: 'trace-example', points: [{ f: 900e6, z: c(40, 0) }] }],
    markers: [{ label: 'Reference', z: c(25, 10), locked: true }],
  });
  const back = io.importProject(io.exportProject(project));
  same(io.stringify(back.dps[0]), io.stringify({ ...c(25, 10), label: 'Feed', color: '#12ab34', hidden: true, locked: true }));
  same(back.overlays[0].traceId, 'trace-example');
  same(back.fmarkSettings[0].trace, back.overlays[0].traceId);
  same(back.fmarkSettings[0].locked, true);
  same(back.fmarkSettings[1].trace, 'sweep');
  same(back.markers[0].locked, true);
  same(back.elements[0].matchCell, undefined);
  same(back.elements[1].matchCell, true);
  Core.ops.duplicateElement(back, 1);
  same(back.elements[2].matchCell, undefined);
  Core.ops.editCollection(back, { collection: 'fmarks', action: 'remove', index: 0 });
  same(back.fmarkSettings[0].trace, 'sweep');
  Core.ops.editCollection(back, { collection: 'dps', action: 'update', index: 0, value: c(30, 0) });
  net.syncDataPoints(back);
  same(back.dps[0].locked, true);
  same(back.dps[0].color, '#12ab34');
  same(back.dps[0].re, 30);
});
test('measured load visibility survives saving and preserves the calculated impedance', () => {
  const project = io.normalizeProject({
    load: { kind: 'table', name: 'fixture.s1p', points: [{ f: 1e9, z: c(25, 12) }] },
  });
  const before = net.inputAt(project, 1e9).z;
  project.load.hidden = true;
  const saved = io.importProject(io.exportProject(project));
  same(saved.load.name, 'fixture.s1p');
  same(saved.load.hidden, true);
  close(net.inputAt(saved, 1e9).z, before, EXACT);
  same(io.normalizeProject({ load: { ...project.load, hidden: 'yes' } }).load.hidden, undefined);
});
test('link: round trip, URL-safe characters, damaged link rejected', () => {
  const p = fullProject();
  const link = io.encodeLink(p);
  ok(/^p1\.[A-Za-z0-9_-]+$/.test(link), 'unsafe characters in the link');
  same(io.stringify(io.decodeLink(link)), io.stringify(io.normalizeProject(p)));
  same(io.stringify(io.decodeLink(`#${link}`)), io.stringify(io.normalizeProject(p)));
  same(io.decodeLink(io.encodeLink({ ...p, load: { kind: 'z', z: OPEN } })).load.z.re, Infinity);
  for (const bad of ['', 'p1.', 'p2.abcd', `${link.slice(0, 40)}`, 'p1.@@@@']) {
    let message = '';
    try { io.decodeLink(bad); } catch (err) { message = err.message; }
    ok(/unreadable|project/i.test(message), `link wrongly accepted: "${bad}"`);
  }
});
test('data point: chart position to impedance against Z = Z0 (1 + G) / (1 - G)', () => {
  const closed = (g, z0) => cmul(c(z0), cdiv(c(1 + g.re, g.im), c(1 - g.re, -g.im)));
  for (const [g, z0] of [[c(0, 0), 50], [c(0.3, -0.4), 50], [c(-0.6, 0.2), 75], [c(0, 1), 50], [c(-1, 0), 50], [c(0.99, 0.05), 100]]) {
    const z = net.dataPointAt(g, z0);
    close(z, closed(g, z0), EXACT, `G = ${show(g)}`);
    close(rf.gammaToZ(g, z0), closed(g, z0), EXACT, `gammaToZ ${show(g)}`);
    close(rf.zToGamma(z, z0), g, 1e-9, `round trip ${show(g)}`);
  }
  same(net.dataPointAt(c(0, 1), 50).re, 0);              // rim: pure reactance, no negative R from rounding
  same(net.dataPointAt(c(0.8, 0.7), 50), null);          // |G| > 1: outside the passive disc
  same(net.dataPointAt(c(1, 0), 50), null);              // open circuit: no finite impedance
  same(net.dataPointAt(c(NaN, 0), 50), null);
});
test('data point: impedance round trip through G for passive loads', () => {
  for (const z of [c(50), c(10, -30), c(200, 150), c(0, 25), c(1e-3, 0)]) {
    close(rf.gammaToZ(rf.zToGamma(z, 50), 50), z, 1e-9, show(z));
  }
});
test('data points: older project, invalid entries, active index out of range', () => {
  const base = project(50, 1e9, { kind: 'z', z: c(30, 40) }, []);
  const old = io.normalizeProject(base);                 // no list: one point, the load
  same(io.stringify(old.dps), io.stringify([c(30, 40)])); same(old.dp, 0);
  const messy = io.normalizeProject({ ...base, dps: [c(10, 0), null, { re: 'x', im: 0 }, c(30, 40), c(5, 5)], dp: 3 });
  same(io.stringify(messy.dps), io.stringify([c(10, 0), c(30, 40), c(5, 5)])); same(messy.dp, 1);   // index follows its entry
  const bad = io.normalizeProject({ ...base, dps: [c(10, 0), c(30, 40)], dp: 7 });
  same(bad.dp, 1); same(bad.dps.length, 2);              // out of range: the entry equal to the load
  const noMatch = io.normalizeProject({ ...base, dps: [c(10, 0)], dp: -1 });
  same(io.stringify(noMatch.dps), io.stringify([c(10, 0), c(30, 40)])); same(noMatch.dp, 1);   // load appended
  const pointsAtInvalid = io.normalizeProject({ ...base, dps: [c(10, 0), 'junk'], dp: 1 });
  same(pointsAtInvalid.dp, 1); same(pointsAtInvalid.dps.length, 2);
  const stale = io.normalizeProject({ ...base, dps: [c(1, 1), c(2, 2)], dp: 0 });
  same(io.stringify(stale.dps[0]), io.stringify(c(30, 40)));   // the active entry is the load
  const full = io.normalizeProject({ ...base, dps: Array.from({ length: 150 }, (_, k) => c(k + 1, 0)), dp: 2.5 });
  same(full.dps.length, net.MAX_DPS); same(full.dp, net.MAX_DPS - 1); same(full.dps[full.dp].re, 30);
  // R-L-C load: entered as its impedance at f0
  const rlc = io.normalizeProject(project(50, 869e6, { kind: 'rlc', topology: 'series', r: 2, l: 92e-9, c: null }, []));
  close(rlc.dps[0], c(2, 2 * Math.PI * 869e6 * 92e-9), EXACT);
});
test('data points: add, activate, remove; the last one stays', () => {
  const p = io.normalizeProject(project(50, 1e9, { kind: 'z', z: c(30, 40) }, ladder));
  same(net.addDataPoint(p, c(10, -5)), 1);
  same(p.dp, 1); same(io.stringify(p.load), io.stringify({ kind: 'z', z: c(10, -5) }));
  close(net.inputAt(p).z, net.inputAt({ ...p, load: { kind: 'z', z: c(10, -5) } }).z, EXACT);
  same(net.addDataPoint(p, c(Infinity, 0)), -1); same(net.addDataPoint(p, null), -1);
  ok(net.activateDataPoint(p, 0), 'activate DP1'); same(p.dp, 0); same(p.load.z.re, 30);
  ok(!net.activateDataPoint(p, 9), 'out of range accepted');
  net.addDataPoint(p, c(70, 0));                         // DP3, active
  ok(net.removeDataPoint(p, 0), 'remove DP1'); same(p.dp, 1); same(p.load.z.re, 70);   // index shifts
  ok(net.removeDataPoint(p, 1), 'remove active'); same(p.dp, 0); same(p.load.z.re, 10);  // previous one takes over
  ok(!net.removeDataPoint(p, 0), 'last data point removed'); same(p.dps.length, 1);
  const fullP = io.normalizeProject({ ...p, dps: Array.from({ length: net.MAX_DPS }, (_, k) => c(k + 1, 0)), dp: 0 });
  same(net.addDataPoint(fullP, c(1, 1)), -1); same(fullP.dps.length, net.MAX_DPS);
});
test('data points: parallel LC at resonance (infinite load) is entered as an open, without NaN', () => {
  // Pins the current behaviour: the engine gives I = 0 exactly at f0, so the
  // list holds { re: Infinity, im: 0 } (an open), not NaN.
  const L = 10e-9, f0 = 1e9, C = 1 / ((2 * Math.PI * f0) ** 2 * L);
  const p = io.normalizeProject(project(50, f0, { kind: 'rlc', topology: 'parallel', r: null, l: L, c: C }, []));
  same(p.dps.length, 1); same(p.dp, 0);
  same(p.dps[0].re, Infinity); same(p.dps[0].im, 0);
  same(net.syncDataPoints(p), p); same(p.dps.length, 1);  // idempotent
  const again = io.normalizeProject(p);
  same(again.dps.length, 1); same(again.dps[0].re, Infinity);
  const back = io.importProject(io.exportProject(p));
  same(back.dps[0].re, Infinity); same(back.load.kind, 'rlc');
  same(net.addDataPoint(p, c(10, 0)), 1);
  ok(net.activateDataPoint(p, 0), 'activate the open');
  same(p.load.kind, 'z'); same(p.load.z.re, Infinity);
  const g = net.inputAt(p).gamma;
  ok(!Number.isNaN(g.re) && !Number.isNaN(g.im), 'NaN in Γ');
  close(g, c(1, 0), 1e-12, 'open');
  ok(p.dps.every((z) => !Number.isNaN(z.re) && !Number.isNaN(z.im)), 'NaN in the list');
});
test('data points: kept by the project file and the link', () => {
  const p = io.normalizeProject({ ...fullProject(), load: { kind: 'z', z: c(25, 10) }, dps: [c(80, -20), c(25, 10), c(5, 0)], dp: 1 });
  for (const back of [io.importProject(io.exportProject(p)), io.decodeLink(io.encodeLink(p))]) {
    same(io.stringify(back.dps), io.stringify(p.dps)); same(back.dp, 1);
  }
});

/* ========================================================================== */
group('17. Amplifier: stability, gain, noise');

const { amp } = Core;
const polarC = (mag, deg) => c(mag * Math.cos(deg * Math.PI / 180), mag * Math.sin(deg * Math.PI / 180));
const mod2 = (z) => z.re * z.re + z.im * z.im;
const cconj = (z) => c(z.re, -z.im);
// reflection seen at one port when the other is closed on a reflection coefficient (independent reference)
const gammaIn = (s, gl) => cadd(s.s11, cdiv(cmul(cmul(s.s12, s.s21), gl), csub(c(1), cmul(s.s22, gl))));
const gammaOut = (s, gs) => cadd(s.s22, cdiv(cmul(cmul(s.s12, s.s21), gs), csub(c(1), cmul(s.s11, gs))));
const onCircle = (circle, deg) => c(circle.cx + circle.rad * Math.cos(deg * Math.PI / 180), circle.cy + circle.rad * Math.sin(deg * Math.PI / 180));
const randomDevice = (rnd) => ({
  s11: polarC(between(rnd, 0.05, 0.95), between(rnd, -180, 180)), s12: polarC(logBetween(rnd, 0.01, 0.3), between(rnd, -180, 180)),
  s21: polarC(logBetween(rnd, 0.5, 6), between(rnd, -180, 180)), s22: polarC(between(rnd, 0.05, 0.95), between(rnd, -180, 180)),
});
// BFG33G at 2 GHz, Dellsperger example 13
const BFG = { s11: polarC(0.121, -149), s12: polarC(0.108, 59.4), s21: polarC(3.756, 78.9), s22: polarC(0.41, -54.5) };
const BFG_NOISE = { nfmin: 3.6, gopt: polarC(0.42, 39.1), rn: 0.98 };

test('Dellsperger example 13 (BFG33G, 2 GHz): K, maximum gain, output for Zs = 50 + j30 Ω', () => {
  const fig = amp.figures(BFG);
  shown(fig.k, 1.17, 2, 'K');
  shown(fig.magDb, 12.94, 2, 'Gmax');
  same(fig.unconditional, true);
  const gs = rf.zToGamma(c(50, 30), 50);
  close(gs, c(0.083, 0.275), 4e-3, 'ΓS');
  const g2 = amp.powerGains(BFG, gs, c(0, 0)).gout;
  shown(g2.re, 0.136, 3, 'Re Γ2'); shown(g2.im, -0.392, 3, 'Im Γ2');
  close(g2, gammaOut(BFG, gs), EXACT);
  close(rf.gammaToZ(g2, 50), c(45.987, -43.54), TOL, 'Z2');
});
test('example 13: available gain ≈ 12 dB and NF ≈ 3.85 dB for Zs = 50 + j30 Ω (ADS values from the document)', () => {
  const gs = rf.zToGamma(c(50, 30), 50);
  const gl = cconj(gammaOut(BFG, gs));                       // output conjugate-matched
  const g = amp.powerGains(BFG, gs, gl);
  close(10 * Math.log10(g.ga), 12.005, 2e-3, 'available gain');
  close(g.gt, g.ga, EXACT, 'matched output: GT = GA');
  close(amp.noiseFigure(BFG_NOISE, gs), 3.852, 2e-3, 'noise figure');
});
test('stability circles: |Γ| = 1 at the other port, correct stable side', () => {
  const rnd = prng(1313);
  for (let n = 0; n < 200; n += 1) {
    const s = randomDevice(rnd);
    for (const plane of ['source', 'load']) {
      const circle = amp.stabilityCircle(s, plane);
      const seen = (g) => Math.hypot(...Object.values(plane === 'load' ? gammaIn(s, g) : gammaOut(s, g)));
      for (const a of [10, 100, 190, 280]) close(seen(onCircle(circle, a)), 1, 1e-8, `plane ${plane}`);
      const centreSeen = seen(c(circle.cx, circle.cy));
      if (Number.isFinite(centreSeen)) same(circle.stableInside, centreSeen < 1);
    }
  }
});
test('K > 1 and |Δ| < 1 is equivalent to μ > 1 (Edwards and Sinsky)', () => {
  const rnd = prng(77);
  let stable = 0;
  for (let n = 0; n < 500; n += 1) {
    const fig = amp.figures(randomDevice(rnd));
    same(fig.unconditional, fig.muLoad > 1);
    same(fig.muLoad > 1, fig.muSource > 1);
    if (fig.unconditional) stable += 1;
  }
  ok(stable > 20 && stable < 480, `unbalanced sample (${stable} stable)`);
});
test('gain circles: the gain computed on the circle is the requested gain', () => {
  const rnd = prng(2718);
  const devices = [BFG];
  while (devices.length < 60) { const s = randomDevice(rnd); if (amp.figures(s).unconditional) devices.push(s); }
  for (const s of devices) {
    const fig = amp.figures(s);
    for (const back of [0.3, 1, 3]) {
      const db = fig.magDb - back;
      const g = 10 ** (db / 10);
      const op = amp.gainCircle(s, 'operating', db);
      const av = amp.gainCircle(s, 'available', db);
      for (const a of [20, 140, 260]) {
        const gl = onCircle(op, a);
        close(mod2(s.s21) * (1 - mod2(gl)) / ((1 - mod2(gammaIn(s, gl))) * mod2(csub(c(1), cmul(s.s22, gl)))), g, 1e-8, 'operating gain');
        const gs = onCircle(av, a);
        close(mod2(s.s21) * (1 - mod2(gs)) / (mod2(csub(c(1), cmul(s.s11, gs))) * (1 - mod2(gammaOut(s, gs)))), g, 1e-8, 'available gain');
      }
    }
    same(amp.gainCircle(s, 'operating', fig.magDb + 0.5), null);
    close(amp.gainCircle(s, 'available', fig.magDb).rad, 0, 1e-5, 'at maximum gain the circle shrinks to a point');
    for (const [kind, sii] of [['unilateral-source', s.s11], ['unilateral-load', s.s22]]) {
      const maxDb = -10 * Math.log10(1 - mod2(sii));
      const circle = amp.gainCircle(s, kind, maxDb - 1);
      for (const a of [45, 200]) { const gm = onCircle(circle, a); close((1 - mod2(gm)) / mod2(csub(c(1), cmul(sii, gm))), 10 ** ((maxDb - 1) / 10), 1e-8, kind); }
      same(amp.gainCircle(s, kind, maxDb + 0.2), null);
    }
  }
});
test('simultaneous conjugate match: Γin = ΓS*, Γout = ΓL*, gain = MAG', () => {
  const rnd = prng(4);
  let done = 0;
  while (done < 60) {
    const s = done === 0 ? BFG : randomDevice(rnd);
    const fig = amp.figures(s);
    const m = amp.conjugateMatch(s);
    if (!fig.unconditional) { same(m, null); continue; }
    done += 1;
    ok(Math.hypot(m.gs.re, m.gs.im) < 1 && Math.hypot(m.gl.re, m.gl.im) < 1, 'termination outside the disc');
    close(gammaIn(s, m.gl), cconj(m.gs), 1e-7); close(gammaOut(s, m.gs), cconj(m.gl), 1e-7);
    const g = amp.powerGains(s, m.gs, m.gl);
    close(g.gt, fig.mag, 1e-7, 'GT = MAG'); close(g.ga, fig.mag, 1e-7); close(g.gp, fig.mag, 1e-7);
  }
});
test('noise figure circles', () => {
  const fmin = 10 ** (BFG_NOISE.nfmin / 10);
  for (const nf of [3.7, 3.8, 3.9, 4.0, 6]) {
    const circle = amp.noiseCircle(BFG_NOISE, nf);
    for (const a of [0, 95, 190, 300]) {
      const gs = onCircle(circle, a);
      const f = fmin + 4 * BFG_NOISE.rn * mod2(csub(gs, BFG_NOISE.gopt)) / ((1 - mod2(gs)) * mod2(cadd(c(1), BFG_NOISE.gopt)));
      close(10 * Math.log10(f), nf, 1e-9, `NF = ${nf} dB`);
      close(amp.noiseFigure(BFG_NOISE, gs), nf, 1e-9);
    }
  }
  const least = amp.noiseCircle(BFG_NOISE, 3.6);
  close(c(least.cx, least.cy), BFG_NOISE.gopt, EXACT); close(least.rad, 0, 1e-6);
  same(amp.noiseCircle(BFG_NOISE, 3.5), null);
  close(amp.noiseFigure(BFG_NOISE, BFG_NOISE.gopt), 3.6, EXACT);
});
test('S parameters interpolated from a .s2p, and saved in the project', () => {
  const ts = io.parseTouchstone(`${s2pText('MA', 'GHz', 1e9, 50)}\n0.9 1.60 0.63 26 0.98\n1.8 1.90 0.52 51 0.72\n`);
  const at = amp.deviceAt(ts, 850e6);
  const a = twoPort(700e6, 50);
  const b = twoPort(1e9, 50);
  close(at.s.s21, cadd(cscale(a.s21, 0.5), cscale(b.s21, 0.5)), 1e-9);
  close(amp.deviceAt(ts, 1e9).s.s11, b.s11, 1e-9);
  close(amp.deviceAt(ts, 9e9).s.s22, twoPort(2.5e9, 50).s22, 1e-9);          // frozen outside the range
  close(amp.deviceAt(ts, 1.35e9).noise.nfmin, 1.75, EXACT);
  same(amp.deviceAt(io.parseTouchstone(s2pText('MA', 'GHz', 1e9, 50)), 1e9).noise, null);
  const p = { ...fullProject(), amp: { s: BFG, noise: BFG_NOISE, stab: { source: true }, gains: [{ kind: 'available', db: 12 }, { kind: 'bogus', db: 1 }], nfs: [3.8, 'x'] } };
  const back = io.decodeLink(io.encodeLink(p)).amp;
  close(back.s.s21, BFG.s21, EXACT); close(back.noise.gopt, BFG_NOISE.gopt, EXACT);
  same(back.stab.source, true); same(back.stab.load, false); same(back.gains.length, 1); same(back.nfs.join(), '3.8');
  same(io.normalizeProject({ amp: { s: { s11: c(0, 0) } } }).amp, null);
  same(io.normalizeProject(fullProject()).amp, null);
});
test('per-frequency gain table of an .s2p: K, μ, MAG, MSG and return loss (independent forms)', () => {
  const rnd = prng(2026);
  const devices = [BFG];
  while (devices.length < 40) devices.push(randomDevice(rnd));
  const pm = (z) => `${Math.sqrt(mod2(z))} ${Math.atan2(z.im, z.re) * 180 / Math.PI}`;
  const text = ['# GHz S MA R 50', ...devices.map((s, i) => `${i + 1} ${pm(s.s11)} ${pm(s.s21)} ${pm(s.s12)} ${pm(s.s22)}`)].join('\n');
  const rows = amp.table(io.parseTouchstone(text));
  same(rows.length, devices.length);
  close(rows[0].k, 1.17, 5e-3, 'K of the BFG33G (ex. 13)');
  close(rows[0].magDb, 12.94, 2e-3, 'Gmax of the BFG33G (ex. 13)');
  let conditional = 0;
  rows.forEach((row, i) => {
    const s = devices[i];
    close(row.f, (i + 1) * 1e9, 1e-12);
    const m = (z) => Math.sqrt(mod2(z));
    const delta = csub(cmul(s.s11, s.s22), cmul(s.s12, s.s21));
    const k = (1 - mod2(s.s11) - mod2(s.s22) + mod2(delta)) / (2 * m(s.s12) * m(s.s21));
    close(row.k, k, 1e-9, 'K');
    close(row.msgDb, 10 * Math.log10(m(s.s21)) - 10 * Math.log10(m(s.s12)), 1e-9, 'MSG');   // power ratio |S21| / |S12|
    if (k >= 1) close(row.magDb, 10 * Math.log10(m(s.s21) / m(s.s12) / (k + Math.sqrt(k * k - 1))), 1e-9, 'MAG');
    else { same(row.magDb, null); conditional += 1; }
    close(row.s21Db, 20 * Math.log10(m(s.s21)), 1e-9); close(row.s12Db, 20 * Math.log10(m(s.s12)), 1e-9);
    close(row.rl11, -20 * Math.log10(m(s.s11)), 1e-9); close(row.rl22, -20 * Math.log10(m(s.s22)), 1e-9);
    // μ is the distance from the centre of the chart to the load-plane stability circle
    const circle = amp.stabilityCircle(s, 'load');
    close(row.mu, Math.abs(Math.hypot(circle.cx, circle.cy) - circle.rad) * (circle.stableInside === (Math.hypot(circle.cx, circle.cy) < circle.rad) ? 1 : -1), 1e-9, 'μ');
  });
  ok(conditional > 3 && conditional < 37, `unbalanced sample (${conditional} conditional)`);
});
test('circles CSV export: every row read back gives a circle with the announced property', () => {
  const p = { ...fullProject(), circles: { vswr: [2, 5], gamma: [0.2, 0.5], q: [0.5, 3] }, amp: { s: BFG, noise: BFG_NOISE, stab: { source: true, load: true }, gains: [{ kind: 'available', db: 11 }, { kind: 'operating', db: 12 }, { kind: 'unilateral-source', db: -0.01 }], nfs: [3.9] } };
  const lines = io.circlesCsv(p, ',').trim().split('\n');
  same(lines[0], 'type,value,plane,center_re,center_im,radius,note');
  const rows = lines.slice(1).map((line) => { const f = line.split(','); return { kind: f[0], value: Number(f[1]), plane: f[2], circle: { cx: Number(f[3]), cy: Number(f[4]), rad: Number(f[5]) }, note: f[6] }; });
  same(rows.length, 2 + 2 + 4 + 2 + 3 + 1);
  const zOf = (g) => cdiv(cadd(c(1), g), csub(c(1), g));
  for (const row of rows) {
    for (const deg of [20, 140, 255]) {
      const g = onCircle(row.circle, deg);
      const m = Math.sqrt(mod2(g));
      if (row.kind === 'VSWR') close((1 + m) / (1 - m), row.value, 1e-7, 'VSWR');
      else if (row.kind === '|gamma|') {
        close(m, row.value, 1e-9, '|gamma|');
        close(Number(row.note.replace(' dB', '')), 20 * Math.log10(row.value), 1e-3, '|gamma| in dB');
      }
      else if (row.kind === 'Q') {
        if (m >= 1) continue;                                   // only the part of the arc inside the chart
        const z = zOf(g);
        if ((z.im > 0) === row.note.includes('> 0')) close(Math.abs(z.im) / z.re, row.value, 1e-6, 'Q');
      } else if (row.kind === 'stability') close(Math.sqrt(mod2(row.plane === 'source' ? gammaOut(BFG, g) : gammaIn(BFG, g))), 1, 1e-6, 'stability boundary');
      else if (row.kind === 'noise') close(amp.noiseFigure(BFG_NOISE, g), row.value, 1e-6, 'NF');
      else if (row.kind === 'gain available') close(10 * Math.log10(amp.powerGains(BFG, g, c(0, 0)).ga), row.value, 1e-6, 'GA');
      else if (row.kind === 'gain operating') close(10 * Math.log10(amp.powerGains(BFG, c(0, 0), g).gp), row.value, 1e-6, 'GP');
      else if (row.kind === 'gain unilateral-source') close(10 * Math.log10((1 - mod2(g)) / mod2(csub(c(1), cmul(BFG.s11, g)))), row.value, 1e-6, 'GS');
      else throw new Error(`unexpected type: ${row.kind}`);
    }
  }
  same(io.circlesCsv(fullProject()).trim().split('\n').length >= 1, true);
  same(io.circlesCsv({ ...fullProject(), circles: { vswr: [], q: [] }, amp: null }).trim(), 'type;value;plane;center_re;center_im;radius;note');
});
test('CITI file: same content as the equivalent .s2p, in MAGANGLE, DBANGLE and RI, with noise', () => {
  const ref = io.parseTouchstone(s2pText('RI', 'Hz', 1, 75));
  const block = (rows) => `BEGIN\r\n${rows.join('\r\n')}\r\nEND`;
  for (const fmt of ['MAGANGLE', 'DBANGLE', 'RI']) {
    const pair = (z) => fmtPair(z, fmt === 'MAGANGLE' ? 'MA' : fmt === 'DBANGLE' ? 'DB' : 'RI').replace(' ', ', ');
    const col = (key) => block(twoPortFreqs.map((f) => pair(twoPort(f, 75)[key])));
    const text = ['# Created for the tests', '', 'CITIFILE A.01.00', 'NAME DATA', `VAR freq MAG ${twoPortFreqs.length}`,
      `DATA S[1,1] ${fmt}`, `DATA S[1,2] ${fmt}`, `DATA S[2,1] ${fmt}`, `DATA S[2,2] ${fmt}`, 'DATA PortZ[1] MAGANGLE',
      'VAR_LIST_BEGIN', ...twoPortFreqs.map((f) => `   ${f}`), 'VAR_LIST_END',
      col('s11'), col('s12'), col('s21'), col('s22'), block(twoPortFreqs.map(() => '75, 0')),
      '', 'CITIFILE A.01.00', 'NAME OTHER', 'VAR freq MAG 1', 'DATA k MAG', 'VAR_LIST_BEGIN', '1', 'VAR_LIST_END', 'BEGIN', '9', 'END'].join('\r\n');
    const ts = io.parseCiti(text);
    same(ts.ports, 2); same(ts.z0, 75); same(ts.points.length, ref.points.length); same(ts.noise.length, 0);
    ts.points.forEach((pt, k) => {
      close(pt.f, ref.points[k].f, 1e-12);
      for (const key of ['s11', 's21', 's12', 's22']) close(pt.s[key], ref.points[k].s[key], 1e-9, `${fmt} ${key}`);
    });
  }
  // BFG33G : the first two frequencies of the CITI example shipped with Smith, against the manufacturer .s2p lines
  const bfg = io.parseCiti(['CITIFILE A.01.00', 'NAME SP1.SP', 'VAR freq MAG 2',
    'DATA S[1,1] MAGANGLE', 'DATA S[1,2] MAGANGLE', 'DATA S[2,1] MAGANGLE', 'DATA S[2,2] MAGANGLE', 'DATA PortZ[1] MAGANGLE', 'DATA Sopt MAGANGLE', 'DATA Rn MAG', 'DATA NFmin MAG',
    'VAR_LIST_BEGIN', '1e+008', '2e+008', 'VAR_LIST_END',
    'BEGIN', '0.813, -11.9', '0.752, -23.5', 'END', 'BEGIN', '0.012, 79.3', '0.022, 72', 'END',
    'BEGIN', '12.673, 164.5', '12.218, 151.5', 'END', 'BEGIN', '0.941, -11.5', '0.867, -21.3', 'END',
    'BEGIN', '50, 0', '50, 0', 'END', 'BEGIN', '0.528, 5.3', '0.528, 5.3', 'END', 'BEGIN', '59', '59', 'END', 'BEGIN', '3.1', '3.1', 'END'].join('\n'));
  const s2p = io.parseTouchstone('# MHz S MA R 50\n100 .813 -11.9 12.673 164.5 .012 79.3 .941 -11.5\n200 .752 -23.5 12.218 151.5 .022 72.0 .867 -21.3\n! Noise data:\n500 3.10 .528 5.30 1.18\n');
  bfg.points.forEach((pt, k) => { close(pt.f, s2p.points[k].f, 1e-12); for (const key of ['s11', 's21', 's12', 's22']) close(pt.s[key], s2p.points[k].s[key], 1e-12, key); });
  same(bfg.noise.length, 2);
  close(bfg.noise[0].nfmin, 3.1, EXACT); close(bfg.noise[0].gopt, s2p.noise[0].gopt, 1e-12); close(bfg.noise[0].rn, s2p.noise[0].rn, 1e-12, 'Rn in ohms scaled to rn');
  close(amp.table(bfg)[0].k, amp.table(s2p)[0].k, 1e-12);
  // one port, SEG_LIST, and errors
  const one = io.parseCiti('CITIFILE A.01.01\nNAME MEMORY\nVAR FREQ MAG 3\nDATA S[1,1] RI\nSEG_LIST_BEGIN\nSEG 1e9 2e9 3\nSEG_LIST_END\nBEGIN\n0.5,0\n0,0.5\n-0.25,0\nEND\n');
  same(one.ports, 1); same(one.z0, 50); close(one.points[1].f, 1.5e9, 1e-12); close(one.points[1].s, c(0, 0.5), EXACT);
  for (const [text, word] of [['# nothing', 'CITIFILE'], ['CITIFILE A.01.00\nDATA S[1,1] RI\nVAR_LIST_BEGIN\n1\n2\nVAR_LIST_END\nBEGIN\n1,0\nEND', 'frequencies'], ['CITIFILE A.01.00\nDATA S[2,1] RI\nVAR_LIST_BEGIN\n1\nVAR_LIST_END\nBEGIN\n1,0\nEND', 'S[1,1]']]) {
    let message = '';
    try { io.parseCiti(text); } catch (err) { message = err.message; }
    ok(message.includes(word), `expected a message containing "${word}", got "${message}"`);
  }
});
test('thinned polyline: faithful to half a pixel, bounded in size, and clipped outside the view', () => {
  // distance from a point to the drawn path, by walking its segments (independent of the generator)
  const segments = (d) => {
    const out = [];
    let cur = null;
    for (const m of d.matchAll(/([ML])(-?[\d.]+) (-?[\d.]+)/g)) {
      const p = { x: Number(m[2]), y: Number(m[3]) };
      if (m[1] === 'L' && cur) out.push([cur, p]);
      cur = p;
    }
    return out;
  };
  const distance = (p, segs) => Math.min(...segs.map(([a, b]) => {
    const dx = b.x - a.x; const dy = b.y - a.y;
    const len = dx * dx + dy * dy;
    const u = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    return Math.hypot(p.x - a.x - u * dx, p.y - a.y - u * dy);
  }));
  // 50 000 points on a spiral that fits in the chart
  const spiral = [];
  for (let i = 0; i < 50000; i += 1) { const u = i / 49999; spiral.push(c(0.9 * u * Math.cos(40 * u), 0.9 * u * Math.sin(40 * u))); }
  const d = Chart.polyD(view600, spiral);
  const segs = segments(d);
  ok(segs.length < 12000, `${segs.length} segments for a spiral about 5000 px long`);
  ok(segs.length > 2000, `only ${segs.length} segments: the curve would look angular`);
  for (let i = 0; i < spiral.length; i += 97) {
    const p = { x: 300 + spiral[i].re * 262, y: 300 - spiral[i].im * 262 };
    ok(distance(p, segs) < 0.9, `point ${i} at ${distance(p, segs).toFixed(2)} px from the path`);
  }
  const end = { x: 300 + spiral[49999].re * 262, y: 300 - spiral[49999].im * 262 };
  ok(distance(end, segs) < 0.02, 'the last end point must be drawn exactly');
  // strongly zoomed view: what lies outside is dropped, what is visible is kept
  const cross = 0.9 * (6 * Math.PI / 40);                                       // the spiral crosses the real axis here (third turn)
  const zoomed = Chart.makeView(600, 600, 20000, 300 - cross * 20000, 300);     // centred on that crossing
  const dz = Chart.polyD(zoomed, spiral);
  const segz = segments(dz);
  ok(segz.length > 0 && dz.length < d.length, 'the zoomed path must be shorter than the full path');
  let visible = 0;
  for (let i = 0; i < spiral.length; i += 1) {
    const p = { x: zoomed.ox + spiral[i].re * zoomed.k, y: zoomed.oy - spiral[i].im * zoomed.k };
    if (p.x < 0 || p.x > 600 || p.y < 0 || p.y > 600) continue;
    visible += 1;
    if (visible % 7 === 0) ok(distance(p, segz) < 0.9, `visible point ${i} at ${distance(p, segz).toFixed(2)} px from the zoomed path`);
  }
  ok(visible > 50, `too few visible points to conclude (${visible})`);
  for (const [a, b] of segz) ok(Math.max(Math.abs(a.x), Math.abs(a.y), Math.abs(b.x), Math.abs(b.y)) < 40000, 'segment far outside the view was kept');
  // a curve entirely outside the view gives nothing; breaks are still honoured
  same(Chart.polyD(zoomed, [c(-0.5, 0), c(-0.6, 0.1), c(-0.7, 0)]), '');
  same(Chart.polyD(view600, [c(0, 0), c(0.0001, 0), c(0.0002, 0)]), 'M300 300L300.05 300');
});
test('trajectory of an element pushed to an extreme value: no jump and no sharp angle', () => {
  // an element with a huge or tiny value travels to the edge of the chart: the path must stay a smooth curve
  let checked = 0;
  for (const load of [c(2, 10), c(50, 0), c(20, -30), c(150, 80)]) {
    for (const conn of ['series', 'shunt']) {
      for (const [kind, unit] of [['C', 1e-12], ['L', 1e-9], ['R', 1]]) {
        for (const v of [1e-6, 1e-3, 0.1, 1, 10, 1e3, 1e5, 1e9]) {
          const p = { ...fullProject(), z0: 50, f0: 869e6, load: { kind: 'z', z: load }, elements: [{ kind, conn, value: v * unit }] };
          const path = net.trajectory(p, 0).map((s) => s.gamma);
          const tag = `${conn} ${kind} ${v * unit} on ${load.re}+j${load.im}`;
          ok(path.length < 600, `${path.length} points: ${tag}`);
          close(path[path.length - 1], net.inputAt(p).gamma, 1e-9, `end of the path: ${tag}`);
          for (let i = 1; i < path.length; i += 1) {
            const a = path[i - 1]; const b = path[i];
            ok(Math.hypot(b.re - a.re, b.im - a.im) < 0.03, `jump of ${Math.hypot(b.re - a.re, b.im - a.im).toFixed(3)}: ${tag}`);
            if (i < 2) continue;
            const z = path[i - 2];
            const u = [a.re - z.re, a.im - z.im]; const w = [b.re - a.re, b.im - a.im];
            if (Math.hypot(...u) < 1e-6 || Math.hypot(...w) < 1e-6) continue;
            const turn = Math.abs(Math.atan2(u[0] * w[1] - u[1] * w[0], u[0] * w[0] + u[1] * w[1])) * 180 / Math.PI;
            ok(turn < 12, `angle of ${turn.toFixed(0)}°: ${tag}`);
          }
          checked += 1;
        }
      }
    }
  }
  same(checked, 4 * 2 * 3 * 8);
});
test('settings: defaults, valid fields kept, doubtful values discarded', () => {
  const d = io.normalizePrefs(null);
  same(JSON.stringify(d), JSON.stringify({ z0: 50, f0: 1e9, colors: { z: null, y: null, sweep: null, traj: null, ring: null }, widths: { grid: 0.5, traj: 1, ring: 1, sweep: 1 }, slider: 0, eseries: 'E24', magnet: true, optLimits: { R: { min: null, max: null }, L: { min: null, max: null }, C: { min: null, max: null }, Z: { min: null, max: null }, N: { min: null, max: null } }, optSeries: { R: null, L: null, C: null }, mode: 'zy', units: 'norm', labels: { dp: true, tp: true, rings: true }, symbols: true, extended: false, shuntWord: null, plots: ['logmag', 'vswr', 'phase'], hidden: [], recent: [] }));
  same(JSON.stringify(io.normalizePrefs('x')), JSON.stringify(d));
  same(JSON.stringify(io.normalizePrefs({ colors: 3, widths: null, labels: 'no' })), JSON.stringify(d));
  const good = { z0: 75, f0: 2.4e9, colors: { z: '#AA0011', y: '#0011aa', sweep: null, traj: '#123456', ring: '#abcdef' }, widths: { grid: 0.5, traj: 3, ring: 1.5, sweep: 2 }, slider: 10, eseries: 'E96', magnet: true, optLimits: { R: { min: null, max: null }, L: { min: null, max: null }, C: { min: 5e-13, max: 1e-11 }, Z: { min: null, max: null }, N: { min: null, max: null } }, optSeries: { R: null, L: 'E12', C: 'E24' }, mode: 'y', units: 'abs', labels: { dp: false, tp: true, rings: false }, schemVertical: true, symbols: false, extended: true, shuntWord: 'shunt', plots: ['gd', 'zre', 'rl'], hidden: ['plots', 'card-amp'], recent: ['C:\\Users\\me\\Documents\\Filter', '/home/me/LNA'] };
  const kept = io.normalizePrefs(JSON.parse(JSON.stringify(good)));
  const { schemVertical, ...supported } = good;
  same(kept.schemVertical, undefined);
  same(JSON.stringify(kept), JSON.stringify({ ...supported, colors: { ...good.colors, z: '#aa0011' } }));
  same(JSON.stringify(io.normalizePrefs(kept)), JSON.stringify(kept));                       // idempotent
  const bad = io.normalizePrefs({ z0: -5, f0: 'abc', colors: { z: 'red', y: '#12345', sweep: 'url(x)', traj: '#12345g', ring: 7 }, widths: { grid: 0, traj: 99, ring: NaN, sweep: '2' }, slider: 3, eseries: 'E48', mode: 'both', units: 'ohm', labels: { dp: 0 }, schemVertical: 'yes', extended: 1, shuntWord: 'both', plots: ['smith', 7], hidden: 'plots', recent: 'C:\\x', extra: { evil: true } });
  same(JSON.stringify(bad), JSON.stringify(d));
  // The schematic and palette are stored as a single visibility setting.
  same(JSON.stringify(io.normalizePrefs({ hidden: ['palette', 'schematic'] }).hidden), JSON.stringify(['schematic']));
  same(JSON.stringify(io.normalizePrefs({ hidden: ['palette'] }).hidden), '[]');
  // hidden panels: unknown names and repeats dropped, kept in the order of PANELS
  same(JSON.stringify(io.normalizePrefs({ hidden: ['card-amp', 'chart', 'plots', 'plots', 7] }).hidden), JSON.stringify(['plots', 'card-amp']));
});
test('extended chart: the outer grid stays between |Γ| = 1 and the limit, on r < 0 circles or x arcs', () => {
  const view = Chart.makeView(800, 800, 150);                        // |gamma| = 2 fits in the view
  for (const sign of [1, -1]) {
    const g = Chart.outerGrid(view, sign, { limit: 2 });
    ok(g.d.length > 2000, 'outer grid is empty');
    same(g.labels.map((l) => l.text).join(' '), '−0.2 −0.5 −1 −2 −5');
    let onR = 0; let onX = 0;
    for (const m of g.d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)) {
      const gamma = Chart.toGamma(view, Number(m[1]), Number(m[2]));
      const mod = Math.hypot(gamma.re, gamma.im);
      ok(mod > 0.999 && mod < 2.01, `point at |Γ| = ${mod.toFixed(3)}`);
      // back to the plane it belongs to (impedance, or admittance for sign < 0), by the textbook formula
      const p = sign > 0 ? gamma : c(-gamma.re, -gamma.im);
      // every circle passes through gamma = 1, where z is infinitely sensitive to the 0.01 px rounding of the path
      if (Math.hypot(p.re - 1, p.im) < 0.08) continue;
      const z = cdiv(cadd(c(1), p), csub(c(1), p));
      const near = (v, list) => list.some((t) => Math.abs(v - t) < 0.02 * Math.max(1, Math.abs(t)));
      if (near(z.re, [-0.2, -0.5, -1, -2, -5])) onR += 1;
      else if (near(Math.abs(z.im), [0.2, 0.5, 1, 2, 5])) onX += 1;
      else throw new Error(`point off the grid: z = ${z.re.toFixed(3)} + j${z.im.toFixed(3)}`);
      ok(z.re < 0.02, `positive resistance outside the disc: ${z.re}`);
    }
    ok(onR > 200 && onX > 200, `unexpected split: ${onR} points on r, ${onX} on x`);
  }
  same(Chart.outerGrid(view, 1, { limit: 2, units: 'abs', z0: 50 }).labels.map((l) => l.text).join(' '), '−10 −25 −50 −100 −250');
});

/* ========================================================================== */
group('18. Multi-band matching');

/** |gamma| at the input of a cascade of series / shunt impedances and lines,
 *  by ABCD matrices from the input towards the load (independent of the engine). */
const gammaAbcd = (z0, zl, blocks) => {
  let m = [c(1), c(0), c(0), c(1)];
  for (const b of blocks) m = mMul(m, b);
  const z = mZin(m, zl);
  return Math.hypot(...Object.values(cdiv(csub(z, c(z0)), cadd(z, c(z0)))));
};
/** Lossless line of impedance zc, `deg` degrees at fref, seen at f, as an ABCD block. */
const lineBlock = (zc, deg, fref, f) => mLine(zc, 0, (deg * Math.PI / 180) * (f / fref));

test('worst reflection per band: engine against an ABCD cascade, sample by sample', () => {
  const zl = c(20, -30);
  const els = [L('series', 6e-9), C('shunt', 2.2e-12), TL(70, 40, 1e9)];
  const p = project(50, 1e9, zl, els);
  const bands = [{ start: 0.8e9, stop: 0.9e9 }, { start: 2.3e9, stop: 2.5e9 }, { start: 1.5e9, stop: 1.5e9 }];
  const report = net.bandReport(p, bands, 41);
  bands.forEach((b, k) => {
    let worst = -1; let fWorst = 0;
    const n = b.stop > b.start ? 41 : 1;
    for (let i = 0; i < n; i += 1) {
      const f = n === 1 ? b.start : b.start + (b.stop - b.start) * i / (n - 1);
      // ABCD runs from the input: the last element (nearest the source) comes first
      const g = gammaAbcd(50, zl, [lineBlock(70, 40, 1e9, f), mShunt(zCap(f, 2.2e-12)), mSeries(zInd(f, 6e-9))]);
      if (g > worst) { worst = g; fWorst = f; }
    }
    close(report[k].gammaMax, worst, EXACT, `band ${k + 1} max |Γ|`);
    close(report[k].fWorst, fWorst, EXACT, `band ${k + 1} worst frequency`);
    close(report[k].rlMin, -20 * Math.log10(worst), EXACT, `band ${k + 1} RL`);
    close(report[k].vswrMax, (1 + worst) / (1 - worst), EXACT, `band ${k + 1} VSWR`);
  });
});

test('one narrow band: the optimizer finds the closed-form L network', () => {
  // zl = 10 + j15, series X then shunt B into 50 ohm:
  // G = 10 / (10² + (15 + X)²) = 1/50  ->  15 + X = 20, X = 5 ohm ; B = 20 / 500 = 0.04 S
  const f = 1e9;
  const w0 = 2 * Math.PI * f;
  const p = project(50, f, c(10, 15), [{ ...L('series', 5e-9), opt: true }, { ...C('shunt', 2e-12), opt: true }]);
  const r = net.optimize(p, { bands: [{ start: f * 0.9999, stop: f * 1.0001 }], indices: [0, 1] });
  close(r.elements[0].value, 5 / w0, 1e-3, 'L');
  close(r.elements[1].value, 0.04 / w0, 1e-3, 'C');
  ok(r.after[0].rlMin > 40, `RL ${r.after[0].rlMin} dB`);
});

test('two bands: two-section dual-frequency transformer (Monzon), checked by ABCD', () => {
  // Closed form (Monzon 2003): sections of equal length theta = pi / (1 + f2/f1) at f1,
  // Z1 Z2 = Z0 RL. First check the formula itself through ABCD, then that the optimiser,
  // started far from it, finds a network of that family matched at both frequencies.
  const z0 = 50; const rl = 150; const f1 = 1e9; const f2 = 2.5e9;
  const th = Math.PI / (1 + f2 / f1);
  const a = z0 * (rl - z0) / (2 * Math.tan(th) ** 2);
  const zSrc = Math.sqrt(a + Math.sqrt(a * a + z0 ** 3 * rl));     // section on the source side
  const zLoad = z0 * rl / zSrc;
  const deg = th * 180 / Math.PI;
  for (const f of [f1, f2]) {
    const g = gammaAbcd(z0, c(rl), [lineBlock(zSrc, deg, f1, f), lineBlock(zLoad, deg, f1, f)]);
    ok(g < 1e-9, `closed form: |Γ| = ${g} at ${f} Hz`);
  }
  const p = project(z0, f1, c(rl), [{ ...TL(50, 45, f1), opt: true }, { ...TL(50, 45, f1), opt: true }]);
  const r = net.optimize(p, { bands: [{ start: f1 * 0.999, stop: f1 * 1.001 }, { start: f2 * 0.999, stop: f2 * 1.001 }], indices: [0, 1] });
  const [e0, e1] = r.elements;
  for (const f of [f1, f2]) {
    const g = gammaAbcd(z0, c(rl), [lineBlock(e1.zc, e1.deg, f1, f), lineBlock(e0.zc, e0.deg, f1, f)]);
    ok(-20 * Math.log10(g) > 35, `optimizer: RL ${(-20 * Math.log10(g)).toFixed(1)} dB at ${f} Hz`);
  }
  close(e0.zc * e1.zc, z0 * rl, 0.02, 'Z1·Z2 = Z0·RL');
});

test('the optimizer only changes the elements asked for, stays in range and repeats itself', () => {
  const els = [{ ...L('series', 8e-9), opt: true }, C('shunt', 3e-12), { ...L('series', 4e-9), off: true, opt: true }, { ...C('shunt', 1e-12), opt: true }];
  const p = project(50, 868e6, c(20, -30), els);
  const bands = [{ start: 863e6, stop: 870e6 }, { start: 2.4e9, stop: 2.4835e9 }];
  const r1 = net.optimize(p, { bands, indices: [0, 2, 3], starts: 4 });
  const r2 = net.optimize(p, { bands, indices: [0, 2, 3], starts: 4 });
  same(JSON.stringify(r1.elements), JSON.stringify(r2.elements), 'same seed, same result');
  same(r1.elements[1].value, 3e-12, 'unchecked element');
  same(r1.elements[2].value, 4e-9, 'disabled element');
  ok(r1.changes.every((ch) => ch.index === 0 || ch.index === 3), 'change outside the list');
  same(p.elements[0].value, 8e-9, 'original project changed');
  for (const ch of r1.changes) {
    const range = net.optParams(p.elements[ch.index], p).find((q) => q.key === ch.key);
    ok(ch.to >= range.lo && ch.to <= range.hi, `${ch.key} out of range: ${ch.to}`);
  }
  const worst = (rep) => Math.min(...rep.map((x) => x.rlMin));
  ok(worst(r1.after) >= worst(r1.before), 'result worse than the start');
  // the report of the result is the engine's own read-out of the returned network
  const again = net.bandReport({ ...p, elements: r1.elements }, bands);
  same(JSON.stringify(again), JSON.stringify(r1.after), 'report after');
});

test('optimizer without a band or an element: network unchanged, with a reason', () => {
  const p = project(50, 1e9, c(20, 10), [C('shunt', 1e-12)]);
  const a = net.optimize(p, { bands: [], indices: [0] });
  ok(a.reason && a.elements === p.elements, 'no band');
  const b = net.optimize(p, { bands: [{ start: 1e9, stop: 1.1e9 }], indices: [] });
  ok(b.reason && b.elements === p.elements && b.changes.length === 0, 'no element');
  same(net.optParams({ kind: 'RLC', conn: 'series', topology: 'series', r: 1, l: 1e-9, c: 1e-12 }, p).length, 0, 'RLC');
  same(net.optParams({ ...C('shunt', 1e-12), off: true }, p).length, 0, 'disabled');
});

test('project: bands and "Optimize" flags kept, bad values dropped', () => {
  const raw = {
    z0: 50, f0: 1e9, load: { kind: 'z', z: { re: 30, im: 0 } },
    elements: [{ kind: 'C', conn: 'shunt', value: 1e-12, opt: true }, { kind: 'L', conn: 'series', value: 1e-9, opt: 'yes' }],
    bands: { on: true, rlGoal: 15, list: [{ start: 2e9, stop: 1e9 }, { start: -1, stop: 5 }, null, { start: 3e9, stop: 3.1e9 }] },
  };
  const n = io.normalizeProject(raw);
  same(n.elements[0].opt, true, 'opt');
  same('opt' in n.elements[1], false, 'non-boolean opt');
  same(JSON.stringify(n.bands), JSON.stringify({ on: true, rlGoal: 15, list: [{ start: 1e9, stop: 2e9 }, { start: 3e9, stop: 3.1e9 }] }));
  same(JSON.stringify(io.normalizeProject({ z0: 50, f0: 1e9 }).bands), JSON.stringify({ on: false, rlGoal: 10, list: [] }), 'older project');
  same(io.normalizeProject({ bands: { on: true, list: [] } }).bands.on, false, 'on without a band');
  same(JSON.stringify(io.decodeLink(io.encodeLink(n)).bands), JSON.stringify(n.bands), 'link');
});

test('optimizer limits, per kind and per element, and preferred values', () => {
  const p = project(50, 1e9, c(10, 0), [{ kind: 'L', conn: 'series', value: 1e-9 }, { kind: 'C', conn: 'shunt', value: 1e-15 }]);
  const bands = [{ start: 0.99e9, stop: 1.01e9 }];
  const limits = { C: { min: 0.5e-12, max: 20e-12 }, L: { min: 1e-9, max: 10e-9 } };
  const r = net.optimize(p, { bands, indices: [0, 1], starts: 4, limits, series: { L: 'E24', C: 'E24' } });
  const [l, cap] = r.elements.map((e) => e.value);
  ok(l >= 1e-9 && l <= 10e-9 && cap >= 0.5e-12 && cap <= 20e-12, `out of limits: ${l} ${cap}`);
  const e24 = [1.0, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.7, 3.0, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1, 10];
  for (const v of [l, cap]) ok(e24.some((m) => Math.abs(v / 10 ** Math.floor(Math.log10(v)) - m) < 1e-6), `not E24: ${v}`);
  same(r.outOfRange, true, 'the 1 fF start is outside');
  ok(r.ideal !== null, 'continuous result reported');
  p.elements[1].lim = { min: 10e-12, max: null };
  const own = net.optimize(p, { bands, indices: [0, 1], starts: 4, limits });
  ok(own.elements[1].value >= 10e-12 * (1 - 1e-9), 'the element limit wins');
  ok(own.atLimit.includes(1), 'reported at its limit');
  ok(net.optimize(p, { bands, indices: [1], limits: { C: { min: null, max: 1e-12 } } }).reason, 'min above max');
});

test('project and preferences: limits and band styles kept, bad values dropped', () => {
  const n = io.normalizeProject({
    z0: 50, f0: 1e9,
    elements: [{ kind: 'C', conn: 'shunt', value: 1e-12, lim: { min: 1e-13, max: -1 } }],
    bands: { on: true, list: [{ start: 1e9, stop: 2e9, color: '#AA0000', width: 2, dash: 'dotted' }, { start: 3e9, stop: 4e9, color: 'red', width: 99, dash: 'x' }] },
  });
  same(JSON.stringify(n.elements[0].lim), JSON.stringify({ min: 1e-13, max: null }));
  same(JSON.stringify(n.bands.list[0]), JSON.stringify({ start: 1e9, stop: 2e9, color: '#aa0000', width: 2, dash: 'dotted' }));
  same(JSON.stringify(n.bands.list[1]), JSON.stringify({ start: 3e9, stop: 4e9 }));
  const d = io.normalizePrefs(null);
  same(d.optLimits.C.min, null, 'no default limit');
  same(d.optSeries.C, null, 'continuous by default');
});

group('19. Plot formats (group delay)');

test('group delay: short-circuited line = 2·l / v, flat over frequency', () => {
  // gamma = -exp(-j 2 beta l): tau = 2 * (deg / 360) / fref, here 90 deg at 1 GHz -> 0.5 ns
  const p = project(50, 1e9, c(0), [TL(50, 90, 1e9)]);
  const sw = net.sweep(p, { start: 0.5e9, stop: 3e9, points: 101, scale: 'lin' });
  const tau = net.groupDelay(sw.map((m) => m.f), sw.map((m) => m.gamma));
  for (const t of tau) close(t, 0.5e-9, 1e-9, "tau");
});

test('group delay: L-C cell, against the derivative of the phase computed by ABCD', () => {
  const zl = c(20, -30);
  const p = project(50, 1e9, zl, [L('series', 6e-9), C('shunt', 2.2e-12)]);
  const fs = [0.9e9, 1e9, 1.1e9];
  const gammas = fs.map((f) => {
    let m = [c(1), c(0), c(0), c(1)];
    for (const b of [mShunt(zCap(f, 2.2e-12)), mSeries(zInd(f, 6e-9))]) m = mMul(m, b);
    const z = mZin(m, zl);
    return cdiv(csub(z, c(50)), cadd(z, c(50)));
  });
  const tau = net.groupDelay(fs, gammas);
  // independent: finite difference of the ABCD phase over a tiny step at 1 GHz
  const ph = (f) => {
    let m = [c(1), c(0), c(0), c(1)];
    for (const b of [mShunt(zCap(f, 2.2e-12)), mSeries(zInd(f, 6e-9))]) m = mMul(m, b);
    const z = mZin(m, zl);
    const g = cdiv(csub(z, c(50)), cadd(z, c(50)));
    return Math.atan2(g.im, g.re);
  };
  const exact = -(ph(1e9 + 1e3) - ph(1e9 - 1e3)) / (2 * Math.PI * 2e3);
  ok(Math.abs(tau[1] - exact) < 0.05 * Math.abs(exact), `centre ${tau[1]} against ${exact}`);
  ok(Number.isFinite(tau[0]) && Number.isFinite(tau[2]), 'ends');
  const sw = net.sweep(p, { start: 0.9e9, stop: 1.1e9, points: 3, scale: 'lin' });
  const viaEngine = net.groupDelay(sw.map((m) => m.f), sw.map((m) => m.gamma));
  viaEngine.forEach((t, i) => close(t, tau[i], 1e-9, "engine"));
});

test('group delay: a zero or infinite Γ gives NaN without breaking its neighbours', () => {
  const t = net.groupDelay([1, 2, 3, 4], [c(0.5), c(0), c(0.5, 0.1), c(0.5, 0.2)]);
  ok(Number.isNaN(t[0]) && Number.isNaN(t[1]), 'gap');
  ok(Number.isFinite(t[2]) && Number.isFinite(t[3]), 'resumes');
  same(net.groupDelay([1], [c(0.5)]).length, 1);
  ok(Number.isNaN(net.groupDelay([1], [c(0.5)])[0]), 'single point');
});

/* ========================================================================== */
group('20. Project folder: name, zip archive, path rule');

// Independent paths: zlib computes the CRC-32, a zip reader written here (from the
// PKWARE APPNOTE layout) walks end record, central directory and local headers, and
// project-files.js (the Electron module) is loaded without Electron.
const zlib = createRequire(import.meta.url)('node:zlib');
const files = createRequire(import.meta.url)('./project-files.js');
const bytesOf = (s) => new Uint8Array(Buffer.from(s, 'utf8'));

test('CRC-32: same value as zlib (empty, ASCII, UTF-8, every byte value, 100 kB)', () => {
  const big = new Uint8Array(100000).map((_, i) => (i * 7919 + (i >> 3)) & 255);
  const all = new Uint8Array(256).map((_, i) => i);
  for (const data of [new Uint8Array(0), bytesOf('123456789'), bytesOf('Γ = 0,5 ∠ 30° — Ω'), all, big]) {
    same(Core.io.crc32(data), zlib.crc32(data), `length ${data.length}`);
  }
  same(Core.io.crc32(bytesOf('123456789')), 0xCBF43926, 'check value of the standard');
});

/** Reads a zip archive the way an unzip tool does: from the end record. */
const readZip = (buf) => {
  const v = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const eocd = buf.length - 22;
  same(v.getUint32(eocd, true), 0x06054B50, 'end record signature');
  const count = v.getUint16(eocd + 10, true);
  same(v.getUint16(eocd + 8, true), count, 'entries on this disk');
  const cdSize = v.getUint32(eocd + 12, true);
  const cdOffset = v.getUint32(eocd + 16, true);
  same(cdOffset + cdSize, eocd, 'central directory ends at the end record');
  const out = [];
  let at = cdOffset;
  for (let n = 0; n < count; n += 1) {
    same(v.getUint32(at, true), 0x02014B50, 'central header signature');
    const flags = v.getUint16(at + 8, true);
    const method = v.getUint16(at + 10, true);
    const crc = v.getUint32(at + 16, true);
    const csize = v.getUint32(at + 20, true);
    const usize = v.getUint32(at + 24, true);
    const nlen = v.getUint16(at + 28, true);
    const xlen = v.getUint16(at + 30, true);
    const klen = v.getUint16(at + 32, true);
    const local = v.getUint32(at + 42, true);
    const name = Buffer.from(buf.subarray(at + 46, at + 46 + nlen)).toString('utf8');
    // local header: same fields as the central one
    same(v.getUint32(local, true), 0x04034B50, 'local header signature');
    for (const [off, len] of [[4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [14, 4], [18, 4], [22, 4], [26, 2]]) {
      for (let k = 0; k < len; k += 1) same(buf[local + off + k], buf[at + 2 + off + k], `${name}: local byte ${off + k}`);
    }
    same(v.getUint16(local + 28, true), 0, 'local extra field');
    const lname = Buffer.from(buf.subarray(local + 30, local + 30 + nlen)).toString('utf8');
    same(lname, name, 'local name');
    const data = buf.subarray(local + 30 + nlen, local + 30 + nlen + csize);
    out.push({ name, flags, method, crc, csize, usize, xlen, klen, data, local, time: v.getUint16(at + 12, true), date: v.getUint16(at + 14, true) });
    at += 46 + nlen + xlen + klen;
  }
  same(at, eocd, 'central directory size');
  return out;
};

test('zip: headers read back byte by byte, stored data identical, UTF-8 names', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0, 255, 13, 10, 26, 10]);
  const entries = [
    { name: 'Filtre Γ/Filtre Γ.json', data: '{"z0":50}\n' },
    { name: 'Filtre Γ/images/chart.png', data: png },
    { name: 'Filtre Γ/data/empty.csv', data: '' },
  ];
  const zip = Core.io.zip(entries, new Date(2026, 10, 28, 14, 35, 42));
  // the core runs in its own realm: compare the tag, not the constructor
  same(Object.prototype.toString.call(zip), '[object Uint8Array]', 'bytes');
  const read = readZip(zip);
  same(read.length, 3, 'entry count');
  read.forEach((e, i) => {
    const expect = typeof entries[i].data === 'string' ? bytesOf(entries[i].data) : entries[i].data;
    same(e.name, entries[i].name, 'name');
    same(e.flags, 0x0800, 'flag bit 11 (UTF-8 name)');
    same(e.method, 0, 'method store');
    same(e.csize, expect.length, 'compressed size');
    same(e.usize, expect.length, 'size');
    same(e.crc, zlib.crc32(expect), 'CRC in the header');
    same(Buffer.from(e.data).toString('hex'), Buffer.from(expect).toString('hex'), 'content');
    same(e.time, (14 << 11) | (35 << 5) | 21, 'DOS time');
    same(e.date, ((2026 - 1980) << 9) | (11 << 5) | 28, 'DOS date');
  });
  same(read[0].local, 0, 'first local header at 0');
  // no date: 1980-01-01 00:00, still a valid archive
  const plain = readZip(Core.io.zip([{ name: 'a.txt', data: 'a' }]));
  same(plain[0].date, 0x21, 'default date');
  // an empty archive is the end record alone
  same(Core.io.zip([]).length, 22, 'empty archive');
});

test('project name: Windows-forbidden characters, reserved names, ends, length', () => {
  const good = ['Filtre passe-bas', 'LNA 2.4 GHz', 'Étude Γ', 'a', 'con-test', 'x'.repeat(100), 'COM0', 'nul_'];
  const bad = ['', '   ', 'a/b', 'a\\b', 'a:b', 'a*b', 'a?b', 'a"b', 'a<b', 'a>b', 'a|b', 'tab\there', ' lead', 'trail ', 'dot.', 'CON', 'con', 'Nul.txt', 'com1', 'LPT9', 'aux.json', 'x'.repeat(101), '.', '..'];
  for (const n of good) {
    same(Core.io.checkProjectName(n), '', `"${n}" refused`);
    ok(files.validName(n), `"${n}" refused by project-files.js`);
  }
  for (const n of bad) {
    ok(Core.io.checkProjectName(n) !== '', `"${n}" accepted`);
    ok(!files.validName(n), `"${n}" accepted by project-files.js`);
  }
  ok(/:/.test(Core.io.checkProjectName('a:b')), 'the message names the character');
  ok(/U\+0009/.test(Core.io.checkProjectName('tab\there')), 'control character shown by its code');
  ok(/CON/.test(Core.io.checkProjectName('CON')), 'reserved name quoted');
  same(Core.io.checkProjectName(42), Core.io.checkProjectName(''), 'not a string');
});

test('project folder: writes stay inside it (absolute, "..", drive, UNC, empty segments refused)', () => {
  const { resolveInside } = files;
  const cases = [
    [path.win32, 'C:\\Users\\me\\Documents\\Filtre'],
    [path.posix, '/home/me/Filtre'],
  ];
  for (const [p, root] of cases) {
    same(resolveInside(root, 'Filtre.json', p), p.join(root, 'Filtre.json'), 'file at the root');
    same(resolveInside(root, 'images/chart.png', p), p.join(root, 'images', 'chart.png'), 'sub-folder (/)');
    same(resolveInside(root, 'netlists\\Filtre.cir', p), p.join(root, 'netlists', 'Filtre.cir'), 'sub-folder (\\)');
    for (const rel of ['', '..', '../x.json', 'images/../../x', 'a/./b', 'a//b', 'a/', '/etc/passwd', '\\x', 'C:\\x', 'C:x', 'c:/x', '\\\\server\\share\\x', '//server/share/x', 'a\0b', 42, null, `${'a/'.repeat(600)}b`]) {
      same(resolveInside(root, rel, p), null, `${p === path.win32 ? 'win32' : 'posix'}: ${JSON.stringify(rel)}`);
    }
  }
  same(resolveInside('', 'a.json'), null, 'no root');
  same(resolveInside(path.win32.parse('C:\\x').root, 'a.json', path.win32), 'C:\\a.json', 'root of a drive');
});

test('project folder: a folder or its .json opens the project file', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smith-test-'));
  try {
    const dir = path.join(tmp, 'Filtre');
    fs.mkdirSync(path.join(dir, 'data'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'Filtre.json'), '{"z0":75}');
    fs.writeFileSync(path.join(dir, 'other.json'), '{}');
    const byDir = files.readProject(dir);
    same(byDir.name, 'Filtre'); same(byDir.dir, dir); same(byDir.text, '{"z0":75}');
    const other = files.readProject(path.join(dir, 'other.json'));
    same(other.name, 'other'); same(other.dir, dir);
    // a renamed folder with one .json still opens; with several and none of its name, nothing
    const lone = path.join(tmp, 'Renamed');
    fs.mkdirSync(lone);
    fs.writeFileSync(path.join(lone, 'Old name.json'), '{}');
    same(files.readProject(lone).name, 'Old name');
    fs.writeFileSync(path.join(lone, 'second.json'), '{}');
    same(files.readProject(lone), null, 'two candidates');
    same(files.readProject(path.join(dir, 'data')), null, 'no .json');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('project fields: name, author, description kept and bounded; old projects still open', () => {
  const p = io.normalizeProject({ name: '  LNA  ', author: 'T. B.', description: 'Ligne\nde test', z0: 50, f0: 1e9 });
  same(p.name, 'LNA'); same(p.author, 'T. B.'); same(p.description, 'Ligne\nde test');
  const long = io.normalizeProject({ name: 'n'.repeat(300), author: 'a'.repeat(300), description: 'd'.repeat(5000) });
  same(long.name.length, 100); same(long.author.length, 100); same(long.description.length, 2000);
  const wrong = io.normalizeProject({ name: 5, author: { x: 1 }, description: ['d'] });
  same(wrong.name, ''); same(wrong.author, ''); same(wrong.description, '');
  // a project saved before these fields existed
  const old = io.importProject(JSON.stringify({ z0: 50, f0: 1e9, load: { kind: 'z', z: { re: 25, im: 10 } }, elements: [{ kind: 'C', conn: 'series', value: 1e-12 }] }));
  same(old.name, ''); same(old.author, ''); same(old.description, '');
  same(old.elements.length, 1); same(old.load.z.re, 25);
  // round trip through the file format and the link
  const back = io.importProject(io.exportProject(p));
  same(back.name, 'LNA'); same(back.description, 'Ligne\nde test');
  same(io.decodeLink(io.encodeLink(p)).author, 'T. B.');
});

test('settings: recent project folders, most recent first, bounded, no repeat', () => {
  const list = Array.from({ length: 12 }, (_, i) => `C:\\P${i}`);
  same(JSON.stringify(io.normalizePrefs({ recent: list }).recent), JSON.stringify(list.slice(0, io.RECENT_MAX)));
  same(JSON.stringify(io.normalizePrefs({ recent: ['/a', '/a', 3, '', 'x'.repeat(1025), 'a\nb', '/b'] }).recent), JSON.stringify(['/a', '/b']));
});

// The desktop store (project-files.js) is exercised on real folders, in a temporary folder of the
// system (never in the project folder), removed at the end of each test.
const withTemp = (fn) => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'smith-test-'));
  try { fn(tmp); } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
};
const makeProject = (parent, name, text = '{}') => {
  const dir = path.join(parent, name);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, `${name}.json`), text);
  return dir;
};
const tmpLeft = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'));
const linkNotes = [];

test('project folder: every path segment must be a valid name (devices, streams, final dot or space)', () => {
  const root = path.win32 === path ? 'C:\\P' : '/p';
  for (const rel of ['data/CON.csv', 'data/con', 'aux.json', 'images/LPT1.png', 'a:b.txt', 'Filtre.json:hidden', 'images/x.', 'images/x ', ' images/x.svg', `${'n'.repeat(256)}.svg`]) {
    same(files.resolveInside(root, rel), null, JSON.stringify(rel));
  }
  for (const rel of ['images/plot-1-log-mag.svg', 'data/points.csv', `netlists/${'n'.repeat(100)}.cir`, 'console.json', 'Étude Γ.json']) {
    ok(files.resolveInside(root, rel) !== null, `${JSON.stringify(rel)} refused`);
  }
});

test('project folder: only folders picked by the user, remembered by the main process, can be opened', () => withTemp((tmp) => {
  const stateFile = path.join(tmp, 'userData', 'recent-projects.json');
  const a = makeProject(tmp, 'A');
  const b = makeProject(tmp, 'B');
  const store = files.createProjectStore({ stateFile });
  // a folder named by the page alone is refused, even if it holds a project
  same(store.readRecent(a).error, 'denied', 'never opened');
  same(store.readRecent('A').error, 'none', 'relative path');
  same(store.readRecent(42).error, 'none', 'not a string');
  // picked in a dialog: read first, the root changes only on activate, and only to that folder
  const read = store.read(a);
  ok(read.ok && read.name === 'A' && read.dir === a, 'read');
  same(store.root, null, 'root unchanged by read');
  same(store.activate(b).error, 'denied', 'activate another folder');
  same(store.activate(a).dir, a, 'activate');
  same(store.root, a);
  same(store.activate(a).error, 'denied', 'activate twice');
  // kept by the main process, across restarts
  ok(JSON.parse(fs.readFileSync(stateFile, 'utf8')).recent.includes(a), 'state file');
  const again = files.createProjectStore({ stateFile });
  same(JSON.stringify(again.recent()), JSON.stringify([a]));
  ok(again.readRecent(a).ok, 'recent folder');
  same(again.readRecent(b).error, 'denied', 'folder never opened');
  // a damaged state file gives an empty list
  fs.writeFileSync(stateFile, '{ not json');
  same(files.createProjectStore({ stateFile }).recent().length, 0, 'damaged state');
  fs.writeFileSync(stateFile, JSON.stringify({ recent: ['relative', 3, a] }));
  same(JSON.stringify(files.createProjectStore({ stateFile }).recent()), JSON.stringify([a]), 'invalid entries');
  // create: only in a folder the user chose; the list stays bounded, most recent first
  const made = files.createProjectStore({ stateFile });
  same(made.create(tmp, 'C').error, 'parent', 'parent not chosen');
  made.addParent(tmp);
  same(made.create(tmp, 'CON').error, 'name');
  same(made.create(tmp, 'A').error, 'exists');
  for (let i = 0; i < 10; i += 1) ok(made.create(tmp, `P${i}`).ok, `create P${i}`);
  same(made.recent().length, 8, 'bounded');
  same(made.recent()[0], path.join(tmp, 'P9'), 'most recent first');
  same(made.root, path.join(tmp, 'P9'));
}));

test('several windows: one store each, one window per project, recents shared', () => withTemp((tmp) => {
  const recents = files.createRecents({ stateFile: path.join(tmp, 'ud', 'recent.json') });
  const open = new Map();
  const make = (id) => {
    const store = files.createProjectStore({
      recents, isOpenElsewhere: (dir) => [...open].some(([k, s]) => k !== id && s.root === dir),
    });
    open.set(id, store);
    return store;
  };
  const w1 = make(1);
  const w2 = make(2);
  const a = makeProject(tmp, 'A', 'a');
  const b = makeProject(tmp, 'B', 'b');
  ok(w1.read(a).ok); ok(w1.activate(a).ok, 'window 1 opens A');
  ok(w2.read(a).ok);
  same(w2.activate(a).error, 'open', 'A is already open in window 1');
  same(w2.root, null, 'window 2 unchanged');
  ok(w2.read(b).ok); ok(w2.activate(b).ok, 'window 2 opens B');
  // writes stay in the folder of their own window
  same(w1.write(b, 'x.json', '{}').error, 'root', 'window 1 cannot write into B');
  ok(w2.write(b, 'B.json', 'new').ok);
  same(fs.readFileSync(path.join(b, 'B.json'), 'utf8'), 'new');
  same(fs.readFileSync(path.join(a, 'A.json'), 'utf8'), 'a', 'A untouched');
  // a window that closes its project frees it
  w1.close();
  ok(w2.read(a).ok && w2.activate(a).ok, 'A free again');
  // recents are shared by both windows
  same(JSON.stringify(w1.recent()), JSON.stringify(w2.recent()), 'same recents');
  ok(w1.recent().includes(a) && w1.recent().includes(b), 'both remembered');
  same(w1.readRecent(b).ok, true, 'window 1 can read a project opened by window 2');
  // creating a project in a folder open elsewhere is refused
  w1.addParent(tmp);
  same(w1.create(tmp, 'A').error, 'exists', 'A already exists');
}));

test('project folder: a write names its folder; a late write of the previous project is refused', () => withTemp((tmp) => {
  const store = files.createProjectStore();
  store.addParent(tmp);
  same(store.write(tmp, 'x.json', '{}').error, 'none', 'no open folder');
  const a = store.create(tmp, 'A').dir;
  ok(store.write(a, 'A.json', 'first').ok, 'write in the open folder');
  same(store.write(undefined, 'A.json', 'x').error, 'root', 'no folder named');
  same(store.write(tmp, 'A.json', 'x').error, 'root', 'another folder');
  // B is read: the open folder is still A until the page activates B
  const b = makeProject(tmp, 'B', 'b');
  ok(store.read(b).ok);
  ok(store.write(a, 'A.json', 'second').ok, 'A still open');
  ok(store.activate(b).ok);
  same(store.write(a, 'A.json', 'late').error, 'root', 'late save of A');
  ok(!fs.existsSync(path.join(b, 'A.json')), 'nothing written in B');
  same(fs.readFileSync(path.join(a, 'A.json'), 'utf8'), 'second', 'A unchanged');
  // a folder without project: the open folder stays B
  fs.mkdirSync(path.join(tmp, 'Empty'));
  same(store.read(path.join(tmp, 'Empty')).error, 'none');
  same(store.root, b, 'root unchanged by a failed read');
  same(store.activate(path.join(tmp, 'Empty')).error, 'denied');
  ok(store.write(b, 'B.json', 'b2').ok);
  store.close();
  same(store.write(b, 'B.json', 'x').error, 'none', 'closed');
}));

test('project folder: links inside the folder are not followed (folder junction, file link)', () => withTemp((tmp) => {
  const outside = path.join(tmp, 'outside');
  fs.mkdirSync(outside);
  const store = files.createProjectStore();
  store.addParent(tmp);
  const root = store.create(tmp, 'P').dir;
  // a folder of the project that is a link to another folder (junction on Windows)
  let dirLink = true;
  try { fs.symlinkSync(outside, path.join(root, 'images'), process.platform === 'win32' ? 'junction' : 'dir'); } catch (err) { dirLink = false; linkNotes.push(`folder link not created (${err.code})`); }
  if (dirLink) {
    ok(fs.lstatSync(path.join(root, 'images')).isSymbolicLink(), 'lstat sees the link');
    same(files.prepareTarget(root, 'images/chart.svg'), null, 'through a folder link');
    same(store.write(root, 'images/chart.svg', '<svg/>').error, 'path');
    same(store.write(root, 'images/sub/chart.svg', '<svg/>').error, 'path', 'nothing created through the link');
    same(fs.readdirSync(outside).length, 0, 'outside untouched');
  }
  // a file of the project that is a link to a file outside
  const victim = path.join(outside, 'victim.txt');
  fs.writeFileSync(victim, 'keep');
  let fileLink = true;
  try { fs.symlinkSync(victim, path.join(root, 'P.json'), 'file'); } catch (err) { fileLink = false; linkNotes.push(`file link not created (${err.code})`); }
  if (fileLink) {
    same(store.write(root, 'P.json', 'overwrite').error, 'path', 'file link');
    same(fs.readFileSync(victim, 'utf8'), 'keep', 'target untouched');
  }
  // a project folder reached through a link is used by its real path
  const real = makeProject(tmp, 'Real');
  let rootLink = true;
  try { fs.symlinkSync(real, path.join(tmp, 'Alias'), process.platform === 'win32' ? 'junction' : 'dir'); } catch (err) { rootLink = false; }
  if (rootLink) {
    ok(files.prepareTarget(path.join(tmp, 'Alias'), 'data/points.csv') !== null, 'root that is a link');
    ok(fs.existsSync(path.join(real, 'data')), 'folder created in the real folder');
  }
  ok(dirLink || fileLink, 'no link could be created on this system');
}));

test('project folder: size limit counts UTF-8 bytes, not characters', () => withTemp((tmp) => {
  const store = files.createProjectStore({ maxWrite: 10 });
  store.addParent(tmp);
  const root = store.create(tmp, 'S').dir;
  same(files.byteLength('é'.repeat(6)), 12);
  same(files.byteLength(new Uint8Array(7)), 7);
  same(files.byteLength(42), null);
  same(store.write(root, 'a.txt', 'é'.repeat(6)).error, 'write', '6 characters, 12 bytes');
  ok(store.write(root, 'b.txt', 'abcdefghij').ok, '10 bytes');
  same(store.write(root, 'c.bin', new Uint8Array(11)).error, 'write', '11 bytes');
  ok(store.write(root, 'd.bin', new Uint8Array([1, 2, 3])).ok, 'bytes');
  same(fs.readFileSync(path.join(root, 'd.bin')).toString('hex'), '010203');
  same(store.write(root, 'e.txt', { length: 1 }).error, 'write', 'not text nor bytes');
  ok(!fs.existsSync(path.join(root, 'a.txt')) && !fs.existsSync(path.join(root, 'c.bin')), 'nothing written');
}));

test('project folder: atomic write retries a refused rename and never leaves a temporary file', () => withTemp((tmp) => {
  const failing = (times, code) => {
    let calls = 0;
    const f = Object.create(fs);
    f.renameSync = (a, b) => {
      calls += 1;
      if (calls <= times) { const e = new Error(code); e.code = code; throw e; }
      return fs.renameSync(a, b);
    };
    f.calls = () => calls;
    return f;
  };
  const target = path.join(tmp, 'P.json');
  fs.writeFileSync(target, 'old');
  const twice = failing(2, 'EPERM');
  files.writeAtomic(target, 'new', twice, { delay: 1 });
  same(fs.readFileSync(target, 'utf8'), 'new', 'written after 2 refusals');
  same(twice.calls(), 3);
  same(tmpLeft(tmp).length, 0, 'no temporary file');
  const always = failing(100, 'EBUSY');
  let threw = false;
  try { files.writeAtomic(target, 'never', always, { retries: 3, delay: 1 }); } catch (err) { threw = err.code === 'EBUSY'; }
  ok(threw, 'error after the last try');
  same(always.calls(), 4, '1 + 3 retries');
  same(fs.readFileSync(target, 'utf8'), 'new', 'previous file kept');
  same(tmpLeft(tmp).length, 0, 'temporary file removed');
  const other = failing(1, 'EXDEV');
  threw = false;
  try { files.writeAtomic(target, 'x', other, { delay: 1 }); } catch (err) { threw = true; }
  ok(threw && other.calls() === 1, 'other errors are not retried');
  same(tmpLeft(tmp).length, 0);
  // the temporary file is written, then the disk fails
  const full = Object.create(fs);
  full.writeFileSync = (file, data, opt) => { fs.writeFileSync(file, data.slice(0, 1), opt); const e = new Error('ENOSPC'); e.code = 'ENOSPC'; throw e; };
  threw = false;
  try { files.writeAtomic(target, 'abc', full); } catch (err) { threw = err.code === 'ENOSPC'; }
  ok(threw, 'disk full reported');
  same(tmpLeft(tmp).length, 0, 'partial temporary file removed');
  same(fs.readFileSync(target, 'utf8'), 'new');
}));

test('project folder: only the application page itself is the page of the app', () => {
  const index = path.join(os.tmpdir(), 'Smith app', 'index.html');
  const url = pathToFileURL(index).href;
  ok(files.sameDocument(url, index), 'same file');
  ok(files.sameDocument(`${url}#p1.abc`, index), 'with a link');
  ok(files.sameDocument(`${url}?x=1`, index), 'with a query');
  ok(!files.sameDocument(pathToFileURL(path.join(os.tmpdir(), 'Smith app', 'other.html')).href, index), 'other page');
  ok(!files.sameDocument('http://127.0.0.1/index.html', index), 'http');
  ok(!files.sameDocument('not a url', index), 'not a URL');
  ok(!files.sameDocument(undefined, index), 'nothing');
});
if (linkNotes.length) console.log(`        note: ${linkNotes.join('; ')}`);

/* ========================================================================== */
test('project folder: the recent list can be cleared, and a deleted project folder is made again on save', () => withTemp((tmp) => {
  const stateFile = path.join(tmp, 'userData', 'recent-projects.json');
  const store = files.createProjectStore({ stateFile });
  store.addParent(tmp);
  const a = store.create(tmp, 'A').dir;
  same(store.recent().length, 1, 'remembered');
  ok(store.clearRecent().ok, 'cleared');
  same(store.recent().length, 0, 'empty list');
  same(JSON.parse(fs.readFileSync(stateFile, 'utf8')).recent.length, 0, 'empty state file');
  fs.rmSync(a, { recursive: true });
  ok(store.write(a, 'A.json', '{}').ok, 'write after the folder was deleted');
  ok(fs.existsSync(path.join(a, 'A.json')), 'file written');
}));

test('project folder: renaming the open project renames its folder, its JSON and its netlists', () => withTemp((tmp) => {
  const store = files.createProjectStore({ stateFile: path.join(tmp, 'ud', 'recent.json') });
  store.addParent(tmp);
  const a = store.create(tmp, 'A').dir;
  ok(store.write(a, 'A.json', '{}').ok && store.write(a, 'netlists/A.cir', 'x').ok && store.write(a, 'images/chart.svg', '<svg/>').ok);
  fs.mkdirSync(path.join(tmp, 'Taken'));
  same(store.rename(a, 'A', 'Taken').error, 'exists', 'name already used');
  same(store.rename(a, 'A', 'a/b').error, 'name', 'invalid name');
  same(store.rename(tmp, 'A', 'B').error, 'root', 'wrong folder');
  const res = store.rename(a, 'A', 'B');
  const b = path.join(tmp, 'B');
  ok(res.ok && res.dir === b && store.root === b, 'renamed');
  ok(!fs.existsSync(a), 'old folder gone');
  ok(fs.existsSync(path.join(b, 'B.json')) && fs.existsSync(path.join(b, 'netlists', 'B.cir')) && fs.existsSync(path.join(b, 'images', 'chart.svg')), 'files followed');
  ok(!store.recent().includes(a) && store.recent().includes(b), 'recent list updated');
  ok(store.write(b, 'B.json', '{"x":1}').ok, 'writes go to the new folder');
}));

/* ========================================================================== */
group('21. Comparison traces (overlays)');

// Independent path: Γ = (Z − Z0) / (Z + Z0) and the gaps computed here from the definitions.
const gammaOf = (z, z0) => cdiv(csub(z, c(z0)), cadd(z, c(z0)));
const gapRef = (za, zb, z0) => {
  const a = gammaOf(za, z0);
  const b = gammaOf(zb, z0);
  const ma = Math.hypot(a.re, a.im);
  const mb = Math.hypot(b.re, b.im);
  let ph = (Math.atan2(a.im, a.re) - Math.atan2(b.im, b.re)) * 180 / Math.PI;
  while (ph >= 180) ph -= 360;
  while (ph < -180) ph += 360;
  return { dGamma: Math.hypot(a.re - b.re, a.im - b.im), dDb: 20 * Math.log10(ma / mb), dPhase: ph };
};
// a resonant antenna-like load: series R-L-C, 30 points from 800 MHz to 1 GHz
const rlcZ = (f) => { const w = 2 * Math.PI * f; return c(25, w * 40e-9 - 1 / (w * 0.8e-12)); };
const freqs = Array.from({ length: 30 }, (_, i) => 800e6 + i * 200e6 / 29);
const theory = freqs.map((f) => ({ f, z: rlcZ(f) }));
const measured = freqs.map((f, i) => ({ f, z: cadd(rlcZ(f), c(5 + (i % 3), 2)) }));

test('trace read-outs: Γ of each point, interpolated on Γ between points, null outside the range', () => {
  const ms = net.traceMetrics(theory, 50);
  same(ms.length, 30);
  close(ms[7].gamma, gammaOf(theory[7].z, 50), EXACT, 'Γ of a point');
  const f = (freqs[10] + freqs[11]) / 2;
  const mid = cadd(gammaOf(theory[10].z, 50), gammaOf(theory[11].z, 50));
  close(net.traceAt(theory, f, 50).gamma, c(mid.re / 2, mid.im / 2), EXACT, 'midpoint');
  // the same as a measured load with no element
  close(net.traceAt(theory, 905e6, 50).z, net.inputAt(project(50, 905e6, { kind: 'table', points: theory }), 905e6).z, EXACT, 'as a table load');
  same(net.traceAt(theory, 799e6, 50), null, 'below');
  same(net.traceAt(theory, 1.001e9, 50), null, 'above');
});

test('gap of two read-outs: |ΔΓ|, Δ|Γ| in dB, Δφ wrapped to [−180°, 180°), ΔZ', () => {
  const m = (z) => rf.metrics(rf.stFromZ(z), 50, 1e9);
  for (const [za, zb] of [[c(30, 40), c(75, -20)], [c(10, 5), c(10, -5)], [c(200, 300), c(20, 1)]]) {
    const d = net.compareMetrics(m(za), m(zb));
    const r = gapRef(za, zb, 50);
    close(d.dGamma, r.dGamma, EXACT, '|ΔΓ|');
    close(d.dDb, r.dDb, EXACT, 'Δ|Γ|');
    close(d.dPhase, r.dPhase, EXACT, 'Δφ');
    close(d.dZ, csub(za, zb), EXACT, 'ΔZ');
  }
  // across the negative real axis: +170° against −170° is −20°, not 340°
  const a = { gamma: K.polar(0.5, 170), z: c(1) };
  const b = { gamma: K.polar(0.5, -170), z: c(1) };
  close(net.compareMetrics(a, b).dPhase, -20, 1e-9, 'wrap');
  // matched reference: no ratio nor phase, the distance is |Γa|
  const d = net.compareMetrics(m(c(100)), m(c(50)));
  close(d.dGamma, 1 / 3, EXACT);
  ok(Number.isNaN(d.dDb) && Number.isNaN(d.dPhase), 'dB and phase undefined at Γ = 0');
});

test('report: a trace equal to the measured load has no gap; another trace has the gaps computed here', () => {
  const p = { ...project(50, 900e6, { kind: 'table', points: theory }), fmarks: [850e6, 2e9], overlays: [{ name: 'same', points: theory, color: '#e8890c' }, { name: 'meas', points: measured, color: '#8e44ad' }] };
  const rep = net.overlayReport(p);
  same(rep.length, 2);
  ok(rep[0].overall.maxGamma < 1e-12, `self gap ${rep[0].overall.maxGamma}`);
  same(rep[0].overall.count, 30);
  // matched reference everywhere: no ratio nor phase to report
  const flat = net.overlayReport({ ...project(50, 900e6, c(50)), overlays: [{ name: 'm', points: measured, color: '#e8890c' }] })[0].overall;
  ok(Number.isNaN(flat.maxDb) && Number.isNaN(flat.maxPhase), 'no dB nor phase gap to Γ = 0');
  // at f0 (between two points): both sides interpolated on Γ
  const ga = net.traceAt(measured, 900e6, 50).gamma;
  const gb = net.traceAt(theory, 900e6, 50).gamma;
  close(rep[1].f0.dGamma, Math.hypot(ga.re - gb.re, ga.im - gb.im), EXACT, 'gap at f0');
  // whole trace: max and RMS over the points of the trace
  const gaps = freqs.map((f, i) => gapRef(measured[i].z, theory[i].z, 50).dGamma);
  const max = Math.max(...gaps);
  close(rep[1].overall.maxGamma, max, EXACT, 'max');
  same(rep[1].overall.fMax, freqs[gaps.indexOf(max)], 'frequency of the max');
  close(rep[1].overall.rmsGamma, Math.sqrt(gaps.reduce((s, g) => s + g * g, 0) / gaps.length), EXACT, 'RMS');
  // markers: one inside the range, one outside
  ok(rep[1].marks[0] && rep[1].marks[1] === null, 'marker outside the trace');
});

test('report: the network is the reference unless a shown trace is marked ref; hidden traces are left out', () => {
  // network: series L on a 50 Ω load; reference trace: the theory file
  const base = { ...project(50, 900e6, c(50), [L('series', 5e-9)]), fmarks: [] };
  const toNet = net.overlayReport({ ...base, overlays: [{ name: 'm', points: measured, color: '#e8890c' }] });
  const zNet = net.inputAt(base, freqs[4]).z;
  const r = gapRef(measured[4].z, zNet, 50);
  close(net.compareTrace(measured, 50, (f) => (f === freqs[4] ? net.inputAt(base, f) : null)).maxGamma, r.dGamma, EXACT, 'to the network');
  same(net.compareReference({ ...base, overlays: [] }).index, -1);
  same(toNet[0].overall.count, 30);
  const withRef = { ...base, overlays: [{ name: 'm', points: measured, color: '#e8890c' }, { name: 't', points: theory, color: '#8e44ad', ref: true }] };
  same(net.compareReference(withRef).index, 1, 'reference trace');
  const rep = net.overlayReport(withRef);
  same(rep.length, 1, 'the reference has no line of its own');
  close(rep[0].overall.maxGamma, Math.max(...freqs.map((f, i) => gapRef(measured[i].z, theory[i].z, 50).dGamma)), EXACT, 'to the reference trace');
  withRef.overlays[1].hidden = true;
  same(net.compareReference(withRef).index, -1, 'hidden reference: back to the network');
  withRef.overlays[0].hidden = true;
  same(net.overlayReport(withRef).length, 0, 'hidden trace: no report');
  // a measured load covers only its range: no gap outside it
  const narrow = { ...project(50, 900e6, { kind: 'table', points: theory.slice(10, 20) }), overlays: [{ name: 'm', points: measured, color: '#e8890c' }] };
  same(net.overlayReport(narrow)[0].overall.count, 10, 'shared range only');
});

test('project: labels are kept, trimmed and dropped when invalid; old projects are unchanged', () => {
  const raw = {
    ...project(50, 1e9, c(50)),
    dps: [{ re: 50, im: 0, label: '  Antenna ' }, { re: 10, im: 5 }], dp: 0,
    elements: [{ kind: 'C', conn: 'shunt', value: 1e-12, label: 'Cmatch' }, { kind: 'L', conn: 'series', value: 1e-9, label: 42 }],
    circles: { vswr: [2, 3], gamma: [], q: [], names: { 'vswr:2': 'spec', 'vswr:9': 'ghost' } },
    fmarks: [1e9, 2e9], fmarkLabels: ['low', 7],
    bands: { on: true, rlGoal: 10, list: [{ start: 9e8, stop: 1e9, label: 'ISM' }] },
    overlays: [{ label: 'meas', points: [{ f: 1e9, z: c(50) }] }],
  };
  const p = io.normalizeProject(raw);
  same(p.dps[0].label, 'Antenna', 'dp label');
  same(p.dps[1].label, undefined, 'dp without label');
  same(p.elements[0].label, 'Cmatch', 'element label');
  same(p.elements[1].label, undefined, 'non-string label dropped');
  same(JSON.stringify(p.circles.names), '{"vswr:2":"spec"}', 'circle names only for existing circles');
  same(p.fmarkLabels.join('|'), 'low|', 'fmark labels');
  same(p.bands.list[0].label, 'ISM', 'band label');
  same(p.overlays[0].name, 'meas', 'overlay label becomes its name');
  const old = io.normalizeProject(project(50, 1e9, c(50)));
  ok(!('fmarkLabels' in old) && !('names' in old.circles), 'no label field on a project without labels');
  same(io.normalizeProject(io.parse(io.stringify(p))).elements[0].label, 'Cmatch', 'round trip');
});

test('project: overlays checked (at most 16, valid points, one colour each, one ref), kept by the file and the link', () => {
  const pts = [{ f: 2e9, z: c(50, 1) }, { f: -1, z: c(1) }, { f: 1e9, z: { re: NaN, im: 0 } }, { f: 1.5e9, z: c(20, -3) }];
  const raw = {
    ...project(50, 1e9, c(50)),
    overlays: [
      { name: 'A', points: pts, color: '#8E44AD', ref: true },
      { name: 'empty', points: [{ f: 0, z: c(1) }] },
      'junk',
      { name: 'B', points: pts, ref: true, hidden: true },
      { name: 'C', points: pts, color: 'red' },
      { name: 'D'.repeat(80), points: pts },
      { name: 'E', points: pts },
    ],
  };
  const p = io.normalizeProject(raw);
  same(p.overlays.length, 5, 'count');
  same(p.overlays.map((o) => o.name.length).join(), '1,1,1,60,1', 'names');
  same(p.overlays[0].points.length, 2, 'invalid points dropped');
  same(p.overlays[0].points[0].f, 1.5e9, 'sorted');
  same(p.overlays[0].color, '#8e44ad', 'colour kept');
  const colors = p.overlays.map((o) => o.color);
  same(new Set(colors).size, 5, `distinct colours ${colors}`);
  ok(colors.every((x) => /^#[0-9a-f]{6}$/.test(x)), 'valid colours');
  same(p.overlays.filter((o) => o.ref).length, 1, 'one ref');
  same(p.overlays[1].hidden, true, 'hidden kept');
  same(io.normalizeProject(project(50, 1e9, c(50))).overlays.length, 0, 'none');
  same(io.stringify(io.importProject(io.exportProject(p))), io.stringify(p), 'file');
  same(io.stringify(io.decodeLink(io.encodeLink(p))), io.stringify(p), 'link');
});

test('measurement files told apart by name and content: Touchstone (port 1 or 2), CITI, table', () => {
  const s1p = '# MHz S RI R 50\n100 0.2 0.1\n200 0 0.5\n';
  const r1 = io.readDataFile(s1p, 'a.s1p');
  same(r1.ports, 1);
  close(r1.points[1].z, c(30, 40), EXACT, 'Z of Γ = j0.5: 50·(1 + j0.5) / (1 − j0.5)');
  const s2p = '# GHz S RI R 50\n1 0.1 0 0.9 0 0.9 0 0.3 0.2\n';
  const r2 = io.readDataFile(s2p, 'd.s2p', { port: 2 });
  same(r2.ports, 2);
  ok(r2.device && r2.device.ports === 2, 'device kept');
  close(gammaOf(r2.points[0].z, 50), c(0.3, 0.2), 1e-12, 'S22 with port 1 matched');
  const csv = 'f (MHz);R;X\n100;50;10\n200;40;-5\n';
  const r3 = io.readDataFile(csv, 'z.csv');
  same(r3.ports, 0);
  same(r3.unit, 1e6);
  close(r3.points[0].z, c(50, 10), EXACT);
  const citi = 'CITIFILE A.01.00\nNAME X\nVAR FREQ MAG 1\nDATA S[1,1] RI\nVAR_LIST_BEGIN\n1e9\nVAR_LIST_END\nBEGIN\n0.5,0\nEND\n';
  const r4 = io.readDataFile(citi, 'x.cti');
  close(r4.points[0].z, c(150), EXACT, 'CITI');
});

test('every data-file button sits in a container that listens to its click', () => {
  const bound = /\[((?:'[\w-]+',? ?)+)\]\.forEach\(\(id\) => \$\(id\)\.addEventListener\('click'/.exec(html);
  ok(bound, 'listener list found');
  const ids = bound[1].match(/[\w-]+/g);
  const re = /data-file="(f-[\w-]+)"/g;
  let m;
  let n = 0;
  while ((m = re.exec(html))) {
    const before = html.slice(0, m.index);
    const last = Math.max(...ids.map((id) => before.lastIndexOf(`id="${id}"`)));
    ok(last >= 0, `${m[1]} is inside one of ${ids.join(', ')}`);
    n++;
  }
  ok(n > 0, 'some data-file buttons');
});

group('What\'s new (CHANGELOG.md)');
test('the changelog lists the version of package.json, newest first, and is embedded in the page', () => {
  const pkg = JSON.parse(readFileSync(join(here, 'package.json'), 'utf8'));
  const log = readFileSync(join(here, 'CHANGELOG.md'), 'utf8');
  const heads = [...log.matchAll(/^## (\d+\.\d+\.\d+) - \d{4}-\d{2}-\d{2}$/gm)].map((m) => m[1]);
  ok(heads.length > 0, 'version headings');
  same(heads[0], pkg.version);
  ok(html.includes(`{"v":"${pkg.version}"`), 'embedded in index.html');
});

/* --- ops: edits by name and index (MCP tools) ------------------------------------------ */
const { ops } = Core;
const deep = (a, b, label = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${label} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };
const fresh = (elements = []) => io.normalizeProject(project(50, 1e9, c(50), elements));
const throws = (fn, part) => { try { fn(); } catch (err) { ok(err.message.includes(part), `message "${err.message}" lacks "${part}"`); return; } throw new Error(`no error (expected "${part}")`); };

test('ops: a line given by its physical length gets the electrical length of the closed formula', () => {
  const p = fresh();
  const el = net.defaultElement('TL', 'series', p);
  Object.assign(el, ops.elementFields({ length_mm: 10, eps_eff: 4, fref: 1e9 }, el, p));
  // independent: theta = 360 * l * sqrt(er) * f / c = 360 * 0.01 * 2 * 1e9 / 299792458
  close(el.deg, 360 * 0.01 * 2 * 1e9 / 299792458, 1e-12, 'deg');
  same(el.er, 4, 'er kept');
  const back = ops.describeElementFields(el, p);
  close(back.lengthMm, 10, 1e-9, 'lengthMm back');
  close(back.velocityFactor, 0.5, 1e-12, 'vf');
  close(back.deg, el.deg, 1e-15, 'deg still given');
  throws(() => ops.elementFields({ length_mm: 5, deg: 10 }, el, p), 'not both');
  throws(() => ops.elementFields({ length_mm: 5 }, { kind: 'R' }, p), 'TL and STUB');
  // a stub keeps its own er and fref when only the length changes
  const stub = { ...net.defaultElement('STUB', 'open', p), er: 2.25, fref: 2e9 };
  close(ops.elementFields({ length_mm: 20 }, stub, p).deg, 360 * 0.02 * 1.5 * 2e9 / 299792458, 1e-12, 'stub deg');
});

test('ops: losses of L and C from esr or q, project f0 by default', () => {
  const p = fresh();
  const l = net.defaultElement('L', 'series', p);
  deep(ops.elementFields({ esr: 0.2 }, l, p).loss, { mode: 'esr', esr: 0.2 }, 'esr');
  deep(ops.elementFields({ q: 40 }, l, p).loss, { mode: 'q', q: 40, f: 1e9 }, 'q at f0');
  deep(ops.elementFields({ q: 40, qf: 2e9 }, l, p).loss, { mode: 'q', q: 40, f: 2e9 }, 'q at qf');
  throws(() => ops.elementFields({ esr: 1, q: 3 }, l, p), 'either');
  throws(() => ops.elementFields({ esr: 1 }, net.defaultElement('R', 'series', p), p), 'L and C only');
  // the loss is kept by the file, with the label
  const n = fresh([{ kind: 'C', conn: 'shunt', value: 1e-12, loss: { mode: 'q', q: 40, f: 1e9 }, label: 'Cx' }]);
  same(n.elements[0].loss.q, 40, 'loss kept'); same(n.elements[0].label, 'Cx', 'label kept');
});

test('ops: move, reorder and duplicate the elements', () => {
  const el = (v) => ({ kind: 'R', conn: 'series', value: v });
  const p = fresh([el(1), el(2), el(3), el(4)]);
  ops.moveElementTo(p, 0, 2);
  deep(p.elements.map((e) => e.value), [2, 3, 1, 4], 'move');
  ops.reorderElements(p, [3, 2, 1, 0]);
  deep(p.elements.map((e) => e.value), [4, 1, 3, 2], 'reorder');
  throws(() => ops.reorderElements(p, [0, 0, 1, 2]), 'once');
  p.elements[1].label = 'x';
  same(ops.duplicateElement(p, 1), 2, 'duplicate index');
  deep(p.elements.map((e) => e.value), [4, 1, 1, 3, 2], 'duplicate');
  ok(!p.elements[2].label && p.elements[1].label === 'x', 'label not copied');
  throws(() => ops.moveElementTo(p, 9, 0), 'from');
});

test('ops: lists of the project (data points, markers, circles, bands, sweep) with their labels', () => {
  const p = fresh();
  same(ops.editCollection(p, { collection: 'dps', action: 'add', value: c(20, 5), label: 'ant' }), 1, 'dp added');
  same(p.dp, 1, 'new dp is active'); deep(p.load.z, c(20, 5), 'load follows');
  ops.editCollection(p, { collection: 'dps', action: 'update', index: 0, label: 'ref' });
  ops.editCollection(p, { collection: 'dps', action: 'activate', index: 0 });
  deep(p.load.z, c(50), 'activate');
  throws(() => ops.editCollection(p, { collection: 'dps', action: 'remove', index: 5 }), 'index');
  ops.editCollection(p, { collection: 'fmarks', action: 'add', value: 9e8, label: 'low' });
  ops.editCollection(p, { collection: 'fmarks', action: 'add', value: 1.1e9 });
  deep(p.fmarkLabels, ['low'], 'labels aligned');
  ops.editCollection(p, { collection: 'fmarks', action: 'remove', index: 0 });
  ok(!p.fmarkLabels, 'labels dropped with the last label');
  ops.editCollection(p, { collection: 'circles.vswr', action: 'add', value: 2, label: 'spec' });
  ops.editCollection(p, { collection: 'circles.vswr', action: 'update', index: 0, value: 1.5 });
  deep(p.circles.names, { 'vswr:1.5': 'spec' }, 'name follows its circle');
  throws(() => ops.editCollection(p, { collection: 'circles.gamma', action: 'add', value: -10 }), 'between 0 and 1');
  ops.editCollection(p, { collection: 'bands', action: 'add', value: { start: 8e8, stop: 9e8 }, label: 'ISM' });
  ops.editCollection(p, { collection: 'bands', action: 'settings', value: { on: true, rlGoal: 15 } });
  ops.editCollection(p, { collection: 'sweep', action: 'update', value: { on: true, points: 51 } });
  const n = io.normalizeProject(p);
  same(n.bands.list[0].label, 'ISM', 'band'); same(n.bands.rlGoal, 15, 'goal'); same(n.bands.on, true, 'on');
  same(n.sweep.points, 51, 'sweep'); same(n.dps[0].label, 'ref', 'dp label'); deep(n.circles.vswr, [1.5], 'circle');
  throws(() => ops.editCollection(p, { collection: 'bands', action: 'add', value: { start: 1, stop: 2, bogus: 1 } }), 'unknown');
  throws(() => ops.editCollection(p, { collection: 'nothing', action: 'add' }), 'collection must be');
});

test('ops: overlay fields are checked, style kept by the file', () => {
  const f = ops.overlayFields({ label: ' meas ', color: '#AABBCC', style: { width: 2, dash: 'dashed', markers: true } });
  same(f.name, 'meas', 'label'); same(f.color, '#aabbcc', 'color');
  throws(() => ops.overlayFields({ color: 'red' }), '#rrggbb');
  throws(() => ops.overlayFields({ style: { width: 9 } }), '0.4 to 4');
  throws(() => ops.overlayFields({ bogus: 1 }), 'unknown');
  const p = io.normalizeProject({ ...project(50, 1e9, c(50)), overlays: [{ name: 'a', points: [{ f: 1e9, z: c(50) }], style: { width: 2, dash: 'dashed', markers: true } }, { name: 'b', points: [{ f: 1e9, z: c(50) }], style: { width: 99, dash: 'x' } }] });
  deep(p.overlays[0].style, { width: 2, dash: 'dashed', markers: true }, 'style'); ok(!p.overlays[1].style, 'bad style dropped');
});

test('ops: decimate keeps the ends and spreads the points evenly', () => {
  const pts = Array.from({ length: 101 }, (_, k) => ({ f: k }));
  const d = ops.decimate(pts, 11);
  same(d.length, 11, 'count'); same(d[0].f, 0, 'first'); same(d[10].f, 100, 'last'); same(d[5].f, 50, 'middle');
  same(ops.decimate(pts, 500), pts, 'no change below the limit'); same(ops.decimate(pts, undefined), pts, 'no limit');
  throws(() => ops.decimate(pts, 1), 'max_points');
});

const { analysis } = Core;
test('analysis: best match, and the band where the return loss reaches a goal (crossings interpolated)', () => {
  const rl = [5, 8, 12, 16, 12, 8, 5];
  const rows = rl.map((v, k) => ({ f: (k + 1) * 1e6, rl: v, vswr: 2 }));
  const r = analysis.traceStats(rows, { rlGoal: 10, f0: 3.2e6 });
  same(r.best.f, 4e6, 'best frequency'); close(r.best.s11Db, -16, 1e-12, 'S11 dB'); same(r.worst.rlDb, 5, 'worst');
  same(r.bands.length, 1, 'one band');
  // 10 dB is half way between 8 and 12 on both sides: 2.5 MHz and 5.5 MHz
  close(r.bands[0].fmin, 2.5e6, 1e-12, 'fmin'); close(r.bands[0].fmax, 5.5e6, 1e-12, 'fmax'); close(r.bands[0].width, 3e6, 1e-12, 'width');
  same(r.nearest.f, 3e6, 'nearest to f0');
  const two = analysis.traceStats([2, 12, 12, 2, 12, 12].map((v, k) => ({ f: k + 1, rl: v })), { rlGoal: 10 });
  same(two.bands.length, 2, 'two bands'); close(two.widest.width, 1.4, 1e-12, 'widest: 1.8 to 3.2'); close(two.bands[1].width, 1.2, 1e-12, 'second: 4.8 to 6');
  const open = analysis.traceStats([12, 12, 2].map((v, k) => ({ f: k + 1, rl: v })), { rlGoal: 10 });
  ok(open.bands[0].clippedLow && !open.bands[0].clippedHigh, 'band starting at the first sample');
  same(analysis.traceStats([], {}).count, 0, 'empty');
});
test('analysis: discrete values, the best of a list (series L cancels -j50 at 1 GHz)', () => {
  const p = project(50, 1e9, { re: 50, im: -50 }, [L('series', 1e-9)]);
  const r = analysis.optimizeDiscrete(p, { choices: [{ index: 0, key: 'value', values: [4e-9, 6e-9, 8e-9, 10e-9] }], freqs: [1e9] });
  same(r.elements[0].value, 8e-9, 'nearest to 7.958 nH'); same(r.changes.length, 1, 'one change'); same(r.combinations, 4, 'combinations');
  // independent: |Gamma| = |X| / |100 + jX| with X = 2 pi f L - 50
  const g = (l) => { const x = 2 * Math.PI * 1e9 * l - 50; return Math.hypot(x, 0) / Math.hypot(100, x); };
  close(r.worstReturnLossDbAfter, -20 * Math.log10(g(8e-9)), 1e-6, 'RL after');
  throws(() => analysis.optimizeDiscrete(p, { choices: [], freqs: [1e9] }), 'Nothing to choose');
});
test('analysis: tolerances, corners and a repeatable Monte-Carlo (25 ohm load + 25 ohm series R, +-10 %)', () => {
  const p = project(50, 1e9, { re: 25, im: 0 }, [R('series', 25)]);
  const v = [{ index: 0, key: 'value', rel: 0.1 }];
  const c = analysis.toleranceRun(p, { variations: v, freqs: [1e9], mode: 'corners' });
  same(c.count, 2, 'two corners'); same(c.runs.length, 3, 'nominal and corners');
  close(c.envelope[0].magMax, 2.5 / 97.5, 1e-9, 'worst |Gamma| = 2.5 / 97.5 (R = 22.5)'); close(c.envelope[0].magMin, 0, 1, 'nominal is matched');
  const m1 = analysis.toleranceRun(p, { variations: v, freqs: [1e9], mode: 'montecarlo', n: 50, seed: 3 });
  const m2 = analysis.toleranceRun(p, { variations: v, freqs: [1e9], mode: 'montecarlo', n: 50, seed: 3 });
  same(JSON.stringify(m1.envelope), JSON.stringify(m2.envelope), 'same seed, same result');
  ok(m1.envelope[0].magMax <= 2.5 / 97.5 + 1e-12, 'never beyond the corner');
  const abs = analysis.toleranceRun(p, { variations: [{ index: 0, key: 'value', abs: 2.5 }], freqs: [1e9], mode: 'corners' });
  close(abs.envelope[0].magMax, 2.5 / 97.5, 1e-9, 'absolute tolerance');
  throws(() => analysis.toleranceRun(p, { variations: v, freqs: [1e9], mode: 'montecarlo', n: 0 }), 'n');
});

/* --- Z and Y planes of the chart ------------------------------------------------------------- */

test('z and y planes: pixels against z = (1 + g) / (1 - g) worked by hand, and back', () => {
  for (const proj of ['z', 'y']) {
    const v = { ...Chart.makeView(800, 600, 40, 100, 300), proj };
    for (const [r, x] of [[1, 0], [0.5, -2], [3, 4], [0, 1], [-0.5, 0.2]]) {
      const d = (r + 1) ** 2 + x * x;             // g = (z - 1) / (z + 1), real arithmetic
      let g = c((r * r + x * x - 1) / d, 2 * x / d);
      if (proj === 'y') g = c(-g.re, -g.im);
      const p = Chart.toPx(v, g);
      close(p.x, 100 + 40 * r, 1e-9); close(p.y, 300 - 40 * x, 1e-9);
      const back = Chart.toGamma(v, p.x, p.y);
      close(back.re, g.re, 1e-9); close(back.im, g.im, 1e-9);
    }
    ok(Number.isFinite(Chart.toPx(v, c(proj === 'z' ? 1 : -1, 0)).x), 'the pole stays a finite number');
  }
});

test('z plane: the image of a gamma circle passes through the images of its points', () => {
  for (const proj of ['z', 'y']) {
    const v = { ...Chart.makeView(800, 600, 40, 100, 300), proj };
    for (const circle of [{ cx: 0, cy: 0, rad: 0.5 }, { cx: 0.3, cy: -0.2, rad: 0.4 }, { cx: 0.8, cy: 0.5, rad: 1.2 }]) {
      const m = /^M([-\d.]+) ([-\d.]+)a([\d.]+)/.exec(Chart.circleD(v, circle));
      const [cx, cy, r] = [Number(m[1]) + Number(m[3]), Number(m[2]), Number(m[3])];
      for (let a = 0; a < 6.2; a += 0.7) {
        const p = Chart.toPx(v, c(circle.cx + circle.rad * Math.cos(a), circle.cy + circle.rad * Math.sin(a)));
        close(Math.hypot(p.x - cx, p.y - cy), r, 0.02 + r * 1e-4);
      }
    }
    const rim = /^M([-\d.]+) [-\d.]+L([-\d.]+)/.exec(Chart.circleD(v, { cx: 0, cy: 0, rad: 1 }));
    close(Number(rim[1]), 100, 0.05); close(Number(rim[2]), 100, 0.05);      // |gamma| = 1 is the reactive axis
  }
});

test('z plane: a trace that goes round through the open circuit is cut, not joined across', () => {
  const v = { ...Chart.makeView(800, 600, 40, 100, 300), proj: 'z' };
  const g = (x) => c((x * x - 1) / (x * x + 1), 2 * x / (x * x + 1));      // lossless z = jx
  const pens = (xs) => (Chart.polyD(v, xs.map(g)).match(/M/g) || []).length;
  same(pens([-2, -1, 0, 1, 2]), 1);
  same(pens([1, 3, 6, -6, -3, -1]), 2);
  const constR = Chart.polyD(v, [-3, 0, 3].map((x) => c((1 * 1 + x * x - 1) / (4 + x * x), 2 * x / (4 + x * x))));
  same(constR, 'M140 420L140 300L140 180', 'R = Z0 is a vertical line');
});

test('z plane: the fitted view shows the points and leaves an open circuit out', () => {
  const at = [c(0, 0), c(0.2, 0.5), c(-0.4, -0.3), c(0.999999, 0)];
  const v = Chart.fitPlane(800, 600, 'z', at);
  same(v.proj, 'z');
  for (const g of at.slice(0, 3)) { const p = Chart.toPx(v, g); ok(p.x > 30 && p.x < 770 && p.y > 30 && p.y < 570, 'point outside the view'); }
  ok(v.k > 100, 'the open circuit does not flatten the view');
});

test('z plane with two scales: pixels, ellipse, Q ray, and one scale on request', () => {
  const at = [[4, -353], [34, -123]].map(([r, x]) => c((r * r + x * x - 2500) / ((r + 50) ** 2 + x * x), 100 * x / ((r + 50) ** 2 + x * x)));
  const one = Chart.fitPlane(800, 600, 'z', at, 38, true);
  const v = Chart.fitPlane(800, 600, 'z', at, 38, false);
  same(one.ky, undefined);
  close(v.k, 724, 1e-6); close(v.ky, 524 / (0.5 + 353 / 50), 1e-6);        // r from 0 to 1, x from -7.06 to 0.5
  const p = Chart.toPx(v, at[0]);
  close(p.x, v.ox + v.k * 4 / 50, 1e-6); close(p.y, v.oy + v.ky * 353 / 50, 1e-6);
  const back = Chart.toGamma(v, p.x, p.y);
  close(back.re, at[0].re, 1e-9); close(back.im, at[0].im, 1e-9);
  // |gamma| = 1/3: centre r = 1.25, radius 0.75
  const m = /^M([-\d.]+) ([-\d.]+)a([\d.]+) ([\d.]+)/.exec(Chart.circleD(v, { cx: 0, cy: 0, rad: 1 / 3 })).map(Number);
  close(m[3], 0.75 * v.k, 0.01); close(m[4], 0.75 * v.ky, 0.01); close(m[1], v.ox + 0.5 * v.k, 0.01);
  // |gamma| = 1 stays the reactive axis
  for (const q of Chart.circleD(v, { cx: 0, cy: 0, rad: 1 }).slice(1).split('L')) { const [x, y] = q.split(' ').map(Number); if (y > 0 && y < 600) close(x, v.ox, 0.05); }
  const ray = /L([-\d.]+) ([-\d.]+)/.exec(Chart.qArcD(v, 2, true));
  close((v.oy - Number(ray[2])) / v.ky, 2 * (Number(ray[1]) - v.ox) / v.k, 1e-2 * Number(ray[1]) / v.k);
  same(Chart.fitPlane(800, 600, null, at, 38, false).ky, undefined, 'gamma keeps one scale');
});

test('polar grid: circles of |gamma|, rays every 30 degrees, finer with the zoom, labels in the window', () => {
  const texts = (g) => g.labels.map((l) => l.text);
  const g = Chart.polarGrid(view600, 1);
  for (const t of ['0.2', '1', '-0.2', 'j0.2', '-j0.2', '0°', '30°', '-150°', '180°']) ok(texts(g).includes(t), `${t} missing: ${texts(g)}`);
  ok(!texts(g).includes('-180°'));
  same(texts(g).filter((t) => t.endsWith('°')).length, 12);
  const right = g.labels.find((l) => l.text === '90°');
  close(right.x, 300, 1e-6); ok(right.y < 300 - 262, '90 degrees is at the top');
  for (const k of [262, 800, 5000, 60000]) {
    for (const [mag, deg] of [[0.98, -28], [0.6, 179], [0.3, 100]]) {
      const a = deg * Math.PI / 180;
      const z = Chart.polarGrid(Chart.makeView(600, 600, k, 300 - mag * k * Math.cos(a), 300 + mag * k * Math.sin(a)), 1);
      ok(z.labels.length >= 4 && z.labels.length < 90, `k ${k}, ${deg}: ${z.labels.length} labels`);
      for (const l of z.labels) ok(l.x >= 0 && l.x <= 600 && l.y >= 0 && l.y <= 610, `label ${l.text} outside`);
    }
  }
  same(Chart.polarGrid(Chart.makeView(600, 600, 3000, -9000, 300), 1).labels.length, 0, 'disc outside the window');
});

/* --- Cursor measurements ---------------------------------------------------------------------- */

const { measure } = Core;
const sameAs = (a, b, what) => same(JSON.stringify(a), JSON.stringify(b), what);

test('cursors: interpolation, slope, extremes and mean of a parabola worked by hand', () => {
  const fs = Array.from({ length: 101 }, (_, i) => i);
  const ys = fs.map((f) => (f - 40) ** 2 / 100 - 20);
  close(measure.at(fs, ys, 10.5), ((10 - 40) ** 2 + (11 - 40) ** 2) / 200 - 20, 1e-12);
  ok(Number.isNaN(measure.at(fs, ys, 101)), 'outside the curve');
  const m = measure.between(fs, ys, 20, 80, { level: -16 });
  close(m.a.y, -16, 1e-12); close(m.b.y, -4, 1e-12); close(m.dy, 12, 1e-12); close(m.slope, 0.2, 1e-12);
  sameAs([m.min.f, m.min.y, m.max.f, m.max.y, m.pp], [40, -20, 80, -4, 16]);
  // integral of x^2 / 100 from -20 to 40, over 60; the trapezoids add h^2 / 12 * f''
  close(m.mean, (40 ** 3 + 20 ** 3) / 300 / 60 - 20 + 0.02 / 12, 1e-9);
  close(m.band.lo, 20, 1e-9); close(m.band.hi, 60, 1e-9);
  sameAs([m.band.openLo, m.band.openHi], [true, false], 'A stands on the crossing, B is far from it');
  const back = measure.between(fs, ys, 80, 20);
  close(back.slope, 0.2, 1e-12); same(back.df, -60);
  same(measure.between(fs, ys, 60, 80, { level: -18 }).band, null, 'never under the level');
});

test('cursors: bandwidth of a series resonance against its closed form', () => {
  const [R, L, C] = [50, 50e-9, 0.5e-12];
  const p = project(50, 1e9, { kind: 'rlc', topology: 'series', r: R, l: L, c: C });
  const fs = Core.net.frequencyList({ start: 0.6e9, stop: 1.6e9, points: 2001, scale: 'lin' });
  const m = measure.between(fs, fs.map((f) => -Core.net.inputAt(p, f).rl), 0.6e9, 1.6e9, { level: -10 });
  // |jX / (100 + jX)|^2 = 0.1  ->  X = 100 / 3 ; w L - 1 / (w C) = +-X  ->  w2 - w1 = X / L
  close(m.band.width, 100 / 3 / L / (2 * Math.PI), 1e-4);
});

test('cursors: a phase is measured unwrapped, gaps are not bridged', () => {
  const fs = [0, 1, 2, 3, 4];
  const m = measure.between(fs, [170, 178, -174, -166, -158], 0, 4, { phase: true });
  close(m.dy, 32, 1e-12); close(m.b.y, -158, 1e-12); close(m.mean, 186, 1e-12);
  close(measure.between(fs, [170, 178, -174, -166, -158], 1.5, 3, { phase: true }).a.y, -178, 1e-12);
  const gap = measure.between(fs, [1, 1, NaN, 3, 3], 0, 4);
  close(gap.mean, 2, 1e-12); same(gap.pp, 2);
});

test('cursors: kept by a project file, cleaned of what is not valid', () => {
  const read = (cursors) => Core.io.importProject(Core.io.exportProject({ ...project(50, 1e9, { re: 50, im: 0 }), cursors })).cursors;
  sameAs(read({ on: true, snap: false, trace: 'sweep', plot: 2, level: -15, a: { f: 1e9 }, b: { g: { re: 0.1, im: -0.2 } }, y: { format: 'logmag', y1: -3, y2: -10 } }),
    { on: true, snap: false, trace: 'sweep', plot: 2, level: -15, a: { f: 1e9 }, b: { g: { re: 0.1, im: -0.2 } }, y: { format: 'logmag', y1: -3, y2: -10 } });
  sameAs(read({ on: 1, trace: '<b>', plot: 7, level: 'x', a: { f: -1 }, b: 3 }), { on: false, snap: true, trace: 'sweep', plot: 0, level: -10, a: {}, b: {} });
  same(read(undefined), undefined, 'older files are unchanged');
});

/* --- Math traces ------------------------------------------------------------------------------ */

const mathOn = (expr, sweep, extra = {}) => Core.math.evaluate(expr, sweep, { z0: 50, ...extra });

test('math: precedence, signs, powers and functions against values worked by hand', () => {
  for (const [expr, value] of [['1+2*3', 7], ['(1+2)*3', 9], ['8/4/2', 1], ['8-4-2', 2], ['-2^2', -4], ['2^-1', 0.5], ['2^3^2', 512], ['--3', 3], ['1.5e3 / .5', 3000],
    ['sqrt(2)^2', 2], ['log(exp(3))', 3], ['log10(1000)', 3], ['db(10)', 20], ['min(3, 1, 2)', 1], ['max(3, 1, 2)', 3], ['pi', Math.PI], ['abs(3+4*j)', 5],
    ['abs(S11)', 0.5], ['re(conj(S11)*S11)', 0.25], ['phase(j)', 90], ['f*Z0', 100], ['im(sqrt(-4))', 2], ['re(exp(j*pi))', -1], ['re(j^j)', Math.exp(-Math.PI / 2)]]) {
    close(mathOn(expr, [{ f: 2, gamma: { re: 0.3, im: 0.4 } }]).ys[0], value, 1e-12, expr);
  }
});

test('math: Z and Y of a trace against the network, comparison traces, gaps', () => {
  const p = project(50, 1e9, { kind: 'rlc', topology: 'series', r: 20, l: 5e-9, c: 3e-12 });
  const sweep = Core.net.sweep(p, { start: 0.5e9, stop: 1.5e9, points: 11, scale: 'lin' });
  const x = (f) => 2 * Math.PI * f * 5e-9 - 1 / (2 * Math.PI * f * 3e-12);
  const [rez, imz, imy] = ['re(Z)', 'im(Z)', 'im(Y)'].map((e) => mathOn(e, sweep).ys);
  sweep.forEach(({ f }, i) => { close(rez[i], 20, 1e-9); close(imz[i], x(f), 1e-9); close(imy[i], -x(f) / (400 + x(f) ** 2), 1e-9); });
  const overlays = [{ points: [{ f: 0.7e9, z: { re: 100, im: 0 } }, { f: 1.2e9, z: { re: 100, im: 0 } }] }];
  const t = mathOn('abs(T1)', sweep, { overlays }).ys;
  sameAs(t.map(Number.isFinite), sweep.map(({ f }) => f >= 0.7e9 && f <= 1.2e9), 'no value outside the file');
  close(t[5], 1 / 3, 1e-12);
  same(mathOn('Z', sweep).complex, true);
  same(mathOn('abs(Z)', sweep).complex, false);
  same(mathOn('1/(f-f)', sweep).ys.some(Number.isFinite), false, 'a division by zero is a gap');
});

test('math: deriv is exact on a parabola with uneven steps, phase is unwrapped', () => {
  const fs = [1, 2, 4, 5, 9, 10];
  const turning = (list) => list.map((f) => ({ f, gamma: { re: Math.cos(-f), im: Math.sin(-f) } }));
  const d = mathOn('deriv(3*f^2 - f)', turning(fs)).ys;
  for (let i = 1; i < 5; i += 1) close(d[i], 6 * fs[i] - 1, 1e-12);
  mathOn('deriv(phase(S11))', turning(Array.from({ length: 50 }, (_, i) => i))).ys.forEach((v) => close(v, -180 / Math.PI, 1e-9));
});

test('math: a wrong expression is refused with its reason, never run', () => {
  const code = (expr) => { try { mathOn(expr, [{ f: 1, gamma: { re: 0, im: 0 } }]); return 'none'; } catch (e) { return e.code; } };
  for (const [expr, want] of [['', 'empty'], ['1+', 'end'], ['(1', 'end'], ['1)', 'token'], ['2 3', 'token'], ['f$', 'char'], ['foo', 'name'], ['foo(1)', 'function'], ['abs(1,2)', 'args'],
    ['abs()', 'token'], ['T1', 'trace'], ['constructor', 'name'], ['constructor(1)', 'function'], ['Z.x', 'char'], ['1'.repeat(201), 'long'], ['alert(1)', 'function']]) same(code(expr), want, expr);
});

test('math: kept by a project file, cleaned, four at most', () => {
  const read = (maths) => Core.io.importProject(Core.io.exportProject({ ...project(50, 1e9, { re: 50, im: 0 }), maths })).maths;
  sameAs(read([{ expr: ' abs(Z) ', color: '#ABCDEF' }, { expr: 'oops(', color: 'red', hidden: true }]), [{ expr: 'abs(Z)', color: '#abcdef' }, { expr: 'oops(', color: Core.math.COLORS[1], hidden: true }]);
  same(read(Array.from({ length: 9 }, () => ({ expr: 'f' }))).length, 4);
  same(read('x'), undefined);
  same(read(undefined), undefined);
});

test('math: nearest local minimum of a curve', () => {
  const fs = [0, 1, 2, 3, 4, 5, 6];
  const ys = [5, 1, 3, 4, 2, 6, 0];
  same(measure.nearestMin(fs, ys, 1.4), 1);
  same(measure.nearestMin(fs, ys, 5), 4);
  ok(Number.isNaN(measure.nearestMin(fs, fs, 3)));
});

test('label of a point: inside the view, whole, next to the point', () => {
  const text = 'M1 · 870 MHz · Γ 0.8627 − j0.4633 ∠ −28.24° · |Γ| 0.9792 · Z 8.8 − j198.4 Ω';
  for (const w of [300, 420, 620, 1200]) {
    for (const [x, y] of [[w / 2, 200], [w - 5, 200], [5, 200], [w - 40, 8], [w - 40, 392]]) {
      const boxes = [];
      const at = Chart.labelAt(Chart.makeView(w, 400, 150), boxes, { x, y }, text);
      const [b] = boxes;
      ok(b.x0 >= 0 && b.x1 <= w && b.y0 >= 0 && b.y1 <= 400, `${w} px, point ${x} ${y}`);
      ok(!(b.x0 < x && b.x1 > x && b.y0 < y && b.y1 > y), `${w} px, point ${x} ${y}: covered`);
      same(at.lines.join(' · '), text);
      same(at.lines.length > 1, w < 520);
    }
  }
});

test('label of a point: two labels at the border do not overlap, the usual corner is kept', () => {
  const view = Chart.makeView(620, 400, 150);
  const boxes = [];
  for (const y of [200, 204]) Chart.labelAt(view, boxes, { x: 600, y }, 'x'.repeat(80));
  ok(boxes[0].y1 <= boxes[1].y0 || boxes[1].y1 <= boxes[0].y0);
  const at = Chart.labelAt(view, [], { x: 100, y: 100 }, 'M1');
  same([at.x, at.y, at.anchor].join(), '108,91,start');
  same(Chart.labelAt(view, [], { x: 900, y: 100 }, 'M1').x, 908);
});

const total = passed + failures.length;
console.log(`\n${total} tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((name) => console.log(`  - ${name}`));
  process.exit(1);
}
