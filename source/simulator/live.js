// The penetrometer as a page you drive. UKUR runs one point: the plate lands, the moisture probe reads, the button
// tares, the cone goes down at 2 cm/s (scaled by KECEPATAN) and every centimetre becomes a BLE line and a point on the
// CI chart; after the third point the status is final. KONDISI PETAK picks the field, HUJAN the forecast, four views,
// four display modes, orbit by drag, zoom by wheel. Left alone it plays SCRIPT as an auto tour with a cursor; any click,
// drag, wheel or key hands control over, 25 s of quiet hands it back.
import {warmComposer} from 'teardown-kit/warm.js';
import {createConsole, DISPLAY, VIEWS} from './console.js';
import {CASE, Y} from './probe.js';
import {CAL, DEV, LAYERS, phasesFor, pointAt, poseAt, readAt, REST, SCEN, SCEN_KEYS, sonarAt, statusOf} from './soil.js';
import {createStage} from './stage.js';
import * as THREE from 'three';

const W = 1600;
const H = 900;
const IDLE = 25;
const D2R = Math.PI / 180;
const STEP = 0.3; // m the soil slides between points
const V3 = THREE.Vector3;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smoother = (x) => {
  const u = clamp(x, 0, 1);
  return u * u * u * (u * (u * 6 - 15) + 10);
};
const ss = (a, b, t) => smoother((t - a) / (b - a));
const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const SPEED = [1, 8];

// ------------------------------------------------------------ views; m = the pose (tip height in m)
const VIEW_FN = {
  utama: (u) => ({tx: 0.0, ty: 0.17, tz: -0.12, az: 26 + 1.6 * u, el: 13, d: 5.3, sx: 0, sy: -14}),
  kerucut: (u, m) => ({tx: 0.0, ty: Math.min(-0.02, m.tip + 0.01), tz: 0, az: 14 + 1.5 * u, el: 5, d: 0.85, sx: 0, sy: -18}),
  pegangan: (u, m) => ({tx: -0.03, ty: m.tip + 0.67, tz: 0, az: 32 + 2 * u, el: 18, d: 1.25, sx: 0, sy: -18}),
  penampang: (u) => ({tx: 0.0, ty: 0.16, tz: 0, az: 0.001 + 0.4 * u, el: 3, d: 5.0, sx: 0, sy: -14}),
};

// ------------------------------------------------------------ the tour, real seconds
const SCRIPT = [
  {t: 0.6, act: 'ukur'},
  {t: 1.8, view: 'kerucut'},
  {t: 7.4, view: 'utama'},
  {t: 8.0, display: 'label'},
  {t: 9.9, act: 'ukur'},
  {t: 10.7, view: 'pegangan'},
  {t: 11.6, display: 'casing'},
  {t: 15.8, display: 'casing'},
  {t: 16.4, display: 'label'},
  {t: 16.9, view: 'utama'},
  {t: 19.3, act: 'ukur'},
  {t: 19.9, view: 'penampang'},
  {t: 29.0, act: 'hujan'},
  {t: 32.0, act: 'hujan'},
  {t: 33.0, scen: 'tergenang'},
  {t: 33.8, view: 'kerucut'},
  {t: 34.4, act: 'ukur'},
  {t: 41.2, view: 'utama'},
  {t: 41.8, display: 'utuh'},
  {t: 44.4, display: 'utuh'},
  {t: 45.0, display: 'orbit'},
  {t: 50.6, display: 'orbit'},
];
const DURATION = 51.4;
const TOUR_SPEED = 4;

const CSS = `
html,body{background:#efe7da;overflow:hidden}
#app{position:absolute!important;inset:auto!important;left:0;top:0;width:${W}px;height:${H}px;transform-origin:0 0}
#gl{touch-action:none;cursor:grab}
#gl.drag{cursor:grabbing}
.bt{pointer-events:auto;cursor:pointer}
.bt:hover{filter:brightness(.96)}
.hit{position:absolute;pointer-events:auto;cursor:ew-resize}
.tourchip{position:absolute;left:800px;top:112px;transform:translateX(-50%);display:flex;align-items:center;gap:7px;height:24px;padding:0 12px;border:1px solid #e8dccb;border-radius:4px;background:rgba(252,249,244,.95);color:#2a2521;font:700 9.6px 'JetBrains Mono',monospace;letter-spacing:1.2px;white-space:nowrap;cursor:pointer;pointer-events:auto}
.tourchip i{display:block;width:6px;height:6px;border-radius:50%;background:#e3562a}
.tourchip.on i{animation:blink 1.2s steps(2) infinite}
@keyframes blink{50%{opacity:.15}}
.turn{position:fixed;left:0;right:0;bottom:18px;text-align:center;font:600 12px/1.4 'JetBrains Mono',monospace;letter-spacing:1px;color:#8f8373;text-transform:uppercase;display:none}
@media (orientation:portrait) and (max-width:820px){.turn{display:block}}
`;

