/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * F&B hero scene: a small open kitchen and counter in clay.
 *
 * A twelve second loop acts out the product. A rain cloud drifts over the
 * shop, the fridge warms copper while the order is worked out, and a member of
 * staff takes one box from the delivery stack into the fridge. The bin by the
 * back wall stays small throughout. Nothing in the scene is text, so the page
 * copy beside it carries the words.
 *
 * Built from the Kenney furniture and mini-market kits (CC0) on the shared
 * mini stage, so it shades exactly like the homepage diorama and Retail.
 */

import { createMiniStage } from "./mini-stage.js?v=8";
import {
  THREE,
  PALETTE,
  clayMat,
  shadowed,
  loadKit,
  ramp,
  lerpAngle,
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

/**
 * Builds the kitchen into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildKitchen({ scene }) {
  const [kit, market, staff] = await Promise.all([
    loadFurniture(
      [
        "kitchenStove",
        "hoodModern",
        "kitchenFridgeLarge",
        "kitchenCabinet",
        "kitchenCabinetDrawer",
        "kitchenBar",
        "kitchenBarEnd",
        "stoolBar",
        "table",
        "chair",
        "trashcan",
        "cardboardBoxClosed",
        "pottedPlant",
      ],
      S
    ),
    loadKit(["market/cash-register"]),
    loadStaff(1.6),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  addPlinth(scene, set, { w: 5.2, d: 3.5, top: FLOOR_Y, z: -0.15 });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: a kitchen wall at the back, tall enough to carry the hood, and a
  // low return on the left. The front and right stay open, dollhouse style.
  const BACK_Z = -1.84;
  const back = wallRun(5.2, 1.62);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.9, 0.72);
  side.rotation.y = Math.PI / 2;
  side.position.set(-2.54, FLOOR_Y, -0.95);
  set.add(side);

  // The kitchen line along the back wall, fronts facing the room.
  const LINE_Z = BACK_Z + 0.06 + kit.kitchenCabinet.userData.size.z / 2;
  const fridgeProto = kit.kitchenFridgeLarge;
  const fridge = place(fridgeProto, -1.95, 0, 0);
  fridge.scale.setScalar(0.78);
  fridge.position.z = BACK_Z + 0.06 + (fridgeProto.userData.size.z * 0.78) / 2;
  place(kit.kitchenCabinet, -1.13, LINE_Z);
  place(kit.kitchenStove, -0.44, LINE_Z);
  place(kit.kitchenCabinetDrawer, 0.25, LINE_Z);
  const hood = place(kit.hoodModern, -0.44, BACK_Z + 0.06 + kit.hoodModern.userData.size.z / 2, 0, FLOOR_Y + 1.0);
  hood.scale.y = 0.9;

  // The fridge glows on its own material, so it is re-toned per instance.
  const fridgeMats = [];
  fridge.traverse((n) => {
    if (!n.isMesh) return;
    n.material = n.material.clone();
    fridgeMats.push(n.material);
  });
  const doors = ["doorLeft", "doorRight"].map((name) => fridge.getObjectByName(name)).filter(Boolean);
  doors.forEach((d) => (d.userData.rest = d.rotation.y));

  // The counter, with the till on it, and stools on the customer side.
  const BAR_Z = -0.24;
  const barW = kit.kitchenBar.userData.size.x;
  const barXs = [-1.9, -1.9 + barW, -1.9 + barW * 2];
  barXs.forEach((x) => place(kit.kitchenBar, x, BAR_Z));
  place(kit.kitchenBarEnd, barXs[2] + barW / 2 + kit.kitchenBarEnd.userData.size.x / 2, BAR_Z);
  const barTop = FLOOR_Y + kit.kitchenBar.userData.size.y;
  const till = market["market/cash-register"].scene;
  till.scale.setScalar(0.42);
  till.position.set(barXs[2] + 0.05, barTop, BAR_Z + 0.02);
  till.rotation.y = 0.2;
  set.add(till);
  barXs.forEach((x, i) => place(kit.stoolBar, x + 0.04 * i, 0.26, Math.PI));

  // Dining: two tables for four.
  const TABLE_K = 0.82;
  const tableSet = (x, z) => {
    place(kit.table, x, z).scale.setScalar(TABLE_K);
    const tz = (kit.table.userData.size.z * TABLE_K) / 2 + 0.1;
    const cx = (kit.table.userData.size.x * TABLE_K) / 4;
    [-cx, cx].forEach((dx) => {
      place(kit.chair, x + dx, z - tz, 0).scale.setScalar(0.9);
      place(kit.chair, x + dx, z + tz, Math.PI).scale.setScalar(0.9);
    });
  };
  tableSet(1.5, 0.4);
  tableSet(-1.0, 1.05);
  place(kit.pottedPlant, 2.3, -1.45);

  // Delivery stack and the bin, at the open end of the kitchen line.
  const boxH = kit.cardboardBoxClosed.userData.size.y;
  place(kit.cardboardBoxClosed, 0.95, -1.45, 0.1);
  place(kit.cardboardBoxClosed, 1.32, -1.42, -0.15);
  const topBox = place(kit.cardboardBoxClosed, 0.97, -1.44, 0.25, FLOOR_Y + boxH);
  const topHome = topBox.position.clone();
  const topRot = topBox.rotation.y;
  const bin = place(kit.trashcan, 1.75, -1.5);
  bin.scale.setScalar(0.55);

  // Copper: a halo before the fridge and a warm light inside it.
  const fridgeH = fridgeProto.userData.size.y * 0.78;
  const glow = halo(1.9, fridgeH * 1.3);
  glow.mesh.position.set(fridge.position.x, FLOOR_Y + fridgeH * 0.55, fridge.position.z + 0.42);
  set.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 1.6, 2);
  warm.position.set(fridge.position.x, FLOOR_Y + fridgeH * 0.6, fridge.position.z + 0.6);
  set.add(warm);
  const coral = new THREE.Color(PALETTE.coralHot);

  // The weather: a small clay cloud that crosses above the shop.
  const cloud = new THREE.Group();
  const cloudMat = clayMat(0xf6f0e6, 0.95);
  [
    [0, 0, 0, 0.36],
    [0.34, -0.06, 0.05, 0.27],
    [-0.33, -0.08, 0.02, 0.25],
    [0.1, 0.16, -0.04, 0.26],
    [-0.12, -0.02, 0.18, 0.24],
  ].forEach(([x, y, z, r]) => {
    const puff = shadowed(new THREE.Mesh(new THREE.IcosahedronGeometry(r, 3), cloudMat), true, false);
    puff.position.set(x, y, z);
    puff.scale.y = 0.82;
    cloud.add(puff);
  });
  cloud.scale.setScalar(0.8);
  set.add(cloud);


  // Staff.
  const { walker, setPose } = staff;
  set.add(walker);
  const carried = kit.cardboardBoxClosed.clone(true);
  carried.scale.setScalar(0.82);
  carried.visible = false;
  carried.position.set(0, 0.5, 0.3);
  walker.add(carried);

  const HOME = new THREE.Vector2(0.95, -0.72);
  const SPOT = new THREE.Vector2(fridge.position.x + 0.05, -0.68);
  const faceBack = Math.PI;
  const faceRoom = 0.5;
  const walkTo = Math.atan2(SPOT.x - HOME.x, SPOT.y - HOME.y);
  const walkBack = Math.atan2(HOME.x - SPOT.x, HOME.y - SPOT.y);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // Cloud: grows in at the left, crosses, and melts away to the right.
    const across = t / LOOP;
    cloud.position.set(-2.7 + across * 5.2, 2.55 + Math.sin(t * 0.9) * 0.04, -0.55 + across * 0.3);
    const puff = ramp(t, 0, 1.4) * (1 - ramp(t, 10.6, 12));
    cloud.scale.setScalar(Math.max(0.0001, puff * 0.8));
    cloud.visible = puff > 0.002;

    // Copper: the fridge warms while the order is worked out, then cools.
    const g = ramp(t, 2.2, 3.0) * (1 - ramp(t, 6.2, 7.4));
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    glow.mat.opacity = g * 0.75 * breathe;
    warm.intensity = g * 2.2;
    fridgeMats.forEach((m) => m.emissive.copy(coral).multiplyScalar(g * 0.34));

    // Fridge doors swing open for the box and close behind it.
    const open = ramp(t, 6.3, 6.9) * (1 - ramp(t, 8.1, 8.7));
    doors.forEach((d, i) => (d.rotation.y = d.userData.rest + (i === 0 ? -1 : 1) * open * 1.5));

    // Staff: pick a box off the stack, carry it to the fridge, walk back.
    let pos;
    let heading;
    const w = {};
    if (t < 3.0) {
      pos = HOME;
      heading = lerpAngle(faceRoom, faceBack, ramp(t, 1.6, 2.2));
      w.idle = 1 - ramp(t, 2.4, 2.8);
      w.pick = 1 - w.idle;
    } else if (t < 3.6) {
      pos = HOME;
      heading = lerpAngle(faceBack, walkTo, ramp(t, 3.2, 3.6));
      w.pick = 1 - ramp(t, 3.2, 3.6);
      w.carryIdle = 1 - w.pick;
    } else if (t < 6.2) {
      pos = HOME.clone().lerp(SPOT, (t - 3.6) / 2.6);
      heading = walkTo;
      w.carry = 1;
    } else if (t < 8.6) {
      pos = SPOT;
      heading = lerpAngle(walkTo, faceBack, ramp(t, 6.2, 6.6));
      if (t > 8.2) heading = lerpAngle(faceBack, walkBack, ramp(t, 8.2, 8.6));
      w.carryIdle = 1 - ramp(t, 7.3, 7.7);
      w.reach = ramp(t, 7.3, 7.7) * (1 - ramp(t, 8.1, 8.5));
      w.idle = Math.max(0, 1 - w.carryIdle - w.reach);
    } else if (t < 11.2) {
      pos = SPOT.clone().lerp(HOME, (t - 8.6) / 2.6);
      heading = walkBack;
      w.walk = 1;
    } else {
      pos = HOME;
      heading = lerpAngle(walkBack, faceRoom, ramp(t, 11.2, 11.8));
      w.idle = 1;
    }
    walker.position.set(pos.x, FLOOR_Y, pos.y);
    walker.rotation.y = heading;
    setPose(w, time);

    // The box: on the stack, in the arms, then into the fridge.
    const lifted = t >= 2.9 && t < 11.4;
    topBox.visible = !lifted || t >= 11.4;
    const back = ramp(t, 11.4, 11.9);
    topBox.position.copy(topHome);
    topBox.scale.setScalar(t >= 11.4 ? Math.max(0.0001, back) : 1);
    topBox.rotation.y = topRot;
    carried.visible = t >= 2.9 && t < 7.9;
    const stow = ramp(t, 7.0, 7.8);
    carried.position.set(0, 0.52 + ramp(t, 2.9, 3.4) * 0.08, 0.32 + stow * 0.35);
    carried.scale.setScalar(0.82 * Math.max(0.0001, 1 - stow * 0.6));
  }

  return { update };
}

/**
 * Mounts the F&B scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildKitchen,
    view: {
      target: [-0.2, 0.55, 0.0],
      distance: 13.4,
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
