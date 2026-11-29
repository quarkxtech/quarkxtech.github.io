/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * HVAC plant equipment for the diorama's plant works.
 *
 * The shell-and-tube chiller, the crossflow cooling tower bank and the
 * split-case pump are the same procedural models the chiller sector page
 * (js/scenes/chiller.js) is built from, carried over here so the homepage
 * plant reads as a real chiller plant instead of a power station. They are
 * copied rather than imported because the sector scene module also boots its
 * own renderer; keep the two in step if either is reshaped.
 *
 * Each builder returns a group at the source scripts' size (about a metre to
 * the unit); the zone scales it to the diorama.
 */

import * as THREE from "three";
import { PALETTE } from "./world.js?v=6";
import { clayMat, shadowed } from "./materials.js?v=6";
import { box } from "./primitives.js?v=6";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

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
export function chillerUnit() {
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
export function towerBank(cells = 3, W = 4.8) {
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
export function pumpUnit() {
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
export function runGeometry(points, radius, reverse = false) {
  const cp = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) cp.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const len = cp.getLength();
  const geo = new THREE.TubeGeometry(cp, Math.max(8, Math.round(len * 24)), radius, 12, false);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (reverse ? 1 - uv.getX(i) : uv.getX(i)) * len);
  uv.needsUpdate = true;
  return { geo, len };
}

/**
 * Collapses a built unit's static meshes into one merged mesh per material
 * look, so a chiller costs a handful of draw calls instead of forty.
 *
 * Meshes listed in `keep` (and everything under them) stay live, because
 * they turn every frame. The baked meshes keep their shadows.
 *
 * @param {THREE.Group} group Unit to bake, in its own frame.
 * @param {THREE.Object3D[]} [keep=[]] Children to leave untouched.
 * @returns {THREE.Group} A new group holding the merged meshes and the kept ones.
 */
export function bake(group, keep = []) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const buckets = new Map();
  const keepSet = new Set();
  keep.forEach((k) => k.traverse((n) => keepSet.add(n)));
  group.traverse((n) => {
    if (!n.isMesh || keepSet.has(n)) return;
    const m = n.material;
    const key = `${m.color.getHex()}|${m.roughness}|${m.side}`;
    if (!buckets.has(key)) buckets.set(key, { mat: m, geos: [] });
    const g = (n.geometry.index ? n.geometry.toNonIndexed() : n.geometry.clone());
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld));
    for (const name of Object.keys(g.attributes)) {
      if (!["position", "normal", "uv"].includes(name)) g.deleteAttribute(name);
    }
    if (!g.attributes.uv) {
      g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    buckets.get(key).geos.push(g);
  });
  const out = new THREE.Group();
  buckets.forEach(({ mat, geos }) => {
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (merged) out.add(shadowed(new THREE.Mesh(merged, mat)));
  });
  keep.forEach((k) => {
    k.updateMatrixWorld(true);
    const m = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld);
    k.parent?.remove(k);
    m.decompose(k.position, k.quaternion, k.scale);
    out.add(k);
  });
  return out;
}
