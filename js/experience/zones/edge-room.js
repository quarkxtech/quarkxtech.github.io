/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Step 04's copper moment: "It runs inside your building".
 *
 * On the approach to the edge station stands a small building, cut away like
 * the market in the district so the camera reads the floor inside. In its
 * back corner a pair of server cabinets run with steady sage lights. While
 * step 04 is on screen a copper line fills along the floor from the road,
 * through the door, to the first cabinet, and that cabinet's copper light
 * comes on and stays on: the system is home, inside the customer's walls.
 */

import * as THREE from "three";
import { PALETTE } from "../world.js?v=8";
import { clayMat } from "../materials.js?v=8";
import { box } from "../primitives.js?v=8";
import { buildFigures } from "../scenery.js?v=8";
import { glowTexture } from "../signal.js?v=8";

/** World anchor of the building's centre; the road runs just west of it. */
const PIVOT = new THREE.Vector3(10.2, 0, -235.5);

/** Journey progress over which the copper line fills into the building. */
const FILL_FROM = 0.86;
const FILL_TO = 0.93;

const SAGE_LED = 0x9fb58a;

/**
 * Builds the room and adds it to the scene.
 *
 * @param {THREE.Scene} scene Scene to populate.
 * @param {() => number} rng Deterministic random source, for figure facing.
 * @returns {{update: (t: number, progress: number) => void}}
 */
