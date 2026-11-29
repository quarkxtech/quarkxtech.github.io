/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Zone 03: the eval grid.
 *
 * Responsibilities:
 *   - a field of tiles laid on a regular grid, thinned near the road
 *   - the wake animation that lifts tiles as the signal passes over them
 *   - step 03's copper moment: passed tiles resolve to sage checks, and one
 *     exception lifts in copper beside a person, waiting for approval
 */

import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { PALETTE } from "../world.js?v=8";
import { clayMat } from "../materials.js?v=8";
import { buildFigures } from "../scenery.js?v=8";
import { glowTexture } from "../signal.js?v=8";

/** Pale sage a tile settles to once the signal has passed it: within limits. */
const SAGE_TILE = 0xe3e2c4;
/** Deeper sage of the check mark that rises on a resolved tile. */
const SAGE_MARK = 0x95a070;
/** Progress at which the exception has been approved and settles. */
const APPROVED_AT = 0.81;

/**
 * Builds the eval grid and adds it to the scene.
 *
 * Each tile stores its own position along the path so the wake can be evaluated
 * per tile against the signal head without another nearest-point search.
 *
 * @param {THREE.Scene} scene Scene to populate.
 * @param {THREE.Curve<THREE.Vector3>} curve Ground path, used to keep the road clear.
 * @param {() => number} rng Deterministic random source.
 * @returns {{update: (elapsed: number, head: number) => void}} Per-frame updater,
 *   where `head` is the signal head as a fraction of the path.
 */
