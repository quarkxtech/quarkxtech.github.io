/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Shared set dressing for the indoor sector scenes (F&B, clinical, records).
 *
 * The Kenney furniture kit (CC0) ships flat saturated colours named by
 * material: wood, metal, carpet, plant. The homepage recolour works by hue and
 * would turn the kit's red cushions copper, and copper is kept for the moment
 * the system acts. So these pieces are toned by material name instead, into
 * the same clay range the Retail scene uses.
 *
 * Also holds the plinth, its contact shadow and the copper halo texture, so
 * every indoor set stands on the paper the same way Retail does.
 */

import { THREE, PALETTE, clayMat, shadowed, box, loadKit } from "./mini-stage.js?v=1";

export const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
export const ramp = (t, a, b) => ease((t - a) / (b - a));

/** Shortest-way angle blend. */
export const lerpAngle = (a, b, k) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

/** Kit material name to clay tone. Anything unlisted falls back to warm white. */
const TONES = {
  wood: 0xe6d7c0,
  woodDark: 0xd4c1a4,
  metal: 0xf3ebdf,
  metalLight: 0xf6efe4,
  metalMedium: 0xcdbda5,
  metalDark: 0xa8977f,
  carpet: 0xd9c7ab,
  carpetWhite: 0xf8f1e6,
  carpetDarker: 0xcbb89c,
  plant: 0xaaab84,
  glass: 0xe9e1d3,
  _defaultMat: 0xefe5d5,
};

/**
 * Tones a furniture model by material name. Materials are shared per tone,
 * so pass `own: true` for a piece whose colour animates.
 *
 * @param {THREE.Object3D} root
 * @param {{own?: boolean, overrides?: Record<string, number>}} [opts]
 * @returns {THREE.Object3D}
 */
const shared = new Map();
export function toneFurniture(root, { own = false, overrides = {} } = {}) {
  const local = new Map();
  root.traverse((n) => {
    if (!n.isMesh) return;
    shadowed(n);
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    const next = mats.map((m) => {
      const name = m?.name || "_defaultMat";
      const hex = overrides[name] ?? TONES[name] ?? TONES._defaultMat;
      const cache = own ? local : shared;
      if (!cache.has(hex)) cache.set(hex, clayMat(hex, 0.92));
      return cache.get(hex);
    });
    n.material = Array.isArray(n.material) ? next : next[0];
  });
  return root;
}

/**
 * Loads furniture pieces, toned, each wrapped so its footprint is centred on
 * the origin with its base at y = 0 and its front facing +z.
 *
 * @param {string[]} names File names under assets/models/furniture.
 * @param {number} scale Uniform scale from kit units to set units.
 * @returns {Promise<Record<string, THREE.Group>>} Prototypes to clone.
 */
export async function loadFurniture(names, scale) {
  const raw = await loadKit(
    names.map((n) => `furniture/${n}`),
    { recolor: false }
  );
  const out = {};
  for (const n of names) {
    const model = raw[`furniture/${n}`].scene;
    toneFurniture(model);
    model.scale.setScalar(scale);
    const wrap = new THREE.Group();
    wrap.add(model);
    const bb = new THREE.Box3().setFromObject(wrap);
    const c = bb.getCenter(new THREE.Vector3());
    model.position.set(-c.x, -bb.min.y, -c.z);
    wrap.userData.size = bb.getSize(new THREE.Vector3());
    out[n] = wrap;
  }
  return out;
}

/**
 * Lays the paper ground, the ivory plinth and its soft contact shadow.
 *
 * @param {THREE.Scene} scene
 * @param {THREE.Group} set Group the plinth joins.
 * @param {{w: number, d: number, top: number, x?: number, z?: number}} dims
 */
export function addPlinth(scene, set, { w, d, top, x = 0, z = 0 }) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: 0x5a3e26, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const slab = box(w, top, d, 0xefe5d5, 0.06);
  slab.position.set(x, 0, z);
  set.add(slab);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 1.27, d * 1.37),
    new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(x - 0.1, 0.002, z + 0.1);
  contact.userData.noAO = true;
  scene.add(contact);
}

/**
 * A low clay wall run, the dollhouse cutaway Retail uses.
 *
 * @returns {THREE.Mesh}
 */
export function wallRun(len, h, thick = 0.12) {
  return box(len, h, thick, 0xe9dcc7, 0.04);
}

