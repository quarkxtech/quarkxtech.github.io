/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Records hero scene: a small back office in clay.
 *
 * A twelve second loop acts out the product. Three sheets lift one at a time
 * from the in-tray on the clerk's desk, pass in front of the screen as it
 * warms copper, and drop into the top drawer of the filing cabinet, which
 * opens for each one and closes behind it. Nothing in the scene is text, so
 * the page copy beside it carries the words.
 *
 * Built from the Kenney furniture and mini-market kits (CC0) on the shared
 * mini stage, so it shades exactly like the homepage diorama and Retail.
 */

import { createMiniStage } from "./mini-stage.js?v=1";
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
} from "./furniture-kit.js?v=1";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

/** Furniture kit units to set units. */
const S = 1.6;

/** When each sheet leaves the tray, in loop seconds. */
const SHEETS = [0.8, 4.4, 8.0];

/** Seconds one sheet takes from tray to drawer. */
const TRIP = 3.4;

/**
 * Builds the back office into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildOffice({ scene }) {
  const [kit, clerk] = await Promise.all([
    loadFurniture(
      [
        "desk",
        "computerScreen",
        "computerKeyboard",
        "chairDesk",
        "bookcaseOpen",
        "bookcaseClosedWide",
        "books",
        "cardboardBoxClosed",
        "cardboardBoxOpen",
        "plantSmall1",
      ],
      S
    ),
    loadStaff(1.6, { body: 0xb9b28f, head: 0xe9d9c2 }),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.25, z: -0.5 };
  addPlinth(scene, set, { ...PLINTH, top: FLOOR_Y });

  const place = (proto, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = proto.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };

  // Shell: a back wall and a low left return, open to the front and right.
  const BACK_Z = PLINTH.z - PLINTH.d / 2 + 0.1;
  const back = wallRun(PLINTH.w, 1.25);
  back.position.set(0, FLOOR_Y, BACK_Z);
  set.add(back);
  const side = wallRun(1.8, 0.72);
  side.rotation.y = Math.PI / 2;
  side.position.set(-PLINTH.w / 2 + 0.06, FLOOR_Y, BACK_Z + 0.9);
  set.add(side);
  const againstWall = (proto, k = 1) => BACK_Z + 0.06 + (proto.userData.size.z * k) / 2;

  // Shelving along the back wall: archive boxes and binders.
  const shelfA = place(kit.bookcaseClosedWide, -1.6, againstWall(kit.bookcaseClosedWide));
  const shelfB = place(kit.bookcaseOpen, 1.85, againstWall(kit.bookcaseOpen));
  const boxK = 0.62;
  const shelfY = (k) => FLOOR_Y + k * S;
  [0.07, 0.31, 0.55].forEach((y, row) => {
    for (let i = 0; i < 2; i++) {
      if (row === 1 && i === 1) {
        place(kit.books, shelfA.position.x + 0.2, shelfA.position.z + 0.02, 0, shelfY(y)).scale.setScalar(1.3);
        continue;
      }
      const b = place(kit.cardboardBoxClosed, shelfA.position.x - 0.3 + i * 0.4, shelfA.position.z + 0.02, 0, shelfY(y));
      b.scale.setScalar(boxK);
    }
  });
  [0.13, 0.37, 0.61].forEach((y, row) => {
    const b = place(kit.books, shelfB.position.x, shelfB.position.z + 0.02, row * 0.4, shelfY(y));
    b.scale.setScalar(1.25);
  });
  place(kit.cardboardBoxClosed, -1.95, 0.1, 0.2);
  place(kit.cardboardBoxClosed, -1.95, 0.1, -0.1, FLOOR_Y + kit.cardboardBoxClosed.userData.size.y).scale.setScalar(0.9);
  place(kit.cardboardBoxOpen, -1.45, 0.25, 0.5);
  place(kit.plantSmall1, 2.0, 0.2).scale.setScalar(2.0);

  // The clerk's desk: screen, keyboard and the in-tray.
  const DESK = new THREE.Vector3(-0.45, FLOOR_Y, -0.86);
  place(kit.desk, DESK.x, DESK.z, Math.PI);
  const deskTop = FLOOR_Y + kit.desk.userData.size.y;
  const screen = place(kit.computerScreen, DESK.x + 0.05, DESK.z - 0.12, 0, deskTop);
  place(kit.computerKeyboard, DESK.x + 0.05, DESK.z + 0.18, 0, deskTop);
  place(kit.chairDesk, DESK.x + 0.05, DESK.z + 0.78, Math.PI);
  const rug = box(2.0, 0.02, 1.2, 0xe2d3bc, 0.01);
  rug.position.set(DESK.x + 0.1, FLOOR_Y, DESK.z + 0.66);
  rug.castShadow = false;
  set.add(rug);
  clerk.walker.position.set(DESK.x + 0.05, FLOOR_Y + 0.12, DESK.z + 0.8);
  clerk.walker.rotation.y = Math.PI;
  set.add(clerk.walker);

  const paper = (tone = 0xfbf6ee) => {
    const s = box(0.3, 0.012, 0.4, tone, 0.005);
    s.castShadow = false;
    return s;
  };
  const TRAY = new THREE.Vector3(DESK.x - 0.42, deskTop, DESK.z + 0.02);
  const trayBase = box(0.38, 0.03, 0.48, 0xd4c1a4, 0.012);
  trayBase.position.copy(TRAY);
  set.add(trayBase);
  // The waiting pile: its top sheet is the one that lifts next.
  const PILE = 7;
  const pile = [];
  for (let i = 0; i < PILE; i++) {
    const s = paper(i % 2 ? 0xf6efe4 : 0xfbf6ee);
    s.position.set(TRAY.x + ((i * 13) % 5) * 0.004 - 0.008, TRAY.y + 0.03 + i * 0.014, TRAY.z);
    s.rotation.y = ((i * 7) % 5) * 0.012 - 0.024;
    set.add(s);
    pile.push(s);
  }

  // The filing cabinet: a clay carcass with three drawers, the top one opens.
  const CAB = new THREE.Vector3(0.85, FLOOR_Y, 0);
  const cabW = 0.6;
  const cabD = 0.62;
  const cabH = 1.0;
  CAB.z = BACK_Z + 0.06 + cabD / 2;
  const cabinet = box(cabW, cabH, cabD, 0xe6d7c0, 0.03);
  cabinet.position.copy(CAB);
  set.add(cabinet);
  const drawerH = (cabH - 0.08) / 3;
  const drawers = [0, 1, 2].map((i) => {
    const d = new THREE.Group();
    const front = box(cabW - 0.06, drawerH - 0.03, 0.04, 0xeee3d2, 0.012);
    front.position.z = 0.02;
    d.add(front);
    const pull = box(0.16, 0.025, 0.03, 0xcdbda5, 0.01);
    pull.position.set(0, drawerH * 0.62, 0.05);
    d.add(pull);
    d.position.set(CAB.x, CAB.y + 0.04 + i * drawerH + 0.015, CAB.z + cabD / 2);
    set.add(d);
    return d;
  });
  const topDrawer = drawers[2];
  // The open drawer's body, a shallow clay tray that rides out with the front.
  const body = box(cabW - 0.1, drawerH - 0.08, cabD - 0.08, 0xe2d3bc, 0.01);
  body.position.set(0, 0.02, -(cabD - 0.08) / 2);
  topDrawer.add(body);
  const drawerZ = topDrawer.position.z;
  const DROP = new THREE.Vector3(CAB.x, topDrawer.position.y + drawerH + 0.02, CAB.z + cabD / 2 + 0.05);

  // Copper at the screen while each sheet is read.
  const sSize = kit.computerScreen.userData.size;
  const face = new THREE.Group();
  face.position.set(screen.position.x, deskTop + sSize.y * 0.6, screen.position.z + sSize.z * 0.08);
  set.add(face);
  const panelMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(sSize.x * 0.82, sSize.y * 0.6), panelMat);
  panel.userData.noAO = true;
  panel.renderOrder = 5;
  face.add(panel);
  const glow = halo(1.6, 1.1);
  glow.mesh.position.set(face.position.x, face.position.y, face.position.z + 0.02);
  set.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 1.4, 2);
  warm.position.set(face.position.x, face.position.y, face.position.z + 0.35);
  set.add(warm);
  const READ = new THREE.Vector3(face.position.x, face.position.y + 0.02, face.position.z + 0.34);

  // The travelling sheets, one per slot in the loop.
  const movers = SHEETS.map(() => {
    const s = paper();
    s.material = s.material.clone();
    set.add(s);
    return s;
  });
  const coral = new THREE.Color(PALETTE.coral);
  const ivory = new THREE.Color(0xfbf6ee);
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();

  /** Arc from p to q, lifted by `h` at the middle. */
  const arc = (out, p, q, k, h) => out.copy(p).lerp(q, k).setY(p.y + (q.y - p.y) * k + Math.sin(k * Math.PI) * h);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    let read = 0;
    let open = 0;
    movers.forEach((s, i) => {
      const u = t - SHEETS[i];
      if (u < 0 || u > TRIP) {
        s.visible = false;
        return;
      }
      s.visible = true;
      const top = pile[PILE - 1].position;
      // 0 to 0.6: lift off the pile. 0.6 to 1.3: to the screen.
      // 1.3 to 2.0: held at the screen. 2.0 to 3.0: to the drawer and down.
      const up = ramp(u, 0, 0.6);
      const go = ramp(u, 0.6, 1.3);
      const away = ramp(u, 2.0, 2.9);
      const sink = ramp(u, 2.9, 3.3);
      a.copy(top).setY(top.y + up * 0.22);
      if (go > 0) arc(a, b.copy(top).setY(top.y + 0.22), READ, go, 0.08);
      if (away > 0) arc(a, READ, DROP, away, 0.3);
      if (sink > 0) a.y = DROP.y - sink * 0.16;
      s.position.copy(a);
      // Upright to face the screen while read, flat again to file.
      const tilt = go * (1 - away);
      s.rotation.set(-tilt * 1.15, tilt * 0.08, 0);
      const r = ramp(u, 1.1, 1.5) * (1 - ramp(u, 2.0, 2.4));
      read = Math.max(read, r);
      s.material.color.copy(ivory).lerp(coral, r * 0.35);
      s.scale.setScalar(Math.max(0.0001, 1 - ramp(u, 3.2, 3.4)));
    });
    // The drawer opens as each sheet leaves the screen and shuts on it.
    SHEETS.forEach((s0) => {
      const u = t - s0;
      if (u > 0 && u < 4.2) open = Math.max(open, ramp(u, 1.7, 2.3) * (1 - ramp(u, 3.35, 4.0)));
    });

    const g = read;
    const breathe = 0.88 + Math.sin(t * 3.2) * 0.12;
    panelMat.opacity = g * 0.9;
    glow.mat.opacity = g * 0.6 * breathe;
    warm.intensity = g * 1.6;

    topDrawer.position.z = drawerZ + open * 0.38;

    clerk.setPose({ sitDesk: 1 }, time);
  }

  return { update };
}

/**
 * Mounts the records scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildOffice,
    view: {
      target: [-0.1, 0.45, -0.5],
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
