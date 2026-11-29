/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Chiller plant hero scene: a small plant room in clay.
 *
 * A twelve second loop acts out the product. Three chillers, a bank of
 * cooling tower cells and a row of pumps run, with chilled and condenser
 * water moving through the pipes. A new setpoint travels along the chilled
 * water header as a copper glow, one chiller steps down, the plant runs on
 * two and settles, and near the end of the loop the third returns. A control
 * cabinet keeps its steady light all the way through, since the building's
 * own system stays in charge. Nothing in the scene is text.
 *
 * The equipment is procedural, a reduced detail port of QuarkX's own
 * modelling scripts, with a generic layout invented for this page.
 */

import {
  THREE,
  PALETTE,
  clayMat,
  shadowed,
  box,
  createMiniStage,
} from "./mini-stage.js?v=1";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t, a, b) => ease((t - a) / (b - a));

/** Water tones: muted, clay-leaning versions of the plant's two loops. */
const CHW = 0x6f8a96;
const CW = 0x7f9473;
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

/** Flow slugs: world units between slugs, and slugs a loop (whole, so it closes). */
const PITCH = 0.6;
const FLOW_SPEED = (PITCH * 6) / LOOP;

/*
 * Modelling helpers in the source scripts' frame. Blender is z-up, so a point
 * (x, y, z) lands at three's (x, z, -y), a box's scale is its half extents,
 * and a cylinder along z stands along three's y.
 */

/** A cylinder along a Blender axis, added to a group. */
function bcyl(g, r, depth, [x, y, z], color, axis = "z", seg = 20, r2 = r) {
  const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(r2, r, depth, seg), clayMat(color)));
  if (axis === "x") m.rotation.z = -Math.PI / 2;
  else if (axis === "y") m.rotation.x = -Math.PI / 2;
  m.position.set(x, z, -y);
  g.add(m);
  return m;
}

/** A rounded box from Blender half extents, centred on a Blender point. */
function bbox(g, [sx, sy, sz], [x, y, z], color, r = 0.012) {
  const m = box(sx * 2, sz * 2, sy * 2, color, r);
  m.position.set(x, z - sz, -y);
  g.add(m);
  return m;
}

/** A sphere, optionally squashed along Blender axes. */
function bsph(g, r, [x, y, z], color, [kx, ky, kz] = [1, 1, 1]) {
  const m = shadowed(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), clayMat(color)));
  m.position.set(x, z, -y);
  m.scale.set(kx, kz, ky);
  g.add(m);
  return m;
}

/**
 * One shell-and-tube chiller: evaporator and condenser barrels with dished
 * waterbox heads on base rails, the angled compressor trunk with its suction
 * elbow, and a control panel on the front. Front faces three's +z.
 *
 * @returns {{group: THREE.Group, lamp: THREE.Vector3}} The unit and where its
 *   status light sits, in the unit's frame.
 */