export function buildEdgeRoom(scene, rng) {
  const g = new THREE.Group();
  g.position.copy(PIVOT);
  g.scale.setScalar(1.25);
  scene.add(g);

  const W = 9;
  const D = 6.6;
  const FLOOR = 0.2;
  const WALL_H = 2.8;
  const T = 0.3;

  const slab = box(W, FLOOR, D, 0xf4ece0, 0.06);
  slab.castShadow = false;
  g.add(slab);

  // Walls on the two sides away from the camera; the west wall, facing the
  // road, has a door gap the copper line passes through.
  const wallC = PALETTE.ivory;
  const back = box(W, WALL_H, T, wallC, 0.05);
  back.position.set(0, FLOOR, -D / 2 + T / 2);
  g.add(back);
  const doorW = 1.6;
  const doorZ = 0.7;
  const westA = (D / 2 + doorZ - doorW / 2);
  const westB = (D / 2 - doorZ - doorW / 2);
  const wa = box(T, WALL_H, westA, wallC, 0.05);
  wa.position.set(-W / 2 + T / 2, FLOOR, -D / 2 + westA / 2);
  g.add(wa);
  const wb = box(T, WALL_H, westB, wallC, 0.05);
  wb.position.set(-W / 2 + T / 2, FLOOR, D / 2 - westB / 2);
  g.add(wb);
  const lintel = box(T, 0.5, doorW, wallC, 0.04);
  lintel.position.set(-W / 2 + T / 2, FLOOR + WALL_H - 0.5, doorZ);
  g.add(lintel);
  // A low parapet along the front so the cutaway still reads as a room.
  const sill = box(W - 2.2, 0.45, T * 0.8, 0xeee4d4, 0.04);
  sill.position.set(1.1, FLOOR, D / 2 - T / 2);
  g.add(sill);

  // Server cabinets in the back corner, steady sage lights down the front.
  const ledGeo = new THREE.BoxGeometry(0.5, 0.06, 0.04);
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0xdfe5d3,
    emissive: SAGE_LED,
    emissiveIntensity: 1.2,
  });
  const RACK_Z = -D / 2 + T + 0.75;
  [2.0, 3.2].forEach((x) => {
    const r = box(1.05, 2.3, 1.2, 0xcdbda4, 0.05);
    r.position.set(x, FLOOR, RACK_Z);
    g.add(r);
    const face = box(0.86, 2.0, 0.04, 0xa89780, 0.02);
    face.position.set(x, FLOOR + 0.15, RACK_Z + 0.61);
    face.castShadow = false;
    g.add(face);
    for (let i = 0; i < 5; i++) {
      const led = new THREE.Mesh(ledGeo, ledMat);
      led.position.set(x - 0.08, FLOOR + 0.5 + i * 0.36, RACK_Z + 0.65);
      g.add(led);
    }
  });
  // The copper light on the first cabinet's crown, and its soft halo.
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xe9cdb8,
    emissive: PALETTE.coralHot,
    emissiveIntensity: 0,
    roughness: 0.45,
  });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), lampMat);
  lamp.position.set(2.0, FLOOR + 2.45, RACK_Z + 0.35);
  g.add(lamp);
  const haloMat = new THREE.SpriteMaterial({
    map: glowTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.set(2.2, 2.2, 1);
  halo.position.copy(lamp.position);
  halo.renderOrder = 8;
  halo.userData.noAO = true;
  g.add(halo);

  // A desk with a screen by the window, and someone at it.
  const desk = box(2.0, 0.75, 0.9, 0xe6d8c2, 0.04);
  desk.position.set(-1.8, FLOOR, -1.6);
  g.add(desk);
  const screen = box(0.8, 0.5, 0.06, 0xb8a78f, 0.02);
  screen.position.set(-1.8, FLOOR + 0.75, -1.85);
  g.add(screen);
  const shelf = box(0.6, 1.5, 1.8, 0xe6d8c2, 0.04);
  shelf.position.set(-3.8, FLOOR, -1.4);
  g.add(shelf);

  // The copper line: a muted clay groove along the floor, and a lit copper
  // fill that runs along it as step 04 plays.
  const V = (x, z) => new THREE.Vector3(x, 0, z);
  const pts = [V(-10.4, doorZ), V(-W / 2 - 0.2, doorZ), V(2.0, doorZ), V(2.0, RACK_Z + 0.7)];
  const strip = (width, y) => {
    const cp = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) cp.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const len = cp.getLength();
    const n = 120;
    const pos = [];
    const uv = [];
    const idx = [];
    const p = new THREE.Vector3();
    const tan = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {
      const u = i / n;
      cp.getPointAt(u, p);
      cp.getTangentAt(u, tan);
      const sx = -tan.z * width / 2;
      const sz = tan.x * width / 2;
      const yy = p.x < -W / 2 ? 0.05 : FLOOR + 0.02;
      pos.push(p.x + sx, yy + y, p.z + sz, p.x - sx, yy + y, p.z - sz);
      uv.push(u, 0, u, 1);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return { geo, len };
  };
  const groove = new THREE.Mesh(strip(0.6, 0).geo, clayMat(0xe3cdb8, 0.9));
  groove.receiveShadow = true;
  g.add(groove);
  const fillUniforms = { uFill: { value: 0 }, uTime: { value: 0 } };
  const fill = new THREE.Mesh(
    strip(0.5, 0.012).geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: fillUniforms,
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uFill;
        varying vec2 vUv;
        void main() {
          float across = 1.0 - abs(vUv.y * 2.0 - 1.0);
          float on = smoothstep(uFill, uFill - 0.04, vUv.x);
          float tip = exp(-pow((vUv.x - uFill) * 40.0, 2.0)) * step(0.001, uFill);
          vec3 col = mix(vec3(0.852, 0.467, 0.341), vec3(1.0, 0.6, 0.42), tip);
          gl_FragColor = vec4(col, (on * 0.9 + tip * 0.6) * pow(across, 0.6));
        }
      `,
    })
  );
  fill.renderOrder = 3;
  fill.userData.noAO = true;
  g.add(fill);

  scene.updateMatrixWorld(true);
  buildFigures(
    scene,
    [
      [PIVOT.x - 2.25, PIVOT.z - 0.9],
      [PIVOT.x - 7.4, PIVOT.z + 3.6],
    ],
    rng
  );

  return {
    update(t, progress) {
      const k = THREE.MathUtils.smoothstep(progress, FILL_FROM, FILL_TO);
      fillUniforms.uFill.value = k * 1.04;
      const lit = THREE.MathUtils.smoothstep(progress, FILL_TO - 0.01, FILL_TO + 0.01);
      lampMat.emissiveIntensity = lit * 1.3;
      haloMat.opacity = lit * 0.75;
    },
  };
}