/**
 * A copper halo plane that never darkens the ambient occlusion pass.
 *
 * @param {number} w
 * @param {number} h
 * @returns {{mesh: THREE.Mesh, mat: THREE.MeshBasicMaterial}}
 */
export function halo(w, h) {
  const mat = new THREE.MeshBasicMaterial({
    map: radialTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = 4;
  mesh.userData.noAO = true;
  return { mesh, mat };
}

/**
 * The market kit's member of staff, toned like Retail's, with a carry clip
 * built from the walk's legs and the two-handed hold's arms.
 *
 * @param {number} scale
 * @returns {Promise<{walker: THREE.Group, setPose: (w: Record<string, number>, time: number) => void}>}
 */
export async function loadStaff(scale = 1.15, tones = {}) {
  const raw = await loadKit(["market/character-employee"], { recolor: false });
  const { scene: person, animations: clips } = raw["market/character-employee"];
  const bodyMat = clayMat(tones.body ?? 0xa89377, 0.9);
  const headMat = clayMat(tones.head ?? 0xf1e4d2, 0.9);
  person.traverse((n) => {
    if (!n.isMesh) return;
    shadowed(n);
    n.material = n.name.includes("head") ? headMat : bodyMat;
    n.frustumCulled = false;
  });
  person.scale.setScalar(scale);
  const walker = new THREE.Group();
  walker.add(person);
  const mixer = new THREE.AnimationMixer(person);
  const find = (name) => THREE.AnimationClip.findByName(clips, name);
  const isArm = (track) => /arm-(left|right)/.test(track.name);
  const walk = find("walk");
  const hold = find("holding-both");
  const made = {};
  if (walk && hold) {
    made.carry = new THREE.AnimationClip(
      "carry",
      walk.duration,
      [...walk.tracks.filter((k) => !isArm(k)), ...hold.tracks.filter(isArm)]
    );
    made.carryIdle = new THREE.AnimationClip(
      "carry-idle",
      hold.duration,
      [...find("idle").tracks.filter((k) => !isArm(k)), ...hold.tracks.filter(isArm)]
    );
    // Seated at a desk: the sit's legs with the arms forward, at the keys.
    made.sitDesk = new THREE.AnimationClip(
      "sit-desk",
      hold.duration,
      [...find("sit").tracks.filter((k) => !isArm(k)), ...hold.tracks.filter(isArm)]
    );
    const point = find("interact-right");
    if (point) {
      made.sitSign = new THREE.AnimationClip(
        "sit-sign",
        point.duration,
        [...find("sit").tracks.filter((k) => !isArm(k)), ...point.tracks.filter(isArm)]
      );
    }
    const yes = find("emote-yes");
    if (yes) made.nod = new THREE.AnimationClip("nod", yes.duration, yes.tracks.filter((k) => /^head\./.test(k.name)));
  }
  const acts = {};
  const add = (key, clip) => {
    if (!clip) return;
    const a = mixer.clipAction(clip);
    a.play();
    a.setEffectiveWeight(0);
    acts[key] = a;
  };
  add("idle", find("idle"));
  add("walk", walk);
  add("reach", find("interact-right") || find("pick-up"));
  add("pick", find("pick-up"));
  add("carry", made.carry);
  add("carryIdle", made.carryIdle);
  add("sit", find("sit"));
  add("sitDesk", made.sitDesk);
  add("sitSign", made.sitSign);
  add("nod", made.nod);

  let lastT = null;
  function setPose(weights, time) {
    for (const [k, a] of Object.entries(acts)) a.setEffectiveWeight(weights[k] || 0);
    if (lastT === null || time < lastT) mixer.setTime(time);
    else mixer.update(time - lastT);
    lastT = time;
  }
  return { walker, setPose };
}

/**
 * Rounded-rectangle shadow texture for the plinth's footprint.
 *
 * @returns {THREE.CanvasTexture}
 */
function contactTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 200;
  const g = c.getContext("2d");
  g.filter = "blur(14px)";
  g.fillStyle = "rgba(70, 48, 30, 0.32)";
  g.fillRect(34, 32, 188, 136);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Soft copper radial gradient, the homepage signal glow's recipe.
 *
 * @returns {THREE.CanvasTexture}
 */
export function radialTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,138,92,0.85)");
  grad.addColorStop(0.4, "rgba(217,119,87,0.32)");
  grad.addColorStop(1, "rgba(217,119,87,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export { THREE, PALETTE, clayMat, shadowed, box, loadKit };