function chillerUnit() {
  const g = new THREE.Group();
  const shell = PALETTE.ivory;
  const head = 0xe4d3bb;
  const dark = 0xcbb89c;
  const r = 0.27;
  const rc = 0.215;
  const ey = -0.13;
  const cy = 0.24;
  const ez = 0.14 + r;
  const cz = 0.14 + rc;

  // Base rails and cross members.
  for (const yy of [ey, cy]) bbox(g, [0.525, 0.155, 0.045], [0, yy, 0.06], PALETTE.clayDeep, 0.02);

  for (const [yy, zz, rr] of [[ey, ez, r], [cy, cz, rc]]) {
    bcyl(g, rr, 0.86, [0, yy, zz], shell, "x", 28);
    for (const s of [-1, 1]) {
      bcyl(g, rr * 1.05, 0.075, [s * 0.45, yy, zz], head, "x", 28);
      bsph(g, rr * 0.97, [s * 0.49, yy, zz], dark, [0.38, 1, 1]);
    }
    for (const sx of [-0.3, 0.3]) {
      const h = (zz - rr * 0.25) / 2;
      bbox(g, [0.075, rr > 0.25 ? 0.16 : 0.13, h], [sx, yy, h + 0.02], PALETTE.clayDeep, 0.01);
    }
  }

  // Suction elbow and the angled, ribbed compressor trunk ending in a dome.
  bcyl(g, 0.125, 0.24, [-0.3, ey, ez + r + 0.09], shell);
  bsph(g, 0.132, [-0.3, ey, ez + r + 0.22], shell);
  const tz = ez + r + 0.24;
  const trunk = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.112, 0.15, 0.54, 24), clayMat(shell)));
  trunk.rotation.z = -(Math.PI / 2 + 0.36);
  trunk.position.set(-0.045, tz + 0.095, -ey);
  g.add(trunk);
  for (const t of [-0.2, -0.04, 0.12]) {
    const rib = shadowed(
      new THREE.Mesh(new THREE.TorusGeometry(0.152 - (t + 0.2) * 0.09, 0.014, 8, 28), clayMat(head))
    );
    rib.quaternion.setFromUnitVectors(
      new THREE.Vector3(0, 0, 1),
      new THREE.Vector3(Math.cos(0.36), -Math.sin(0.36), 0)
    );
    rib.position.set(-0.045 + t * Math.cos(0.36), tz + 0.095 - t * Math.sin(0.36), -ey);
    g.add(rib);
  }
  bsph(g, 0.12, [0.19, ey, tz], shell, [1.2, 1, 1]);

  // Discharge line over to the condenser, as one bent run.
  bcyl(g, 0.05, 0.3, [-0.14, (ey + cy) / 2 + 0.03, tz - 0.12], head, "y", 14);
  bcyl(g, 0.05, tz - 0.12 - (cz + rc), [-0.14, cy, (tz - 0.12 + cz + rc) / 2], head, "z", 14);

  // Starter cabinet on the evaporator and the control panel on its face.
  bbox(g, [0.075, 0.055, 0.125], [0.33, ey - 0.05, tz + 0.02], head, 0.015);
  bbox(g, [0.095, 0.018, 0.13], [0.1, ey - r - 0.02, ez + 0.04], head, 0.01);
  bbox(g, [0.06, 0.006, 0.045], [0.1, ey - r - 0.04, ez + 0.075], 0xb9ab95, 0.004);

  // Water nozzles on the far waterbox, where the pipes meet the unit.
  for (const nz of [ez - 0.06, ez + 0.1]) bcyl(g, 0.062, 0.1, [-0.53, ey, nz], head, "x", 16);

  return { group: g, lamp: new THREE.Vector3(0.33, tz + 0.18, -(ey - 0.05)) };
}

/**
 * A crossflow cooling tower bank: piers, a stepped basin skirt, the louvered
 * casing with cell seams, the fan deck and a raised cowl per cell with a fan
 * inside, and a handrail. Built at the source's size; scale the group.
 *
 * @returns {{group: THREE.Group, fans: THREE.Group[]}}
 */
