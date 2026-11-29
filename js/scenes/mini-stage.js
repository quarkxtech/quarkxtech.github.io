/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Mini stage: the homepage diorama's look, scaled down to a single box on a
 * sub-page.
 *
 * The homepage stage owns the whole window and is scrubbed by scroll. A sector
 * page wants one small, self-running vignette instead, so this module renders
 * into a container element and runs its own clock. The look is the homepage's:
 * the same clay materials, the same studio light, ACES tone mapping, ambient
 * occlusion and the tilt-shift pass, all imported from js/experience/ rather
 * than copied.
 *
 * Responsibilities:
 *   - renderer, light and post chain sized to a container, not the window
 *   - a narrow-lens camera on a slow drift around a fixed point
 *   - pausing when the container is off screen or the tab is hidden
 *   - a clean teardown
 *
 * The background is transparent, so the diorama sits directly on the page's
 * own paper and its shadows fall onto it.
 */

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { TiltShiftShader } from "../experience/tilt-shift.js?v=8";
import { recolorClay, fitToHeight } from "../experience/model-kit.js?v=8";
import { PALETTE } from "../experience/world.js?v=8";
import { clayMat, shadowed } from "../experience/materials.js?v=8";
import { box } from "../experience/primitives.js?v=8";

export { THREE, PALETTE, clayMat, shadowed, box, fitToHeight, recolorClay };

/**
 * Final pass: ACES tone mapping and sRGB, done on un-premultiplied colour.
 *
 * The stock OutputPass assumes an opaque frame. This canvas is transparent, so
 * a shadow on the paper is a dark colour at low alpha, and tone mapping that
 * premultiplied value as if it were opaque turns the shadow into a pale halo.
 * Dividing alpha out first, then multiplying it back, keeps every shadow edge
 * the colour it would be on the homepage's opaque paper.
 */
