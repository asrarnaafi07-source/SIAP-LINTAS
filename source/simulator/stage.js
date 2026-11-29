// The stage: a pale studio, a block of paddy soil cut through the rod's axis (its front face shows the four layers
// and the bore of every point measured), standing water when the plot is flooded, a row of ripe rice behind,
// soft shadows, GTAO off the transparent parts. frame(state, cam) poses everything and draws one frame.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {buildProbe} from './probe.js';

const V3 = THREE.Vector3;
export const COL = {bg: '#efe7da', floor: '#efe7da', shadow: '#6e5539'};
export const BLOCK = {x: 0.6, y0: -0.48, z0: -0.5, solid: 0.32};

const NOISE = /* glsl */ `
  float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }`;

function soilMaterial() {
  const U = {
    uC0: {value: new THREE.Color('#8b6b49')},
    uC1: {value: new THREE.Color('#76593d')},
    uC2: {value: new THREE.Color('#5a4332')},
    uC3: {value: new THREE.Color('#a88c67')},
    uTop: {value: new THREE.Color('#715840')},
    uWet: {value: 0},
    uSlide: {value: 0},
    uHoles: {value: Array.from({length: 6}, () => new THREE.Vector4())},
  };
  const m = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 0.92, metalness: 0, envMapIntensity: 0.55});
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; varying vec3 vWN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vW; varying vec3 vWN;
        uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uTop;
        uniform float uWet; uniform float uSlide; uniform vec4 uHoles[6];
        ${NOISE}`,
      )
      .replace(
        'vec4 diffuseColor = vec4( diffuse, opacity );',
        `float zc = -vW.y * 100.0;
        vec2 q = vec2(vW.x + uSlide, vW.y + vW.z);
        float n = vn(q * 90.0) * 0.5 + vn(q * 260.0) * 0.3 + vn(q * 900.0) * 0.2;
        float clod = vn(q * 28.0);
        vec3 c = uC0;
        c = mix(c, uC1, smoothstep(14.4, 15.6, zc));
        c = mix(c, uC2, smoothstep(18.9, 20.1, zc));
        c = mix(c, uC3, smoothstep(28.2, 29.4, zc));
        c *= 0.9 + 0.16 * n + 0.06 * clod;
        // layer hairlines on the cut face
        float hl = step(abs(zc - 15.0), 0.11) + step(abs(zc - 19.5), 0.11) + step(abs(zc - 28.8), 0.11);
        c *= 1.0 - 0.18 * min(1.0, hl);
        // water darkens the upper layers
        c *= mix(1.0, 0.74, uWet * (1.0 - smoothstep(14.0, 30.0, zc)));
        float top = step(0.5, vWN.y);
        vec3 tc = uTop * (0.86 + 0.2 * n + 0.08 * clod) * mix(1.0, 0.72, uWet);
        c = mix(c, tc, top);
        // the bore of each point: on the cut face a strip down to its depth, on the surface a dark mouth
        for (int i = 0; i < 6; i++) {
          vec4 h = uHoles[i];
          if (h.z < 0.5) continue;
          float dx = abs(vW.x - h.x);
          float cut = step(0.5, vWN.z) * step(abs(vW.z), 0.003);
          float face = cut * step(dx, 0.0056) * step(-h.y, vW.y);
          float mouth = top * (1.0 - smoothstep(0.005, 0.008, length(vec2(dx, vW.z))));
          c *= 1.0 - 0.62 * max(face, mouth);
          c *= 1.0 - 0.25 * cut * step(dx, 0.009) * (1.0 - step(dx, 0.0056)) * step(-h.y, vW.y);
        }
        vec4 diffuseColor = vec4(c, opacity);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.38, uWet * step(0.5, vWN.y));');
  };
  m.customProgramCacheKey = () => 'soil-v1';
  return {m, U};
}

