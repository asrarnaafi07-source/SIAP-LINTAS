// The geometry: the SIAP LINTAS penetrometer built from code, in metres, with the cone tip as the origin.
// Cone 30° Ø 12.83 mm → rod Ø 9.53 mm × 600 mm → coupler → S-type load cell → T-grip. The IP67 casing hangs under the
// left grip (ESP32, HX711, 18650, TP4056 inside), the HC-SR04P on a bracket to the right, its face 62 cm above the foot
// plate when the tip touches the surface. The plate and the capacitive moisture probe ride with the probe between
// points and stay on the surface while the rod goes down. update(state) poses it all.
import * as THREE from 'three';
import {DEV} from './soil.js';

const V3 = THREE.Vector3;
export const Y = {
  coneTop: DEV.coneH,
  rodTop: DEV.coneH + DEV.rodL, // 0.6239
  cell0: DEV.coneH + DEV.rodL + 0.016, // 6 mm higher than before: room for the lower overload-stop plate (ADR-003)
  cell1: DEV.coneH + DEV.rodL + 0.08,
  grip: DEV.coneH + DEV.rodL + 0.118,
  sonarFace: DEV.coneH + DEV.rodL - 0.0009, // 62.3 cm above the tip: 62 cm above the plate top (3 mm plate)
};
export const SONAR_X = 0.078;
export const CASE = {x: -0.112, y: 0.684, w: 0.1, h: 0.066, d: 0.07};
// foot plate 35 × 25 cm (ADR-004), 12 mm U-slot that reaches the rod axis
export const PLATE = {x0: -0.1, x1: 0.25, z0: -0.135, z1: 0.115, t: 0.003, slot: 0.006};
export const MPROBE = {x: 0.135, len: 0.098, w: 0.022, inSoil: 0.072};

const std = (color, o = {}) => new THREE.MeshStandardMaterial({color, roughness: 0.55, metalness: 0, envMapIntensity: 0.6, ...o});

