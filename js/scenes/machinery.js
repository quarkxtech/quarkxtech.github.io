/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Machinery hero scene: a corner of a factory floor in clay.
 *
 * A twelve second loop acts out the product. Three machines run, a short
 * conveyor carries crates past them and the motor's flywheel turns. Then the
 * motor starts to shake, a copper ring pulses on the bearing beside the
 * flywheel, a maintenance engineer walks over and works on it, the shaking
 * stops, the ring fades and the engineer walks back. Nothing in the scene is
 * text, so the page copy beside it carries the words.
 *
 * Procedural clay on the shared mini stage, with the Kenney industrial tank and
 * the mini-market figure (both CC0), so it shades like the homepage diorama.
 */

import {
  THREE,
  PALETTE,
  clayMat,
  shadowed,
  box,
  loadKit,
  fitToHeight,
  createMiniStage,
} from "./mini-stage.js?v=8";
import { tankMachine } from "../experience/primitives.js?v=8";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t, a, b) => ease((t - a) / (b - a));

/** Shortest-way angle blend. */
const lerpAngle = (a, b, k) => {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
};

/** A cylinder lying along the x axis, centred on its own origin. */
function rod(r, len, color, seg = 24, rough = 0.9) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), clayMat(color, rough)));
  m.rotation.z = Math.PI / 2;
  return m;
}