const PremultipliedOutputShader = {
  uniforms: {
    tDiffuse: { value: null },
    toneMappingExposure: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    // three prepends the tone mapping and colour space functions to every
    // ShaderMaterial, so they are called here without an include.
    uniform sampler2D tDiffuse;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      float a = clamp(c.a, 0.0, 1.0);
      vec3 rgb = a > 0.0001 ? c.rgb / a : vec3(0.0);
      rgb = ACESFilmicToneMapping(rgb);
      rgb = sRGBTransferOETF(vec4(rgb, 1.0)).rgb;
      gl_FragColor = vec4(rgb * a, a);
    }
  `,
};

/** Folder the Kenney kits live in, resolved against this file so any page depth works. */
const MODEL_ROOT = new URL("../../assets/models/", import.meta.url);

/**
 * Loads Kenney models by name, recoloured into the clay palette.
 *
 * @param {string[]} names Paths under assets/models without the extension,
 *   e.g. "market/shelf-boxes".
 * @param {{recolor?: boolean}} [opts] Pass recolor: false to keep the source
 *   materials, for a scene that tones its parts by hand.
 * @returns {Promise<Record<string, {scene: THREE.Group, animations: THREE.AnimationClip[]}>>}
 *   Loaded models keyed by the name they were asked for.
 */
export async function loadKit(names, { recolor = true } = {}) {
  const loader = new GLTFLoader();
  const out = {};
  await Promise.all(
    names.map(
      (name) =>
        new Promise((resolve, reject) => {
          loader.load(
            new URL(`${name}.glb`, MODEL_ROOT).href,
            (g) => {
              if (recolor) recolorClay(g.scene);
              out[name] = { scene: g.scene, animations: g.animations };
              resolve();
            },
            undefined,
            reject
          );
        })
    )
  );
  return out;
}

/**
 * Creates a self-running diorama inside a container.
 *
 * @param {HTMLElement} container Element the canvas is appended to; the canvas
 *   fills it, so the container sets the size.
 * @param {{
 *   build: (ctx: {scene: THREE.Scene, camera: THREE.PerspectiveCamera,
 *     renderer: THREE.WebGLRenderer, sun: THREE.DirectionalLight}) =>
 *     Promise<{update?: (t: number, dt: number) => void}> | {update?: Function},
 *   view?: {target?: number[], distance?: number, azimuth?: number,
 *     elevation?: number, fov?: number, drift?: number, driftPeriod?: number,
 *     sun?: number[]},
 *   shadowSpan?: number,
 *   tilt?: {focusY?: number, amount?: number},
 *   startTime?: number,
 *   maxDpr?: number,
 * }} opts `build` populates the scene and returns a per-frame hook that gets
 *   the scene clock in seconds. `view` frames the camera around `target`.
 *   `shadowSpan` is the half width of the sun's shadow box in world units.
 * @returns {Promise<{
 *   canvas: HTMLCanvasElement,
 *   renderer: THREE.WebGLRenderer,
 *   scene: THREE.Scene,
 *   camera: THREE.PerspectiveCamera,
 *   renderAt: (t: number) => void,
 *   start: () => void,
 *   stop: () => void,
 *   dispose: () => void
 * }>} Handle. Rejects if WebGL is unavailable or the build fails; the caller
 *   keeps its still image in that case.
 */
export async function createMiniStage(container, opts) {
  const view = {
    target: [0, 0.4, 0],
    distance: 11,
    azimuth: 0.5,
    elevation: 0.62,
    fov: 24,
    drift: 0.07,
    driftPeriod: 24,
    ...(opts.view || {}),
  };
  // A page can show the same set a second time from another side: the
  // figure carries data-scene-turn (radians added to the azimuth) and
  // data-scene-elevation / data-scene-distance (multipliers).
  const ds = container.dataset || {};
  if (ds.sceneTurn) view.azimuth += Number(ds.sceneTurn);
  if (ds.sceneElevation) view.elevation *= Number(ds.sceneElevation);
  if (ds.sceneDistance) view.distance *= Number(ds.sceneDistance);
  // ?capturedpr lets the still and card renderer go above 2x; visitors never pass it.
  const maxDpr = Number(new URLSearchParams(location.search).get("capturedpr")) || (opts.maxDpr ?? 2);

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "mini-stage-canvas";

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: true,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(view.fov, 1, 0.1, 200);

  // The homepage's studio light, value for value: a room environment for soft
  // bounce, a warm sky over a sand floor, and one key light for the shadows.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();
  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xddccb4, 0.55));
  const sun = new THREE.DirectionalLight(0xfff3e0, 1.45);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const span = opts.shadowSpan ?? 6;
  Object.assign(sun.shadow.camera, {
    left: -span,
    right: span,
    top: span,
    bottom: -span,
    near: 1,
    far: 60,
  });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 4;
  const target = new THREE.Vector3(...view.target);
  // Key light offset from the focus; the default is the homepage's bearing.
  const [sx, sy, sz] = opts.view?.sun || [6.8, 10, 4.8];
  sun.position.set(target.x + sx, target.y + sy, target.z + sz);
  sun.target.position.copy(target);
  scene.add(sun, sun.target);

  const built = (await opts.build({ scene, camera, renderer, sun })) || {};

  // Post chain: the homepage order. Render targets are multisampled because a
  // small canvas has no tilt-shift blur near its sharp band to hide stair steps.
  const rt = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  // Debug switches, the homepage's names: ?noao, ?notilt.
  const flags = new URLSearchParams(window.location.search);
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new GTAOPass(scene, camera, 1, 1);
  gtao.enabled = !flags.has("noao");
  gtao.updateGtaoMaterial({
    radius: 0.35,
    distanceExponent: 1.6,
    thickness: 0.8,
    scale: 1.4,
    samples: 16,
  });
  composer.addPass(gtao);
  // Glows are light, not matter: anything flagged userData.noAO is hidden
  // while the AO pass draws its depth and normals, so a transparent halo never
  // leaves a grey ring on the floor.
  const glows = [];
  scene.traverse((n) => n.userData.noAO && glows.push(n));
  const aoRender = gtao.render.bind(gtao);
  gtao.render = (...args) => {
    const shown = glows.filter((n) => n.visible);
    shown.forEach((n) => (n.visible = false));
    try {
      aoRender(...args);
    } finally {
      shown.forEach((n) => (n.visible = true));
    }
  };
  const tilt = new ShaderPass(TiltShiftShader);
  tilt.uniforms.uFocusY.value = opts.tilt?.focusY ?? 0.5;
  // Scene files ask for a full-strength band (1.0). At hero size that read as
  // blur rather than miniature, so it is scaled to the homepage's strength,
  // and the close-up view gets less again because it is seen large.
  const closeUp = container.classList?.contains("signature-scene");
  tilt.uniforms.uAmount.value = (opts.tilt?.amount ?? 0.9) * (closeUp ? 0.3 : 0.45);
  tilt.enabled = !flags.has("notilt");
  composer.addPass(tilt);
  composer.addPass(new ShaderPass(PremultipliedOutputShader));

  container.appendChild(canvas);

  let width = 0;
  let height = 0;
  function resize() {
    const r = container.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    if (w === width && h === height) return;
    width = w;
    height = h;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(dpr);
    composer.setSize(w, h);
    // Full resolution: at this canvas size it is cheap, and half resolution
    // leaves speckle along every contact line.
    gtao.setSize(Math.floor(w * dpr), Math.floor(h * dpr));
    tilt.uniforms.uResolution.value.set(w * dpr, h * dpr);
    camera.aspect = w / h;
    // A narrow frame (a phone) pulls the camera back so the set still fits.
    camera.userData.fit = Math.max(1, 1.3 / camera.aspect);
    camera.updateProjectionMatrix();
  }

  const camPos = new THREE.Vector3();
  function placeCamera(t) {
    const phase = (t / view.driftPeriod) * Math.PI * 2;
    const az = view.azimuth + Math.sin(phase) * view.drift;
    const el = view.elevation + Math.sin(phase * 0.5 + 1.1) * view.drift * 0.25;
    const d = view.distance * (camera.userData.fit || 1);
    camPos.set(
      target.x + Math.sin(az) * Math.cos(el) * d,
      target.y + Math.sin(el) * d,
      target.z + Math.cos(az) * Math.cos(el) * d
    );
    camera.position.copy(camPos);
    camera.lookAt(target);
  }

  let clock = opts.startTime ?? 0;
  let last = 0;
  let raf = 0;
  let running = false;
  let onScreen = false;
  let wanted = false;

  function renderAt(t) {
    resize();
    placeCamera(t);
    built.update?.(t, 0);
    composer.render();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    // Clamp the step so a stalled tab resumes calmly rather than jumping.
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    clock += dt;
    resize();
    placeCamera(clock);
    built.update?.(clock, dt);
    composer.render();
  }

  function sync() {
    const go = wanted && onScreen && !document.hidden;
    if (go && !running) {
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    } else if (!go && running) {
      running = false;
      cancelAnimationFrame(raf);
    }
  }

  const io = new IntersectionObserver(
    (entries) => {
      onScreen = entries[entries.length - 1].isIntersecting;
      sync();
    },
    { rootMargin: "80px 0px" }
  );
  io.observe(container);
  document.addEventListener("visibilitychange", sync);

  function dispose() {
    wanted = false;
    sync();
    io.disconnect();
    document.removeEventListener("visibilitychange", sync);
    scene.traverse((node) => {
      if (!node.isMesh && !node.isSkinnedMesh) return;
      node.geometry?.dispose();
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      mats.forEach((m) => {
        m?.map?.dispose();
        m?.dispose();
      });
    });
    envRT.dispose();
    gtao.dispose?.();
    composer.dispose?.();
    rt.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return {
    canvas,
    renderer,
    scene,
    camera,
    renderAt,
    start() {
      wanted = true;
      sync();
    },
    stop() {
      wanted = false;
      sync();
    },
    dispose,
  };
}
