/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Clinical hero scene: a consult room in clay.
 *
 * A twelve second loop acts out the product. The doctor and the patient sit
 * either side of the desk, the screen warms copper while the note drafts, a
 * sheet slides out onto the desk, the doctor reaches over to sign it, the glow
 * fades and the sheet is filed. Nothing in the scene is text, so the page copy
 * beside it carries the words.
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

/**
 * Builds the consult room into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildRoom({ scene }) {
  const [kit, doctor, patient] = await Promise.all([
    loadFurniture(
      [
        "desk",
        "computerScreen",
        "computerKeyboard",
        "chairDesk",
        "chairCushion",
        "bedSingle",
        "pottedPlant",
        "sideTableDrawers",
        "bookcaseClosedDoors",
      ],
      S
    ),
    loadStaff(1.6, { body: 0xf1e8da, head: 0xe9d9c2 }),
    loadStaff(1.6, { body: 0xb9b28f, head: 0xe9d9c2 }),
  ]);

  const set = new THREE.Group();
  scene.add(set);
  const PLINTH = { w: 4.6, d: 2.45, z: -0.42 };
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
  const LEFT_X = -PLINTH.w / 2 + 0.06;
  const side = wallRun(1.8, 0.72);
  side.rotation.y = Math.PI / 2;
  side.position.set(LEFT_X, FLOOR_Y, BACK_Z + 0.9);
  set.add(side);

  // The desk, with the screen and keyboard facing the doctor's side.
  const DESK = new THREE.Vector3(-0.85, FLOOR_Y, -0.86);
  place(kit.desk, DESK.x, DESK.z, Math.PI);
  const deskTop = FLOOR_Y + kit.desk.userData.size.y;
  const screen = place(kit.computerScreen, DESK.x - 0.12, DESK.z - 0.12, 0, deskTop);
  place(kit.computerKeyboard, DESK.x - 0.12, DESK.z + 0.18, 0, deskTop);
  place(kit.chairDesk, DESK.x - 0.12, DESK.z + 0.78, Math.PI);
  place(kit.chairCushion, DESK.x + 0.95, DESK.z + 0.05, -Math.PI / 2);

  // The examination couch along the back wall, and the room's furniture.
  const couch = place(kit.bedSingle, 1.25, 0, Math.PI / 2);
  couch.scale.set(0.75, 0.8, 0.75);
  couch.position.z = BACK_Z + 0.06 + (kit.bedSingle.userData.size.x * 0.75) / 2;
  const tray = place(kit.sideTableDrawers, -1.95, BACK_Z + 0.06 + kit.sideTableDrawers.userData.size.z / 2);
  tray.scale.setScalar(0.85);
  const trayTop = FLOOR_Y + kit.sideTableDrawers.userData.size.y * 0.85;
  place(kit.bookcaseClosedDoors, 0.05, BACK_Z + 0.06 + kit.bookcaseClosedDoors.userData.size.z / 2);
  place(kit.pottedPlant, 1.95, 0.3);

  // A sand rug under the consult, so the two chairs read as one place.
  const rug = box(2.1, 0.02, 1.25, 0xe2d3bc, 0.01);
  rug.position.set(DESK.x + 0.35, FLOOR_Y, DESK.z + 0.6);
  rug.castShadow = false;
  set.add(rug);

  // The two people: the doctor in the desk chair, the patient beside the desk.
  const seat = (who, x, z, rot) => {
    who.walker.position.set(x, FLOOR_Y + 0.12, z);
    who.walker.rotation.y = rot;
    set.add(who.walker);
  };
  seat(doctor, DESK.x - 0.12, DESK.z + 0.8, Math.PI);
  seat(patient, DESK.x + 0.98, DESK.z + 0.05, -Math.PI / 2);

  // The screen's face: a copper panel that warms while the note drafts, with
  // a few clay lines growing across it.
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
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xfff1e6, transparent: true, opacity: 0, depthWrite: false });
  const lines = [0.82, 0.6, 0.74, 0.45].map((w, i) => {
    const l = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.026), lineMat);
    l.userData = { w: w * sSize.x * 0.66, y: sSize.y * (0.18 - i * 0.1), noAO: true };
    l.position.z = 0.004;
    l.renderOrder = 6;
    face.add(l);
    return l;
  });
  const glow = halo(1.6, 1.1);
  glow.mesh.position.set(face.position.x, face.position.y, face.position.z - 0.04);
  set.add(glow.mesh);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 1.4, 2);
  warm.position.set(face.position.x, face.position.y, face.position.z + 0.3);
  set.add(warm);

  // The note: a thin sheet that slides out beside the screen, is signed, and
  // goes to the tray.
  const sheet = box(0.34, 0.014, 0.46, 0xfbf6ee, 0.006);
  sheet.castShadow = false;
  set.add(sheet);
  const SHEET_FROM = new THREE.Vector3(DESK.x + 0.32, deskTop + 0.1, DESK.z - 0.18);
  const SHEET_AT = new THREE.Vector3(DESK.x + 0.22, deskTop + 0.002, DESK.z + 0.22);
  const SHEET_TRAY = new THREE.Vector3(tray.position.x, trayTop + 0.002, tray.position.z);
  const tmp = new THREE.Vector3();

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    // Copper: the screen warms while the note drafts, and cools once signed.
    const g = ramp(t, 1.4, 2.4) * (1 - ramp(t, 8.2, 9.4));
    const breathe = 0.88 + Math.sin(t * 3.2) * 0.12;
    panelMat.opacity = g * 0.92;
    glow.mat.opacity = g * 0.6 * breathe;
    warm.intensity = g * 1.6;
    lineMat.opacity = g;
    lines.forEach((l, i) => {
      const grow = ramp(t, 2.2 + i * 0.6, 2.9 + i * 0.6);
      const w = Math.max(0.0001, l.userData.w * grow);
      l.scale.x = w;
      l.position.set(-sSize.x * 0.33 + w / 2, l.userData.y, 0.004);
    });

    // Sheet: out beside the screen, onto the desk, signed, then filed.
    const out = ramp(t, 5.0, 6.1);
    const file = ramp(t, 9.6, 10.8);
    if (t < 5.0 || t > 11.4) {
      sheet.visible = false;
    } else {
      sheet.visible = true;
      tmp.copy(SHEET_FROM).lerp(SHEET_AT, out);
      tmp.y += Math.sin(out * Math.PI) * 0.06;
      if (file > 0) {
        tmp.lerp(SHEET_TRAY, file);
        tmp.y += Math.sin(file * Math.PI) * 0.35;
      }
      sheet.position.copy(tmp);
      sheet.rotation.y = 0.12 - out * 0.12 + file * 0.3;
      const pop = ramp(t, 5.0, 5.3) * (1 - ramp(t, 11.0, 11.4));
      sheet.scale.setScalar(Math.max(0.0001, pop));
    }

    // People: seated throughout, the doctor reaches to sign.
    const sign = ramp(t, 6.6, 7.1) * (1 - ramp(t, 8.4, 8.9));
    doctor.setPose({ sitDesk: 1 - sign, sitSign: sign }, time);
    const nod = ramp(t, 7.4, 7.8) * (1 - ramp(t, 8.6, 9.0));
    patient.setPose({ sit: 1, nod }, time);
  }

  return { update };
}

/**
 * Mounts the clinical scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildRoom,
    view: {
      target: [-0.1, 0.45, -0.42],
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