/**
 * Builds the factory floor into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildFloor({ scene }) {
  const [kit, raw] = await Promise.all([
    loadKit(["detail-tank"]),
    loadKit(["market/character-employee"], { recolor: false }),
  ]);

  const set = new THREE.Group();
  scene.add(set);

  // Paper ground: takes the set's shadow and nothing else.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: 0x5a3e26, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const slab = box(5.2, FLOOR_Y, 2.95, 0xefe5d5, 0.06);
  slab.position.z = -0.43;
  set.add(slab);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 4.2),
    new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(-0.25, 0.002, -0.3);
  contact.userData.noAO = true;
  scene.add(contact);

  const at = (obj, x, z, y = FLOOR_Y) => {
    obj.position.set(x, y, z);
    set.add(obj);
    return obj;
  };

  // A painted walkway strip along the front, the floor's one sage note.
  at(box(4.6, 0.006, 0.05, 0xb9b28f, 0.002), 0.05, 0.86);

  // Shell as a dollhouse cutaway: low walls on the back and left with
  // pilasters, kept low so they frame the floor rather than hide it.
  const WALL_H = 0.78;
  const wallTone = 0xeadfcd;
  at(box(5.2, WALL_H, 0.12, wallTone, 0.03), 0, -1.84);
  at(box(0.12, WALL_H, 2.95, wallTone, 0.03), -2.54, -0.43);
  for (let i = 0; i < 5; i++) {
    at(box(0.18, WALL_H + 0.04, 0.18, PALETTE.clayDeep, 0.03), -2.0 + i * 1.05, -1.76);
  }
  for (let i = 0; i < 2; i++) {
    at(box(0.18, WALL_H + 0.04, 0.18, PALETTE.clayDeep, 0.03), -2.46, -0.71 + i * 1.05);
  }
  // A high window band on the back wall, a paler inset between the pilasters.
  for (let i = 0; i < 4; i++) {
    at(box(0.66, 0.2, 0.02, 0xf6efe3, 0.01), -1.475 + i * 1.05, -1.77, FLOOR_Y + 0.46);
  }

  // Machine A: a press with a hopper on its head and a control box at its side.
  const press = new THREE.Group();
  press.add(box(0.78, 0.42, 0.58, PALETTE.ivory, 0.05));
  const column = box(0.22, 0.5, 0.22, PALETTE.clay, 0.04);
  column.position.set(-0.22, 0.42, -0.12);
  press.add(column);
  const head = box(0.6, 0.18, 0.4, PALETTE.ivory, 0.05);
  head.position.set(-0.04, 0.86, -0.06);
  press.add(head);
  const hopper = shadowed(
    new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.06, 0.24, 20), clayMat(0xd9c7ab))
  );
  hopper.position.set(0.1, 1.16, -0.06);
  press.add(hopper);
  const ram = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 16), clayMat(0xcbb89c)));
  ram.position.set(0.1, 0.56, -0.02);
  press.add(ram);
  const panel = box(0.16, 0.26, 0.1, 0xe4d3bb, 0.03);
  panel.position.set(0.48, 0.26, 0.12);
  press.add(panel);
  at(press, -1.55, -0.95);

  // Machine B: the homepage's tank machine, cut down to floor scale.
  const tank = tankMachine();
  tank.scale.setScalar(0.14);
  at(tank, -0.15, -1.15);

  // The Kenney industrial tank in the back corner.
  const holder = new THREE.Group();
  holder.add(fitToHeight(kit["detail-tank"].scene, 0.9, 0.85));
  at(holder, 2.12, -1.38);

  // Machine C: a motor driving a flywheel through a bearing. This one wears.
  // A touch over floor scale, since it is the one the story is about.
  const unitC = new THREE.Group();
  unitC.scale.setScalar(1.2);
  at(unitC, 1.2, -0.62);
  unitC.add(box(1.05, 0.08, 0.52, PALETTE.clayDeep, 0.03));
  const motor = new THREE.Group();
  motor.position.y = 0.08;
  unitC.add(motor);
  const AXIS_Y = 0.26;
  const body = rod(0.17, 0.5, PALETTE.ivory);
  body.position.set(-0.2, AXIS_Y, 0);
  motor.add(body);
  for (let i = 0; i < 5; i++) {
    const fin = rod(0.182, 0.025, PALETTE.clay, 24);
    fin.position.set(-0.4 + i * 0.1, AXIS_Y, 0);
    motor.add(fin);
  }
  const cowl = rod(0.15, 0.08, 0xd9c7ab);
  cowl.position.set(-0.49, AXIS_Y, 0);
  motor.add(cowl);
  const feet = box(0.44, AXIS_Y - 0.12, 0.3, PALETTE.clay, 0.02);
  feet.position.set(-0.2, 0, 0);
  motor.add(feet);
  const jbox = box(0.12, 0.08, 0.1, 0xe4d3bb, 0.02);
  jbox.position.set(-0.16, AXIS_Y + 0.16, 0);
  motor.add(jbox);
  const shaft = rod(0.03, 0.42, 0x9b8a73, 12, 0.6);
  shaft.position.set(0.22, AXIS_Y, 0);
  motor.add(shaft);
  // The bearing: a pedestal block with a round housing on the shaft.
  const BEARING_X = 0.2;
  const pedestal = box(0.12, AXIS_Y, 0.2, PALETTE.clay, 0.02);
  pedestal.position.set(BEARING_X, 0, 0);
  motor.add(pedestal);
  const housing = rod(0.075, 0.1, 0xe4d3bb);
  housing.position.set(BEARING_X, AXIS_Y, 0);
  motor.add(housing);
  // The flywheel: rim, spokes and hub, spun about the shaft.
  const wheel = new THREE.Group();
  wheel.position.set(0.38, AXIS_Y, 0);
  const rim = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.035, 12, 36), clayMat(PALETTE.ivory)));
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);
  const hub = rod(0.05, 0.09, PALETTE.clayDeep);
  wheel.add(hub);
  for (let i = 0; i < 4; i++) {
    const spoke = box(0.03, 0.4, 0.04, PALETTE.clay, 0.01);
    spoke.geometry.translate(0, -0.2, 0);
    spoke.rotation.x = (i * Math.PI) / 4;
    wheel.add(spoke);
  }
  motor.add(wheel);

  // The copper ring on the bearing, with a halo and a small warm light.
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.016, 10, 48), ringMat);
  ring.rotation.y = Math.PI / 2;
  ring.position.set(BEARING_X, AXIS_Y, 0);
  ring.renderOrder = 5;
  ring.userData.noAO = true;
  motor.add(ring);
  const ring2Mat = ringMat.clone();
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.006, 8, 48), ring2Mat);
  ring2.rotation.y = Math.PI / 2;
  ring2.position.copy(ring.position);
  ring2.renderOrder = 5;
  ring2.userData.noAO = true;
  motor.add(ring2);
  const haloMat = new THREE.SpriteMaterial({
    map: radialTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(0.7, 0.7, 1);
  halo.position.set(BEARING_X, AXIS_Y, 0.02);
  halo.renderOrder = 4;
  halo.userData.noAO = true;
  motor.add(halo);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.7, 2);
  warm.position.set(BEARING_X, AXIS_Y + 0.1, 0.18);
  motor.add(warm);

  // The conveyor: a frame on legs with rollers at the ends and a pale belt.
  const CONV_X0 = -1.75;
  const CONV_X1 = 0.35;
  const CONV_Z = -0.22;
  const CONV_W = 0.36;
  const BELT_Y = FLOOR_Y + 0.3;
  const convLen = CONV_X1 - CONV_X0;
  const convMid = (CONV_X0 + CONV_X1) / 2;
  const frame = box(convLen, 0.07, CONV_W + 0.06, PALETTE.clayDeep, 0.02);
  at(frame, convMid, CONV_Z, BELT_Y - 0.08);
  const belt = box(convLen - 0.04, 0.02, CONV_W - 0.04, 0xcbb89c, 0.008);
  at(belt, convMid, CONV_Z, BELT_Y - 0.02);
  for (const x of [CONV_X0 + 0.12, convMid, CONV_X1 - 0.12]) {
    for (const dz of [-1, 1]) {
      at(box(0.05, BELT_Y - 0.08 - FLOOR_Y, 0.05, PALETTE.clay, 0.01), x, CONV_Z + dz * (CONV_W / 2 - 0.02));
    }
  }
  for (const x of [CONV_X0 + 0.02, CONV_X1 - 0.02]) {
    const roller = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, CONV_W + 0.02, 16), clayMat(PALETTE.clay)));
    roller.rotation.x = Math.PI / 2;
    roller.position.set(x, BELT_Y - 0.04, CONV_Z);
    set.add(roller);
  }

  // Crates riding the belt. Four crates a pitch apart, and the belt moves four
  // pitches a loop, so the loop closes without a jump.
  const CRATE_TONES = [0xd9c7ab, PALETTE.ivory, 0xe4d3bb, 0xcbb89c];
  const crates = CRATE_TONES.map((tone) => {
    const crate = box(0.22, 0.16, 0.22, tone, 0.025);
    set.add(crate);
    return crate;
  });
  const PITCH = convLen / 4;

  // A pallet of finished crates in the front corner, and a stack by the left wall.
  at(box(0.5, 0.05, 0.5, 0xcbb89c, 0.01), 2.12, 0.42);
  [[2.01, 0.31], [2.23, 0.31], [2.01, 0.53], [2.12, 0.42, 0.21]].forEach(([x, z, y = 0.05], i) => {
    at(box(0.2, 0.16, 0.2, CRATE_TONES[i % 4], 0.025), x, z, FLOOR_Y + y);
  });
  at(box(0.24, 0.18, 0.24, 0xe4d3bb, 0.03), -2.2, 0.28);
  at(box(0.24, 0.18, 0.24, PALETTE.ivory, 0.03), -2.2, 0.55);
  at(box(0.22, 0.16, 0.22, 0xd9c7ab, 0.03), -2.2, 0.41, FLOOR_Y + 0.18);

  // A tool trolley where the engineer waits.
  const trolley = new THREE.Group();
  trolley.add(box(0.34, 0.03, 0.22, PALETTE.clayDeep, 0.01));
  const top = box(0.34, 0.03, 0.22, PALETTE.clayDeep, 0.01);
  top.position.y = 0.32;
  trolley.add(top);
  for (const [x, z] of [[-0.15, -0.09], [0.15, -0.09], [-0.15, 0.09], [0.15, 0.09]]) {
    const leg = box(0.025, 0.35, 0.025, PALETTE.clay, 0.006);
    leg.position.set(x, 0, z);
    trolley.add(leg);
  }
  const toolbox = box(0.16, 0.08, 0.1, 0xb9b28f, 0.02);
  toolbox.position.set(-0.04, 0.35, 0);
  trolley.add(toolbox);
  trolley.position.set(-1.6, FLOOR_Y + 0.02, 0.5);
  trolley.rotation.y = 0.2;
  set.add(trolley);

  // The maintenance engineer, with the kit's own walk and reach clips.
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

  const bearingWorld = new THREE.Vector3(1.2 + BEARING_X * 1.2, 0, -0.62);
  const HOME = new THREE.Vector2(-1.2, 0.5);
  const SPOT = new THREE.Vector2(0.92, -0.04);
  const faceWork = Math.atan2(bearingWorld.x - SPOT.x, bearingWorld.z - SPOT.y);
  const faceOut = 0.9;
  const walkTo = Math.atan2(SPOT.x - HOME.x, SPOT.y - HOME.y);
  const walkBack = Math.atan2(HOME.x - SPOT.x, HOME.y - SPOT.y);

  let lastT = null;

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // The flywheel turns steadily, three turns a loop.
    wheel.rotation.x = -(t / LOOP) * Math.PI * 2 * 3;

    // Crates ride the belt, scaling in at the head and out at the tail.
    crates.forEach((crate, i) => {
      const d = (((t / LOOP) * 4 + i) % 4) * PITCH;
      const k = Math.min(ramp(d, 0, 0.16), 1 - ramp(d, convLen - 0.2, convLen - 0.02));
      crate.position.set(CONV_X0 + d, BELT_Y, CONV_Z);
      crate.scale.setScalar(Math.max(0.0001, k));
      crate.visible = k > 0.002;
    });

    // Wear: the motor starts to shake, then the repair settles it.
    const shake = ramp(t, 1.0, 2.0) * (1 - ramp(t, 7.0, 7.6));
    const a = shake * 0.016;
    motor.position.set(
      Math.sin(t * 71) * a + Math.sin(t * 43) * a * 0.5,
      0.08 + Math.abs(Math.sin(t * 57)) * a * 0.6,
      Math.sin(t * 63 + 1.3) * a * 0.6
    );
    motor.rotation.z = Math.sin(t * 52) * shake * 0.012;

    // Copper: in once the shake is clear, out once it has settled.
    const glow = ramp(t, 1.8, 2.6) * (1 - ramp(t, 7.6, 8.8));
    const pulse = 0.5 + 0.5 * Math.sin((t - 1.8) * 4.2);
    ringMat.opacity = glow * 0.95;
    const grow = (t * 0.7) % 1;
    ring2.scale.setScalar(1 + grow * 0.9);
    ring2Mat.opacity = glow * 0.6 * (1 - grow);
    haloMat.opacity = glow * (0.35 + pulse * 0.3);
    warm.intensity = glow * (0.35 + pulse * 0.25);

    // Engineer: idle, walk over, work on the bearing, walk back, idle.
    let pos;
    let heading;
    let reach = 0;
    if (t < 2.6) {
      pos = HOME;
      heading = lerpAngle(faceOut, walkTo, ramp(t, 2.2, 2.6));
    } else if (t < 5.4) {
      pos = HOME.clone().lerp(SPOT, (t - 2.6) / 2.8);
      heading = walkTo;
    } else if (t < 8.2) {
      pos = SPOT;
      heading = lerpAngle(walkTo, faceWork, ramp(t, 5.4, 5.9));
      if (t > 7.9) heading = lerpAngle(faceWork, walkBack, ramp(t, 7.9, 8.2));
      reach = ramp(t, 5.6, 6.1) * (1 - ramp(t, 7.4, 7.9));
    } else if (t < 11.0) {
      pos = SPOT.clone().lerp(HOME, (t - 8.2) / 2.8);
      heading = walkBack;
    } else {
      pos = HOME;
      heading = lerpAngle(walkBack, faceOut, ramp(t, 11.0, 11.6));
    }
    const walk = Math.min(
      ramp(t, 2.45, 2.75) * (1 - ramp(t, 5.25, 5.55)) + ramp(t, 8.05, 8.35) * (1 - ramp(t, 10.85, 11.15)),
      1
    );
    walker.position.set(pos.x, FLOOR_Y, pos.y);
    walker.rotation.y = heading;
    acts.idle?.setEffectiveWeight(Math.max(0, 1 - walk - reach));
    acts.walk?.setEffectiveWeight(walk);
    acts.reach?.setEffectiveWeight(reach);

    if (lastT === null || time < lastT) mixer.setTime(time);
    else mixer.update(time - lastT);
    lastT = time;
  }

  return { update };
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
 * Mounts the machinery scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildFloor,
    view: {
      target: [-0.1, 0.25, -0.35],
      distance: 11.9,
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
