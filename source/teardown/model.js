// SIAP LINTAS IoT Penetrometer — Single-source 3D technical model
// Units: millimeters (mm). World +Z points up, origin [0, 0, 0] is the ASABE S313 cone tip at depth = 0.
// Shared specs from Desain Sistem SIAP LINTAS.md, siap_lintas.ino, and simulator/penetrometer/probe.js.

(function () {
  'use strict';

  const CONE_D = 12.83; // ASABE S313 small cone base diameter (area = 130 mm^2)
  const CONE_R = CONE_D / 2;
  const CONE_H = CONE_R / Math.tan((15 * Math.PI) / 180); // 23.94 mm (30 deg included angle)
  const CONE_COLLAR = 3.0;
  const ROD_R = 9.53 / 2; // 4.765 mm (ASABE S313 small shaft)
  const COUPLER_H = 18;
  const CELL_W = 51;
  const CELL_H = 64;
  const CELL_D = 19;
  const GRIP_W = 340;
  const SONAR_X = 78;
  const CASE_CX = -112;
  const CASE_W = 100;
  const CASE_D = 70;
  const CASE_H = 64;
  const CASE_WALL = 3.5;
  const STOP_T = 4; // overload-stop plate thickness (ADR-003)
  const STOP_GAP = 0.3; // stop-bolt clearance set at 50 kg reference load

  function circlePoly(cx, cy, r, n = 32) {
    return Array.from({length: n}, (_, i) => {
      const a = (i / n) * Math.PI * 2;
      return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    });
  }

  function addBox(G, target, min, max, opts) {
    G.box(target, min, max, opts);
  }

  function addCylinderZ(G, target, cx, cy, z0, z1, r, opts = {}) {
    const profile = [[0, 0], [0, r], [z1 - z0, r], [z1 - z0, 0]];
    G.lathe(target, profile, {axis: 'z', at: [cx, cy, z0], creaseAngle: 20, ...opts});
  }

  function layoutHeights(rodLength) {
    const zConeTop = CONE_H + CONE_COLLAR; // 26.94
    const zRodTop = zConeTop + rodLength; // 626.94 default
    const zCouplerTop = zRodTop + COUPLER_H;
    const zCell0 = zCouplerTop + STOP_T; // lower overload-stop plate sits on the coupler
    const zCell1 = zCell0 + CELL_H;
    const zStopTop = zCell1 + 2; // upper overload-stop plate under the T-handle stem
    const zGrip = zCell1 + 2 + STOP_T + 36;
    const zCaseTop = zGrip - 22;
    const zCaseBot = zCaseTop - CASE_H;
    const zSonarFace = zRodTop - 6.0; // ~621 mm above cone tip (62 cm above 4 mm foot plate)
    return {zConeTop, zRodTop, zCouplerTop, zCell0, zCell1, zStopTop, zGrip, zCaseTop, zCaseBot, zSonarFace};
  }

  // ------------------------------------------------------------------ Shared Part Builders

  function buildCone(G, explosion) {
    const p = G.part('cone', 'Kerucut Baja 30° Ø 12,83 mm (ASABE S313)', explosion);
    // Single continuous turned profile: 30 deg cone + 3 mm collar + M8 threaded stud
    G.lathe(p, [
      [0, 0],
      [CONE_H, CONE_R],
      [CONE_H + CONE_COLLAR, CONE_R],
      [CONE_H + CONE_COLLAR, 3.3],
      [CONE_H + CONE_COLLAR + 10, 3.3],
      [CONE_H + CONE_COLLAR + 10.8, 2.7],
      [CONE_H + CONE_COLLAR + 10.8, 0],
    ], {axis: 'z', at: [0, 0, 0], segments: 72, creaseAngle: 18});
    const stud = G.piece();
    G.helix(stud, {x0: CONE_H + CONE_COLLAR + 1.2, x1: CONE_H + CONE_COLLAR + 9.2, radius: 3.34, pitch: 1.5});
    G.transform(stud, G.along('z'));
    G.merge(p, stud);
    return p;
  }

  function buildRod(G, rodLength, H, explosion) {
    const p = G.part('rod', 'Batang Baja Ø 9,53 mm × 60 cm', explosion);
    // Main rod with bottom blind-thread seat and upper threaded end
    G.lathe(p, [
      [0, 0],
      [0, ROD_R],
      [rodLength, ROD_R],
      [rodLength, 3.8],
      [rodLength + 9, 3.8],
      [rodLength + 9.8, 3.1],
      [rodLength + 9.8, 0],
    ], {axis: 'z', at: [0, 0, H.zConeTop], segments: 72, creaseAngle: 20});

    const th = G.piece();
    G.helix(th, {x0: rodLength + 1.2, x1: rodLength + 8.4, radius: 3.84, pitch: 1.6});
    G.transform(th, {origin: [0, 0, H.zConeTop], ...G.along('z')});
    G.merge(p, th);

    // Scribed depth graduation rings at 10, 20, 30, 40 cm from cone tip
    for (let cm = 10; cm <= 40; cm += 10) {
      const z = cm * 10;
      if (z > H.zConeTop + 8 && z < H.zRodTop - 15) {
        G.circle(p, [0, 0, z], ROD_R + 0.08, [0, 0, 1], {role: 'detail', segments: 64});
        G.circle(p, [0, 0, z + 1.4], ROD_R + 0.08, [0, 0, 1], {role: 'detail', segments: 64});
      }
    }
    return p;
  }

  function buildCoupler(G, H, explosion) {
    const p = G.part('coupler', 'Konektor Ulir Heksagonal', explosion);
    const rHex = 10.5;
    G.lathe(p, [
      [0, 4.0],
      [0, rHex - 1.2],
      [1.4, rHex, 'h'],
      [COUPLER_H - 1.4, rHex, 'h'],
      [COUPLER_H, rHex - 1.2],
      [COUPLER_H, 4.5],
      [0, 4.0],
    ], {axis: 'z', at: [0, 0, H.zRodTop], segments: 72, creaseAngle: 15});
    return p;
  }

  function buildLoadCell(G, H, explosion) {
    const p = G.part('load-cell', 'Sel Beban Tipe S 50 kg', explosion);
    const w = CELL_W / 2; // 25.5
    const h = CELL_H; // 64
    // Concave S-beam silhouette in XZ plane (local y = z - zCell0, extrude depth along -y)
    const sProfile = [
      [-w, 0],
      [w, 0],
      [w, 17],
      [-11, 17],
      [-11, 24.5],
      [w, 24.5],
      [w, h],
      [-w, h],
      [-w, 46.5],
      [11, 46.5],
      [11, 39],
      [-w, 39],
    ];
    const body = G.piece();
    G.extrude(body, sProfile, {depth: CELL_D});
    G.transform(body, {origin: [0, CELL_D / 2, H.zCell0], ...G.plane('xz')});
    G.merge(p, body);

    // Strain-gauge central potted cover markings on front face (y = -CELL_D/2)
    const zMid = H.zCell0 + h / 2;
    const yf = -CELL_D / 2 - 0.08;
    G.circle(p, [0, yf, zMid], 5.6, [0, -1, 0], {role: 'detail', segments: 48});
    G.polyline(p, [
      [-12, yf, zMid - 6.2],
      [12, yf, zMid - 6.2],
      [12, yf, zMid + 6.2],
      [-12, yf, zMid + 6.2],
    ], {closed: true, role: 'detail'});

    // Bottom threaded stud (enters coupler cleanly when assembled)
    const botStud = G.piece();
    G.lathe(botStud, [[0, 0], [0, 4.2], [9, 4.2], [9, 6.5], [11.2, 6.5], [11.2, 0]], {segments: 60, creaseAngle: 20});
    G.helix(botStud, {x0: 1.0, x1: 8.0, radius: 4.24, pitch: 1.5});
    G.transform(botStud, {origin: [0, 0, H.zCell0 - 11], ...G.along('z')});
    G.merge(p, botStud);

    // Top threaded stud (seats inside T-handle stem when assembled, exposed when exploded)
    const topStud = G.piece();
    G.lathe(topStud, [[0, 0], [0, 6.5], [2.2, 6.5], [2.2, 4.5], [13, 4.5], [13.8, 3.8], [13.8, 0]], {segments: 60, creaseAngle: 20});
    G.helix(topStud, {x0: 3.4, x1: 12.2, radius: 4.54, pitch: 1.5});
    G.transform(topStud, {origin: [0, 0, H.zCell1 - 0.2], ...G.along('z')});
    G.merge(p, topStud);

    // Cable strain-relief boot exiting left side of S-beam toward IP67 casing
    const boot = G.piece();
    G.lathe(boot, [[0, 0], [0, 2.2], [8.2, 3.2], [8.2, 0]], {segments: 48, creaseAngle: 20});
    G.transform(boot, {origin: [-w - 8.0, 0, zMid]});
    G.merge(p, boot);

    return p;
  }

  // Overload stop (ADR-003): lower plate on the coupler + two stop bolts beside the S-beam,
  // ending STOP_GAP below an upper plate fixed to the T-handle stem. When the S-beam deflects
  // close to full scale the bolts touch the upper plate and carry the force past the load cell.
  function buildOverloadStop(G, H, explosion) {
    const p = G.part('overload-stop', 'Penahan Beban Lebih (Pelat & Baut Stop)', explosion);
    const posts = [[-38, 11], [38, -11]];
    const plate = [[-46, -17], [46, -17], [46, 17], [-46, 17]];
    const holes = [circlePoly(0, 0, 5.2, 28), ...posts.map(([x, y]) => circlePoly(x, y, 3.3, 20))];
    const lower = G.piece();
    G.extrude(lower, plate, {depth: STOP_T, holes: [circlePoly(0, 0, 5.2, 28)]});
    G.transform(lower, {origin: [0, 0, H.zCouplerTop]});
    G.merge(p, lower);
    const upper = G.piece();
    G.extrude(upper, plate, {depth: STOP_T, holes: [holes[0]]});
    G.transform(upper, {origin: [0, 0, H.zStopTop]});
    G.merge(p, upper);
    // M6 stop bolts with lock nuts, standing on the lower plate
    for (const [x, y] of posts) {
      addCylinderZ(G, p, x, y, H.zCouplerTop + STOP_T - 0.1, H.zStopTop - STOP_GAP, 3.0, {segments: 28});
      addBox(G, p, [x - 5, y - 5, H.zCouplerTop + STOP_T], [x + 5, y + 5, H.zCouplerTop + STOP_T + 5], {radius: 1.0});
      G.circle(p, [x, y, H.zStopTop - STOP_GAP + 0.05], 3.0, [0, 0, 1], {role: 'detail', segments: 24});
    }
    return p;
  }

  function buildUltrasonic(G, H, explosion) {
    const p = G.part('ultrasonic', 'Sensor Ultrasonik HC-SR04P, Braket & Tudung', explosion);
    const zBracket = H.zRodTop + 9;

    // Aluminum L-bracket arm extending right to transducer cradle
    const armProfile = [
      [12, -8],
      [SONAR_X + 26, -8],
      [SONAR_X + 26, 8],
      [12, 8],
    ];
    const arm = G.piece();
    G.extrude(arm, armProfile, {
      depth: 4,
      holes: [circlePoly(SONAR_X - 18, 0, 2.0, 20), circlePoly(SONAR_X + 18, 0, 2.0, 20)],
    });
    G.transform(arm, {origin: [0, 0, zBracket]});
    G.merge(p, arm);

    // Clamp collar around hex coupler
    const collar = G.piece();
    G.lathe(collar, [
      [0, 10.6],
      [0, 14.5],
      [10, 14.5],
      [10, 10.6],
    ], {axis: 'z', at: [0, 0, zBracket - 3], segments: 72, creaseAngle: 20});
    G.merge(p, collar);

    // HC-SR04P PCB (45 x 20 x 2 mm) suspended below bracket
    const zPcbTop = zBracket - 0.5;
    const zPcbBot = zPcbTop - 2.0;
    addBox(G, p, [SONAR_X - 22.5, -10, zPcbBot], [SONAR_X + 22.5, 10, zPcbTop], {radius: 1.2});
    // 4-pin header on rear (+y) edge
    addBox(G, p, [SONAR_X - 5.5, 7.5, zPcbBot - 3], [SONAR_X + 5.5, 10.2, zPcbBot], {role: 'detail'});
    // Crystal oscillator detail on top
    addBox(G, p, [SONAR_X - 5, -2.5, zPcbTop], [SONAR_X + 5, 2.5, zPcbTop + 2.5], {radius: 1.0, role: 'detail'});

    // Twin cylindrical 40 kHz ultrasonic transducers facing down toward the foot plate
    const barrelH = zPcbBot - H.zSonarFace;
    for (const sx of [-1, 1]) {
      const cx = SONAR_X + sx * 12.5;
      G.lathe(p, [
        [0, 6.2],
        [0, 8.0],
        [barrelH, 8.0],
        [barrelH, 0],
        [1.2, 0],
        [1.2, 6.2],
      ], {axis: 'z', at: [cx, 0, H.zSonarFace], segments: 64, creaseAngle: 20});
      G.circle(p, [cx, 0, H.zSonarFace + 0.06], 5.6, [0, 0, -1], {role: 'detail', segments: 48});
      G.circle(p, [cx, 0, H.zSonarFace + 0.06], 3.2, [0, 0, -1], {role: 'detail', segments: 36});
    }

    // Splash hood (ADR-004): rear wall and two end walls hanging from the bracket, open at the front and bottom
    const zHoodTop = zBracket;
    const zHoodBot = H.zSonarFace - 4;
    addBox(G, p, [SONAR_X - 27, 12, zHoodBot], [SONAR_X + 27, 13.6, zHoodTop], {});
    for (const ex of [SONAR_X - 27, SONAR_X + 25.4]) {
      addBox(G, p, [ex, -12, zHoodBot], [ex + 1.6, 13.6, zHoodTop], {});
    }
    return p;
  }

  function buildTHandle(G, H, explosion, {compact = false, id = 't-handle', name = 'Pegangan T & Grip Karet'} = {}) {
    const p = G.part(id, name, explosion);
    const halfW = compact ? 158 : GRIP_W / 2;
    const gripIn = compact ? 58 : 62;
    const clampL = CASE_CX - 30; // -142
    const clampR = CASE_CX + 30; // -82

    // Vertical stem seating flush down onto load-cell top collar (zCell1 + 2.0) and terminating inside T-hub sleeve
    const zStem = H.zStopTop + STOP_T;
    G.lathe(p, [
      [0, 4.6],
      [0, 9.2],
      [H.zGrip - zStem - 12, 9.2],
      [H.zGrip - zStem - 12, 0],
      [0, 0],
    ], {axis: 'z', at: [0, 0, zStem], segments: 60, creaseAngle: 20});

    // Horizontal steel bar + central T-hub boss + molded clamp rings + rubber grips as ONE seamless continuous lathe!
    // Eliminates dotted mesh-touching contact lines completely.
    const gripProfile = [
      [-halfW, 0],
      [-halfW, 13.5],
      [-halfW + 3, 15.8],
      // Left clamp ring integrated at x = clampL (-142 ± 6)
      [clampL - 6, 15.8],
      [clampL - 5.5, 18.4],
      [clampL + 5.5, 18.4],
      [clampL + 6, 15.8],
      // Right clamp ring integrated at x = clampR (-82 ± 6)
      [clampR - 6, 15.8],
      [clampR - 5.5, 18.4],
      [clampR + 5.5, 18.4],
      [clampR + 6, 15.8],
      // Step down to steel crossbar
      [-gripIn - 3, 15.8],
      [-gripIn, 12.5],
      // Central T-hub reinforced collar (x = -18..+18, R = 15.8)
      [-18, 12.5],
      [-16.5, 15.8],
      [16.5, 15.8],
      [18, 12.5],
      // Right rubber grip
      [gripIn, 12.5],
      [gripIn + 3, 15.8],
      [halfW - 3, 15.8],
      [halfW, 13.5],
      [halfW, 0],
    ];
    G.lathe(p, gripProfile, {axis: 'x', at: [0, 0, H.zGrip], segments: 72, creaseAngle: 18});

    // Subtle tactile grip rings on rubber sections (skipping clamp ring zones)
    for (let x = clampL + 14; x <= clampR - 14; x += 10) {
      G.circle(p, [x, 0, H.zGrip], 15.92, [1, 0, 0], {role: 'texture', segments: 48});
    }
    for (let x = gripIn + 12; x <= halfW - 12; x += 10) {
      G.circle(p, [x, 0, H.zGrip], 15.92, [1, 0, 0], {role: 'texture', segments: 48});
    }

    // Twin vertical mounting posts from left clamp rings down to IP67 lid bosses
    for (const cx of [clampL, clampR]) {
      addCylinderZ(G, p, cx, 0, H.zCaseTop + 2.4, H.zGrip - 15.5, 4.5, {segments: 36});
    }
    return p;
  }

  function buildIP67Case(G, H, explosion) {
    const p = G.part('ip67-case', 'Casing IP67, Tombol, LED, USB-C Bertutup & 3 Gland PG7', explosion);
    const z0 = H.zCaseBot;
    const z1 = H.zCaseTop - 10;
    const t = CASE_WALL;
    const rOut = 6;
    const rIn = Math.max(1.5, rOut - t);
    const angles = G.ringAngles(CASE_W, CASE_D, rOut, {corner: 10, side: 14});

    // Watertight hollow enclosure shell (outer wall -> top flange -> inner wall -> floor cap)
    const rings = [
      G.roundedRing(CASE_W, CASE_D, rOut, {z: z0, center: [CASE_CX, 0], angles}),
      G.roundedRing(CASE_W, CASE_D, rOut, {z: z1, center: [CASE_CX, 0], angles}),
      G.roundedRing(CASE_W - 2 * t, CASE_D - 2 * t, rIn, {z: z1, center: [CASE_CX, 0], angles}),
      G.roundedRing(CASE_W - 2 * t, CASE_D - 2 * t, rIn, {z: z0 + t, center: [CASE_CX, 0], angles}),
    ];
    G.loft(p, rings, {cyclic: false, caps: true, lines: 'all'});

    // 4 internal corner screw bosses
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        const bx = CASE_CX + sx * (CASE_W / 2 - t - 4.5);
        const by = sy * (CASE_D / 2 - t - 4.5);
        addCylinderZ(G, p, bx, by, z0 + t - 0.1, z1 - 0.4, 3.6, {segments: 24, role: 'detail'});
        G.circle(p, [bx, by, z1 - 0.35], 1.6, [0, 0, 1], {role: 'detail', segments: 24});
      }
    }

    // Front (-y) waterproof tactile push-button (GPIO27)
    const yFront = -CASE_D / 2;
    const zCtrl = (z0 + z1) / 2 + 5;
    G.lathe(p, [
      [0, 0],
      [0, 4.6],
      [0.8, 5.4],
      [5.4, 5.4],
      [5.4, 7.4],
      [8.0, 7.4],
      [8.0, 0],
    ], {axis: 'y', at: [CASE_CX + 12, yFront - 7.8, zCtrl], segments: 48, creaseAngle: 18});

    // Front (-y) status LED bezel + dome (GPIO2)
    G.lathe(p, [
      [0, 0],
      [0.6, 2.2],
      [1.8, 3.0],
      [3.2, 3.0],
      [3.2, 4.4],
      [5.0, 4.4],
      [5.0, 0],
    ], {axis: 'y', at: [CASE_CX + 30, yFront - 4.8, zCtrl], segments: 48, creaseAngle: 18});

    // USB-C charging port with tethered rubber cap on the front face (ADR-008)
    addBox(G, p, [CASE_CX - 31, yFront - 3.5, zCtrl - 3.8], [CASE_CX - 17, yFront + 0.2, zCtrl + 3.8], {radius: 1.6});
    G.polyline(p, [
      [CASE_CX - 28, yFront - 3.6, zCtrl - 1.6],
      [CASE_CX - 20, yFront - 3.6, zCtrl - 1.6],
      [CASE_CX - 20, yFront - 3.6, zCtrl + 1.6],
      [CASE_CX - 28, yFront - 3.6, zCtrl + 1.6],
    ], {closed: true, role: 'detail'});
    G.polyline(p, [
      [CASE_CX - 17, yFront - 1.8, zCtrl - 3.0],
      [CASE_CX - 13, yFront - 1.8, zCtrl - 6.5],
      [CASE_CX - 8, yFront - 0.6, zCtrl - 7.5],
    ], {role: 'detail'});

    // Three waterproof PG7 cable glands on bottom face: load cell, ultrasonic, moisture probe
    for (const gx of [CASE_CX + 2, CASE_CX + 18, CASE_CX + 34]) {
      G.lathe(p, [
        [0, 0],
        [0, 3.0],
        [6, 4.2],
        [6, 6.2, 'h'],
        [10.5, 6.2, 'h'],
        [10.5, 5.2],
        [12.2, 5.2],
        [12.2, 0],
      ], {axis: 'z', at: [gx, -10, z0 - 12], segments: 48, creaseAngle: 18});
    }
    return p;
  }

  function buildIP67Lid(G, H, explosion, {withScrews = true, name = 'Tutup Casing IP67'} = {}) {
    const p = G.part('ip67-lid', name, explosion);
    const z0 = H.zCaseTop - 10;
    const z1 = H.zCaseTop;
    const w = CASE_W + 4;
    const d = CASE_D + 4;
    const r = 7;

    // Flanged lid cap
    addBox(G, p, [CASE_CX - w / 2, -d / 2, z0 + 2], [CASE_CX + w / 2, d / 2, z1], {radius: r});
    // Underside rubber O-ring gasket groove ridge
    const angles = G.ringAngles(CASE_W - 2.5, CASE_D - 2.5, 5, {corner: 8, side: 10});
    const gRings = [
      G.roundedRing(CASE_W - 2.5, CASE_D - 2.5, 5, {z: z0, center: [CASE_CX, 0], angles}),
      G.roundedRing(CASE_W - 2.5, CASE_D - 2.5, 5, {z: z0 + 2.2, center: [CASE_CX, 0], angles}),
    ];
    G.loft(p, gRings, {cyclic: false, caps: true, lines: 'ends', role: 'detail'});

    // Two top mounting bosses receiving the T-handle clamp posts
    for (const sx of [-1, 1]) {
      const cx = CASE_CX + sx * 30;
      addCylinderZ(G, p, cx, 0, z1 - 0.2, z1 + 2.6, 7.2, {segments: 36});
      G.circle(p, [cx, 0, z1 + 2.65], 4.5, [0, 0, 1], {role: 'detail', segments: 32});
    }

    // 4 corner stainless M4 lid screws
    if (withScrews) {
      for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
          const bx = CASE_CX + sx * (CASE_W / 2 - CASE_WALL - 4.5);
          const by = sy * (CASE_D / 2 - CASE_WALL - 4.5);
          const s = G.piece();
          G.screw(s, {length: 10, radius: 1.6, headRadius: 3.1, headHeight: 2.0, pitch: 1.0});
          G.transform(s, {origin: [bx, by, z1 - 9.5], ...G.along('z')});
          G.merge(p, s);
        }
      }
    }
    return p;
  }

  // Individual electronics module builders
  function addESP32Geometry(G, target, H) {
    const z0 = H.zCaseBot + 31;
    const cx = CASE_CX - 12;
    const cy = 11;
    addBox(G, target, [cx - 26, cy - 14, z0], [cx + 26, cy + 14, z0 + 1.8], {radius: 1.0});
    addBox(G, target, [cx - 22, cy - 9, z0 + 1.8], [cx - 4, cy + 9, z0 + 5.2], {radius: 0.6});
    G.polyline(target, [
      [cx - 24.5, cy - 6, z0 + 1.9],
      [cx - 24.5, cy + 6, z0 + 1.9],
      [cx - 23.0, cy + 6, z0 + 1.9],
      [cx - 23.0, cy - 6, z0 + 1.9],
    ], {role: 'detail'});
    addBox(G, target, [cx + 20, cy - 4, z0 + 1.8], [cx + 26.8, cy + 4, z0 + 4.8]);
    addBox(G, target, [cx - 21, cy - 13.2, z0 + 1.8], [cx + 18, cy - 10.8, z0 + 4.2], {role: 'detail'});
    addBox(G, target, [cx - 21, cy + 10.8, z0 + 1.8], [cx + 18, cy + 13.2, z0 + 4.2], {role: 'detail'});
    addBox(G, target, [cx + 14, cy - 8, z0 + 1.8], [cx + 17.5, cy - 5, z0 + 3.4], {role: 'detail'});
    addBox(G, target, [cx + 14, cy + 5, z0 + 1.8], [cx + 17.5, cy + 8, z0 + 3.4], {role: 'detail'});
  }

  function addHX711Geometry(G, target, H) {
    const z0 = H.zCaseBot + 11;
    const cx = CASE_CX + 22;
    const cy = 12;
    addBox(G, target, [cx - 17, cy - 10, z0], [cx + 17, cy + 10, z0 + 1.8], {radius: 0.8});
    addBox(G, target, [cx - 5, cy - 3.5, z0 + 1.8], [cx + 5, cy + 3.5, z0 + 3.8]);
    addBox(G, target, [cx - 15.8, cy - 7.5, z0 + 1.8], [cx - 12.6, cy + 7.5, z0 + 5.0], {role: 'detail'});
    addBox(G, target, [cx + 12.6, cy - 6.0, z0 + 1.8], [cx + 15.8, cy + 6.0, z0 + 5.0], {role: 'detail'});
  }

  function addBatteryGeometry(G, target, H) {
    const zMid = H.zCaseBot + 15;
    const cx = CASE_CX - 10;
    const cy = -15;
    G.lathe(target, [
      [-32.5, 0],
      [-32.5, 8.2],
      [-31.5, 9.0],
      [30.0, 9.0],
      [31.2, 8.2],
      [31.2, 3.6],
      [32.8, 3.6],
      [32.8, 0],
    ], {axis: 'x', at: [cx, cy, zMid], segments: 64, creaseAngle: 18});
    G.circle(target, [cx + 27.5, cy, zMid], 9.06, [1, 0, 0], {role: 'detail', segments: 48});
  }

  function addTP4056Geometry(G, target, H) {
    const z0 = H.zCaseBot + 31;
    const cx = CASE_CX + 26;
    const cy = -15;
    addBox(G, target, [cx - 13, cy - 8.5, z0], [cx + 13, cy + 8.5, z0 + 1.8], {radius: 0.8});
    addBox(G, target, [cx + 6.5, cy - 4.5, z0 + 1.8], [cx + 13.6, cy + 4.5, z0 + 5.0], {radius: 0.6});
    addBox(G, target, [cx - 4, cy - 3, z0 + 1.8], [cx + 2, cy + 3, z0 + 3.6], {role: 'detail'});
    addBox(G, target, [cx - 10.5, cy - 3.5, z0 + 1.8], [cx - 6.5, cy + 3.5, z0 + 3.6], {role: 'detail'});
  }

  function buildFootPlate(G, probeDepth, explosion) {
    const p = G.part('foot-plate', 'Pelat Pijak Reflektor 25 × 35 cm', explosion);
    const x0 = -100, x1 = 250; // 350 mm
    const y0 = -115, y1 = 135; // 250 mm; U-slot opens forward (-y)
    const t = 4.0;
    const slot = 6.0; // 12 mm U-slot for the 9.53 mm rod
    const zBase = probeDepth;

    const arcPts = G.ringPoints([0, 0, 0], slot, [1, 0, 0], [0, 1, 0], {start: 0, end: Math.PI, tolerance: 0.05})
      .map(pt => [pt[0], pt[1]]);
    const profile = [
      [x0, y0],
      [-slot, y0],
      [-slot, 0],
      ...arcPts.reverse(),
      [slot, y0],
      [x1, y0],
      [x1, y1],
      [x0, y1],
    ];
    const plate = G.piece();
    G.extrude(plate, profile, {depth: t});
    G.transform(plate, {origin: [0, 0, zBase]});
    G.merge(p, plate);

    // Rear stiffener flange
    addBox(G, p, [x0, y1 - 4, zBase + t - 0.1], [x1, y1, zBase + t + 14]);

    // Ultrasonic acoustic target (Ø 80 mm) directly below HC-SR04P: same offset from the slot as the bracket
    const zt = zBase + t + 0.08;
    G.circle(p, [SONAR_X, 0, zt], 40, [0, 0, 1], {role: 'detail', segments: 72});
    G.circle(p, [SONAR_X, 0, zt], 20, [0, 0, 1], {role: 'detail', segments: 48});
    G.line(p, [SONAR_X - 44, 0, zt], [SONAR_X + 44, 0, zt], 'detail');
    G.line(p, [SONAR_X, -44, zt], [SONAR_X, 44, zt], 'detail');
    // Orientation arrow "ke braket": from the rod slot toward the target
    G.line(p, [14, -60, zt], [SONAR_X + 10, -60, zt], 'detail');
    G.line(p, [SONAR_X + 10, -60, zt], [SONAR_X - 2, -67, zt], 'detail');
    G.line(p, [SONAR_X + 10, -60, zt], [SONAR_X - 2, -53, zt], 'detail');

    // Clamp block for capacitive moisture probe
    addBox(G, p, [120, -18, zBase + t - 0.1], [150, 2, zBase + t + 8], {radius: 1.5});
    return p;
  }

  function buildMoistureProbe(G, probeDepth, explosion) {
    const p = G.part('moisture-probe', 'Probe Kadar Air v1.2 (0–10 cm, Dilapisi) & Kabel ke Gland', explosion);
    const cx = 135;
    const cy = -8;
    const zBase = probeDepth;
    const w = 11;
    const inSoil = 72;
    const aboveSoil = 28;
    const thick = 2.2;

    const bladeProfile = [
      [-w, aboveSoil],
      [-w, -inSoil + 14],
      [0, -inSoil],
      [w, -inSoil + 14],
      [w, aboveSoil],
    ];
    const blade = G.piece();
    G.extrude(blade, bladeProfile, {depth: thick});
    G.transform(blade, {origin: [cx, cy + thick / 2, zBase], ...G.plane('xz')});
    G.merge(p, blade);

    addBox(G, p, [cx - 9.5, cy - 4.5, zBase + 14], [cx + 9.5, cy + 4.5, zBase + aboveSoil + 2], {radius: 1.2});
    const yf = cy - thick / 2 - 0.08;
    for (const dx of [-5.5, 0, 5.5]) {
      G.line(p, [cx + dx, yf, zBase + 10], [cx + dx, yf, zBase - inSoil + 18], 'detail');
    }
    G.line(p, [cx - 8.5, yf, zBase + 2], [cx + 8.5, yf, zBase + 2], 'detail');

    // Epoxy potting cap over the electronics (ADR-007) and cable leaving through a strain relief
    const zHead = zBase + aboveSoil + 2;
    addBox(G, p, [cx - 10.5, cy - 5.5, zHead], [cx + 10.5, cy + 5.5, zHead + 6], {radius: 2.0});
    G.lathe(p, [[0, 0], [0, 3.4], [10, 2.4], [10, 0]], {axis: 'z', at: [cx, cy, zHead + 6], segments: 32, creaseAngle: 20});
    // 3-core cable (1 m) shown as a loose loop heading to the casing gland
    const cable = [];
    for (let i = 0; i <= 24; i++) {
      const s = i / 24;
      cable.push([cx - 70 * s, cy - 20 * Math.sin(s * Math.PI), zHead + 16 + 70 * s + 18 * Math.sin(s * Math.PI * 2)]);
    }
    G.polyline(p, cable, {});
    return p;
  }

  // ------------------------------------------------------------------ Drawing 1: Full Assembly
  self.DrawingModels ??= {};

  self.DrawingModels['penetrometer-assembly'] = (parameters, options) => {
    const G = TechnicalGeometry;
    const probeDepth = parameters.probeDepth ?? 0;
    const rodLength = parameters.rodLength ?? 600;
    if (!Number.isFinite(probeDepth) || probeDepth < 0 || probeDepth > 400) {
      throw Error('Kedalaman tusuk harus 0–400 mm');
    }
    if (!Number.isFinite(rodLength) || rodLength < 450 || rodLength > 650) {
      throw Error('Panjang batang baja harus 450–650 mm');
    }

    const H = layoutHeights(rodLength);

    // Coaxial central spine + clear left IP67 column + clear right ultrasonic + front U-slot plate
    const tHandle = buildTHandle(G, H, [0, 0, 128]);
    const ip67Lid = buildIP67Lid(G, H, [-155, 0, 96], {withScrews: true});

    const tray = G.part('electronics-tray', 'Modul Elektronik (ESP32, HX711, 18650, TP4056)', [-155, 0, 30]);
    addESP32Geometry(G, tray, H);
    addHX711Geometry(G, tray, H);
    addBatteryGeometry(G, tray, H);
    addTP4056Geometry(G, tray, H);

    const ip67Case = buildIP67Case(G, H, [-155, 0, -54]);
    const loadCell = buildLoadCell(G, H, [0, 0, 62]);
    const overloadStop = buildOverloadStop(G, H, [0, 74, 40]);
    const ultrasonic = buildUltrasonic(G, H, [96, 0, 28]);
    const coupler = buildCoupler(G, H, [0, 0, 28]);
    const rod = buildRod(G, rodLength, H, [0, 0, 0]);
    const cone = buildCone(G, [0, 0, -64]);
    const footPlate = buildFootPlate(G, probeDepth, [70, -330, -30]);
    const moistureProbe = buildMoistureProbe(G, probeDepth, [122, -330, 62]);

    const parts = [
      tHandle, ip67Lid, tray, ip67Case,
      loadCell, overloadStop, ultrasonic, coupler, rod, cone,
      footPlate, moistureProbe,
    ];

    const trails = [
      // Main vertical penetrometer spine (coaxial!)
      {a: [0, 0, H.zCell1 + 2], b: [0, 0, H.zCell1], from: 't-handle', to: 'load-cell'},
      {a: [0, 0, H.zCell0], b: [0, 0, H.zCouplerTop], from: 'load-cell', to: 'coupler'},
      {a: [0, 0, H.zRodTop], b: [0, 0, H.zRodTop], from: 'coupler', to: 'rod'},
      {a: [0, 0, H.zConeTop], b: [0, 0, H.zConeTop], from: 'rod', to: 'cone'},
      // Overload stop slides on along +y around the load cell
      {a: [0, 0, H.zCouplerTop + 2], b: [0, 0, H.zCouplerTop + 2], from: 'overload-stop', to: 'coupler'},
      // Ultrasonic clamp axis to coupler
      {a: [14, 0, H.zRodTop + 11], b: [10, 0, H.zRodTop + 11], from: 'ultrasonic', to: 'coupler'},
      // IP67 coaxial stack trails
      {a: [CASE_CX, 0, H.zCaseTop - 10], b: [CASE_CX, 0, H.zCaseBot + 33], from: 'ip67-lid', to: 'electronics-tray'},
      {a: [CASE_CX, 0, H.zCaseBot + 15], b: [CASE_CX, 0, H.zCaseTop - 10], from: 'electronics-tray', to: 'ip67-case'},
      // Foot plate U-slot insertion path along -Y to rod axis
      {a: [0, 0, probeDepth + 2], b: [0, 0, probeDepth + 2], from: 'foot-plate', to: 'rod'},
      // Moisture probe to foot-plate clamp
      {a: [135, -8, probeDepth + 8], b: [135, -8, probeDepth + 8], from: 'moisture-probe', to: 'foot-plate'},
    ];

    return TechnicalProjection.render(parts, {
      ...options,
      camera: {azimuth: -124, elevation: 22, roll: 0},
      trails,
    });
  };

  // ------------------------------------------------------------------ Drawing 2: Electronics & Head Close-Up
  self.DrawingModels['electronics-head'] = (parameters, options) => {
    const G = TechnicalGeometry;
    const H = layoutHeights(600);

    // Keep T-handle, S-load-cell, and hex coupler strictly coaxial at X = 0!
    // Explode IP67 electronics stack cleanly to the left (-X) and ultrasonic sensor to the right (+X).
    const tHandleHub = buildTHandle(G, H, [0, 0, 118], {compact: true, id: 't-handle-hub', name: 'Pegangan T & Klem Casing'});
    const ip67Lid = buildIP67Lid(G, H, [-86, 0, 82], {withScrews: true, name: 'Tutup Casing IP67 & Sekrup'});

    const esp32 = G.part('esp32', 'ESP32 DevKit V1 (BLE)', [-122, 26, 52]);
    addESP32Geometry(G, esp32, H);

    const tp4056 = G.part('tp4056', 'Pengisi TP4056 & Regulator 3,3 V', [-52, -26, 48]);
    addTP4056Geometry(G, tp4056, H);

    const hx711 = G.part('hx711', 'Penguat Sel Beban HX711', [-48, 26, 14]);
    addHX711Geometry(G, hx711, H);

    const battery = G.part('battery', 'Baterai Li-Ion 18650', [-114, -22, 34]);
    addBatteryGeometry(G, battery, H);

    const ip67Case = buildIP67Case(G, H, [-86, 0, -76]);
    const loadCell = buildLoadCell(G, H, [0, 0, 14]);
    const overloadStop = buildOverloadStop(G, H, [0, 78, -6]);
    const ultrasonic = buildUltrasonic(G, H, [92, 0, -34]);
    const coupler = buildCoupler(G, H, [0, 0, -44]);

    const parts = [
      tHandleHub, ip67Lid, esp32, tp4056, hx711, battery, ip67Case,
      loadCell, overloadStop, ultrasonic, coupler,
    ];

    const trails = [
      // Coaxial vertical mechanical axis (T-handle -> load cell -> coupler)
      {a: [0, 0, H.zCell1 + 2], b: [0, 0, H.zCell1], from: 't-handle-hub', to: 'load-cell'},
      {a: [0, 0, H.zCell0], b: [0, 0, H.zCouplerTop], from: 'load-cell', to: 'coupler'},
      // Overload stop slides on along +y around the load cell
      {a: [0, 0, H.zCouplerTop + 2], b: [0, 0, H.zCouplerTop + 2], from: 'overload-stop', to: 'coupler'},
      // Ultrasonic clamp axis to coupler
      {a: [14, 0, H.zRodTop + 11], b: [10, 0, H.zRodTop + 11], from: 'ultrasonic', to: 'coupler'},
      // Coaxial IP67 lid-to-case centerline
      {a: [CASE_CX, 0, H.zCaseTop - 10], b: [CASE_CX, 0, H.zCaseTop - 10], from: 'ip67-lid', to: 'ip67-case'},
    ];

    return TechnicalProjection.render(parts, {
      ...options,
      camera: {azimuth: -120, elevation: 26, roll: 0},
      trails,
    });
  };
})();