export function buildEvalGrid(scene, curve, rng) {
  const tileGeo = new RoundedBoxGeometry(4.0, 0.5, 4.0, 2, 0.16);
  tileGeo.translate(0, 0.25, 0);
  const fine = curve.getSpacedPoints(1200);
  const nearestU = (x, z) => {
    let best = 0;
    let bd = 1e9;
    fine.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = i / (fine.length - 1);
      }
    });
    return { u: best, d: Math.sqrt(bd) };
  };

  const tiles = [];
  const spacing = 5.4;
  for (let cx = 0; cx < 10; cx++) {
    for (let cz = 0; cz < 9; cz++) {
      const x = -48 + cx * spacing + (rng() - 0.5) * 0.2;
      const z = -198 + cz * spacing + (rng() - 0.5) * 0.2;
      const { u, d } = nearestU(x, z);
      if (d < 3.2) continue; // leave the road clear
      if (d > 34 || rng() < 0.16) continue;
      tiles.push({
        x,
        z,
        u,
        d,
        coral: rng() < 0.06,
        stack: rng() < 0.05 ? 1 + Math.floor(rng() * 2) : 0,
      });
    }
  }

  // The one exception: the tile nearest a point just right of the road, in
  // frame while step 03 is on screen. Random coral tiles are gone; copper now
  // means exactly one thing here.
  let exIdx = 0;
  let exBest = 1e9;
  tiles.forEach((tile, i) => {
    tile.coral = false;
    const dd = (tile.x + 13.5) ** 2 + (tile.z + 178) ** 2;
    if (tile.d < 9 && dd < exBest) {
      exBest = dd;
      exIdx = i;
    }
  });
  const ex = tiles[exIdx];

  const mesh = new THREE.InstancedMesh(tileGeo, clayMat(PALETTE.white, 0.9), tiles.length);
  mesh.castShadow = mesh.receiveShadow = true;
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  tiles.forEach((tile, i) => {
    m.makeTranslation(tile.x, 0, tile.z);
    mesh.setMatrixAt(i, m);
    tile.base = new THREE.Color(rng() < 0.7 ? PALETTE.ivory : PALETTE.clay);
    mesh.setColorAt(i, tile.base);
  });
  scene.add(mesh);

  // Check marks: a short and a long stroke, laid flat and instanced, one per
  // tile, grown from nothing as the tile resolves.
  const markShape = new THREE.Shape();
  markShape.moveTo(-0.9, 0.05);
  markShape.lineTo(-0.35, -0.5);
  markShape.lineTo(0.95, 0.8);
  markShape.lineTo(0.7, 1.02);
  markShape.lineTo(-0.35, -0.02);
  markShape.lineTo(-0.66, 0.3);
  markShape.closePath();
  const markGeo = new THREE.ExtrudeGeometry(markShape, {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.03,
    bevelSize: 0.03,
    bevelSegments: 1,
  });
  markGeo.rotateX(-Math.PI / 2);
  markGeo.translate(0, 0.5, 0.2);
  const marks = new THREE.InstancedMesh(markGeo, clayMat(SAGE_MARK, 0.85), tiles.length);
  marks.castShadow = true;
  // Every mark starts at zero scale, so the bounds three would compute on the
  // first frame are empty; skip culling rather than recompute them per frame.
  marks.frustumCulled = false;
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  tiles.forEach((_, i) => marks.setMatrixAt(i, zero));
  scene.add(marks);

  // The exception's soft copper light on the ground, and the person beside it.
  const exGlowMat = new THREE.MeshBasicMaterial({
    map: glowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const exGlow = new THREE.Mesh(new THREE.CircleGeometry(4.4, 40), exGlowMat);
  exGlow.rotation.x = -Math.PI / 2;
  exGlow.position.set(ex.x, 0.06, ex.z);
  exGlow.renderOrder = 4;
  exGlow.userData.noAO = true;
  scene.add(exGlow);
  const sageC = new THREE.Color(SAGE_TILE);
  const coralC = new THREE.Color(PALETTE.coral);
  const tmpC = new THREE.Color();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const sv = new THREE.Vector3();
  const pv = new THREE.Vector3();

  const stacks = [];
  tiles.forEach((tile) => {
    for (let s = 0; s < tile.stack; s++) {
      stacks.push([tile.x, (s + 1) * 0.55, tile.z]);
    }
  });
  const stackMesh = new THREE.InstancedMesh(tileGeo, clayMat(PALETTE.ivory, 0.9), stacks.length);
  stackMesh.castShadow = true;
  stacks.forEach(([x, y, z], i) => {
    m.makeTranslation(x, y, z);
    stackMesh.setMatrixAt(i, m);
  });
  scene.add(stackMesh);

  buildFigures(scene, [[-18, -172], [-30, -188]], rng);
  // The approver stands at the exception's road-side edge; a colleague
  // waits a step behind. Facing comes from the shared rng like every figure.
  buildFigures(scene, [[ex.x + 2.9, ex.z + 1.2, 1.15], [ex.x + 3.6, ex.z - 0.6, 1.15]], rng);

  return {
    update(t, head, progress = 0) {
      // Tiles breathe up as the signal passes: a narrow gaussian on distance
      // along the path, attenuated by how far the tile sits off the road, plus
      // a slow idle wobble so the field is never completely still. Once the
      // signal is past, a tile settles to sage and its check rises.
      const approved = THREE.MathUtils.smoothstep(progress, APPROVED_AT, APPROVED_AT + 0.03);
      for (let i = 0; i < tiles.length; i++) {
        const tile = tiles[i];
        const wake = Math.exp(-(((tile.u - head) * 12) ** 2)) * (1 - tile.d / 36);
        const idle = Math.sin(t * 0.8 + tile.x * 0.4 + tile.z * 0.3) * 0.05;
        // Resolution sweeps outwards from the road a little behind the head.
        const behind = head - tile.u - tile.d * 0.0009;
        let done = THREE.MathUtils.smoothstep(behind, 0.0, 0.035);
        let lift = wake * 1.0 + idle;
        if (i === exIdx) {
          // The exception rises and holds in copper until a person approves.
          const raised = THREE.MathUtils.smoothstep(behind, -0.004, 0.012) * (1 - approved);
          lift = raised * 1.6 + Math.sin(t * 1.6) * 0.06 * raised + idle;
          tmpC.copy(tile.base).lerp(coralC, raised).lerp(sageC, approved);
          exGlowMat.opacity = raised * 0.75;
          done = approved;
        } else {
          tmpC.copy(tile.base).lerp(sageC, done);
        }
        mesh.setColorAt(i, tmpC);
        m.makeTranslation(tile.x, lift, tile.z);
        mesh.setMatrixAt(i, m);
        const s = done < 0.01 ? 0 : 0.75 + 0.5 * done;
        sv.set(s, s, s);
        pv.set(tile.x, lift, tile.z);
        q.setFromAxisAngle(up, 0.0);
        m.compose(pv, q, sv);
        marks.setMatrixAt(i, done < 0.01 ? zero : m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
      marks.instanceMatrix.needsUpdate = true;
    },
  };
}
