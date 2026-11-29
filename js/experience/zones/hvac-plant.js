/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * The chiller plant inside zone 02, and the zone's one copper moment.
 *
 * A plant pad by the road carries three shell-and-tube chillers and a row of
 * pumps, piped to a crossflow cooling tower bank beside it. Chilled and
 * condenser water move through the pipes as soft slugs, and the tower fans
 * turn. While step 02 ("It checks against what you know") is on screen, a
 * copper ring passes over the equipment one unit at a time, tied to scroll,
 * and each unit's status light turns sage once it has been checked.
 *
 * Generic layout, no brand marks; the equipment comes from ../hvac.js.
 */

import * as THREE from "three";
import { PALETTE } from "../world.js?v=8";
import { clayMat, shadowed } from "../materials.js?v=8";
import { box } from "../primitives.js?v=8";
import { chillerUnit, towerBank, pumpUnit, bake } from "../hvac.js?v=8";
import { glowTexture } from "../signal.js?v=8";

/** World anchor and facing of the plant pad; local +z faces the camera. */
const PIVOT = new THREE.Vector3(37.5, 0, -111);
const FACING = -0.12;

/** Whole plant scale; the layout below is drawn at 1.25x and shrunk to fit by the road. */
const PLANT_S = 0.8;

/** Journey progress over which the copper check crosses the plant. */
const CHECK_FROM = 0.37;
const CHECK_TO = 0.5;

/** Water tones, the chiller page's: muted, clay-leaning. */
const CHW = 0x6f8a96;
const CW = 0x7f9473;
const mix = (a, b, k) => new THREE.Color(a).lerp(new THREE.Color(b), k).getHex();

const SAGE_ON = 0x7f9a66;
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** A tube through a polyline, UVs in world distance, sized for the diorama. */
function tube(points, radius) {
  const cp = new THREE.CurvePath();
  for (let i = 0; i < points.length - 1; i++) cp.add(new THREE.LineCurve3(points[i], points[i + 1]));
  const len = cp.getLength();
  const geo = new THREE.TubeGeometry(cp, Math.max(6, Math.round(len * 3)), radius, 10, false);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len);
  uv.needsUpdate = true;
  return geo;
}

/** Soft slug alpha band, repeated along a pipe. */
function slugTexture(pitch) {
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
  t.repeat.set(1 / pitch, 1);
  return t;
}

/**
 * Builds the plant into a parent group.
 *
 * @param {THREE.Group} parent Zone group to add to.
 * @returns {{vents: Array<[number, number, number]>, update: (t: number, progress: number) => void}}
 *   Steam vent positions in world space, and the per-frame hook.
 */
