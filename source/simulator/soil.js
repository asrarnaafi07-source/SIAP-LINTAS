// The math: the SIAP LINTAS penetrometer and the paddy soil it reads. Real units, one source.
// Every pose, gauge, chart and status on the page reads from these functions, so nothing on screen can disagree.
//
// Device numbers come from "Desain Sistem SIAP LINTAS.md" and firmware/siap_lintas.ino:
//   cone 30°, base Ø 12.83 mm, 130 mm² (ASABE S313) · S-type load cell 50 kg (safe limit 48 kgf) · HX711 factor −21000
//   HC-SR04P, sensor-to-plate distance at depth 0 = 62 cm · push 2 cm/s to 40 cm, one CSV line per cm over BLE
//   capacitive probe: ADC 3000 dry, 1300 saturated · status rules of section 4 with the starting thresholds.
// Soil numbers: the layers of penampang_tanah.png (puddled 0–15, transition 15–19.5, plough pan 19.5–28.8, below).
// The CI profile shape (low in the puddled layer, a peak in the plough pan) follows the app mockup. Its MPa values and
// moisture sensitivity are WORKING ASSUMPTIONS for illustration, to be replaced by the first-season calibration.

export const DEV = {
  coneAngle: 30, // degrees, included
  coneD: 0.01283, // m, base diameter
  coneA: 130, // mm²
  coneH: 0.01283 / 2 / Math.tan((15 * Math.PI) / 180), // m, 23.9 mm
  rodD: 0.00953, // m (ASABE S313 small cone shaft)
  rodL: 0.6, // m
  cellMax: 50, // kg
  cellSafe: 48, // kgf, firmware MAX_SAFE_KGF
  hxFactor: -21000, // HX711 counts per kgf
  distZero: 62, // cm, sensor to plate at depth 0
  maxDepth: 40, // cm
  rate: 2, // cm/s, the push the firmware asks for
  moistDry: 3000,
  moistWet: 1300,
  selfKgf: 1.6, // kgf, rod + cone + handle resting on the soil (amblesan test)
  g: 9.80665,
};

export const LAYERS = [
  {z0: 0, z1: 15, name: 'LAPISAN OLAH', sub: '0–15 cm · dilumpurkan tiap musim'},
  {z0: 15, z1: 19.5, name: 'PERALIHAN', sub: '15–19,5 cm'},
  {z0: 19.5, z1: 28.8, name: 'TAPAK BAJAK', sub: '19,5–28,8 cm · jangan dirusak'},
  {z0: 28.8, z1: 48, name: 'BAWAH TAPAK BAJAK', sub: '> 29 cm · tidak pulih'},
];

export const CAL = {thetaPL: 0.44, thetaSat: 0.55, ciCrit: 0.3, ciPan: 0.8, rLo: 0.9, rHi: 1.0, sinkMax: 5, rainMax: 10};

// the field conditions a visitor can pick: volumetric water content of 0–10 cm (probe v1.2, ADR-007), standing water
export const SCEN = {
  kering: {label: 'KERING', theta: 0.352, flood: 0},
  lembap: {label: 'LEMBAP', theta: 0.418, flood: 0},
  basah: {label: 'BASAH', theta: 0.47, flood: 0},
  tergenang: {label: 'TERGENANG', theta: 0.53, flood: 0.05},
};
export const SCEN_KEYS = Object.keys(SCEN);

// five points per plot (W pattern); a fixed spread so every visit reads the same numbers
const DR = [0, 0.012, -0.016, 0.006, -0.008];
const DC = [1, 1.05, 0.94, 1.03, 0.97];

const sstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** Cone index (MPa) at depth z (cm) for a moisture ratio r = θ/θ_PL. */
export function ciAt(z, r, k = 1) {
  const top = (0.36 + 0.012 * z) * Math.exp(-5 * (r - 0.9));
  const pan = (1.25 + 0.65 * Math.exp(-(((z - 26) / 3.2) ** 2))) * Math.exp(-2 * (r - 0.9));
  const low = (1.0 + 0.006 * (z - 28.8)) * Math.exp(-1.5 * (r - 0.9));
  const a = top + (pan - top) * sstep(15, 19.5, z);
  return k * (a + (low - a) * sstep(28.4, 30.6, z));
}

export const kgfFromCI = (ci) => (ci * DEV.coneA) / DEV.g;
export const ciFromKgf = (kgf) => (kgf * DEV.g) / DEV.coneA;

/** One measuring point i (0..4) in a plot of condition `scen`. */
export function pointAt(scen, i) {
  const S = SCEN[scen];
  const theta = S.theta * (1 + DR[i]);
  const r = theta / CAL.thetaPL;
  const k = DC[i];
  // amblesan: the depth the probe sinks under its own weight before the soil holds it
  let sink = 0;
  while (sink < 40 && kgfFromCI(ciAt(sink, r, k)) < DEV.selfKgf) sink += 0.25;
  const idx = Math.min(100, Math.max(0, (theta / CAL.thetaSat) * 100));
  const adc = Math.round(DEV.moistDry - (idx * (DEV.moistDry - DEV.moistWet)) / 100);
  return {i, theta, r, k, sink, idx, adc};
}

/** What the firmware reports at depth d (cm) while pushing: zero force until the sunk depth. */
export function readAt(p, d) {
  const ci = d < p.sink ? 0 : ciAt(d, p.r, p.k);
  const kgf = kgfFromCI(ci);
  return {ci, kgf, raw: Math.round(kgf * DEV.hxFactor)};
}