export function createStage({canvas}) {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.bg);
  const camera = new THREE.PerspectiveCamera(26, 16 / 9, 0.02, 60);
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, {type: THREE.HalfFloatType, samples: 8}));
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 4, 4);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.blendIntensity = 0.7;
  gtao.updateGtaoMaterial({radius: 0.035, distanceExponent: 1.4, thickness: 0.4, scale: 1.0, samples: 16, distanceFallOff: 1.0, screenSpaceRadius: false});
  gtao.updatePdMaterial({lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 16});
  class Toggle extends Pass {
    constructor(fn) {
      super();
      this.needsSwap = false;
      this.fn = fn;
    }
    render() {
      this.fn();
    }
  }
  const hideForAO = [];
  const vis = new Map();
  composer.addPass(
    new Toggle(() => {
      for (const o of hideForAO) {
        vis.set(o, o.visible);
        o.visible = false;
      }
    }),
  );
  composer.addPass(gtao);
  composer.addPass(new Toggle(() => hideForAO.forEach((o) => (o.visible = vis.get(o) ?? o.visible))));
  composer.addPass(new OutputPass());

  {
    const env = new THREE.Scene();
    env.background = new THREE.Color('#e8dfd0');
    const box = (w, h, pos, k) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(1, 0.985, 0.96).multiplyScalar(k), side: THREE.DoubleSide}));
      m.position.copy(pos);
      m.lookAt(0, 0, 0);
      env.add(m);
    };
    box(10, 10, new V3(0, 12, 3), 2.2);
    box(3, 12, new V3(-10, 3, 6), 2.6);
    box(3, 12, new V3(10, 3, -3), 1.8);
    box(14, 2, new V3(0, 1.5, 12), 1.4);
    const g = new THREE.Mesh(new THREE.CircleGeometry(40, 32), new THREE.MeshBasicMaterial({color: '#d6c6aa', side: THREE.DoubleSide}));
    g.rotation.x = -Math.PI / 2;
    g.position.y = -2;
    env.add(g);
    const pm = new THREE.PMREMGenerator(renderer);
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = 0.9;
    pm.dispose();
  }
  const SUN_DIR = new V3(-0.45, 0.8, 0.55).normalize();
  const sun = new THREE.DirectionalLight('#fff5e8', 2.2);
  sun.castShadow = true;
  const EXT = 1.0;
  Object.assign(sun.shadow.camera, {left: -EXT, right: EXT, top: EXT, bottom: -EXT, near: 0.2, far: 8});
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 8;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0002;
  sun.shadow.normalBias = 0.0015;
  sun.position.copy(SUN_DIR).multiplyScalar(3);
  sun.target.position.set(0, 0, 0);
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight('#fffaf2', '#d6c3a2', 0.6));

  // the studio floor under the block
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshBasicMaterial({color: COL.floor, toneMapped: false}));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = BLOCK.y0;
  scene.add(floor);
  const shade = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.ShadowMaterial({color: COL.shadow, opacity: 0.32, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8}));
  shade.rotation.x = -Math.PI / 2;
  shade.position.y = BLOCK.y0;
  shade.receiveShadow = true;
  scene.add(shade);
  hideForAO.push(floor, shade);

  // the soil block
  const soil = soilMaterial();
  const block = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), soil.m);
  block.castShadow = true;
  block.receiveShadow = true;
  scene.add(block);

  // standing water
  const waterMat = new THREE.MeshStandardMaterial({color: '#94c4d6', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false, envMapIntensity: 1.1});
  const water = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), waterMat);
  water.renderOrder = 4;
  scene.add(water);
  hideForAO.push(water);

  // ripe rice in rows behind the cut
  const ROWS = [-0.45];
  const PER = 8;
  const STALKS = 7;
  const NI = ROWS.length * PER * STALKS;
  const stalkGeo = new THREE.CylinderGeometry(0.0009, 0.0014, 1, 5).translate(0, 0.5, 0);
  const panGeo = new THREE.CylinderGeometry(0.0022, 0.0008, 1, 6).translate(0, 0.5, 0);
  const stalks = new THREE.InstancedMesh(stalkGeo, new THREE.MeshStandardMaterial({color: '#bf9a45', roughness: 0.7}), NI);
  const pans = new THREE.InstancedMesh(panGeo, new THREE.MeshStandardMaterial({color: '#d9b25a', roughness: 0.65}), NI);
  stalks.castShadow = pans.castShadow = true;
  scene.add(stalks, pans);
  const RICE = [];
  {
    let s = 9137;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    ROWS.forEach((z, ri) => {
      for (let c = 0; c < PER; c++)
        for (let k = 0; k < STALKS; k++) {
          const a = (k / STALKS) * Math.PI * 2 + rnd();
          RICE.push({x: c * 0.15 + ri * 0.07 + Math.cos(a) * 0.01, z: z + Math.sin(a) * 0.01, h: 0.3 + rnd() * 0.08, lean: 0.04 + rnd() * 0.1, dir: a, ph: rnd() * 6.28});
        }
    });
  }
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new V3();
  const ps = new V3();

  const probe = buildProbe();
  scene.add(probe.root);
  probe.root.traverse((o) => {
    if (o.material?.transparent && o.material !== undefined && o.isMesh && o.material.type === 'ShaderMaterial') hideForAO.push(o);
  });
  const caseParts = [];
  probe.root.traverse((o) => {
    if (o.isMesh && (o.material === probe.M.caseM || o.material === probe.M.lidM)) caseParts.push(o);
  });

  const size = {w: 1600, h: 900};
  const resize = (w, h, pr) => {
    size.w = w;
    size.h = h;
    renderer.setPixelRatio(pr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pr);
    composer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };

  /**
   * st: {tip, plate, open, push, measuring, led, sonar, t, solid 0..1, flood (m), wet 0..1, slide (m), holes [{x, depth}]}
   * cam: {tx, ty, tz, az, el, d (radians, metres), sx, sy}
   */
  const frame = (st, cam) => {
    probe.update(st);
    for (const o of caseParts) {
      const i = hideForAO.indexOf(o);
      if (st.open > 0.02 && i < 0) hideForAO.push(o);
      if (st.open <= 0.02 && i >= 0) hideForAO.splice(i, 1);
    }
    const zf = BLOCK.solid * st.solid;
    block.scale.set(BLOCK.x * 2, -BLOCK.y0, zf - BLOCK.z0);
    block.position.set(0, BLOCK.y0 / 2, (zf + BLOCK.z0) / 2);
    soil.U.uWet.value = st.wet;
    soil.U.uSlide.value = st.slide;
    soil.U.uHoles.value.forEach((v, i) => {
      const h = st.holes[i];
      if (h && Math.abs(h.x) < BLOCK.x) v.set(h.x, h.depth, 1, 0);
      else v.set(0, 0, 0, 0);
    });
    water.visible = st.flood > 0.001;
    water.scale.set(BLOCK.x * 2, Math.max(0.001, st.flood), zf - BLOCK.z0);
    water.position.set(0, st.flood / 2, (zf + BLOCK.z0) / 2);
    // rice: wraps with the slide, sways a little
    RICE.forEach((r, i) => {
      const W = BLOCK.x * 2;
      const x = ((((r.x - st.slide) % W) + W) % W) - BLOCK.x;
      const edge = Math.min(1, Math.max(0, (BLOCK.x - Math.abs(x)) / 0.04));
      const sway = 0.035 * Math.sin(st.t * 1.3 + r.ph + x * 3);
      e.set(Math.sin(r.dir) * r.lean + sway, 0, -Math.cos(r.dir) * r.lean + sway * 0.6);
      q.setFromEuler(e);
      ps.set(x, 0, r.z);
      sc.set(edge, r.h * edge + 1e-4, edge);
      mtx.compose(ps, q, sc);
      stalks.setMatrixAt(i, mtx);
      // the panicle droops from the top of the stalk
      const top = new V3(0, r.h, 0).applyQuaternion(q).add(ps);
      e.set(Math.sin(r.dir) * (r.lean + 1.0) + sway, 0, -Math.cos(r.dir) * (r.lean + 1.0));
      q.setFromEuler(e);
      sc.set(edge, 0.07 * edge + 1e-4, edge);
      mtx.compose(top, q, sc);
      pans.setMatrixAt(i, mtx);
    });
    stalks.instanceMatrix.needsUpdate = true;
    pans.instanceMatrix.needsUpdate = true;

    camera.position.set(cam.tx + cam.d * Math.cos(cam.el) * Math.sin(cam.az), cam.ty + cam.d * Math.sin(cam.el), cam.tz + cam.d * Math.cos(cam.el) * Math.cos(cam.az));
    camera.lookAt(cam.tx, cam.ty, cam.tz);
    camera.setViewOffset(size.w, size.h, -(cam.sx ?? 0), -(cam.sy ?? 0), size.w, size.h);
    camera.updateMatrixWorld();
    composer.render();
  };
  const pv = new V3();
  const project = (p) => {
    pv.copy(p).project(camera);
    if (pv.z > 1) return null;
    return [(pv.x * 0.5 + 0.5) * size.w, (-pv.y * 0.5 + 0.5) * size.h];
  };
  const setQuality = ({samples, ao, shadow}) => {
    if (samples !== undefined)
      for (const t of [composer.renderTarget1, composer.renderTarget2]) {
        t.samples = samples;
        t.dispose();
      }
    if (ao !== undefined) gtao.enabled = ao;
    if (shadow !== undefined) {
      sun.shadow.mapSize.set(shadow, shadow);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  };
  return {renderer, scene, camera, composer, gtao, probe, resize, frame, project, size, setQuality};
}
