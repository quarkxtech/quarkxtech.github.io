/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Evaluate scene: a test bench in clay.
 *
 * A twelve second loop. A grid of tiles lies on a low test bed. A gantry
 * sweeps across it, and each tile it passes takes a small sage check. One tile
 * does not pass: it rises out of the grid and turns copper, and stays up while
 * the reviewer turns to it. Then the checks clear and the sweep begins again.
 * Nothing is text.
 *
 * Furniture and the figure from the Kenney kits (CC0), the bed, tiles, gantry
 * and rack from the shared clay primitives, on the shared mini stage.
 */

import { createMiniStage } from "./mini-stage.js?v=1";
import {
  THREE,
  PALETTE,
  box,
  clayMat,
  ramp,
  lerpAngle,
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

/** Grid size and pitch. */
const COLS = 6;
const ROWS = 4;
const PITCH = 0.36;
const TILE = 0.3;

/** The tile that fails. */
const FAIL = { c: 3, r: 1 };

/** Sweep start and end, loop seconds. */
const SWEEP = [1.0, 7.0];

/**
 * Builds the test bench into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildBench({ scene }) {
  const [kit, tester] = await Promise.all([
    loadFurniture(["desk", "computerScreen", "computerKeyboard", "chairDesk", "pottedPlant"], S),
    loadStaff(1.45, { body: 0xa89377, head: 0xf1e4d2 }),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.3, z: -0.4 };
  addPlinth(scene, set, { ...PLINTH, top: FLOOR_Y });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: a low back wall only, so the grid stays the subject.
  const BACK_Z = PLINTH.z - PLINTH.d / 2 + 0.1;
  const back = wallRun(PLINTH.w, 0.95);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.4, 0.55);
  side.rotation.y = Math.PI / 2;
  side.position.set(-PLINTH.w / 2 + 0.06, FLOOR_Y, BACK_Z + 0.7);
  set.add(side);

  // The test bed: a low clay slab carrying the tile grid.
  const GRID = new THREE.Vector3(-0.78, FLOOR_Y, -0.32);
  const gw = COLS * PITCH;
  const gd = ROWS * PITCH;
  const bedH = 0.1;
  const PARK = 0.34;
  const bed = box(gw + 0.24 + PARK, bedH, gd + 0.24, 0xe2d3bc, 0.03);
  bed.position.copy(GRID).setX(GRID.x + PARK / 2);
  set.add(bed);
  const BED_TOP = FLOOR_Y + bedH;

  const tileMat = clayMat(0xf6efe4, 0.9);
  const failMat = clayMat(0xf6efe4, 0.7);
  failMat.emissive = new THREE.Color(PALETTE.coralHot);
  failMat.emissiveIntensity = 0;
  const ivory = new THREE.Color(0xf6efe4);
  const copper = new THREE.Color(PALETTE.coral);
  const checkMat = clayMat(0xa9ab84, 0.85);

  /** A flat check mark: two bars from a to b and b to c, in the tile's plane. */
  const check = () => {
    const g = new THREE.Group();
    const seg = (ax, az, bx, bz) => {
      const len = Math.hypot(bx - ax, bz - az);
      const m = box(len + 0.022, 0.014, 0.024, 0xa9ab84, 0.008);
      m.material = checkMat;
      m.castShadow = false;
      m.position.set((ax + bx) / 2, 0, (az + bz) / 2);
      m.rotation.y = -Math.atan2(bz - az, bx - ax);
      g.add(m);
    };
    seg(-0.07, -0.005, -0.025, 0.045);
    seg(-0.025, 0.045, 0.075, -0.06);
    return g;
  };

  const tiles = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const isFail = r === FAIL.r && c === FAIL.c;
      const tile = new THREE.Group();
      const x = GRID.x - gw / 2 + PITCH / 2 + c * PITCH;
      const z = GRID.z - gd / 2 + PITCH / 2 + r * PITCH;
      tile.position.set(x, BED_TOP, z);
      const slab = box(TILE, 0.06, TILE, 0xf6efe4, 0.025);
      slab.material = isFail ? failMat : tileMat;
      tile.add(slab);
      let mark = null;
      if (!isFail) {
        mark = check();
        mark.position.y = 0.062;
        tile.add(mark);
      }
      set.add(tile);
      tiles.push({ tile, mark, x, isFail });
    }
  }
  const failTile = tiles.find((k) => k.isFail);

  // Copper glow under and around the failed tile.
  const glow = halo(1.0, 1.0);
  glow.mesh.rotation.x = -Math.PI / 2;
  glow.mesh.position.set(failTile.x, BED_TOP + 0.005, failTile.tile.position.z);
  set.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.8, 2);
  warm.position.set(failTile.x, BED_TOP + 0.4, failTile.tile.position.z + 0.1);
  set.add(warm);

  // The gantry: two rails along the bed's long sides and a bridge that sweeps.
  const railMat = 0xd4c1a4;
  for (const sgn of [-1, 1]) {
    const rail = box(gw + 0.3 + PARK, 0.05, 0.06, railMat, 0.015);
    rail.position.set(GRID.x + PARK / 2, BED_TOP, GRID.z + sgn * (gd / 2 + 0.08));
    set.add(rail);
  }
  const bridge = new THREE.Group();
  set.add(bridge);
  for (const sgn of [-1, 1]) {
    const post = box(0.07, 0.3, 0.07, 0xe6d7c0, 0.02);
    post.position.set(0, BED_TOP + 0.05, GRID.z + sgn * (gd / 2 + 0.08));
    bridge.add(post);
  }
  const beam = box(0.09, 0.07, gd + 0.3, 0xefe5d5, 0.02);
  beam.position.set(0, BED_TOP + 0.33, GRID.z);
  bridge.add(beam);
  const head = box(0.14, 0.1, 0.14, 0xcdbda5, 0.03);
  head.position.set(0, BED_TOP + 0.24, GRID.z);
  bridge.add(head);
  const x0 = GRID.x - gw / 2 - 0.08;
  const x1 = GRID.x + gw / 2 + 0.08 + PARK * 0.55;

  // The rack beside the bed: a clay cabinet with drive bays and sage lights.
  const RACK = new THREE.Vector3(1.92, FLOOR_Y, BACK_Z + 0.34);
  const rack = box(0.5, 1.15, 0.5, 0xe6d7c0, 0.03);
  rack.position.copy(RACK);
  set.add(rack);
  const ledMat = clayMat(0xa9ab84, 0.6);
  for (let i = 0; i < 6; i++) {
    const bay = box(0.42, 0.11, 0.03, 0xeee3d2, 0.01);
    bay.position.set(RACK.x, FLOOR_Y + 0.12 + i * 0.16, RACK.z + 0.255);
    set.add(bay);
    const led = box(0.03, 0.03, 0.02, 0xa9ab84, 0.006);
    led.material = ledMat;
    led.castShadow = false;
    led.position.set(RACK.x + 0.14, FLOOR_Y + 0.16 + i * 0.16, RACK.z + 0.275);
    set.add(led);
  }

  // The reviewer's desk against the back wall, the monitor, and the reviewer.
  const dSize = kit.desk.userData.size;
  const DESK = new THREE.Vector3(1.02, FLOOR_Y, BACK_Z + 0.06 + dSize.z / 2);
  place(kit.desk, DESK.x, DESK.z, Math.PI);
  const deskTop = FLOOR_Y + dSize.y;
  place(kit.computerScreen, DESK.x, DESK.z - 0.1, 0, deskTop);
  place(kit.computerKeyboard, DESK.x, DESK.z + 0.18, 0, deskTop);
  place(kit.chairDesk, DESK.x + 0.1, DESK.z + 0.62, Math.PI - 0.3);
  // The reviewer stands at the bed's near corner.
  tester.walker.position.set(1.05, FLOOR_Y, 0.42);
  set.add(tester.walker);
  place(kit.pottedPlant, 1.95, 0.45).scale.setScalar(0.75);
  place(kit.pottedPlant, -1.95, BACK_Z + 0.32);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // The bridge sweeps across, then glides back while the checks clear.
    const go = ramp(t, SWEEP[0], SWEEP[1]);
    const ret = ramp(t, 10.2, 11.6);
    const bx = x0 + (x1 - x0) * go * (1 - ret);
    bridge.position.x = bx;
    const clear = ramp(t, 10.0, 10.8);

    tiles.forEach((k) => {
      const passed = t >= SWEEP[0] && bx > k.x - 0.02 && ret === 0 ? 1 : 0;
      const seen = Math.min(1, passed + (t > SWEEP[1] ? 1 : 0)) * (1 - clear);
      if (k.mark) {
        const s = Math.max(0.0001, seen);
        k.mark.scale.set(s, 1, s);
        k.mark.visible = seen > 0.01;
      }
    });

    // The failed tile: rises and warms once the sweep reaches it.
    const reach = (failTile.x - x0) / (x1 - x0);
    const tf = SWEEP[0] + (SWEEP[1] - SWEEP[0]) * reach;
    const up = ramp(t, tf, tf + 0.6) * (1 - ramp(t, 10.0, 10.8));
    failTile.tile.position.y = BED_TOP + up * 0.2;
    failMat.color.copy(ivory).lerp(copper, up);
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    failMat.emissiveIntensity = up * 0.25;
    glow.mat.opacity = up * 0.6 * breathe;
    warm.intensity = up * 1.0;

    // The reviewer turns from the screen to the tile once it is up.
    const look = ramp(t, tf + 0.4, tf + 1.2) * (1 - ramp(t, 9.6, 10.4));
    tester.walker.rotation.y = lerpAngle(Math.PI * 0.9, -Math.PI * 0.6, look);
    tester.setPose({ idle: 1 }, time);
  }

  return { update };
}

/**
 * Mounts the evaluate scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildBench,
    view: {
      target: [-0.05, 0.35, -0.4],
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