function towerBank(cells = 3, W = 4.8) {
  const g = new THREE.Group();
  const fans = [];
  const D = 2.85;
  const PIER_H = 0.28;
  const SKIRT_H = 0.5;
  const LOUV_H = 1.7;
  const DECK_T = 0.07;
  const deckZ = PIER_H + SKIRT_H + LOUV_H + DECK_T;
  const casing = 0xefe6d8;
  const slat = 0xd9ccb7;
  const deck = PALETTE.ivory;

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      bbox(g, [0.26, 0.26, PIER_H / 2], [sx * (W / 2 - 0.32), sz * (D / 2 - 0.36), PIER_H / 2], PALETTE.clayDeep, 0.03);
    }
  }
  [[0.16, 0.18], [0.09, 0.16], [0.03, 0.16]].forEach(([grow, h], i) => {
    bbox(g, [(W + grow * 2) / 2, (D + grow * 2) / 2, h / 2], [0, 0, PIER_H + SKIRT_H - (i + 0.5) * h], i === 0 ? 0xddcdb4 : 0xe4d6c0, 0.03);
  });
  bbox(g, [W / 2, D * 0.47, LOUV_H / 2], [0, 0, PIER_H + SKIRT_H + LOUV_H / 2], casing, 0.03);
  // Louvre lines, a reduced count of the source's slats.
  const NSLATS = 9;
  for (let i = 0; i < NSLATS; i++) {
    const z = PIER_H + SKIRT_H + (LOUV_H * (i + 0.5)) / NSLATS;
    for (const sy of [-1, 1]) {
      bbox(g, [W / 2 - 0.04, 0.02, 0.035], [0, sy * (D * 0.47 + 0.01), z], slat, 0.008);
    }
  }
  for (let c = 1; c < cells; c++) {
    const x = -W / 2 + (W / cells) * c;
    for (const sy of [-1, 1]) {
      bbox(g, [0.03, 0.03, LOUV_H / 2], [x, sy * (D * 0.47 + 0.02), PIER_H + SKIRT_H + LOUV_H / 2], slat, 0.01);
    }
  }
  bbox(g, [W / 2 + 0.03, D * 0.47 + 0.03, DECK_T / 2 + 0.035], [0, 0, deckZ], deck, 0.03);

  for (let i = 0; i < cells; i++) {
    const cx = -W / 2 + (W / cells) * (i + 0.5);
    const cr = Math.min((W / cells) * 0.36, D * 0.3);
    // Venturi cowl, open at the top, with a darker bore and a lip.
    const cowl = shadowed(
      new THREE.Mesh(
        new THREE.CylinderGeometry(cr * 0.98, cr * 1.14, 0.34, 32, 1, true),
        new THREE.MeshStandardMaterial({ color: deck, roughness: 0.96, side: THREE.DoubleSide })
      )
    );
    cowl.position.set(cx, deckZ + 0.07 + 0.17, 0);
    g.add(cowl);
    const bore = new THREE.Mesh(new THREE.CircleGeometry(cr * 0.98, 32), clayMat(0xbfae94));
    bore.rotation.x = -Math.PI / 2;
    bore.position.set(cx, deckZ + 0.12, 0);
    bore.receiveShadow = true;
    g.add(bore);
    const lip = shadowed(new THREE.Mesh(new THREE.TorusGeometry(cr, 0.03, 8, 40), clayMat(deck)));
    lip.rotation.x = Math.PI / 2;
    lip.position.set(cx, deckZ + 0.07 + 0.345, 0);
    g.add(lip);
    // The fan: three blades and a hub, turned about the vertical.
    const fan = new THREE.Group();
    const rad = cr * 0.82;
    const bladeMat = clayMat(PALETTE.clay);
    for (let b = 0; b < 3; b++) {
      const blade = shadowed(new THREE.Mesh(new THREE.BoxGeometry(rad * 2, 0.04, rad * 0.32), bladeMat));
      blade.rotation.y = (b * Math.PI * 2) / 3;
      fan.add(blade);
    }
    const hub = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.18, rad * 0.18, 0.1, 14), clayMat(PALETTE.clayDeep)));
    fan.add(hub);
    fan.position.set(cx, deckZ + 0.3, 0);
    g.add(fan);
    fans.push(fan);
  }

  // Handrail: corner and mid posts with a top rail all round.
  const railMat = clayMat(0xd9c7ab);
  const railY = deckZ + 0.12 + 0.5;
  const rail = (len, x, z, along) => {
    const m = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, len, 8), railMat));
    if (along === "x") m.rotation.z = Math.PI / 2;
    else m.rotation.x = Math.PI / 2;
    m.position.set(x, railY, z);
    g.add(m);
  };
  const ry = D * 0.455;
  rail(W, 0, ry, "x");
  rail(W, 0, -ry, "x");
  rail(D * 0.91, -W / 2, 0, "z");
  rail(D * 0.91, W / 2, 0, "z");
  const nx = 4;
  for (let i = 0; i <= nx; i++) {
    for (const sy of [-1, 1]) {
      const post = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), railMat));
      post.position.set(-W / 2 + (W / nx) * i, deckZ + 0.12 + 0.25, sy * ry);
      g.add(post);
    }
  }
  return { group: g, fans };
}