/** Ultrasonic: distance to the foot plate and the echo pulse length for depth d. */
export function sonarAt(d) {
  const cm = DEV.distZero - d;
  return {cm, us: Math.round((cm * 2) / 0.0343)};
}

// ------------------------------------------------------------ one measurement, in tool seconds
// A slide to a fresh spot · B lower to the surface, read moisture · S sink under own weight · K press the button
// C push at 2 cm/s (the only phase the speed slider scales) · D hold, SELESAI · E pull out
export const REST = 0.1; // m, tip height between points
export function phasesFor(p, first) {
  const A = first ? 0.3 : 0.9;
  const B = 0.7;
  const S = p.sink > 0 ? 0.8 : 0;
  const K = 0.3;
  const C = (DEV.maxDepth - p.sink) / DEV.rate;
  const D = 0.5;
  const E = 1.2;
  const out = [];
  let t = 0;
  for (const [n, d] of [['A', A], ['B', B], ['S', S], ['K', K], ['C', C], ['D', D], ['E', E]]) {
    out.push({n, t0: t, t1: t + d});
    t += d;
  }
  return out;
}
const ease = (x) => {
  const u = Math.min(1, Math.max(0, x));
  return u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
};
/** The pose at tool time tau: tip height (m, + above the surface), depth (cm), slide progress, phase name. */
export function poseAt(p, ph, tau) {
  const f = ph.find((x) => tau < x.t1) || ph[ph.length - 1];
  const u = (tau - f.t0) / Math.max(1e-6, f.t1 - f.t0);
  let tip = REST;
  let slide = 1;
  if (f.n === 'A') {
    slide = ease(u);
  } else if (f.n === 'B') tip = REST * (1 - ease(u));
  else if (f.n === 'S') tip = (-p.sink / 100) * ease(u);
  else if (f.n === 'K') tip = -p.sink / 100;
  else if (f.n === 'C') tip = -(p.sink + Math.min(1, u) * (DEV.maxDepth - p.sink)) / 100;
  else if (f.n === 'D') tip = -DEV.maxDepth / 100;
  else if (f.n === 'E') tip = -DEV.maxDepth / 100 + (REST + DEV.maxDepth / 100) * ease(u);
  const done = tau >= ph[ph.length - 1].t1;
  if (done) tip = REST;
  return {tip, d: Math.max(0, -tip * 100), slide, phase: done ? 'done' : f.n, pushing: f.n === 'C' && !done};
}

// ------------------------------------------------------------ the status logic, section 4 of the design
export const STATUS = {
  hijau: {label: 'HIJAU', note: 'BOLEH DIPANEN SEKARANG', col: '#2f9e5b'},
  kuning: {label: 'KUNING', note: 'PANEN DI JALUR TETAP', col: '#e0a91b'},
  merah: {label: 'MERAH', note: 'TUNDA · KERINGKAN DULU', col: '#d4402b'},
  none: {label: 'BELUM DIUKUR', note: 'TEKAN UKUR PADA ALAT', col: '#b3a796'},
};
const DOWN = {hijau: 'kuning', kuning: 'merah', merah: 'merah', none: 'none'};

/** pts: completed points with their recorded ci[0..40]. Returns the status and every rule's value. */
export function statusOf(scen, pts, rain) {
  const S = SCEN[scen];
  const n = pts.length;
  const flood = S.flood > 0;
  const sink = n ? Math.max(...pts.map((p) => p.sink)) : 0;
  const r = n ? pts.reduce((a, p) => a + p.r, 0) / n : null;
  const ci15 = n ? pts.reduce((a, p) => a + p.ci.slice(0, 16).reduce((x, y) => x + y, 0) / 16, 0) / n : null;
  // zone 2: mean over points of the peak CI at 15–30 cm (same as the firmware's ciPan)
  const ciPan = n ? pts.reduce((a, p) => a + Math.max(...p.ci.slice(15, 31)), 0) / n : null;
  const rules = {
    flood: flood || sink > CAL.sinkMax,
    wet: r !== null && r > CAL.rHi,
    soft: ci15 !== null && ci15 < CAL.ciCrit,
    pan: ciPan !== null && ciPan < CAL.ciPan,
    edge: r !== null && r >= CAL.rLo && r <= CAL.rHi,
    rain: rain > CAL.rainMax,
  };
  let base = 'none';
  let why = '';
  if (rules.flood) {
    base = 'merah';
    why = flood ? 'PETAK TERGENANG' : `AMBLES ${Math.round(sink)} CM TANPA BEBAN`;
  } else if (n) {
    if (rules.wet || rules.soft || rules.pan) {
      base = 'merah';
      why = rules.wet ? 'KADAR AIR DI ATAS BATAS PLASTIS' : rules.soft ? 'LAPISAN OLAH TERLALU LUNAK' : 'TAPAK BAJAK 15–30 CM LUNAK';
    } else if (rules.edge) {
      base = 'kuning';
      why = 'KADAR AIR MENDEKATI BATAS PLASTIS';
    } else {
      base = 'hijau';
      why = 'TANAH CUKUP KERING DAN KUAT';
    }
  }
  const key = rules.rain && base !== 'none' ? DOWN[base] : base;
  if (rules.rain && base !== 'none' && key !== base) why = 'HUJAN > 10 MM: TURUN SATU TINGKAT';
  return {key, base, why, n, final: rules.flood || n >= 3, r, ci15, ciPan, sink, flood, rules, rain};
}

export const fmt = (x, n = 1) => x.toFixed(n).replace('-', '−').replace('.', ',');