export function runLive() {
  document.title = 'SIAP LINTAS · Penetrometer IoT';
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);
  const app = document.getElementById('app');
  const canvas = document.createElement('canvas');
  canvas.id = 'gl';
  app.appendChild(canvas);
  const st = createStage({canvas});
  const ui = createConsole(app);

  // ------------------------------------------------------------ quality tiers
  const TIERS = [
    {samples: 8, ao: true, shadow: 4096, pr: 2},
    {samples: 4, ao: false, shadow: 2048, pr: 1.5},
    {samples: 2, ao: false, shadow: 1024, pr: 1},
  ];
  const light = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 700;
  let tier = light ? 2 : 0;
  let scale = 1;
  const fit = () => {
    scale = Math.min(innerWidth / W, innerHeight / H);
    app.style.transform = `translate(${(innerWidth - W * scale) / 2}px, ${(innerHeight - H * scale) / 2}px) scale(${scale})`;
    st.resize(W, H, clamp((devicePixelRatio || 1) * scale, 0.75, TIERS[tier].pr));
  };
  const applyTier = () => {
    const {pr, ...q} = TIERS[tier];
    st.setQuality(q);
    fit();
  };
  applyTier();
  addEventListener('resize', fit);
  const toStage = (cx, cy) => {
    const r = app.getBoundingClientRect();
    return [(cx - r.left) / scale, (cy - r.top) / scale];
  };
  const tourChip = document.createElement('div');
  tourChip.className = 'tourchip';
  ui.root.appendChild(tourChip);
  const note = document.createElement('div');
  note.className = 'turn';
  note.textContent = 'Putar ponsel ke posisi mendatar untuk tampilan penuh';
  document.body.appendChild(note);

  // ------------------------------------------------------------ state
  let T = 0;
  const F = {scen: 'kering', rainOn: false, pts: [], cur: null, slide: 0, holes: [], log: [], bleT: -9};
  let speed = TOUR_SPEED;
  let paused = false;
  let view = 'utama';
  let viewAt0 = 0;
  const disp = Object.fromEntries(DISPLAY.map((k) => [k, {on: 0, t: -9}]));
  const off = {az: 0, el: 0, k: 1};
  const cam = {...VIEW_FN.utama(0)};
  let ring = {t: -9, x: 0, y: 0};
  let flood = 0;
  let wet = 0;
  const eased = (k, dur = 0.7) => {
    const d = disp[k];
    const x = ss(d.t, d.t + dur, T);
    return d.on ? x : 1 - x;
  };
  const pulse = (k) => (ring = {t: T, x: ui.spots[k][0], y: ui.spots[k][1]});
  const pushLog = (l) => {
    F.log.push(l);
    if (F.log.length > 30) F.log.shift();
    F.bleT = T;
  };

  // ------------------------------------------------------------ actions (the buttons and the tour call the same ones)
  const newPlot = (scen) => {
    F.scen = scen;
    F.pts = [];
    F.cur = null;
    F.holes = [];
    F.slideFrom = F.slide;
    F.log = [];
    pushLog(`PETAK BARU · ${SCEN[scen].label}`);
  };
  const ukur = () => {
    if (F.cur) {
      paused = !paused;
      return;
    }
    if (F.pts.length >= 5) newPlot(F.scen);
    const i = F.pts.length;
    const p = pointAt(F.scen, i);
    const first = i === 0 && F.holes.length === 0;
    F.cur = {p, ph: phasesFor(p, first), tau: 0, ci: [], logged: -1, started: false, moist: false, first, slide0: F.slide};
    paused = false;
  };
  const act = {
    ukur,
    hujan: () => (F.rainOn = !F.rainOn),
  };
  const setView = (v) => {
    view = v;
    viewAt0 = T;
    Object.assign(off, {az: 0, el: 0, k: 1});
  };
  const toggle = (k) => {
    disp[k].on = disp[k].on ? 0 : 1;
    disp[k].t = T;
  };

  // ------------------------------------------------------------ the tour
  const AP = {on: true, t0: 0, last: -1};
  let lastInput = 0;
  const resetForTour = () => {
    newPlot('kering');
    F.rainOn = false;
    for (const k of DISPLAY) if (disp[k].on) toggle(k);
    setView('utama');
    speed = TOUR_SPEED;
    paused = false;
  };
  const startTour = () => {
    AP.on = true;
    AP.t0 = T;
    AP.last = -1;
    resetForTour();
  };
  const takeOver = () => {
    lastInput = T;
    if (!AP.on) return;
    AP.on = false;
    speed = TOUR_SPEED;
  };
  tourChip.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    lastInput = T;
    if (AP.on) takeOver();
    else startTour();
  });
  addEventListener('pointerdown', (e) => {
    if (e.target !== tourChip) takeOver();
  });
  const fire = (e) => {
    if (e.act) act[e.act]();
    if (e.scen) newPlot(e.scen);
    if (e.view) setView(e.view);
    if (e.display) toggle(e.display);
  };
  const spotOf = (e) => ui.spots[e.act || e.scen || e.view || e.display];
  const REST_PTS = [[820, 470], [700, 420], [900, 560], [760, 380]];
  const WP = [[0, 820, 560]];
  SCRIPT.forEach((e, i) => {
    const s = spotOf(e);
    WP.push([e.t - 0.5, ...s], [e.t + 0.2, ...s], [e.t + 1.3, ...REST_PTS[i % REST_PTS.length]]);
  });
  WP.sort((a, b) => a[0] - b[0]);
  const tourCursor = (t) => {
    let i = 0;
    while (i < WP.length - 2 && t > WP[i + 1][0]) i++;
    const [t0, x0, y0] = WP[i];
    const [t1, x1, y1] = WP[i + 1];
    const k = ss(t0, t1, t);
    let press = false;
    let rk = 0;
    let rx = 0;
    let ry = 0;
    for (const e of SCRIPT) {
      if (t >= e.t - 0.07 && t < e.t + 0.09) press = true;
      if (t >= e.t && t < e.t + 0.55) {
        rk = 1 - (t - e.t) / 0.55;
        [rx, ry] = spotOf(e);
      }
    }
    return {x: x0 + (x1 - x0) * k, y: y0 + (y1 - y0) * k, press, ring: rk, ringX: rx, ringY: ry};
  };

  // ------------------------------------------------------------ controls
  for (const k of SCEN_KEYS)
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      pulse(k);
      newPlot(k);
    });
  ui.btn.hujan.addEventListener('click', () => {
    takeOver();
    pulse('hujan');
    act.hujan();
  });
  ui.btn.ukur.addEventListener('click', () => {
    takeOver();
    pulse('ukur');
    ukur();
  });
  for (const v of VIEWS)
    ui.btn[v].addEventListener('click', () => {
      takeOver();
      pulse(v);
      setView(v);
    });
  for (const k of DISPLAY)
    ui.btn[k].addEventListener('click', () => {
      takeOver();
      pulse(k);
      toggle(k);
    });
  {
    const {x: x0, w, y} = ui.SP;
    const d = document.createElement('div');
    d.className = 'hit';
    Object.assign(d.style, {left: `${x0 - 8}px`, top: `${y - 11}px`, width: `${w + 16}px`, height: '22px'});
    const move = (e) => {
      const [x] = toStage(e.clientX, e.clientY);
      speed = Math.round(SPEED[0] + clamp((x - x0) / w, 0, 1) * (SPEED[1] - SPEED[0]));
      lastInput = T;
    };
    d.addEventListener('pointerdown', (e) => {
      takeOver();
      d.setPointerCapture(e.pointerId);
      const up = () => {
        removeEventListener('pointermove', move);
        removeEventListener('pointerup', up);
      };
      addEventListener('pointermove', move);
      addEventListener('pointerup', up);
      move(e);
    });
    ui.root.appendChild(d);
  }
  addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.toLowerCase();
    const v = {1: 'utama', 2: 'kerucut', 3: 'pegangan', 4: 'penampang'}[key];
    takeOver();
    if (v) ui.btn[v].click();
    else if (key === ' ') {
      if (F.cur) paused = !paused;
    } else if (key === 'u') ui.btn.ukur.click();
    else if (key === 'l') ui.btn.label.click();
    else if (key === 'c') ui.btn.casing.click();
    else if (key === 't') ui.btn.utuh.click();
    else if (key === 'o') ui.btn.orbit.click();
    else if (key === 'h') ui.btn.hujan.click();
    else return;
    e.preventDefault();
  });
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => {
    drag = {x: e.clientX, y: e.clientY};
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add('drag');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    off.az += ((e.clientX - drag.x) / scale) * 0.3;
    off.el = clamp(off.el + ((e.clientY - drag.y) / scale) * 0.2, -10, 60);
    drag = {x: e.clientX, y: e.clientY};
    lastInput = T;
  });
  const endDrag = () => {
    drag = null;
    canvas.classList.remove('drag');
  };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      takeOver();
      off.k = clamp(off.k * Math.exp(e.deltaY * 0.0012), 0.3, 2.4);
    },
    {passive: false},
  );

  // ------------------------------------------------------------ the measurement, stepped by real time
  const stepMeasure = (dt) => {
    const c = F.cur;
    if (!c || paused) return;
    const ph = c.ph.find((x) => c.tau < x.t1);
    const rate = ph && ph.n === 'C' ? speed : 1;
    c.tau += dt * rate;
    const pose = poseAt(c.p, c.ph, c.tau);
    // slide the soil to a fresh spot during A
    if (!c.first) F.slide = c.slide0 + STEP * pose.slide;
    if (!c.moist && c.tau >= c.ph[1].t1) {
      c.moist = true;
      pushLog(`MULAI,${c.p.i + 1},kadar_air_indeks,${c.p.idx.toFixed(1)}`);
    }
    if (pose.phase === 'C' || pose.phase === 'D' || pose.phase === 'E' || pose.phase === 'done') {
      const upto = pose.phase === 'C' ? Math.floor(pose.d + 1e-6) : 40;
      while (c.logged < upto && c.logged < 40) {
        c.logged++;
        const r = readAt(c.p, c.logged);
        c.ci[c.logged] = r.ci;
        pushLog(`${c.p.i + 1},${c.logged},${r.ci.toFixed(3)},${c.p.idx.toFixed(1)}`);
      }
    }
    if (!c.done && c.tau >= c.ph.find((x) => x.n === 'D').t1) {
      c.done = true;
      pushLog(`SELESAI,${c.p.i + 1}`);
      F.pts.push({...c.p, ci: c.ci.slice()});
      F.holes.push({soilX: F.slide, depth: 0.4});
    }
    if (pose.phase === 'done') F.cur = null;
  };
  const mechNow = () => {
    const c = F.cur;
    if (!c) {
      const s = sonarAt(0);
      return {tip: REST, plate: REST, d: 0, phase: F.pts.length ? 'done' : 'idle', pushing: false, kgf: 0, ci: 0, raw: 0, sonar: s, pushT: 0, measuring: false, led: false};
    }
    const pose = poseAt(c.p, c.ph, c.tau);
    const r = pose.pushing ? readAt(c.p, pose.d) : {ci: 0, kgf: 0, raw: 0};
    const plate = Math.max(0, pose.tip);
    const C = c.ph.find((x) => x.n === 'C');
    const pushT = clamp(c.tau - C.t0, 0, C.t1 - C.t0);
    const D = c.ph.find((x) => x.n === 'D');
    const blink = c.tau > D.t0 && c.tau < D.t1 && Math.floor((c.tau - D.t0) / 0.125) % 2 === 0;
    return {tip: pose.tip, plate, d: pose.d, phase: pose.phase, pushing: pose.pushing, kgf: r.kgf, ci: r.ci, raw: r.raw, sonar: sonarAt(pose.d), pushT, measuring: c.tau > c.ph[3].t0 && c.tau < D.t1, led: (pose.phase === 'K' || pose.phase === 'C') || blink};
  };

  // ------------------------------------------------------------ callouts
  const PARTS = [
    {k: 'kerucut', name: 'KERUCUT 30°', sub: 'Ø 12,83 MM · 130 MM² · ASABE S313'},
    {k: 'batang', name: 'BATANG BAJA 60 CM', sub: 'Ø 9,53 MM · CINCIN TIAP 10 CM'},
    {k: 'sel', name: 'SEL BEBAN TIPE S', sub: '50 KG · PENAHAN BEBAN LEBIH'},
    {k: 'sonar', name: 'ULTRASONIK HC-SR04P', sub: 'BERTUDUNG · JARAK KE PELAT'},
    {k: 'casing', name: 'CASING IP67', sub: '3 GLAND PG7 · USB-C BERTUTUP', closed: true},
    {k: 'esp', name: 'ESP32 DEVKIT V1', sub: 'BLE KE PONSEL · ADC1', open: true},
    {k: 'hx', name: 'HX711', sub: 'DT GPIO16 · SCK GPIO4', open: true},
    {k: 'batt', name: 'BATERAI 18650', sub: 'LEWAT TP4056', open: true},
    {k: 'tp', name: 'TP4056 + REGULATOR', sub: 'PENGISI · 3,3 V', open: true},
    {k: 'pegangan', name: 'PEGANGAN T', sub: 'TEKAN RATA ±2 CM/S'},
    {k: 'pelat', name: 'PELAT PIJAK 25 × 35 CM', sub: 'TARGET Ø 8 CM DI BAWAH SONAR'},
    {k: 'mprobe', name: 'PROBE KADAR AIR', sub: 'LAPISAN 0–10 CM · DILAPISI'},
  ];
  const VP = {x0: 336, x1: 1264, y0: 140, y1: 748};
  const callouts = (o, open) => {
    if (o < 0.02) return [];
    const pts = PARTS.filter((p) => (p.open ? open > 0.5 : p.closed ? open <= 0.5 : true))
      .map((p) => ({p, at: st.project(st.probe.world(p.k))}))
      .filter((x) => x.at && x.at[0] > VP.x0 + 10 && x.at[0] < VP.x1 - 10 && x.at[1] > VP.y0 && x.at[1] < VP.y1);
    const RIGHT = ['sonar', 'pegangan', 'pelat', 'mprobe', 'hx', 'tp'];
    const L = pts.filter((x) => !RIGHT.includes(x.p.k)).sort((a, b) => a.at[1] - b.at[1]);
    const R = pts.filter((x) => RIGHT.includes(x.p.k)).sort((a, b) => a.at[1] - b.at[1]);
    const out = [];
    const stack = (col, x, w) => {
      let y = VP.y0 + 6;
      for (const c of col) {
        y = Math.max(y, Math.min(VP.y1 - 30, c.at[1] - 12));
        out.push({name: c.p.name, sub: c.p.sub, at: c.at, label: [x, y], w, o});
        y += 36;
      }
    };
    stack(L, VP.x0 + 8, 196);
    stack(R, VP.x1 - 214, 196);
    return out;
  };
  const layerTags = (o) =>
    LAYERS.map((L) => {
      const z = (L.z0 + Math.min(40, L.z1)) / 2;
      const p = st.project(new V3(0.585, -z / 100, 0));
      const ok = p && p[0] < VP.x1 && p[1] > VP.y0 && p[1] < VP.y1;
      return {name: L.name, sub: L.sub, at: ok ? p : null, o};
    });

  // ------------------------------------------------------------ the frame
  startTour();
  let last = performance.now();
  const perf = {n: 0, sum: 0, slow: 0, age: 0};
  const frame = (now) => {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    T += dt;
    if (tier < TIERS.length - 1) {
      perf.age += dt;
      if (perf.age > 0.6) {
        perf.sum += dt;
        perf.n++;
        if (perf.sum >= 0.5 && perf.n >= 6) {
          perf.slow = perf.sum / perf.n > 0.022 ? perf.slow + 1 : 0;
          perf.sum = 0;
          perf.n = 0;
          if (perf.slow >= (perf.age < 6 ? 1 : 2)) {
            tier++;
            applyTier();
            Object.assign(perf, {age: 0, slow: 0});
          }
        }
      }
    }

    let cursor;
    if (AP.on) {
      let c = T - AP.t0;
      if (c >= DURATION) {
        startTour();
        c = 0;
      }
      for (const e of SCRIPT) if (e.t > AP.last && e.t <= c) fire(e);
      AP.last = c;
      cursor = tourCursor(c);
    } else {
      if (T - lastInput > IDLE && !drag) startTour();
      const rk = Math.max(0, 1 - (T - ring.t) / 0.55);
      cursor = {x: -99, y: -99, press: false, ring: rk, ringX: ring.x, ringY: ring.y};
    }
    stepMeasure(dt);
    const m = mechNow();
    const since = T - viewAt0;
    const tgt = VIEW_FN[view](since, m);
    tgt.az += off.az + (disp.orbit.on ? 12 * (T - disp.orbit.t) : 0);
    tgt.el = clamp(tgt.el + off.el, -8, 80);
    tgt.d *= off.k;
    const k = 1 - Math.exp(-dt / 0.32);
    cam.az += wrap(tgt.az - cam.az) * k;
    for (const key of ['tx', 'ty', 'tz', 'el', 'd', 'sx', 'sy']) cam[key] += (tgt[key] - cam[key]) * k;
    flood += (SCEN[F.scen].flood - flood) * (1 - Math.exp(-dt / 0.5));
    const wantWet = clamp((SCEN[F.scen].theta - 0.35) / 0.18, 0, 1);
    wet += (wantWet - wet) * (1 - Math.exp(-dt / 0.6));
    const open = eased('casing', 0.8);
    const solid = eased('utuh', 0.9);
    const holes = F.holes.map((h) => ({x: h.soilX - F.slide, depth: h.depth}));
    if (F.cur && m.tip < 0) holes.push({x: 0, depth: -m.tip});
    st.frame(
      {tip: m.tip, plate: m.plate, open, push: clamp(m.kgf / DEV.cellSafe, 0, 1), measuring: m.measuring, led: m.led, sonar: F.cur ? 1 : 0.35, t: T, solid, flood, wet, slide: F.slide, holes},
      {...cam, az: cam.az * D2R, el: cam.el * D2R},
    );
    const rain = F.rainOn ? 14 : 4;
    const status = statusOf(F.scen, F.pts, rain);
    const lab = eased('label', 0.5);
    const sec = 1 - solid;
    ui.update({
      status,
      mech: m,
      point: F.cur ? F.cur.p : F.pts[F.pts.length - 1] ?? null,
      moistRead: F.cur ? F.cur.moist : F.pts.length > 0,
      log: F.log,
      bleBlink: T - F.bleT < 0.08,
      pts: F.pts,
      curCi: F.cur ? F.cur.ci : null,
      scen: F.scen,
      rainOn: F.rainOn,
      view,
      display: Object.fromEntries(DISPLAY.map((x) => [x, disp[x].on])),
      busy: !!F.cur,
      paused: !!F.cur && paused,
      speed: AP.on ? TOUR_SPEED : speed,
      speedK: ((AP.on ? TOUR_SPEED : speed) - SPEED[0]) / (SPEED[1] - SPEED[0]),
      callouts: callouts(lab * ss(0.9, 1.5, since), open),
      layers: layerTags(sec * (view === 'pegangan' ? 0 : 1) * clamp((Math.cos(cam.az * D2R) - 0.35) / 0.3, 0, 1)),
      dim: {a: st.project(new V3(0.078, m.tip + Y.sonarFace, 0)), b: st.project(new V3(0.078, m.plate + 0.003, 0)), o: (view === 'kerucut' ? 0 : 1) * (1 - lab * 0.0)},
      tipTag: {at: st.project(new V3(0.008, m.tip + 0.004, 0)), o: sec},
      cursor,
    });
    if (tourChip.classList.contains('on') !== AP.on || !tourChip.firstChild) {
      tourChip.classList.toggle('on', AP.on);
      tourChip.innerHTML = AP.on ? '<i></i>TUR OTOMATIS · KLIK UNTUK AMBIL ALIH' : '▶ LANJUTKAN TUR';
    }
    if (!window.SIM_SHOWN) {
      window.SIM_SHOWN = true;
      dispatchEvent(new Event('simframe'));
    }
    requestAnimationFrame(frame);
  };
  warmComposer(st.renderer, st.composer, st.scene, st.camera).then(() => requestAnimationFrame(frame));
  window.LIVE = {
    st,
    F,
    cam,
    startTour,
    takeOver,
    get T() {
      return T;
    },
    get tier() {
      return tier;
    },
  };
  void CAL;
  void CASE;
}
