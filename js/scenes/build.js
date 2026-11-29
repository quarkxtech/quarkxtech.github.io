/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Build scene: a workshop bench in clay.
 *
 * A twelve second loop. A small stacked structure stands on the bench, one
 * block short. A robotic arm reaches into the parts tray, lifts the last
 * block, carries it over and sets it on top. The block is edged in copper,
 * and its glow warms as it seats, then the arm returns and the loop resets.
 * Nothing is text.
 *
 * Furniture from the Kenney furniture kit (CC0), the arm and the blocks built
 * from the shared clay primitives, all on the shared mini stage.
 */

import { createMiniStage } from "./mini-stage.js?v=8";
import {
  THREE,
  PALETTE,
  box,
  clayMat,
  shadowed,
  ramp,
  loadFurniture,
  addPlinth,
  wallRun,
  halo,
  loadStaff,
} from "./furniture-kit.js?v=8";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

/** Furniture kit units to set units. */
const S = 1.6;

/** Side of one stacking block. */
const B = 0.25;

/**
 * A clay block with thin copper bars along its twelve edges.
 *
 * @param {number} s Side length.
 * @returns {{group: THREE.Group, edgeMat: THREE.MeshStandardMaterial}}
 */
function copperBlock(s) {
  const group = new THREE.Group();
  const core = box(s, s, s, PALETTE.ivory, 0.02);
  core.position.y = -s / 2;
  group.add(core);
  const edgeMat = clayMat(PALETTE.coral, 0.55);
  edgeMat.emissive = new THREE.Color(PALETTE.coralHot);
  edgeMat.emissiveIntensity = 0.2;
  const e = 0.022;
  const h = s / 2;
  const bar = (w, hh, d, x, y, z) => {
    const m = shadowed(new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), edgeMat));
    m.position.set(x, y, z);
    group.add(m);
  };
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      bar(s + e, e, e, 0, a * h, b * h);
      bar(e, s + e, e, a * h, 0, b * h);
      bar(e, e, s + e, a * h, b * h, 0);
    }
  }
  return { group, edgeMat };
}