/**
 * A horizontal split-case pump on a baseplate: the casing with its split
 * flange, a suction flange to the front, a top discharge, the coupling guard
 * and a finned motor with a turning fan at its end.
 *
 * @returns {{group: THREE.Group, fan: THREE.Group}}
 */
function pumpUnit() {
  const g = new THREE.Group();
  const body = 0xd9c7ab;
  const light = 0xe4d3bb;
  const rc = 0.2;
  const axz = 0.16 + rc;
  bbox(g, [0.5, 0.21, 0.02], [0, 0.02, 0.02], PALETTE.clayDeep, 0.01);
  bcyl(g, rc, 0.24, [-0.24, 0, axz], body, "x", 24);
  bsph(g, rc * 0.99, [-0.24, 0, axz], body, [0.75, 1, 1]);
  bbox(g, [0.2, 0.16, 0.016], [-0.24, 0, axz + 0.016], light, 0.005);
  for (const sx of [-0.4, -0.08]) {
    bcyl(g, 0.055, 0.09, [sx, 0, axz], light, "x", 14);
    bbox(g, [0.035, 0.05, (axz - 0.04) / 2], [sx, 0, (axz - 0.04) / 2 + 0.04], body, 0.008);
  }
  bcyl(g, 0.125, 0.14, [-0.24, -rc * 0.9, axz - 0.02], body, "y", 20);
  bcyl(g, 0.155, 0.028, [-0.24, -rc * 1.25, axz - 0.02], light, "y", 24);
  bcyl(g, 0.085, 0.22, [-0.24, 0.02, axz + rc + 0.06], body, "z", 18);
  bcyl(g, 0.115, 0.024, [-0.24, 0.02, axz + rc + 0.18], light, "z", 20);
  bcyl(g, 0.075, 0.14, [0.02, 0, axz], light, "x", 16);
  const rm = 0.135;
  bcyl(g, rm, 0.42, [0.28, 0, axz], PALETTE.ivory, "x", 24);
  for (let i = 0; i < 4; i++) bcyl(g, rm * 1.06, 0.02, [0.12 + i * 0.1, 0, axz], light, "x", 24);
  bbox(g, [0.055, 0.055, 0.035], [0.24, 0, axz + rm + 0.035], light, 0.01);
  bcyl(g, rm * 1.02, 0.06, [0.51, 0, axz], light, "x", 24, rm * 0.92);
  for (const sx of [0.16, 0.42]) {
    bbox(g, [0.03, 0.1, (axz - rm * 0.75) / 2], [sx, 0, (axz - rm * 0.75) / 2 + 0.04], body, 0.008);
  }
  // A five-bladed fan just proud of the cowl, turning about the shaft.
  const fan = new THREE.Group();
  const rad = 0.1;
  for (let b = 0; b < 5; b++) {
    const blade = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.02, rad * 2, rad * 0.32), clayMat(PALETTE.clayDeep)));
    blade.rotation.x = (b * Math.PI * 2) / 5;
    fan.add(blade);
  }
  fan.position.set(0.555, axz, 0);
  g.add(fan);
  return { group: g, fan };
}

/** A tube through a polyline whose UVs run in world distance along it. */
function runGeometry(points, radius, reverse = false) {
  const cp = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) cp.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const len = cp.getLength();
  const geo = new THREE.TubeGeometry(cp, Math.max(8, Math.round(len * 24)), radius, 12, false);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (reverse ? 1 - uv.getX(i) : uv.getX(i)) * len);
  uv.needsUpdate = true;
  return { geo, len };
}

