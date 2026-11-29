/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Retail hero scene: one shop aisle in clay.
 *
 * A twelve second loop acts out the product. The boxes go from the top shelf
 * of the middle bay, the aisle camera's light warms, the gap takes a soft
 * copper outline, a member of staff walks over and refills it, the glow fades
 * and they walk back. Nothing in the scene is text, so the page copy beside it
 * carries the words.
 *
 * Built from the Kenney mini-market kit (CC0) on the shared mini stage, so it
 * shades exactly like the homepage diorama.
 */

import {
  THREE,
  PALETTE,
  clayMat,
  shadowed,
  box,
  loadKit,
  createMiniStage,
} from "./mini-stage.js?v=1";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t, a, b) => ease((t - a) / (b - a));

/** Tones for the shelf stock: the clay range with one sage, never the accent. */
const STOCK_TONES = [PALETTE.ivory, 0xd9c7ab, PALETTE.ivory, 0xb9b28f, 0xe4d3bb, 0xcbb89c];

/**
 * Builds the aisle into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildAisle({ scene }) {
  const kitNames = [
    "market/wall",
    "market/wall-window",
    "market/wall-corner",
    "market/column",
    "market/freezers-standing",
    "market/display-fruit",
    "market/cash-register",
    "market/shopping-cart",
  ];
  const handToned = [
    "market/shelf-boxes",
    "market/shelf-bags",
    "market/shelf-end",
    "market/character-employee",
  ];
  const [kit, raw] = await Promise.all([
    loadKit(kitNames),
    loadKit(handToned, { recolor: false }),
  ]);

  const set = new THREE.Group();
  scene.add(set);

  // Paper ground: takes the set's shadow and nothing else, so the page shows through.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: 0x5a3e26, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // The plinth the shop stands on, the same ivory slab as the homepage plaza.
  const slab = box(5.2, FLOOR_Y, 3.5, 0xefe5d5, 0.06);
  slab.position.z = -0.15;
  set.add(slab);

  // A soft contact shadow under the plinth, so it sits on the paper rather
  // than hovering over it.
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 4.8),
    new THREE.MeshBasicMaterial({
      map: contactTexture(),
      transparent: true,
      depthWrite: false,
    })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(-0.25, 0.002, 0.0);
  contact.userData.noAO = true;
  scene.add(contact);

  const place = (src, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = src.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };
  const piece = (name) => kit[`market/${name}`].scene;

  // Shell as a dollhouse cutaway: low walls on the back and left edges only,
  // kept under shelf-and-a-half height so they frame the aisle, not hide it.
  const WALL_H = 0.72;
  const wall = (name, x, z, rot) => place(piece(name), x, z, rot).scale.setY(WALL_H);
  for (let i = 0; i < 5; i++) wall(i === 3 ? "wall-window" : "wall", -2.0 + i, -1.6, 0);
  for (let i = 0; i < 3; i++) wall("wall", -2.3, -0.8 + i, Math.PI / 2);
  wall("wall-corner", -2.3, -1.6, 0);
  const post = place(piece("column"), -2.3, 1.3);
  post.scale.set(0.4, 1.0, 0.4);

  place(piece("freezers-standing"), 0.6, -1.25);
  place(piece("freezers-standing"), 1.6, -1.25);
  place(piece("display-fruit"), 1.7, 0.75, 0.35);
  place(piece("cash-register"), -1.75, 0.85, Math.PI / 2);
  place(piece("shopping-cart"), 0.7, 0.95, -0.9);

  // Shelving: three bays in a run with end caps. Stock is toned item by item so
  // a full shelf reads as goods, not as one block of clay.
  const frameMat = clayMat(0xe6d7c0, 0.92);
  const stockMats = STOCK_TONES.map((c) => clayMat(c, 0.9));
  let stockIndex = 0;
  const toneShelf = (root) => {
    root.traverse((n) => {
      if (!n.isMesh) return;
      shadowed(n);
      // The end cap's header board ("Group") belongs with the frame.
      const isFrame = /^shelf|^Group/.test(n.name) || n === root;
      n.material = isFrame ? frameMat : stockMats[stockIndex++ % stockMats.length];
    });
    return root;
  };
  const SHELF_Z = -0.3;
  const bays = [
    ["market/shelf-bags", -0.8],
    ["market/shelf-boxes", 0],
    ["market/shelf-bags", 0.8],
  ].map(([name, x]) => toneShelf(place(raw[name].scene, x, SHELF_Z)));
  toneShelf(place(raw["market/shelf-end"].scene, 1.6, SHELF_Z, Math.PI / 2));
  toneShelf(place(raw["market/shelf-end"].scene, -1.6, SHELF_Z, -Math.PI / 2));

  // The middle bay's top shelf is the one that sells out. The bay is open
  // backed, so the boxes on its far face go too, or the gap would not read.
  const gapItems = [];
  bays[1].traverse((n) => {
    if (/^box/.test(n.name) && n.position.y > 0.4) gapItems.push(n);
  });
  gapItems.forEach((n) => {
    n.userData.home = n.position.clone();
    n.userData.slot = n.position.x < 0 ? 0 : 1;
  });

  // The gap's copper outline: a thin rounded frame just proud of the shelf face.
  const gapW = 0.68;
  const gapH = 0.33;
  const frameShape = roundedRect(gapW + 0.06, gapH + 0.06, 0.045);
  frameShape.holes.push(roundedRect(gapW + 0.02, gapH + 0.02, 0.035));
  const glowMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const outline = new THREE.Mesh(new THREE.ShapeGeometry(frameShape, 6), glowMat);
  const gapCentre = new THREE.Vector3(0, FLOOR_Y + 0.55 + gapH / 2, SHELF_Z + 0.36);
  outline.position.copy(gapCentre);
  outline.renderOrder = 5;
  outline.userData.noAO = true;
  set.add(outline);

  // A soft halo in the gap, drawn from the same gradient as the homepage
  // signal's ground glow.
  const haloTex = radialTexture();
  const haloMat = new THREE.MeshBasicMaterial({
    map: haloTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.9), haloMat);
  halo.position.copy(gapCentre).add(new THREE.Vector3(0, 0, -0.12));
  halo.renderOrder = 4;
  halo.userData.noAO = true;
  set.add(halo);
  // A warm light inside the empty bay only: it tints the shelf, not the room.
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.55, 2);
  warm.position.copy(gapCentre).add(new THREE.Vector3(0, 0.02, -0.18));
  set.add(warm);

  // The aisle camera: a small housing on the front post, aimed at the bay.
  const cam = new THREE.Group();
  const housing = box(0.22, 0.11, 0.12, PALETTE.ivory, 0.04);
  housing.position.y = -0.055;
  cam.add(housing);
  const lens = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 20), clayMat(0x9b8a73, 0.6))
  );
  lens.rotation.z = Math.PI / 2;
  lens.position.set(0.12, 0, 0);
  cam.add(lens);
  const ledMat = new THREE.MeshBasicMaterial({ color: PALETTE.coralHot });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), ledMat);
  led.position.set(0.06, 0.035, 0.062);
  cam.add(led);
  const arm = box(0.16, 0.04, 0.04, PALETTE.clayDeep, 0.015);
  arm.position.set(-0.18, -0.04, 0);
  cam.add(arm);
  cam.position.set(-2.08, FLOOR_Y + 0.98, 1.17);
  cam.lookAt(new THREE.Vector3(0, FLOOR_Y + 0.6, SHELF_Z));
  cam.rotateY(-Math.PI / 2);
  set.add(cam);

  // The member of staff, with the kit's own walk and reach clips.
  const person = raw["market/character-employee"].scene;
  const bodyMat = clayMat(0xa89377, 0.9);
  const headMat = clayMat(0xf1e4d2, 0.9);
  person.traverse((n) => {
    if (!n.isMesh) return;
    shadowed(n);
    n.material = n.name.includes("head") ? headMat : bodyMat;
    n.frustumCulled = false;
  });
  const walker = new THREE.Group();
  // A touch over kit scale, so the figure reads at hero size.
  person.scale.setScalar(1.15);
  walker.add(person);
  set.add(walker);
  const mixer = new THREE.AnimationMixer(person);
  const clips = raw["market/character-employee"].animations;
  const action = (name) => {
    const clip = THREE.AnimationClip.findByName(clips, name);
    return clip ? mixer.clipAction(clip) : null;
  };
  const acts = {
    idle: action("idle"),
    walk: action("walk"),
    reach: action("interact-right") || action("pick-up"),
  };
  Object.values(acts).forEach((a) => {
    if (!a) return;
    a.play();
    a.setEffectiveWeight(0);
  });

  const HOME = new THREE.Vector2(-1.4, 0.45);
  const SPOT = new THREE.Vector2(-0.48, 0.42);
  const faceGap = Math.atan2(gapCentre.x - SPOT.x, gapCentre.z - SPOT.y);
  const faceOut = 1.15;
  const walkTo = Math.atan2(SPOT.x - HOME.x, SPOT.y - HOME.y);
  const walkBack = Math.atan2(HOME.x - SPOT.x, HOME.y - SPOT.y);

  /** Shortest-way angle blend. */
  const lerpAngle = (a, b, k) => {
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return a + d * k;
  };

  let lastT = null;

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // Stock: the boxes go a column at a time, then return with a settle.
    gapItems.forEach((n) => {
      const i = n.userData.slot;
      const out = ramp(t, 1.2 + i * 0.35, 1.75 + i * 0.35);
      const back = ramp(t, 6.7 + i * 0.4, 7.3 + i * 0.4);
      const k = Math.max(0, Math.min(1, 1 - out + back));
      const overshoot = back > 0 && back < 1 ? Math.sin(back * Math.PI) * 0.08 : 0;
      n.scale.setScalar(Math.max(0.0001, k + overshoot));
      n.position.copy(n.userData.home);
      n.position.z += (1 - k) * 0.08 * Math.sign(n.userData.home.z);
      n.visible = k > 0.002;
    });

    // Copper: in once the gap has formed, out once it is refilled.
    const glow = ramp(t, 2.0, 2.8) * (1 - ramp(t, 7.6, 8.8));
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    glowMat.opacity = glow * 0.95;
    haloMat.opacity = glow * 0.55 * breathe;
    warm.intensity = glow * 0.5;
    // The camera's light blinks while it raises the gap, then rests dim.
    const blink = t > 1.9 && t < 3.0 ? (Math.sin((t - 1.9) * 18) > 0 ? 1 : 0.25) : 0.25 + glow * 0.75;
    ledMat.color.setHex(PALETTE.coralHot).multiplyScalar(0.35 + blink * 0.65);

    // Staff: idle, walk over, reach, walk back, idle.
    let pos;
    let heading;
    const w = { idle: 0, walk: 0, reach: 0 };
    if (t < 2.6) {
      pos = HOME;
      heading = lerpAngle(faceOut, walkTo, ramp(t, 2.2, 2.6));
      w.idle = 1;
    } else if (t < 5.4) {
      pos = HOME.clone().lerp(SPOT, (t - 2.6) / 2.8);
      heading = walkTo;
      w.walk = 1;
    } else if (t < 8.2) {
      pos = SPOT;
      heading = lerpAngle(walkTo, faceGap, ramp(t, 5.4, 5.9));
      if (t > 7.9) heading = lerpAngle(faceGap, walkBack, ramp(t, 7.9, 8.2));
      w.reach = ramp(t, 5.6, 6.1) * (1 - ramp(t, 7.6, 8.0));
      w.idle = 1 - w.reach;
    } else if (t < 11.0) {
      pos = SPOT.clone().lerp(HOME, (t - 8.2) / 2.8);
      heading = walkBack;
      w.walk = 1;
    } else {
      pos = HOME;
      heading = lerpAngle(walkBack, faceOut, ramp(t, 11.0, 11.6));
      w.idle = 1;
    }
    // Blend walk in and out over a quarter second either side of each leg.
    const walkEdge = Math.min(
      ramp(t, 2.45, 2.75) * (1 - ramp(t, 5.25, 5.55)) + ramp(t, 8.05, 8.35) * (1 - ramp(t, 10.85, 11.15)),
      1
    );
    w.walk = walkEdge;
    w.idle = Math.max(0, 1 - w.walk - w.reach);
    walker.position.set(pos.x, FLOOR_Y, pos.y);
    walker.rotation.y = heading;
    acts.idle?.setEffectiveWeight(w.idle);
    acts.walk?.setEffectiveWeight(w.walk);
    acts.reach?.setEffectiveWeight(w.reach);

    // The mixer follows the scene clock, so a still render lands on a real pose.
    if (lastT === null || time < lastT) mixer.setTime(time);
    else mixer.update(time - lastT);
    lastT = time;
  }

  return { update };
}

/**
 * Rounded rectangle centred on the origin, for the gap outline.
 *
 * @param {number} w Width.
 * @param {number} h Height.
 * @param {number} r Corner radius.
 * @returns {THREE.Shape}
 */
function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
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
function radialTexture() {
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

/**
 * Mounts the retail scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildAisle,
    view: {
      target: [-0.25, 0.2, 0.05],
      distance: 12.6,
      sun: [6, 7, -2],
      azimuth: 0.52,
      elevation: 0.6,
      fov: 24,
      drift: 0.08,
      driftPeriod: 26,
    },
    shadowSpan: 5,
    tilt: { focusY: 0.5, amount: 1.0 },
    startTime,
  });
}
