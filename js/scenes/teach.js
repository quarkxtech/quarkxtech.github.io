/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Teach scene: a small lecture room in clay.
 *
 * A twelve second loop. A presenter stands at the lectern in front of a
 * projection screen. A copper bar grows across the screen as the point lands,
 * the presenter gestures to the room, and the three short rows of listeners
 * nod in turn. Then the bar fades and the next point begins. Nothing is text.
 *
 * Furniture and figures from the Kenney kits (CC0), the screen and lectern
 * from the shared clay primitives, on the shared mini stage.
 */

import { createMiniStage } from "./mini-stage.js?v=8";
import {
  THREE,
  PALETTE,
  box,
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

/** Audience seats: rows from front to back, x offsets per row. */
const ROWS = [
  [-0.72, 0.0, 0.72],
  [-0.72, 0.0, 0.72],
  [-0.72, 0.0, 0.72],
];

/** Which seats are filled, by row and seat. */
const FILLED = [
  [1, 1, 0],
  [1, 0, 1],
  [0, 1, 1],
];

/** Listener body tones, the clay range with one sage. */
const TONES = [0xb9b28f, 0xf1e8da, 0xa89377, 0xe4d3bb, 0xd9c7ab, 0xb9b28f];

/**
 * Builds the lecture room into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildRoom({ scene }) {
  const seatsFilled = FILLED.flat().filter(Boolean).length;
  const [kit, presenter, ...listeners] = await Promise.all([
    loadFurniture(["chair", "pottedPlant"], S),
    loadStaff(1.45, { body: 0xa89377, head: 0xf1e4d2 }),
    ...Array.from({ length: seatsFilled }, (_, i) =>
      loadStaff(1.2, { body: TONES[i % TONES.length], head: 0xe9d9c2 })
    ),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.35, z: -0.42 };
  addPlinth(scene, set, { ...PLINTH, top: FLOOR_Y });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: the back wall carries the screen, a short left return.
  const BACK_Z = PLINTH.z - PLINTH.d / 2 + 0.1;
  const back = wallRun(PLINTH.w, 1.35);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.6, 0.7);
  side.rotation.y = Math.PI / 2;
  side.position.set(-PLINTH.w / 2 + 0.06, FLOOR_Y, BACK_Z + 0.8);
  set.add(side);

  // The projection screen: a pale panel in a thin frame, with a faint copper
  // bar that grows across it, and a few soft clay lines below.
  const SCR = new THREE.Vector3(-0.2, FLOOR_Y + 0.42, BACK_Z + 0.07);
  const sw = 1.7;
  const sh = 0.82;
  const frame = box(sw + 0.08, sh + 0.08, 0.03, 0xd9c9b0, 0.012);
  frame.position.set(SCR.x, SCR.y - 0.04, SCR.z);
  set.add(frame);
  const panel = box(sw, sh, 0.02, 0xfbf7f0, 0.006);
  panel.position.set(SCR.x, SCR.y, SCR.z + 0.02);
  set.add(panel);
  const faceZ = SCR.z + 0.045;
  const line = (w, y, tone = 0xe2d6c4) => {
    const m = box(w, 0.035, 0.005, tone, 0.004);
    m.castShadow = false;
    m.position.set(SCR.x - sw / 2 + 0.14 + w / 2, SCR.y + y, faceZ);
    set.add(m);
  };
  line(0.7, 0.62);
  line(1.1, 0.24);
  line(0.8, 0.14);
  const barMat = new THREE.MeshBasicMaterial({ color: PALETTE.coral, transparent: true, opacity: 0.7 });
  const barW = 1.2;
  const bar = new THREE.Mesh(new THREE.PlaneGeometry(barW, 0.07), barMat);
  bar.geometry.translate(barW / 2, 0, 0);
  bar.position.set(SCR.x - sw / 2 + 0.14, SCR.y + 0.46, faceZ);
  bar.userData.noAO = true;
  set.add(bar);
  const glow = halo(1.8, 0.7);
  glow.mesh.position.set(SCR.x - 0.1, SCR.y + 0.46, faceZ + 0.005);
  set.add(glow.mesh);

  // The lectern, at the screen's right, angled to the room.
  const LECT = new THREE.Vector3(1.4, FLOOR_Y, BACK_Z + 0.75);
  const lectern = new THREE.Group();
  lectern.position.copy(LECT);
  lectern.rotation.y = -0.45;
  set.add(lectern);
  const foot = box(0.42, 0.04, 0.34, 0xd4c1a4, 0.012);
  lectern.add(foot);
  const stem = box(0.34, 0.5, 0.26, 0xe6d7c0, 0.02);
  stem.position.y = 0.04;
  lectern.add(stem);
  const desk = box(0.46, 0.04, 0.34, 0xefe5d5, 0.012);
  desk.position.set(0, 0.56, -0.02);
  desk.rotation.x = 0.28;
  lectern.add(desk);
  presenter.walker.position.set(LECT.x - 0.42, FLOOR_Y, LECT.z - 0.12);
  presenter.walker.rotation.y = 0.45 - 0.2;
  set.add(presenter.walker);

  // The audience: three short rows of chairs facing the screen.
  const ROW_Z0 = BACK_Z + 1.05;
  const ROW_STEP = 0.55;
  const seated = [];
  let n = 0;
  ROWS.forEach((xs, r) => {
    xs.forEach((dx, i) => {
      const x = -0.25 + dx;
      const z = ROW_Z0 + r * ROW_STEP;
      place(kit.chair, x, z, Math.PI);
      if (!FILLED[r][i]) return;
      const who = listeners[n++];
      who.walker.position.set(x, FLOOR_Y + 0.1, z);
      who.walker.rotation.y = Math.PI;
      set.add(who.walker);
      seated.push({ who, r, i });
    });
  });

  // A floor strip under the rows so they read as one audience.
  const rug = box(2.4, 0.02, 1.55, 0xe2d3bc, 0.01);
  rug.castShadow = false;
  rug.position.set(-0.25, FLOOR_Y, ROW_Z0 + ROW_STEP - 0.05);
  set.add(rug);
  place(kit.pottedPlant, -1.95, BACK_Z + 0.35);
  place(kit.pottedPlant, 1.95, 0.4).scale.setScalar(0.75);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // The bar grows in, holds, and fades for the next point.
    const grow = ramp(t, 1.5, 4.0);
    const fade = ramp(t, 10.0, 11.2);
    bar.scale.x = Math.max(0.0001, grow);
    barMat.opacity = 0.7 * (1 - fade);
    bar.visible = grow > 0.001 && fade < 0.999;
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    glow.mat.opacity = grow * (1 - fade) * 0.35 * breathe;

    // The presenter turns to the screen as the bar grows, then to the room.
    const gesture = ramp(t, 1.2, 1.8) * (1 - ramp(t, 4.2, 4.8));
    const toRoom = ramp(t, 4.6, 5.4) * (1 - ramp(t, 9.0, 9.8));
    presenter.walker.rotation.y = -0.35 - gesture * 0.9 + toRoom * 0.1;
    presenter.setPose({ carryIdle: toRoom, idle: 1 - toRoom }, time);

    // The rows nod in turn once the point lands.
    seated.forEach(({ who, r, i }, k) => {
      const t0 = 4.4 + r * 0.5 + i * 0.15;
      const nod = ramp(t, t0, t0 + 0.4) * (1 - ramp(t, t0 + 1.6, t0 + 2.0));
      who.setPose({ sit: 1, nod }, time + k * 0.37);
    });
  }

  return { update };
}

/**
 * Mounts the teach scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildRoom,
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