/**
 * Builds the workshop into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildShop({ scene }) {
  const [kit, maker] = await Promise.all([
    loadFurniture(["kitchenCabinetDrawer", "cardboardBoxClosed", "cardboardBoxOpen", "trashcan", "stoolBar", "pottedPlant"], S),
    loadStaff(1.45, { body: 0xb9b28f, head: 0xe9d9c2 }),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.25, z: -0.45 };
  addPlinth(scene, set, { ...PLINTH, top: FLOOR_Y });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: back wall with a pegboard, short left return.
  const BACK_Z = PLINTH.z - PLINTH.d / 2 + 0.1;
  const back = wallRun(PLINTH.w, 1.2);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.6, 0.7);
  side.rotation.y = Math.PI / 2;
  side.position.set(-PLINTH.w / 2 + 0.06, FLOOR_Y, BACK_Z + 0.8);
  set.add(side);

  const peg = box(1.7, 0.6, 0.03, 0xe2d3bc, 0.01);
  peg.position.set(-0.25, FLOOR_Y + 0.85, BACK_Z + 0.07);
  set.add(peg);
  const tool = (w, h, x, y, tone = 0xc9b79b) => {
    const m = box(w, h, 0.03, tone, 0.01);
    m.position.set(peg.position.x + x, peg.position.y + y, BACK_Z + 0.1);
    set.add(m);
  };
  // Hanging tools as plain bars and rings, nothing that could read as a letter.
  [-0.7, -0.6, -0.5].forEach((x, i) => tool(0.045, 0.22 + i * 0.04, x, 0.24 - i * 0.02));
  tool(0.24, 0.18, -0.2, 0.3, 0xb9b28f);
  const ringMat = clayMat(0xc9b79b, 0.8);
  [0.15, 0.36].forEach((x) => {
    const r = shadowed(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.022, 10, 28), ringMat));
    r.position.set(peg.position.x + x, peg.position.y + 0.32, BACK_Z + 0.11);
    set.add(r);
  });
  [0.58, 0.66, 0.74].forEach((x) => tool(0.035, 0.2, x, 0.26));

  // The bench: a thick clay top on four legs with a low shelf.
  const BENCH = { x: -0.1, z: -0.5, w: 2.5, d: 0.9, h: 0.78 };
  const topT = 0.08;
  const benchTop = box(BENCH.w, topT, BENCH.d, 0xe6d7c0, 0.02);
  benchTop.position.set(BENCH.x, FLOOR_Y + BENCH.h - topT, BENCH.z);
  set.add(benchTop);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = box(0.08, BENCH.h - topT, 0.08, 0xd4c1a4, 0.015);
      leg.position.set(BENCH.x + sx * (BENCH.w / 2 - 0.1), FLOOR_Y, BENCH.z + sz * (BENCH.d / 2 - 0.1));
      set.add(leg);
    }
  }
  const shelf = box(BENCH.w - 0.2, 0.04, BENCH.d - 0.2, 0xd4c1a4, 0.01);
  shelf.position.set(BENCH.x, FLOOR_Y + 0.18, BENCH.z);
  set.add(shelf);
  const TOP = FLOOR_Y + BENCH.h;
  // Boxes of stock on the low shelf.
  place(kit.cardboardBoxClosed, BENCH.x - 0.9, BENCH.z, 0.1, FLOOR_Y + 0.22).scale.setScalar(0.85);
  place(kit.cardboardBoxClosed, BENCH.x - 0.35, BENCH.z, -0.05, FLOOR_Y + 0.22).scale.setScalar(0.85);

  // The structure: a base plate and a three-tier stack, one block missing.
  const ST = new THREE.Vector3(BENCH.x - 0.15, TOP, BENCH.z + 0.05);
  const plate = box(3 * B + 0.08, 0.03, 2 * B + 0.08, 0xd9c7ab, 0.01);
  plate.position.copy(ST);
  set.add(plate);
  const tones = [0xefe5d5, 0xe4d3bb, 0xf3ebdf, 0xd9c7ab];
  let k = 0;
  const block = (x, y, z, w = B, d = B) => {
    const m = box(w - 0.01, B - 0.01, d - 0.01, tones[k++ % tones.length], 0.02);
    m.position.set(ST.x + x, ST.y + 0.03 + y, ST.z + z);
    set.add(m);
  };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) block((i - 1) * B, 0, (j - 0.5) * B);
  block(-B / 2, B, 0, B, 2 * B);
  block(B / 2, B, 0, B, 2 * B);
  // A sage column at one end, so the stack reads as a made thing.
  const col = box(0.08, 0.42, 0.08, 0xb9b28f, 0.02);
  col.position.set(ST.x - 1.5 * B - 0.1, ST.y, ST.z + 0.3);
  set.add(col);
  const SEAT = new THREE.Vector3(ST.x, ST.y + 0.03 + 2 * B + B / 2, ST.z);

  // The parts tray, to the right, with the last block waiting in it.
  const TRAY = new THREE.Vector3(BENCH.x + 0.72, TOP, BENCH.z + 0.18);
  const tray = box(0.42, 0.05, 0.38, 0xd4c1a4, 0.012);
  tray.position.copy(TRAY);
  set.add(tray);
  const PICK = new THREE.Vector3(TRAY.x, TRAY.y + 0.05 + B / 2, TRAY.z);

  // Loose parts on the bench: discs, pegs, a small block.
  const discMat = clayMat(0xd9c7ab, 0.8);
  [[-0.95, 0.2], [-0.8, 0.28], [-0.88, 0.05]].forEach(([x, z], i) => {
    const d = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.035, 24), discMat));
    d.position.set(BENCH.x + x, TOP + 0.018 + (i === 2 ? 0.035 : 0), BENCH.z + z);
    set.add(d);
  });
  const pegMat = clayMat(0xa8977f, 0.7);
  for (let i = 0; i < 4; i++) {
    const p = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.12, 10), pegMat));
    p.rotation.z = Math.PI / 2;
    p.rotation.y = 0.3 + i * 0.12;
    p.position.set(BENCH.x - 1.0 + i * 0.05, TOP + 0.018, BENCH.z - 0.22);
    set.add(p);
  }
  const spare = box(B * 0.9, B * 0.6, B * 0.9, 0xe4d3bb, 0.02);
  spare.position.set(BENCH.x + 0.3, TOP, BENCH.z + 0.3);
  spare.rotation.y = 0.4;
  set.add(spare);

  // The copper-edged last block and its glow.
  const last = copperBlock(B - 0.01);
  set.add(last.group);
  const glow = halo(0.9, 0.9);
  glow.mesh.rotation.x = -Math.PI / 2;
  glow.mesh.position.set(SEAT.x, ST.y + 0.03 + 2 * B + 0.005, SEAT.z);
  set.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.7, 2);
  set.add(warm);

  // The arm: a clay base on the bench's right end, a two-link arm, a gripper.
  const armMat = clayMat(0xefe5d5, 0.85);
  const jointMat = clayMat(0xcdbda5, 0.8);
  const BASE = new THREE.Vector3(BENCH.x + 0.42, TOP, BENCH.z - 0.24);
  const plinthBase = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.08, 32), jointMat));
  plinthBase.position.set(BASE.x, TOP + 0.04, BASE.z);
  set.add(plinthBase);
  const yaw = new THREE.Group();
  yaw.position.set(BASE.x, TOP + 0.08, BASE.z);
  set.add(yaw);
  const tower = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.22, 24), armMat));
  tower.position.y = 0.11;
  yaw.add(tower);
  const H0 = 0.24;
  const L1 = 0.62;
  const L2 = 0.55;
  const link = (len, w) => {
    const m = box(len, w, w, 0xefe5d5, 0.03);
    m.material = armMat;
    m.geometry.translate(len / 2, -w / 2, 0);
    return m;
  };
  const joint = (r) => {
    const j = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.16, 24), jointMat));
    j.rotation.x = Math.PI / 2;
    return j;
  };
  const shoulder = new THREE.Group();
  shoulder.position.y = H0;
  yaw.add(shoulder);
  shoulder.add(joint(0.1));
  shoulder.add(link(L1, 0.12));
  const elbow = new THREE.Group();
  elbow.position.x = L1;
  shoulder.add(elbow);
  elbow.add(joint(0.085));
  elbow.add(link(L2, 0.1));
  const wrist = new THREE.Group();
  wrist.position.x = L2;
  elbow.add(wrist);
  wrist.add(joint(0.05));
  // Gripper hangs along the wrist's +x; the IK keeps that pointing straight down.
  const hand = box(0.06, 0.07, 0.3, 0xd4c1a4, 0.015);
  hand.material = jointMat;
  hand.geometry.translate(0, -0.035, 0);
  hand.position.x = 0.07;
  wrist.add(hand);
  const fingers = [-1, 1].map((sgn) => {
    const f = box(0.1, 0.03, 0.03, 0xcdbda5, 0.01);
    f.material = jointMat;
    f.geometry.translate(0.05, -0.015, 0);
    f.position.set(0.11, 0.015, sgn * 0.12);
    wrist.add(f);
    return f;
  });
  /** Wrist pivot to gripped block centre. */
  const REACH = 0.11 + B / 2 + 0.02;

  // The maker, standing at the left end and watching it go.
  maker.walker.position.set(BENCH.x - 0.75, FLOOR_Y, BENCH.z + 0.78);
  maker.walker.rotation.y = Math.PI - 0.35;
  set.add(maker.walker);

  // Dressing.
  place(kit.kitchenCabinetDrawer, 1.75, BACK_Z + 0.06 + kit.kitchenCabinetDrawer.userData.size.z / 2);
  place(kit.cardboardBoxOpen, 1.3, 0.2, -0.4);
  const mat = box(1.3, 0.02, 0.6, 0xe2d3bc, 0.01);
  mat.castShadow = false;
  mat.position.set(BENCH.x - 0.5, FLOOR_Y, BENCH.z + 0.78);
  set.add(mat);
  place(kit.stoolBar, -1.75, 0.2, 0.3);
  place(kit.pottedPlant, -1.95, BACK_Z + 0.35);

  const shoulderWorld = new THREE.Vector3();
  const v = new THREE.Vector3();

  /** Points the arm so its gripped block centre sits at p. */
  function reachTo(p) {
    yaw.rotation.y = Math.atan2(-(p.z - BASE.z), p.x - BASE.x);
    shoulderWorld.set(BASE.x, TOP + 0.08 + H0, BASE.z);
    const wy = p.y + REACH - shoulderWorld.y;
    const r = Math.hypot(p.x - BASE.x, p.z - BASE.z);
    const d = Math.min(Math.hypot(r, wy), L1 + L2 - 0.001);
    const a1 = Math.atan2(wy, r) + Math.acos((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d));
    const inner = Math.acos((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2));
    shoulder.rotation.z = a1;
    elbow.rotation.z = -(Math.PI - inner);
    wrist.rotation.z = -(a1 - (Math.PI - inner)) - Math.PI / 2;
  }

  const ABOVE_PICK = PICK.clone().setY(PICK.y + 0.35);
  const ABOVE_SEAT = SEAT.clone().setY(SEAT.y + 0.3);
  const REST = new THREE.Vector3(BASE.x - 0.05, TOP + 0.55, BASE.z + 0.35);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // Path: rest, down to the tray, grip, up, across, down onto the stack,
    // release, back to rest.
    const p = v.copy(REST);
    p.lerp(ABOVE_PICK, ramp(t, 0.4, 1.4));
    p.lerp(PICK, ramp(t, 1.4, 2.2));
    p.lerp(ABOVE_PICK, ramp(t, 2.8, 3.5));
    p.lerp(ABOVE_SEAT, ramp(t, 3.5, 5.4));
    p.lerp(SEAT, ramp(t, 5.6, 6.8));
    p.lerp(ABOVE_SEAT, ramp(t, 7.4, 8.0));
    p.lerp(REST, ramp(t, 8.0, 9.4));
    reachTo(p);
    const grip = ramp(t, 2.2, 2.6) * (1 - ramp(t, 6.9, 7.3));
    fingers.forEach((f, i) => (f.position.z = (i ? 1 : -1) * (0.12 - grip * (0.12 - B / 2 - 0.015))));

    // The block rides with the gripper while held, sits in the tray before,
    // stays on the stack after, and fades out at the end so the loop resets.
    const carried = t >= 2.4 && t < 7.0;
    if (t < 2.4) last.group.position.copy(PICK);
    else if (carried) last.group.position.copy(p);
    else last.group.position.copy(SEAT);
    const fade = ramp(t, 10.8, 11.5);
    const back = t >= 11.5 ? ramp(t, 11.5, 11.95) : 1;
    last.group.scale.setScalar(Math.max(0.0001, t >= 11.5 ? back : 1 - fade));
    if (t >= 11.5) last.group.position.copy(PICK);

    const on = ramp(t, 5.8, 6.9) * (1 - ramp(t, 9.6, 10.8));
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    glow.mat.opacity = on * 0.6 * breathe;
    last.edgeMat.emissiveIntensity = 0.15 + on * 0.45;
    warm.position.copy(SEAT).setY(SEAT.y + 0.25);
    warm.intensity = on * 0.8;

    maker.setPose({ carryIdle: 1 }, time);
  }

  return { update };
}

/**
 * Mounts the build scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildShop,
    view: {
      target: [-0.05, 0.5, -0.4],
      distance: 11.0,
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