export function buildProbe() {
  const root = new THREE.Group(); // origin at the cone tip, moves with the tip
  const plateG = new THREE.Group(); // origin at the soil-side face of the plate
  const M = {
    steel: std('#b8bcc1', {metalness: 0.85, roughness: 0.45, envMapIntensity: 0.5}),
    cone: std('#9fa4aa', {metalness: 0.85, roughness: 0.4, envMapIntensity: 0.5, emissive: new THREE.Color('#e3562a'), emissiveIntensity: 0}),
    alu: std('#cfd3d7', {metalness: 0.6, roughness: 0.42}),
    dark: std('#2b2a29', {roughness: 0.7}),
    rubber: std('#33302d', {roughness: 0.85}),
    caseM: std('#e9e5dd', {roughness: 0.6, transparent: true, opacity: 1}),
    lidM: std('#d9d3c7', {roughness: 0.55, transparent: true, opacity: 1}),
    pcbBlue: std('#2c63a8', {roughness: 0.6}),
    pcbGreen: std('#21804a', {roughness: 0.6}),
    pcbBlack: std('#262626', {roughness: 0.6}),
    chip: std('#c7cacd', {metalness: 0.7, roughness: 0.35}),
    cell18650: std('#3a6fb8', {roughness: 0.4}),
    led: std('#5a2a1a', {emissive: new THREE.Color('#ff5a2a'), emissiveIntensity: 0}),
    btn: std('#d4402b', {roughness: 0.5}),
    plate: std('#aeb2b5', {metalness: 0.7, roughness: 0.5, envMapIntensity: 0.5}),
    mesh: std('#55595d', {metalness: 0.5, roughness: 0.6}),
    label: std('#2a2521', {roughness: 0.6}),
  };
  const add = (parent, geo, mat, x = 0, y = 0, z = 0, name) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    if (name) m.name = name;
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (r0, r1, h, s = 32) => new THREE.CylinderGeometry(r0, r1, h, s);

  // ------------------------------------------------------------ cone and rod
  const cone = add(root, new THREE.ConeGeometry(DEV.coneD / 2, DEV.coneH, 48), M.cone, 0, DEV.coneH / 2);
  cone.rotation.x = Math.PI; // apex down
  add(root, cyl(DEV.coneD / 2, DEV.coneD / 2, 0.003, 48), M.cone, 0, DEV.coneH + 0.0015);
  add(root, cyl(DEV.rodD / 2, DEV.rodD / 2, DEV.rodL, 24), M.steel, 0, DEV.coneH + DEV.rodL / 2);
  // depth rings every 10 cm on the rod, scribed
  for (let i = 1; i <= 4; i++) add(root, cyl(DEV.rodD / 2 + 0.0004, DEV.rodD / 2 + 0.0004, 0.002, 24), M.dark, 0, 0.1 * i);
  // coupler
  add(root, cyl(0.009, 0.009, 0.012, 6), M.steel, 0, Y.rodTop + 0.004);

  // ------------------------------------------------------------ S-type load cell (51 × 64 × 19 mm)
  const cell = new THREE.Group();
  cell.position.y = (Y.cell0 + Y.cell1) / 2;
  root.add(cell);
  {
    const h = Y.cell1 - Y.cell0;
    add(cell, box(0.051, 0.011, 0.019), M.alu, 0, h / 2 - 0.0055);
    add(cell, box(0.051, 0.011, 0.019), M.alu, 0, -h / 2 + 0.0055);
    add(cell, box(0.011, h, 0.019), M.alu, -0.02, 0);
    add(cell, box(0.011, h, 0.019), M.alu, 0.02, 0);
    add(cell, box(0.04, 0.012, 0.019), M.alu, 0, 0);
    // the S slots, dark
    add(cell, box(0.03, 0.006, 0.0195), M.dark, 0.004, 0.012);
    add(cell, box(0.03, 0.006, 0.0195), M.dark, -0.004, -0.012);
    add(cell, box(0.022, 0.012, 0.0005), M.label, 0, 0, 0.0098);
  }
  add(root, cyl(0.005, 0.005, 0.024, 16), M.steel, 0, Y.cell1 + 0.012);

  // ------------------------------------------------------------ overload stop (ADR-003): two plates + two M6 stop bolts
  // The bolts end 0.3 mm under the upper plate; near full scale they touch and carry the force past the load cell.
  add(root, box(0.092, 0.004, 0.034), M.steel, 0, Y.cell0 - 0.003);
  add(root, box(0.092, 0.004, 0.034), M.steel, 0, Y.cell1 + 0.003);
  for (const [x, z] of [[-0.038, 0.011], [0.038, -0.011]]) {
    const len = Y.cell1 + 0.001 - 0.0003 - (Y.cell0 - 0.001);
    add(root, cyl(0.003, 0.003, len, 16), M.steel, x, Y.cell0 - 0.001 + len / 2, z);
    add(root, cyl(0.0055, 0.0055, 0.005, 6), M.steel, x, Y.cell0 + 0.0015, z); // lock nut
  }

  // ------------------------------------------------------------ T-grip
  const grip = add(root, cyl(0.0125, 0.0125, 0.34, 32), M.steel, 0, Y.grip);
  grip.rotation.z = Math.PI / 2;
  for (const s of [-1, 1]) {
    const g = add(root, cyl(0.016, 0.016, 0.11, 32), M.rubber, s * 0.115, Y.grip);
    g.rotation.z = Math.PI / 2;
  }
  add(root, cyl(0.016, 0.016, 0.03, 32), M.steel, 0, Y.grip - 0.006);

  // ------------------------------------------------------------ IP67 casing under the left grip
  const caseG = new THREE.Group();
  caseG.position.set(CASE.x, CASE.y, 0);
  root.add(caseG);
  const shell = add(caseG, box(CASE.w, CASE.h - 0.012, CASE.d), M.caseM, 0, -0.006);
  const lid = add(caseG, box(CASE.w + 0.004, 0.012, CASE.d + 0.004), M.lidM, 0, CASE.h / 2 - 0.006);
  for (const sx of [-1, 1]) add(caseG, cyl(0.004, 0.004, 0.026, 16), M.steel, sx * 0.03, CASE.h / 2 + 0.013); // clamp posts to the grip
  const led = add(caseG, new THREE.SphereGeometry(0.0035, 16, 12), M.led, 0.03, 0.012, CASE.d / 2 + 0.001);
  const btnM = add(caseG, cyl(0.006, 0.006, 0.006, 24), M.btn, 0.012, 0.012, CASE.d / 2 + 0.003);
  btnM.rotation.x = Math.PI / 2;
  // USB-C port with its rubber cap on the front, three PG7 cable glands underneath (ADR-008)
  add(caseG, box(0.014, 0.0076, 0.004), M.rubber, -0.024, 0.012, CASE.d / 2 + 0.002);
  for (const gx of [0.002, 0.018, 0.034]) add(caseG, cyl(0.0062, 0.0062, 0.012, 6), M.dark, gx, -CASE.h / 2 - 0.006, -0.01);
  // inside
  const inner = new THREE.Group();
  caseG.add(inner);
  const esp = add(inner, box(0.052, 0.0016, 0.028), M.pcbBlack, -0.012, 0.004, 0.008);
  add(esp, box(0.018, 0.003, 0.025), M.chip, -0.012, 0.0023, 0); // shielded WROOM module
  add(esp, box(0.006, 0.0025, 0.008), M.chip, 0.023, 0.002, 0); // usb
  const hx = add(inner, box(0.034, 0.0016, 0.02), M.pcbGreen, 0.02, -0.018, 0.012);
  add(hx, box(0.008, 0.002, 0.008), M.dark, 0, 0.0018, 0);
  const batt = add(inner, cyl(0.009, 0.009, 0.065, 24), M.cell18650, -0.008, -0.016, -0.018);
  batt.rotation.z = Math.PI / 2;
  const tp = add(inner, box(0.026, 0.0016, 0.017), M.pcbBlue, 0.024, 0.004, -0.018);
  add(tp, box(0.008, 0.002, 0.006), M.chip, -0.007, 0.0018, 0);
  inner.traverse((o) => (o.castShadow = false));

  // ------------------------------------------------------------ HC-SR04P on its bracket, facing down at the plate
  const arm = add(root, box(SONAR_X + 0.01, 0.004, 0.012), M.alu, SONAR_X / 2, Y.rodTop + 0.009);
  void arm;
  const sonar = new THREE.Group();
  sonar.position.set(SONAR_X, Y.sonarFace, 0);
  root.add(sonar);
  add(sonar, box(0.045, 0.0016, 0.02), M.pcbBlue, 0, 0.0128 + 0.0008, 0);
  for (const sx of [-1, 1]) {
    add(sonar, cyl(0.008, 0.008, 0.012, 32), M.chip, sx * 0.0125, 0.006, 0);
    const face = add(sonar, cyl(0.0068, 0.0068, 0.0006, 32), M.mesh, sx * 0.0125, -0.0003, 0);
    face.castShadow = false;
  }
  // splash hood (ADR-004): rear wall and two end walls, open at the front and the bottom
  add(sonar, box(0.056, 0.019, 0.0016), M.alu, 0, 0.005, -0.0128);
  for (const sx of [-1, 1]) add(sonar, box(0.0016, 0.019, 0.026), M.alu, sx * 0.0272, 0.005, 0);

  // ------------------------------------------------------------ foot plate with a slot for the rod, moisture probe
  {
    const {x0, x1, z0, z1, t, slot} = PLATE;
    const s = new THREE.Shape();
    s.moveTo(x0, z0);
    s.lineTo(x1, z0);
    s.lineTo(x1, z1);
    s.lineTo(slot, z1);
    s.lineTo(slot, 0);
    s.absarc(0, 0, slot, 0, Math.PI, true);
    s.lineTo(-slot, z1);
    s.lineTo(x0, z1);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {depth: t, bevelEnabled: false, curveSegments: 16});
    g.rotateX(Math.PI / 2); // shape y → world z (slot opens to +z), extrusion → y in [−t, 0]
    g.translate(0, t, 0);
    const pm = add(plateG, g, M.plate);
    pm.castShadow = true;
    // a stiffener lip at the back
    add(plateG, box(x1 - x0, 0.012, 0.003), M.plate, (x0 + x1) / 2, t + 0.006, z0 + 0.0015);
    // Ø 80 mm reflector target straight under the HC-SR04P, and an arrow "ke braket" from the slot
    const ringMat = new THREE.MeshStandardMaterial({color: '#2a2521', roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2});
    for (const [r0, r1] of [[0.036, 0.04], [0.016, 0.02]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r0, r1, 48), ringMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(SONAR_X, t + 0.0004, 0);
      plateG.add(ring);
    }
    const shaft = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.003), ringMat);
    shaft.rotation.x = -Math.PI / 2;
    shaft.position.set(0.012 + 0.025, t + 0.0004, 0.06);
    plateG.add(shaft);
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.007, 3), ringMat);
    head.rotation.x = -Math.PI / 2;
    head.position.set(0.064, t + 0.0004, 0.06);
    plateG.add(head);
  }
  const mprobe = new THREE.Group();
  mprobe.position.set(MPROBE.x, 0, -0.004);
  plateG.add(mprobe);
  {
    const L = MPROBE.len;
    const sh = new THREE.Shape();
    const w = MPROBE.w / 2;
    sh.moveTo(-w, L - MPROBE.inSoil);
    sh.lineTo(-w, -MPROBE.inSoil + 0.01);
    sh.lineTo(0, -MPROBE.inSoil);
    sh.lineTo(w, -MPROBE.inSoil + 0.01);
    sh.lineTo(w, L - MPROBE.inSoil);
    sh.closePath();
    add(mprobe, new THREE.ExtrudeGeometry(sh, {depth: 0.0016, bevelEnabled: false}), M.pcbBlack);
    add(mprobe, box(0.016, 0.012, 0.006), M.dark, 0, L - MPROBE.inSoil - 0.008, 0.003); // the header and its cap
    add(mprobe, box(0.012, 0.006, 0.0006), M.chip, 0, L - MPROBE.inSoil - 0.022, 0.0019);
    add(mprobe, box(0.05, 0.004, 0.012), M.plate, -0.024, 0.006, 0.0); // clamp to the plate
  }

  // ------------------------------------------------------------ cables: sonar and moisture probe to the casing
  const cableMat = std('#2a2521', {roughness: 0.7});
  const cables = [0, 1].map(() => {
    const m = new THREE.Mesh(new THREE.BufferGeometry(), cableMat);
    m.castShadow = true;
    m.frustumCulled = false;
    return m;
  });
  const cableG = new THREE.Group();
  cableG.add(...cables);

  // ------------------------------------------------------------ the push arrow (accent) and the sonar beam
  const acc = new THREE.MeshBasicMaterial({color: '#e3562a', toneMapped: false, transparent: true, opacity: 0});
  const arrow = new THREE.Group();
  const shaft = add(arrow, cyl(0.0045, 0.0045, 1, 16), acc, 0, 0.5);
  const head = add(arrow, new THREE.ConeGeometry(0.012, 0.03, 24), acc, 0, -0.015);
  head.rotation.x = Math.PI;
  shaft.castShadow = head.castShadow = false;
  arrow.position.set(0, Y.grip + 0.03, 0);
  root.add(arrow);

  const beamMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {uT: {value: 0}, uA: {value: 0.0}, uLen: {value: 0.6}},
    vertexShader: `varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uT; uniform float uA; uniform float uLen; varying float vY;
      void main(){ float s = (0.5 - vY) * uLen; float w = fract(s * 9.0 - uT * 2.5); float band = smoothstep(0.0, 0.08, w) * (1.0 - smoothstep(0.08, 0.22, w));
        gl_FragColor = vec4(0.27, 0.47, 0.68, uA * (0.06 + 0.32 * band)); }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.03, 1, 32, 1, true), beamMat);
  beam.renderOrder = 5;
  const beamG = new THREE.Group();
  beamG.add(beam);

  const all = new THREE.Group();
  all.add(root, plateG, cableG, beamG);

  const cablePath = (a, b, sag) => {
    const mid = a.clone().lerp(b, 0.5);
    mid.y -= sag;
    const c = new THREE.CatmullRomCurve3([a, a.clone().lerp(mid, 0.5).add(new V3(0, -sag * 0.3, 0)), mid, mid.clone().lerp(b, 0.5), b]);
    return new THREE.TubeGeometry(c, 32, 0.0022, 6, false);
  };

  /** s: {tip (m), plate (m, plate bottom height), open 0..1, push 0..1 (force share), measuring, led, t, sonar 0..1} */
  const update = (s) => {
    root.position.set(0, s.tip, 0);
    plateG.position.set(0, s.plate, 0);
    // casing x-ray
    const o = 1 - 0.85 * s.open;
    M.caseM.opacity = o;
    M.lidM.opacity = Math.max(0, 1 - s.open * 1.1);
    M.caseM.depthWrite = M.lidM.depthWrite = o > 0.98;
    shell.castShadow = lid.castShadow = o > 0.5;
    lid.position.y = CASE.h / 2 - 0.006 + 0.03 * s.open;
    inner.visible = s.open > 0.01;
    // the force: the cone warms, the arrow grows
    M.cone.emissiveIntensity = 0.55 * s.push;
    acc.opacity = s.measuring ? Math.min(1, 0.25 + s.push * 3) : 0;
    const L = 0.05 + 0.2 * s.push;
    arrow.scale.set(1, L, 1);
    arrow.children.forEach((c) => (c.scale.y = c === shaft ? 1 : 1 / L));
    head.position.y = -0.015 / L;
    arrow.visible = s.measuring;
    // LED
    M.led.emissiveIntensity = s.led ? 1.6 : 0;
    // sonar beam from the face to the plate
    const top = s.tip + Y.sonarFace;
    const bot = s.plate + PLATE.t;
    const len = Math.max(0.01, top - bot);
    beam.scale.set(1, len, 1);
    beamG.position.set(SONAR_X + 0.0125 * 0, (top + bot) / 2, 0);
    beamMat.uniforms.uT.value = s.t;
    beamMat.uniforms.uA.value = s.sonar;
    beamMat.uniforms.uLen.value = len;
    beam.visible = s.sonar > 0.01;
    // cables
    const caseBot = new V3(CASE.x + 0.03, s.tip + CASE.y - CASE.h / 2, -0.02);
    const sonarTop = new V3(SONAR_X - 0.02, s.tip + Y.sonarFace + 0.016, -0.004);
    const probeTop = new V3(MPROBE.x, s.plate + MPROBE.len - MPROBE.inSoil + 0.002, -0.004);
    const g0 = cablePath(sonarTop, new V3(CASE.x + 0.045, s.tip + CASE.y - 0.01, -0.02), 0.03);
    const g1 = cablePath(probeTop, caseBot, Math.max(0.02, (caseBot.y - probeTop.y) * 0.25));
    cables[0].geometry.dispose();
    cables[1].geometry.dispose();
    cables[0].geometry = g0;
    cables[1].geometry = g1;
  };

  // part anchors in world space for the callouts
  const loc = {
    kerucut: () => new V3(0, DEV.coneH * 0.6, 0),
    batang: () => new V3(0, 0.33, 0),
    sel: () => new V3(0.026, (Y.cell0 + Y.cell1) / 2, 0),
    sonar: () => new V3(SONAR_X + 0.02, Y.sonarFace + 0.008, 0),
    casing: () => new V3(CASE.x - CASE.w / 2, CASE.y - 0.01, 0.02),
    pegangan: () => new V3(0.16, Y.grip, 0),
    esp: () => new V3(CASE.x - 0.03, CASE.y + 0.006, 0.01),
    hx: () => new V3(CASE.x + 0.035, CASE.y - 0.018, 0.012),
    batt: () => new V3(CASE.x - 0.035, CASE.y - 0.018, -0.018),
    tp: () => new V3(CASE.x + 0.032, CASE.y + 0.006, -0.018),
  };
  const ploc = {
    pelat: () => new V3(PLATE.x1 - 0.01, PLATE.t, -0.08),
    mprobe: () => new V3(MPROBE.x + 0.008, -0.03, 0),
  };
  const world = (key) => {
    if (loc[key]) return loc[key]().add(root.position);
    return ploc[key]().add(plateG.position);
  };
  return {root: all, tipG: root, plateG, update, world, M};
}
