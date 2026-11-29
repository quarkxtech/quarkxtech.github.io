/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Zone 02: the plant works.
 *
 * Responsibilities:
 *   - the HVAC plant (see hvac-plant.js) and the warehouse rows around it
 *   - crate yards, cabinet rows, tank machine and water tower
 *   - collecting every steam emitter in the zone into one particle system
 */

import * as THREE from "three";
import { PALETTE } from "../world.js?v=8";
import { clayMat, shadowed } from "../materials.js?v=8";
import { buildHvacPlant } from "./hvac-plant.js?v=8";
import {
  gableShed,
  crateStack,
  cabinetRows,
  tankMachine,
  chimneyFactory,
} from "../primitives.js?v=8";
import { buildFigures, buildSteam } from "../scenery.js?v=8";

/**
 * Builds the plant works and adds it to the scene.
 *
 * @param {THREE.Scene} scene Scene to populate.
 * @param {() => number} rng Deterministic random source.
 * @param {ReturnType<import("../registry.js?v=8").createRegistry>} registry Swap registry
 *   the model kit later reads to replace stand-ins with loaded models.
 * @returns {{update: (elapsed: number) => void}} Per-frame updater for the steam.
 */
export function buildPlant(scene, rng, registry) {
  const group = new THREE.Group();
  const emitters = [];

  // The chiller plant: a crossflow cooling tower bank where the power-station
  // towers used to stand, and a plant pad of chillers and pumps by the road,
  // piped together. Same equipment as the chiller sector page, at diorama
  // scale. Steam keeps two emitters, now over the tower's fan cells.
  const hvac = buildHvacPlant(group);
  hvac.vents.forEach((v) => emitters.push(v));

  [
    [18, -84, 0.45, PALETTE.ivory],
    [24, -78, 0.45, PALETTE.clay],
    [47, -129, 0.5, PALETTE.ivory],
    [54, -131, 0.5, PALETTE.clay],
    [61, -95, 0.5, PALETTE.ivory],
    [20, -118, -0.2, PALETTE.ivory],
  ].forEach(([x, z, rot, c]) => {
    const shed = gableShed(3.6, 1.8, 1.1, 6.4, c, rng() < 0.4 ? PALETTE.coral : null);
    shed.position.set(x, 0, z);
    shed.rotation.y = rot;
    group.add(shed);
  });

  const crates = crateStack(4, 3, 2, PALETTE.ivory, rng);
  crates.position.set(28, 0, -68);
  crates.rotation.y = 0.45;
  group.add(crates);

  const cabs = cabinetRows(7, 2, rng);
  cabs.position.set(12, 0, -98);
  cabs.rotation.y = 0.45;
  group.add(cabs);

  const tank = tankMachine();
  tank.position.set(24, 0, -103);
  tank.rotation.y = -0.5;
  group.add(tank);

  [
    [62, -122, -0.4],
    [68, -112, -0.4],
  ].forEach(([x, z, rot]) => {
    const f = chimneyFactory();
    f.position.set(x, 0, z);
    f.rotation.y = rot;
    // Emitters are recorded in local space, so rotate them into world space
    // before handing them to the shared steam system.
    f.userData.emitters.forEach(([ex, ey, ez]) => {
      const cos = Math.cos(rot);
      const sin = Math.sin(rot);
      emitters.push([x + ex * cos + ez * sin, ey, z - ex * sin + ez * cos]);
    });
    group.add(f);
    registry.chimneys.push({ group: f, x, z, rot });
  });

  registry.plantSpots.push(
    { name: "building-g", x: 14, z: -86, rot: 0.45, h: 5.5 },
    { name: "detail-tank", x: 36.5, z: -82.5, rot: -0.5, h: 4.2 },
    { name: "building-n", x: 36, z: -130, rot: 0.5, h: 5 }
  );

  const waterTower = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const leg = shadowed(
      new THREE.Mesh(
        new THREE.CylinderGeometry(0.1, 0.1, 3.2, 8),
        clayMat(PALETTE.slate)
      )
    );
    leg.position.set(
      Math.cos((i / 4) * Math.PI * 2 + 0.6) * 0.85,
      1.6,
      Math.sin((i / 4) * Math.PI * 2 + 0.6) * 0.85
    );
    waterTower.add(leg);
  }
  const wtank = shadowed(
    new THREE.Mesh(new THREE.CapsuleGeometry(1.1, 0.9, 8, 18), clayMat(PALETTE.ivory))
  );
  wtank.position.y = 3.9;
  waterTower.add(wtank);
  waterTower.position.set(10, 0, -78);
  group.add(waterTower);

  buildFigures(
    scene,
    [
      [19, -94],
      [20.5, -95.5],
      [22, -94.4],
      [21, -92.6],
      [18, -96.8],
      [31.4, -109.5],
      [31.7, -110.9],
      [46, -104],
    ],
    rng
  );

  const steam = buildSteam(scene, emitters, rng);

  scene.add(group);
  return {
    /**
     * @param {number} t Seconds since start.
     * @param {number} progress Journey progress, 0 to 1.
     */
    update(t, progress = 0) {
      steam.mat.uniforms.uTime.value = t;
      hvac.update(t, progress);
    },
  };
}