export function buildHvacPlant(parent) {
  const set = new THREE.Group();
  set.position.copy(PIVOT);
  set.rotation.y = FACING;
  set.scale.setScalar(PLANT_S);
  parent.add(set);

  const FLOOR = 0.25;
  const pad = shadowed(new THREE.Mesh(
    (() => {
      const g = new THREE.BoxGeometry(17, FLOOR, 10.5);
      g.translate(0, FLOOR / 2, 0);
      return g;
    })(),
    clayMat(0xe9dfcf, 0.92)
  ), false, true);
  set.add(pad);

  // Chillers along the front of the pad, each on a housekeeping plinth.
  const CH_S = 3.0;
  const CH_Z = 1.7;
  const CH_X = [-5.2, 0, 5.2];
  const lamps = [];
  const chillerProto = chillerUnit();
  const chillerBaked = bake(chillerProto.group);
  CH_X.forEach((cx) => {
    const plinth = box(3.5, 0.12, 2.5, 0xe2d6c3, 0.04);
    plinth.position.set(cx, FLOOR, CH_Z + 0.05);
    set.add(plinth);
    const unit = chillerBaked.clone();
    unit.scale.setScalar(CH_S);
    unit.position.set(cx, FLOOR + 0.12, CH_Z);
    set.add(unit);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd8ccb8,
      emissive: SAGE_ON,
      emissiveIntensity: 0,
      roughness: 0.5,
    });
    const bead = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), mat);
    bead.position.copy(chillerProto.lamp).multiplyScalar(CH_S).add(unit.position);
    set.add(bead);
    lamps.push({ mat, x: cx });
  });

  // Pumps in a row behind them.
  const P_S = 2.3;
  const P_Z = -3.4;
  const P_X = [-4.2, 0, 4.2];
  const pumpFans = [];
  P_X.forEach((px) => {
    const plinth = box(2.6, 0.1, 1.2, 0xe2d6c3, 0.03);
    plinth.position.set(px, FLOOR, P_Z);
    set.add(plinth);
    const p = pumpUnit();
    const baked = bake(p.group, [p.fan]);
    baked.scale.setScalar(P_S);
    baked.position.set(px, FLOOR + 0.1, P_Z);
    set.add(baked);
    pumpFans.push(p.fan);
  });

  // The cooling tower bank, just off the pad on the camera side.
  const T_S = 1.7;
  const TOWER = new THREE.Vector3(3.0, 0, 12.6);
  const tower = towerBank(4, 6.4);
  const towerBaked = bake(tower.group, tower.fans);
  towerBaked.scale.setScalar(T_S);
  towerBaked.position.copy(TOWER);
  set.add(towerBaked);
  const deckY = (0.28 + 0.5 + 1.7 + 0.07) * T_S;

  // Pipework: bodies tinted toward each loop's hue, slugs on a sleeve.
  const R = 0.17;
  const pitch = 1.6;
  const slug = slugTexture(pitch);
  const flowMat = (hex) =>
    new THREE.MeshBasicMaterial({
      color: mix(hex, 0xffffff, 0.15),
      map: slug,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
  const chwBody = clayMat(mix(CHW, PALETTE.ivory, 0.55), 0.85);
  const cwBody = clayMat(mix(CW, PALETTE.ivory, 0.55), 0.85);
  const chwFlow = flowMat(CHW);
  const cwFlow = flowMat(CW);
  const elbowGeo = new THREE.SphereGeometry(R * 1.04, 10, 8);
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const run = (pts, body, flow) => {
    set.add(shadowed(new THREE.Mesh(tube(pts, R), body)));
    for (let i = 1; i < pts.length - 1; i++) {
      const e = shadowed(new THREE.Mesh(elbowGeo, body));
      e.position.copy(pts[i]);
      set.add(e);
    }
    const sleeve = new THREE.Mesh(tube(pts, R * 1.14), flow);
    sleeve.renderOrder = 2;
    sleeve.userData.noAO = true;
    set.add(sleeve);
  };

  // Chilled water: a header between chillers and pumps, a branch into each
  // evaporator, dropping into the floor at the west end toward the building.
  const Y_CHW = FLOOR + 1.3;
  const Z_CHW = -0.7;
  run([V(-8.2, 0, Z_CHW), V(-8.2, Y_CHW, Z_CHW), V(7.6, Y_CHW, Z_CHW)], chwBody, chwFlow);
  CH_X.forEach((cx) => {
    const nx = cx - 1.9;
    run([V(nx, Y_CHW, Z_CHW), V(nx, Y_CHW, CH_Z + 0.4), V(nx + 0.4, Y_CHW, CH_Z + 0.4)], chwBody, chwFlow);
  });

  // Condenser water: a high header, a riser from each condenser and a drop to
  // each pump, then across a pipe rack to the tower basin.
  const Y_CW = FLOOR + 3.6;
  const Z_CW = -1.7;
  const condTop = FLOOR + 0.12 + 0.57 * CH_S;
  CH_X.forEach((cx) => run([V(cx + 0.9, condTop, CH_Z - 0.72), V(cx + 0.9, Y_CW, CH_Z - 0.72), V(cx + 0.9, Y_CW, Z_CW)], cwBody, cwFlow));
  const pumpTop = FLOOR + 0.1 + 0.76 * P_S;
  P_X.forEach((px) => {
    const dx = px - 0.24 * P_S;
    run([V(dx, Y_CW, Z_CW), V(dx, Y_CW, P_Z), V(dx, pumpTop, P_Z)], cwBody, cwFlow);
  });
  const basinY = (0.28 + 0.5) * T_S;
  const towerNear = TOWER.z - 2.85 * 0.47 * T_S - 0.3;
  run(
    [V(-6.8, Y_CW, Z_CW), V(7.8, Y_CW, Z_CW), V(7.8, Y_CW, towerNear), V(7.8, basinY, towerNear)],
    cwBody,
    cwFlow
  );

  // Pipe stands under the headers and along the rack.
  const standGeo = new THREE.BoxGeometry(0.16, 1, 0.16);
  standGeo.translate(0, 0.5, 0);
  const standMat = clayMat(PALETTE.clayDeep);
  const stand = (x, z, top) => {
    const m = shadowed(new THREE.Mesh(standGeo, standMat));
    m.scale.y = top - R;
    m.position.set(x, 0, z);
    set.add(m);
  };
  [-6.6, -2.6, 2.6, 6.6].forEach((x) => stand(x, Z_CHW, Y_CHW));
  [-6.2, -2.1, 2.1, 6.2].forEach((x) => stand(x, Z_CW, Y_CW));
  [2.4, 6.2].forEach((z) => stand(7.8, z, Y_CW));

  // A control cabinet on the pad's corner with its own steady light.
  const cab = box(1.0, 1.9, 0.6, PALETTE.ivory, 0.06);
  cab.position.set(-7.4, FLOOR, 3.6);
  set.add(cab);
  const cabLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xdfe5d3, emissive: 0x9fb58a, emissiveIntensity: 1.3 })
  );
  cabLamp.position.set(-7.1, FLOOR + 1.6, 3.92);
  set.add(cabLamp);

  // The copper check: a ring with its own soft light on the ground beneath.
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.075, 8, 64), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.renderOrder = 7;
  ring.userData.noAO = true;
  set.add(ring);
  const poolMat = new THREE.MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 40), poolMat);
  pool.rotation.x = -Math.PI / 2;
  pool.renderOrder = 4;
  pool.userData.noAO = true;
  set.add(pool);

  // Stops the ring makes, in order: the tower, then each chiller, then the
  // pumps. Each carries the ring's radius and hover height there.
  const stops = [
    { p: V(TOWER.x, deckY + 1.6, TOWER.z), r: 3.2, lamp: -1 },
    { p: V(CH_X[2], FLOOR + 3.9, CH_Z), r: 2.2, lamp: 2 },
    { p: V(CH_X[1], FLOOR + 3.9, CH_Z), r: 2.2, lamp: 1 },
    { p: V(CH_X[0], FLOOR + 3.9, CH_Z), r: 2.2, lamp: 0 },
    { p: V(0, FLOOR + 3.0, P_Z), r: 2.0, lamp: -1 },
  ];
  const pos = new THREE.Vector3();

  // Steam vents over two of the tower's fan cells, in world space.
  set.updateMatrixWorld(true);
  const vents = [-1.2, 1.2].map((cx) => {
    const v = V(TOWER.x + cx * T_S, deckY + 0.8, TOWER.z);
    set.localToWorld(v);
    return [v.x, v.y, v.z];
  });

  return {
    vents,
    update(t, progress) {
      slug.offset.x = -t * 0.9;
      tower.fans.forEach((f, i) => (f.rotation.y = t * (2.4 + i * 0.3)));
      pumpFans.forEach((f, i) => (f.rotation.x = t * (5 + i)));

      const k = THREE.MathUtils.clamp((progress - CHECK_FROM) / (CHECK_TO - CHECK_FROM), 0, 1);
      const seg = k * (stops.length - 1);
      const i = Math.min(Math.floor(seg), stops.length - 2);
      // Dwell over each unit, glide between them.
      const f = ease(THREE.MathUtils.clamp((seg - i - 0.25) / 0.5, 0, 1));
      const a = stops[i];
      const b = stops[i + 1];
      pos.lerpVectors(a.p, b.p, f);
      const r = THREE.MathUtils.lerp(a.r, b.r, f);
      const vis = Math.min(ease(k / 0.06), ease((1 - k) / 0.06)) * (k > 0 && k < 1 ? 1 : 0);
      ring.position.copy(pos);
      ring.scale.setScalar(r * (1 + Math.sin(t * 2.2) * 0.025));
      ringMat.opacity = 0.95 * vis;
      pool.position.set(pos.x, FLOOR + 0.03, pos.z);
      pool.scale.setScalar(r * 1.5);
      poolMat.opacity = 0.55 * vis;

      // A unit is checked once the ring has dwelt over it.
      lamps.forEach((l, li) => {
        const at = stops.findIndex((s) => s.lamp === li);
        const done = ease(THREE.MathUtils.clamp((seg - at) / 0.3, 0, 1));
        l.mat.emissiveIntensity = done * 1.4;
        l.mat.color.setHex(done > 0.5 ? 0xc9d4bb : 0xd8ccb8);
      });
    },
  };
}