/** Soft slug alpha: a bright band then a gap, no hard edges. */
function slugTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 4;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0.0, "rgba(255,255,255,0)");
  grad.addColorStop(0.3, "rgba(255,255,255,1)");
  grad.addColorStop(0.5, "rgba(255,255,255,1)");
  grad.addColorStop(0.7, "rgba(255,255,255,0)");
  grad.addColorStop(1.0, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.repeat.set(1 / PITCH, 1);
  return t;
}

/** One soft band with clear ends, for the copper setpoint travelling once. */
function bandTexture(width) {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 4;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 128, 0);
  grad.addColorStop(0.0, "rgba(255,255,255,0)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.55)");
  grad.addColorStop(0.88, "rgba(255,255,255,1)");
  grad.addColorStop(1.0, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 4);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.repeat.set(1 / width, 1);
  return t;
}

/**
 * Builds the plant into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {{update: (t: number) => void}}
 */
function buildPlant({ scene }) {
  const set = new THREE.Group();
  scene.add(set);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: 0x5a3e26, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const slab = box(5.2, FLOOR_Y, 3.3, 0xefe5d5, 0.06);
  slab.position.z = -0.25;
  set.add(slab);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(6.6, 4.6),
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

  // Housekeeping pads under the chillers, a shade off the floor.
  const CHILLER_S = 0.74;
  const CHILLER_Z = 0.62;
  const CHILLER_X = [-1.5, -0.15, 1.2];
  const lamps = [];
  CHILLER_X.forEach((cx) => {
    at(box(1.02, 0.03, 0.72, 0xe6dccb, 0.02), cx, CHILLER_Z + 0.02);
    const { group, lamp } = chillerUnit();
    group.scale.setScalar(CHILLER_S);
    at(group, cx, CHILLER_Z, FLOOR_Y + 0.03);
    // The status light on the starter cabinet.
    const mat = new THREE.MeshStandardMaterial({
      color: 0xc9d4bb,
      emissive: 0x7f9a66,
      emissiveIntensity: 1.3,
      roughness: 0.5,
    });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), mat);
    bead.position.copy(lamp);
    group.add(bead);
    lamps.push({ mat, world: lamp.clone().multiplyScalar(CHILLER_S).add(new THREE.Vector3(cx, FLOOR_Y + 0.03, CHILLER_Z)) });
  });

  // The tower bank at the back left, at about four tenths of the source's size.
  const TOWER_S = 0.4;
  const tower = towerBank(3, 4.8);
  tower.group.scale.setScalar(TOWER_S);
  const TOWER_X = -1.1;
  const TOWER_Z = -1.15;
  at(tower.group, TOWER_X, TOWER_Z);

  // Three pumps in a row at the back right.
  const PUMP_S = 0.55;
  const PUMP_X = [0.55, 1.25, 1.95];
  const PUMP_Z = -1.25;
  const pumpFans = PUMP_X.map((px) => {
    at(box(0.62, 0.03, 0.3, 0xe6dccb, 0.02), px, PUMP_Z);
    const p = pumpUnit();
    p.group.scale.setScalar(PUMP_S);
    at(p.group, px, PUMP_Z, FLOOR_Y + 0.03);
    return p.fan;
  });

  // The control cabinet, front right, with its steady light.
  const cab = box(0.36, 0.62, 0.22, PALETTE.ivory, 0.03);
  at(cab, 2.2, 0.55);
  cab.rotation.y = -0.5;
  const cabPanel = box(0.24, 0.16, 0.01, 0xd6ccbc, 0.004);
  cabPanel.position.set(0, 0.36, 0.112);
  cab.add(cabPanel);
  const cabLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 12, 10),
    new THREE.MeshStandardMaterial({ color: 0xdfe5d3, emissive: 0x9fb58a, emissiveIntensity: 1.4 })
  );
  cabLamp.position.set(0.1, 0.52, 0.12);
  cab.add(cabLamp);

  // Pipework. Bodies are clay tinted toward each loop's hue; the moving water
  // rides a slightly larger sleeve over them.
  const chwBody = clayMat(mix(CHW, PALETTE.ivory, 0.55), 0.85);
  const cwBody = clayMat(mix(CW, PALETTE.ivory, 0.55), 0.85);
  const slug = slugTexture();
  const flowMat = (hex) =>
    new THREE.MeshBasicMaterial({
      color: mix(hex, 0xffffff, 0.12),
      map: slug,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
  const chwFlow = flowMat(CHW);
  const cwFlow = flowMat(CW);
  const R = 0.045;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const run = (pts, body, flow, { reverse = false } = {}) => {
    const { geo } = runGeometry(pts, R, reverse);
    set.add(shadowed(new THREE.Mesh(geo, body)));
    for (let i = 1; i < pts.length - 1; i++) {
      const elbow = shadowed(new THREE.Mesh(new THREE.SphereGeometry(R * 1.02, 12, 10), body));
      elbow.position.copy(pts[i]);
      set.add(elbow);
    }
    const sleeve = new THREE.Mesh(runGeometry(pts, R * 1.12, reverse).geo, flow);
    sleeve.renderOrder = 2;
    sleeve.userData.noAO = true;
    set.add(sleeve);
    return sleeve;
  };

  // Chilled water: a header behind the chillers, a branch into each
  // evaporator, and drops into the floor at both ends toward the building.
  const Y_CHW = FLOOR_Y + 0.34;
  const Z_CHW = -0.02;
  const HEAD_E = 2.35;
  const HEAD_W = -2.35;
  const chwHeader = [V(HEAD_E, FLOOR_Y, Z_CHW), V(HEAD_E, Y_CHW, Z_CHW), V(HEAD_W, Y_CHW, Z_CHW), V(HEAD_W, FLOOR_Y, Z_CHW)];
  run(chwHeader, chwBody, chwFlow);
  const nozzleX = -0.6 * CHILLER_S;
  const evapZ = CHILLER_Z + 0.13 * CHILLER_S;
  const chwBranches = CHILLER_X.map((cx) =>
    run([V(cx + nozzleX - 0.08, Y_CHW, Z_CHW), V(cx + nozzleX - 0.08, Y_CHW, evapZ), V(cx + nozzleX + 0.02, Y_CHW, evapZ)], chwBody, flowMat(CHW))
  );

  // Condenser water: a high header further back, a drop into each condenser,
  // a leg to the tower basin and a leg down to each pump.
  const Y_CW = FLOOR_Y + 0.95;
  const Z_CW = -0.32;
  run([V(-0.05, Y_CW, Z_CW), V(2.2, Y_CW, Z_CW)], cwBody, cwFlow, { reverse: true });
  const condZ = CHILLER_Z - 0.24 * CHILLER_S;
  const condTop = FLOOR_Y + 0.03 + (0.355 + 0.215) * CHILLER_S;
  const cwBranches = CHILLER_X.map((cx) =>
    run([V(cx + 0.3, condTop - 0.02, condZ), V(cx + 0.3, Y_CW, condZ), V(cx + 0.3, Y_CW, Z_CW)], cwBody, flowMat(CW))
  );
  // To the tower: along the header line, then back into the basin skirt.
  const basinY = FLOOR_Y + (0.28 + 0.3) * TOWER_S;
  run(
    [V(-0.05, Y_CW, Z_CW), V(-1.4, Y_CW, Z_CW), V(-1.4, Y_CW, TOWER_Z + 0.5), V(-1.4, basinY, TOWER_Z + 0.5)],
    cwBody,
    cwFlow
  );
  const pumpTop = FLOOR_Y + 0.03 + (0.36 + 0.2 + 0.2) * PUMP_S;
  PUMP_X.forEach((px) => {
    const dx = px - 0.24 * PUMP_S;
    run([V(dx, Y_CW, Z_CW), V(dx, Y_CW, PUMP_Z - 0.01), V(dx, pumpTop, PUMP_Z - 0.01)], cwBody, cwFlow, { reverse: true });
  });

  // Pipe stands under the headers.
  for (const x of [-1.9, -0.82, 0.52, 1.85]) {
    at(box(0.05, Y_CHW - FLOOR_Y - R, 0.05, PALETTE.clayDeep, 0.01), x, Z_CHW);
  }
  for (const x of [-0.75, 0.85, 2.15]) {
    at(box(0.05, Y_CW - FLOOR_Y - R, 0.05, PALETTE.clayDeep, 0.01), x, Z_CW);
  }

  // The copper setpoint: a band that travels the chilled water header once,
  // from the building end past the third chiller.
  const BAND = 0.9;
  const bandTex = bandTexture(BAND);
  const copperMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    map: bandTex,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const copperPath = runGeometry(chwHeader, R * 1.32);
  const copper = new THREE.Mesh(copperPath.geo, copperMat);
  copper.renderOrder = 3;
  copper.userData.noAO = true;
  set.add(copper);
  // The third chiller's branch warms as the setpoint lands.
  const branchGlowMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const c3 = CHILLER_X[2];
  const branchGlow = new THREE.Mesh(
    runGeometry([V(c3 + nozzleX - 0.08, Y_CHW, Z_CHW), V(c3 + nozzleX - 0.08, Y_CHW, evapZ), V(c3 + nozzleX + 0.02, Y_CHW, evapZ)], R * 1.3).geo,
    branchGlowMat
  );
  branchGlow.renderOrder = 3;
  branchGlow.userData.noAO = true;
  set.add(branchGlow);
  const haloMat = new THREE.SpriteMaterial({ map: radialTexture(), transparent: true, opacity: 0, depthWrite: false });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(0.55, 0.55, 1);
  halo.position.copy(lamps[2].world);
  halo.renderOrder = 4;
  halo.userData.noAO = true;
  set.add(halo);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.9, 2);
  warm.position.copy(lamps[2].world).add(V(0, 0.1, 0.25));
  set.add(warm);

  // Where along the header the band's head reaches the third chiller's branch.
  const reachC3 = HEAD_E - (c3 + nozzleX - 0.08) + (Y_CHW - FLOOR_Y);

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    slug.offset.x = -t * FLOW_SPEED;
    tower.fans.forEach((f, i) => (f.rotation.y = (t / LOOP) * Math.PI * 2 * (10 + i)));
    pumpFans.forEach((f, i) => (f.rotation.x = (t / LOOP) * Math.PI * 2 * (14 + i)));

    // The setpoint travels the header from 2.4 s and is gone by 5 s.
    const head = ((t - 2.4) / 2.4) * copperPath.len;
    bandTex.offset.x = -(head - BAND) / BAND;
    copperMat.opacity = t > 2.4 && t < 5.2 ? 1 - ramp(t, 4.6, 5.2) : 0;

    // The third chiller steps down when the setpoint reaches it, and returns
    // quietly before the loop closes.
    const landAt = 2.4 + (reachC3 / copperPath.len) * 2.4;
    const down = ramp(t, landAt + 0.1, landAt + 0.9) * (1 - ramp(t, 10.0, 10.9));
    lamps[2].mat.emissiveIntensity = 1.3 - down * 1.25;
    const flowOn = 1 - ramp(t, landAt + 0.4, landAt + 1.4) * (1 - ramp(t, 10.2, 11.0));
    chwBranches[2].material.opacity = 0.9 * flowOn;
    cwBranches[2].material.opacity = 0.9 * flowOn;

    const glow = ramp(t, landAt - 0.2, landAt + 0.4) * (1 - ramp(t, landAt + 2.4, landAt + 3.8));
    branchGlowMat.opacity = glow * 0.75;
    haloMat.opacity = glow * 0.75;
    warm.intensity = glow * 0.6;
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
 * Mounts the chiller plant scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildPlant,
    view: {
      target: [-0.1, 0.35, -0.3],
      distance: 12.2,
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
