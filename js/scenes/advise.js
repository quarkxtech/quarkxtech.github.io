/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Advise scene: a small consulting room in clay.
 *
 * A twelve second loop. Three people gather round a plan laid flat on the
 * meeting table. The one standing leans in and points, a copper pin drops onto
 * the plan where the opportunity is, and its glow breathes while the two seated
 * nod. Then the pin lifts away and the room settles. Nothing is text.
 *
 * Built from the Kenney furniture and mini-market kits (CC0) on the shared
 * mini stage, so it shades like the homepage diorama and the sector scenes.
 */

import { createMiniStage } from "./mini-stage.js?v=1";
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
} from "./furniture-kit.js?v=1";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

/** Furniture kit units to set units. */
const S = 1.6;

/**
 * Builds the room into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildRoom({ scene }) {
  const [kit, lead, left, right] = await Promise.all([
    loadFurniture(["table", "chair", "bookcaseClosedDoors", "pottedPlant", "books"], S),
    loadStaff(1.45, { body: 0xa89377, head: 0xf1e4d2 }),
    loadStaff(1.45, { body: 0xb9b28f, head: 0xe9d9c2 }),
    loadStaff(1.45, { body: 0xf1e8da, head: 0xe9d9c2 }),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.4, z: -0.4 };
  addPlinth(scene, set, { ...PLINTH, top: FLOOR_Y });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: a low back wall that carries the whiteboard, and a short left return.
  const BACK_Z = PLINTH.z - PLINTH.d / 2 + 0.1;
  const back = wallRun(PLINTH.w, 1.2);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.6, 0.7);
  side.rotation.y = Math.PI / 2;
  side.position.set(-PLINTH.w / 2 + 0.06, FLOOR_Y, BACK_Z + 0.8);
  set.add(side);

  // The whiteboard: a pale panel in a clay frame with a marker tray, and a few
  // muted strokes and a small bar sketch on it.
  const WB = new THREE.Vector3(-0.85, FLOOR_Y + 0.62, BACK_Z + 0.07);
  const frame = box(1.5, 0.66, 0.04, 0xd9c9b0, 0.015);
  frame.position.set(WB.x, WB.y - 0.33, WB.z);
  set.add(frame);
  const panel = box(1.42, 0.58, 0.02, 0xfbf7f0, 0.008);
  panel.position.set(WB.x, WB.y - 0.29, WB.z + 0.02);
  set.add(panel);
  const tray = box(0.9, 0.025, 0.06, 0xd9c9b0, 0.01);
  tray.position.set(WB.x, WB.y - 0.36, WB.z + 0.04);
  set.add(tray);
  const ink = (w, h, x, y, tone) => {
    const s = box(w, h, 0.006, tone, 0.002);
    s.castShadow = false;
    s.position.set(WB.x + x, WB.y + y, WB.z + 0.035);
    set.add(s);
  };
  ink(0.46, 0.02, -0.4, 0.16, 0xc9b79b);
  ink(0.34, 0.02, -0.46, 0.08, 0xd6c7af);
  ink(0.4, 0.02, -0.43, 0.0, 0xd6c7af);
  ink(0.28, 0.02, -0.49, -0.08, 0xd6c7af);
  [0.12, 0.2, 0.3].forEach((h, i) => ink(0.07, h, 0.22 + i * 0.12, -0.19 + h / 2, 0xb9b28f));
  ink(0.44, 0.012, 0.34, -0.2, 0xc9b79b);

  // Dressing: a cabinet with books on the right of the back wall, a plant.
  const cab = place(kit.bookcaseClosedDoors, 1.55, BACK_Z + 0.06 + kit.bookcaseClosedDoors.userData.size.z / 2);
  place(kit.books, cab.position.x, cab.position.z, 0.2, FLOOR_Y + kit.bookcaseClosedDoors.userData.size.y).scale.setScalar(1.2);
  place(kit.pottedPlant, -1.95, BACK_Z + 0.35);
  place(kit.pottedPlant, 1.95, 0.5).scale.setScalar(0.8);

  // The meeting table, stretched a little so the plan has room to lie flat.
  const TABLE = new THREE.Vector3(-0.1, FLOOR_Y, -0.2);
  const TX = 1.6;
  const TZ = 1.3;
  const table = place(kit.table, TABLE.x, TABLE.z, 0);
  table.scale.set(TX, 1, TZ);
  const tSize = kit.table.userData.size;
  const top = FLOOR_Y + tSize.y;
  const rug = box(3.0, 0.02, 1.9, 0xe2d3bc, 0.01);
  rug.position.set(TABLE.x, FLOOR_Y, TABLE.z + 0.05);
  rug.castShadow = false;
  set.add(rug);

  // The plan: a thin paper slab with blocks, fields and a road on it.
  const plan = new THREE.Group();
  plan.position.set(TABLE.x, top, TABLE.z);
  plan.rotation.y = -0.06;
  set.add(plan);
  const PW = tSize.x * TX - 0.24;
  const PD = tSize.z * TZ - 0.2;
  const sheet = box(PW, 0.012, PD, 0xfbf6ee, 0.004);
  plan.add(sheet);
  const mark = (w, d, x, z, tone, h = 0.006) => {
    const m = box(w, h, d, tone, Math.min(0.01, h / 2));
    m.castShadow = h > 0.02;
    m.position.set(x, 0.012, z);
    plan.add(m);
    return m;
  };
  mark(PW * 0.9, 0.04, 0, PD * 0.08, 0xe2d3bc);
  mark(0.04, PD * 0.86, -PW * 0.12, 0, 0xe2d3bc);
  mark(0.3, 0.2, -PW * 0.32, -PD * 0.22, 0xc9c6a4);
  mark(0.22, 0.16, PW * 0.3, PD * 0.3, 0xc9c6a4);
  mark(0.14, 0.12, -PW * 0.33, PD * 0.3, 0xd9c7ab, 0.05);
  mark(0.1, 0.1, -PW * 0.22, PD * 0.32, 0xe6d7c0, 0.08);
  mark(0.12, 0.1, PW * 0.06, -PD * 0.27, 0xd9c7ab, 0.06);
  mark(0.1, 0.14, PW * 0.36, -PD * 0.24, 0xe6d7c0, 0.04);
  // The spot: an empty plot on the plan, where the pin lands.
  const SPOT = new THREE.Vector3(PW * 0.14, 0.012, -PD * 0.05);
  const plot = mark(0.26, 0.2, SPOT.x, SPOT.z, 0xf3e3d3);

  // The copper pin and the glow under it.
  const pin = new THREE.Group();
  const needle = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.005, 0.24, 8), clayMat(0xa8977f, 0.6)));
  needle.position.y = 0.12;
  pin.add(needle);
  const headMat = clayMat(PALETTE.coral, 0.55);
  headMat.emissive = new THREE.Color(PALETTE.coralHot);
  headMat.emissiveIntensity = 0.25;
  const head = shadowed(new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), headMat));
  head.position.y = 0.27;
  pin.add(head);
  plan.add(pin);
  const ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.coralHot, transparent: true, opacity: 0, depthWrite: false });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.19, 48), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(SPOT.x, 0.02, SPOT.z);
  ring.userData.noAO = true;
  ring.renderOrder = 5;
  plan.add(ring);
  const glow = halo(1.0, 1.0);
  glow.mesh.rotation.x = -Math.PI / 2;
  glow.mesh.position.set(SPOT.x, 0.022, SPOT.z);
  plan.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.45, 2);
  warm.position.set(SPOT.x, 0.25, SPOT.z);
  plan.add(warm);
  const plotTone = new THREE.Color(0xf3e3d3);
  const plotWarm = new THREE.Color(0xf0c3a8);

  // Chairs and people: two seated on the near side and the far side, the lead
  // standing at the right end of the table.
  const cSize = kit.chair.userData.size;
  const halfD = (tSize.z * TZ) / 2;
  const halfW = (tSize.x * TX) / 2;
  const seatAt = (who, x, z, rot) => {
    place(kit.chair, x, z, rot);
    who.walker.position.set(x, FLOOR_Y + 0.1, z);
    who.walker.rotation.y = rot;
    set.add(who.walker);
  };
  // Near side, back to the camera, and the left end of the table.
  seatAt(left, TABLE.x + 0.1, TABLE.z + halfD + cSize.z * 0.3, Math.PI);
  seatAt(right, TABLE.x - halfW - cSize.z * 0.3, TABLE.z + 0.05, -Math.PI / 2);
  place(kit.chair, TABLE.x + 0.75, TABLE.z + halfD + cSize.z * 0.3, Math.PI + 0.2);
  // The lead stands on the far side, clear of the whiteboard, facing the room.
  const LEAD = new THREE.Vector3(TABLE.x + halfW + 0.3, FLOOR_Y, TABLE.z + 0.05);
  lead.walker.position.copy(LEAD);
  lead.walker.rotation.y = -Math.PI / 2 + 0.2;
  set.add(lead.walker);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // The pin drops in at 2.6 s, rests, and lifts away at 10.4 s.
    const drop = ramp(t, 2.6, 3.3);
    const lift = ramp(t, 10.4, 11.2);
    const bounce = drop > 0 && drop < 1 ? Math.sin(drop * Math.PI) * 0.04 : 0;
    pin.position.set(SPOT.x, 0.012 + (1 - drop) * 0.55 + lift * 0.55 + bounce, SPOT.z);
    pin.visible = drop > 0.001 && lift < 0.999;
    pin.scale.setScalar(Math.max(0.0001, Math.min(drop * 1.4, 1) * (1 - lift)));

    const on = ramp(t, 3.1, 3.8) * (1 - ramp(t, 9.8, 10.8));
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    ringMat.opacity = on * 0.9;
    ring.scale.setScalar(1 + (1 - breathe) * 0.8);
    glow.mat.opacity = on * 0.75 * breathe;
    warm.intensity = on * 0.9;
    plot.material.color.copy(plotTone).lerp(plotWarm, on * 0.6);
    headMat.emissiveIntensity = 0.2 + on * 0.25;

    // The lead points at the plan while the pin goes down, the others nod.
    const point = ramp(t, 1.8, 2.5) * (1 - ramp(t, 5.2, 6.0));
    lead.setPose({ carryIdle: point, idle: 1 - point }, time);
    const nod = ramp(t, 3.6, 4.0) * (1 - ramp(t, 6.0, 6.4));
    left.setPose({ sit: 1, nod }, time + 0.4);
    right.setPose({ sitDesk: 1, nod: nod * 0.8 }, time);
  }

  return { update };
}

/**
 * Mounts the advise scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildRoom,
    view: {
      target: [-0.05, 0.45, -0.4],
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
