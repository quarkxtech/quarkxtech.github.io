/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Logistics hero scene: a depot and its delivery loop in clay.
 *
 * A twelve second loop acts out the product. The refrigerated van leaves the
 * depot on the planned round. Ahead of it, the stretch of road where the load
 * would run warm takes a copper glow that traces along the route. The plan
 * redraws through the middle of the loop, the van takes the corrected road,
 * the glow fades and the van is back at the dock. Two other vehicles keep the
 * loop busy the other way round. Traffic keeps to the left, as in Malaysia.
 * Nothing in the scene is text, so the page copy beside it carries the words.
 *
 * Built from the Kenney car and industrial city kits (CC0) on the shared mini
 * stage, so it shades exactly like the homepage diorama.
 */

import {
  THREE,
  PALETTE,
  clayMat,
  shadowed,
  box,
  fitToHeight,
  loadKit,
  createMiniStage,
} from "./mini-stage.js?v=1";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t, a, b) => ease((t - a) / (b - a));

/* The road loop: a rounded rectangle, two lanes, with a link across its middle. */
const CX = 0.1;
const CZ = 0.1;
const HX = 1.75;
const HZ = 0.8;
const R = 0.5;
const ROAD_W = 0.56;
const LANE = 0.14;
/** Centre line of the link road, and the van's lane on it. */
const LINK_X = 0.35;
const LINK_LANE_X = LINK_X + LANE;
/** Radius of the van's turns into and out of the link. */
const TURN_R = 0.22;

/** Graded atlases, keyed by source image, so a kit is graded once. */
const graded = new WeakMap();

/**
 * One colour into the clay range, as 0 to 255 sRGB.
 *
 * @param {number} r Red, 0 to 1 sRGB.
 * @param {number} gr Green, 0 to 1 sRGB.
 * @param {number} b Blue, 0 to 1 sRGB.
 * @returns {number[]}
 */
function clayTone(r, gr, b) {
  const dark = [146, 131, 112];
  const light = [248, 241, 230];
  const sand = [205, 186, 156];
  const sage = [178, 174, 136];
  const max = Math.max(r, gr, b);
  const min = Math.min(r, gr, b);
  const l = 0.2126 * r + 0.7152 * gr + 0.0722 * b;
  const sat = max - min;
  const k = 0.18 + 0.82 * Math.pow(Math.min(1, l * 1.08), 0.85);
  let out = dark.map((d, j) => d + (light[j] - d) * k);
  if (sat > 0.2) {
    // Hue family only: warm (red, orange, yellow, brown) or green; blues stay neutral.
    const warmHue = r >= gr && r >= b;
    const greenHue = gr > r && gr >= b;
    const tint = warmHue ? sand : greenHue ? sage : null;
    if (tint) out = out.map((v, j) => v * 0.4 + tint[j] * 0.6);
  }
  return out;
}

/**
 * Re-grades a Kenney colour atlas into the clay range, so a textured model
 * keeps its detail (windows, tyres, doors) without its toy colours. Light
 * becomes ivory, dark becomes deep clay, warm hues lean to sand and greens to
 * sage. The copper accent is never produced here.
 *
 * @param {THREE.Texture} tex Source atlas from a loaded model.
 * @returns {THREE.CanvasTexture}
 */
function clayAtlas(tex) {
  if (graded.has(tex.image)) return graded.get(tex.image);
  const img = tex.image;
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  const g = c.getContext("2d");
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height);
  const px = data.data;
  for (let i = 0; i < px.length; i += 4) {
    const out = clayTone(px[i] / 255, px[i + 1] / 255, px[i + 2] / 255);
    px[i] = out[0];
    px[i + 1] = out[1];
    px[i + 2] = out[2];
  }
  g.putImageData(data, 0, 0);
  const next = new THREE.CanvasTexture(c);
  next.colorSpace = THREE.SRGBColorSpace;
  next.flipY = tex.flipY;
  next.magFilter = tex.magFilter;
  next.minFilter = tex.minFilter;
  next.generateMipmaps = tex.generateMipmaps;
  graded.set(tex.image, next);
  return next;
}

/** Swaps every material on a textured Kenney model for a clay-graded one. */
function claySkin(root) {
  const cache = new Map();
  root.traverse((n) => {
    if (!n.isMesh) return;
    shadowed(n);
    const mats = Array.isArray(n.material) ? n.material : [n.material];
    const next = mats.map((m) => {
      if (cache.has(m)) return cache.get(m);
      let mat;
      if (m.map) {
        mat = new THREE.MeshStandardMaterial({ map: clayAtlas(m.map), roughness: 0.9, metalness: 0 });
      } else {
        const c = (m.color || new THREE.Color(1, 1, 1)).clone().convertLinearToSRGB();
        const [r, g, b] = clayTone(c.r, c.g, c.b);
        mat = clayMat(new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), 0.92);
      }
      cache.set(m, mat);
      return mat;
    });
    n.material = Array.isArray(n.material) ? next : next[0];
  });
  return root;
}

/**
 * A path through points on the floor, walked by arc length.
 *
 * @param {number[][]} pts [x, z] pairs; the path is closed back to the first.
 * @param {boolean} [closed=true] Whether the last point joins the first.
 */
function floorPath(pts, closed = true) {
  const list = closed ? [...pts, pts[0]] : pts;
  const cum = [0];
  for (let i = 1; i < list.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]));
  }
  const length = cum[cum.length - 1];
  function at(s) {
    s = closed ? ((s % length) + length) % length : Math.max(0, Math.min(length, s));
    let lo = 0;
    let hi = cum.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] <= s) lo = mid;
      else hi = mid;
    }
    const a = list[lo];
    const b = list[hi];
    const k = (s - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
    return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k };
  }
  /** Heading for rotation.y, sampled a little ahead and behind so turns are smooth. */
  function heading(s) {
    const p = at(s - 0.06);
    const q = at(s + 0.06);
    return Math.atan2(q.x - p.x, q.z - p.z);
  }
  return { length, at, heading, points: list };
}

/** Builder for paths made of straight runs and quarter turns. */
function track() {
  const pts = [];
  return {
    pts,
    line(x, z) {
      pts.push([x, z]);
      return this;
    },
    arc(cx, cz, r, a0, a1, n = 14) {
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n;
        pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
      }
      return this;
    },
  };
}

/**
 * Points round the loop at an offset from its centre line, clockwise in plan
 * (east along the back, west along the front), starting at the back left.
 */
function ringPoints(off, n = 14) {
  const r = R + off;
  const xL = CX - HX + R;
  const xR = CX + HX - R;
  const zB = CZ - HZ + R;
  const zF = CZ + HZ - R;
  const t = track();
  t.arc(xR, zB, r, -Math.PI / 2, 0, n);
  t.arc(xR, zF, r, 0, Math.PI / 2, n);
  t.arc(xL, zF, r, Math.PI / 2, Math.PI, n);
  t.arc(xL, zB, r, Math.PI, Math.PI * 1.5, n);
  return t.pts;
}

/**
 * A flat ribbon along a path, drawn from its start as `drawRange` grows.
 *
 * @param {number[][]} pts Open polyline of [x, z].
 * @param {number} width Ribbon width.
 * @param {THREE.Material} mat Material.
 * @param {number} y Height above the floor.
 * @returns {{mesh: THREE.Mesh, reveal: (k: number) => void}}
 */
function ribbon(pts, width, mat, y) {
  // Resample evenly so the reveal moves at a steady pace.
  const path = floorPath(pts, false);
  const steps = Math.max(8, Math.ceil(path.length / 0.03));
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= steps; i++) {
    const s = (path.length * i) / steps;
    const p = path.at(s);
    const h = path.heading(s);
    // Normal across the path, in the floor plane.
    const nx = Math.cos(h) * (width / 2);
    const nz = -Math.sin(h) * (width / 2);
    pos.push(p.x - nx, y, p.z - nz, p.x + nx, y, p.z + nz);
    uv.push(i / steps, 0, i / steps, 1);
    if (i < steps) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.noAO = true;
  mesh.renderOrder = 5;
  return {
    mesh,
    path,
    reveal(k) {
      const quads = Math.round(Math.max(0, Math.min(1, k)) * steps);
      geo.setDrawRange(0, quads * 6);
      mesh.visible = quads > 0;
    },
  };
}

/**
 * Builds the depot and loop into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildDepot({ scene }) {
  const [skinned, nature] = await Promise.all([
    loadKit(
      [
        "delivery",
        "van",
        "fleet/delivery-flat",
        "logistics/building-s",
        "logistics/building-h",
        "logistics/building-j",
      ],
      { recolor: false }
    ),
    loadKit(["nature/tree_default", "nature/tree_simple"], { recolor: false }),
  ]);
  Object.values(skinned).forEach((m) => claySkin(m.scene));
  Object.values(nature).forEach((m) => claySkin(m.scene));

  const set = new THREE.Group();
  scene.add(set);

  // Paper ground: takes the set's shadow and nothing else, so the page shows through.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(40, 40),
    new THREE.ShadowMaterial({ color: 0x5a3e26, opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // The plinth, the same ivory slab as the homepage plaza.
  const PL_W = 5.2;
  const PL_D = 3.6;
  const PL_Z = -0.15;
  const slab = box(PL_W, FLOOR_Y, PL_D, 0xefe5d5, 0.06);
  slab.position.z = PL_Z;
  set.add(slab);

  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(PL_W + 1.4, PL_D + 1.3),
    new THREE.MeshBasicMaterial({ map: contactTexture(), transparent: true, depthWrite: false })
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(-0.25, 0.002, PL_Z + 0.15);
  contact.userData.noAO = true;
  scene.add(contact);

  // The road: a rounded ring and the link across it, a shade under the slab.
  const roadMat = clayMat(0xd8c8b0, 0.97);
  const ringShape = roundedRect(2 * (HX + ROAD_W / 2), 2 * (HZ + ROAD_W / 2), R + ROAD_W / 2);
  ringShape.holes.push(roundedRect(2 * (HX - ROAD_W / 2), 2 * (HZ - ROAD_W / 2), R - ROAD_W / 2));
  const ring = new THREE.Mesh(new THREE.ShapeGeometry(ringShape, 16), roadMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(CX, FLOOR_Y + 0.003, CZ);
  ring.receiveShadow = true;
  set.add(ring);
  const linkLen = 2 * (HZ - ROAD_W / 2) + 0.02;
  const link = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, linkLen), roadMat);
  link.rotation.x = -Math.PI / 2;
  link.position.set(LINK_X, FLOOR_Y + 0.003, CZ);
  link.receiveShadow = true;
  set.add(link);

  // Islands inside the loop: low ivory kerbs either side of the link.
  const islandH = 0.035;
  const innerL = CX - HX + ROAD_W / 2;
  const innerR = CX + HX - ROAD_W / 2;
  const innerB = CZ - HZ + ROAD_W / 2;
  const innerF = CZ + HZ - ROAD_W / 2;
  const islandL = box(LINK_X - ROAD_W / 2 - innerL - 0.04, islandH, innerF - innerB - 0.04, 0xf3eadc, 0.12);
  islandL.position.set((innerL + LINK_X - ROAD_W / 2) / 2, FLOOR_Y, CZ);
  set.add(islandL);
  const islandR = box(innerR - LINK_X - ROAD_W / 2 - 0.04, islandH, innerF - innerB - 0.04, 0xf3eadc, 0.12);
  islandR.position.set((innerR + LINK_X + ROAD_W / 2) / 2, FLOOR_Y, CZ);
  set.add(islandR);

  // Lane dashes on the centre line, kept clear of the junctions.
  const dashMat = clayMat(0xf6efe3, 0.9);
  const centre = floorPath(ringPoints(0, 20));
  for (let s = 0.1; s < centre.length; s += 0.24) {
    const p = centre.at(s);
    if (Math.abs(p.x - LINK_X) < ROAD_W * 0.75) continue;
    const d = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.004, 0.022), dashMat), false, true);
    d.position.set(p.x, FLOOR_Y + 0.006, p.z);
    d.rotation.y = centre.heading(s) - Math.PI / 2;
    set.add(d);
  }
  for (let z = innerB + 0.12; z < innerF - 0.08; z += 0.24) {
    const d = shadowed(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.1), dashMat), false, true);
    d.position.set(LINK_X, FLOOR_Y + 0.006, z);
    set.add(d);
  }

  const place = (src, x, z, rot = 0, y = FLOOR_Y) => {
    const inst = src.clone(true);
    inst.position.set(x, y, z);
    inst.rotation.y = rot;
    set.add(inst);
    return inst;
  };
  /** Fits a model inside a wrapper so it can be placed and turned freely. */
  const fitted = (src, h, foot) => {
    const inner = src.clone(true);
    fitToHeight(inner, h, foot);
    const g = new THREE.Group();
    g.add(inner);
    return g;
  };

  // The depot along the back edge, its loading doors facing the road.
  const depot = fitted(skinned["logistics/building-s"].scene, 0.72, 1.9);
  const backEdge = CZ - HZ - ROAD_W / 2;
  place(depot, -0.6, backEdge - 0.55, Math.PI);

  // Drops on the round: a garage on the right island, a small unit on the left.
  place(fitted(skinned["logistics/building-h"].scene, 0.5, 0.7), 1.1, CZ - 0.02, -Math.PI / 2);
  place(fitted(skinned["logistics/building-j"].scene, 0.46, 0.64), -0.55, CZ + 0.05, Math.PI / 2);

  // Trees: sage, scattered round the outside and on the left island.
  const trees = [
    ["nature/tree_default", -1.15, 0.3, 0.5],
    ["nature/tree_simple", -1.12, -0.15, 0.42],
    ["nature/tree_default", -2.3, 0.85, 0.52],
    ["nature/tree_default", -2.32, -0.4, 0.5],
    ["nature/tree_simple", -2.0, 1.42, 0.4],
    ["nature/tree_default", 2.38, 1.3, 0.46],
    ["nature/tree_simple", 2.35, -1.62, 0.42],
    ["nature/tree_simple", 0.95, 1.46, 0.42],
    ["nature/tree_simple", -0.7, 1.46, 0.38],
    ["nature/tree_default", 1.6, -1.6, 0.48],
    ["nature/tree_simple", -2.3, -1.6, 0.4],
  ];
  trees.forEach(([name, x, z, h], i) => {
    place(fitted(nature[name].scene, h, h * 0.9), x, z, i * 1.3);
  });

  // A few cartons stacked on the dock apron.
  [
    [-1.35, backEdge - 0.13, 0],
    [-1.22, backEdge - 0.12, 0.3],
    [-1.29, backEdge - 0.13, 0.1, 1],
  ].forEach(([x, z, r, up]) => {
    const b = box(0.1, 0.08, 0.1, up ? 0xe4d3bb : 0xd9c7ab, 0.015);
    b.position.set(x, FLOOR_Y + (up ? 0.08 : 0), z);
    b.rotation.y = r;
    set.add(b);
  });

  // Vehicles: wrapped so +z is forward; the kit models face +z already.
  const VEH_LEN = 0.6;
  const vehicle = (name) => {
    const src = skinned[name].scene.clone(true);
    const bb = new THREE.Box3().setFromObject(src);
    const size = bb.getSize(new THREE.Vector3());
    const s = VEH_LEN / Math.max(size.x, size.z);
    src.scale.setScalar(s);
    const bb2 = new THREE.Box3().setFromObject(src);
    const c = bb2.getCenter(new THREE.Vector3());
    src.position.set(-c.x, -bb2.min.y, -c.z);
    const g = new THREE.Group();
    g.add(src);
    set.add(g);
    return g;
  };
  const reefer = vehicle("delivery");
  const van = vehicle("van");
  const lorry = vehicle("fleet/delivery-flat");
  reefer.name = "reefer";
  van.name = "van";
  lorry.name = "lorry";
  // Cartons on the flatbed's deck, behind the cab.
  const deck = new THREE.Box3().setFromObject(lorry);
  [
    [0, -0.12, 0xe4d3bb],
    [0, -0.02 - 0.12 + 0.2, 0xd9c7ab],
  ].forEach(([x, z, c]) => {
    const b = box(0.15, 0.09, 0.14, c, 0.015);
    b.position.set(x, deck.max.y * 0.55, z);
    lorry.add(b);
  });

  // The reefer unit on the van's box: a small ivory housing with a status light.
  const reeferBox = new THREE.Box3().setFromObject(reefer);
  const unit = box(0.13, 0.05, 0.08, PALETTE.ivory, 0.015);
  unit.position.set(0, reeferBox.max.y - 0.01, 0.06);
  reefer.add(unit);
  const ledMat = new THREE.MeshBasicMaterial({ color: PALETTE.coralHot });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.014, 12, 12), ledMat);
  led.position.set(0, reeferBox.max.y + 0.045, 0.06);
  led.userData.noAO = true;
  reefer.add(led);

  // The van's round as driven: out along the back, down the link, home round
  // the left. Every point sits on the outer lane, so traffic keeps left.
  const zB = CZ - HZ - LANE;
  const zF = CZ + HZ + LANE;
  const xL = CX - HX + R;
  const zBc = CZ - HZ + R;
  const zFc = CZ + HZ - R;
  const rOut = R + LANE;
  const DOCK_X = -0.75;
  const driven = track()
    .line(DOCK_X, zB)
    .arc(LINK_LANE_X - TURN_R, zB + TURN_R, TURN_R, -Math.PI / 2, 0, 10)
    .arc(LINK_LANE_X - TURN_R, zF - TURN_R, TURN_R, 0, Math.PI / 2, 10)
    .arc(xL, zFc, rOut, Math.PI / 2, Math.PI, 16)
    .arc(xL, zBc, rOut, Math.PI, Math.PI * 1.5, 16).pts;
  const route = floorPath(driven);

  // The round as first planned, past the junction: the stretch that runs warm.
  const xR = CX + HX - R;
  const planned = track()
    .line(LINK_LANE_X - TURN_R, zB)
    .arc(xR, zBc, rOut, -Math.PI / 2, 0, 16)
    .arc(xR, zFc, rOut, 0, Math.PI / 2, 16)
    .line(LINK_LANE_X - TURN_R, zF).pts;
  // The redrawn plan: down the link to the front road.
  const redrawn = track()
    .line(LINK_LANE_X - TURN_R - 0.05, zB)
    .arc(LINK_LANE_X - TURN_R, zB + TURN_R, TURN_R, -Math.PI / 2, 0, 10)
    .arc(LINK_LANE_X - TURN_R, zF - TURN_R, TURN_R, 0, Math.PI / 2, 10)
    .line(LINK_LANE_X - TURN_R - 0.05, zF).pts;

  const coreMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const haloMat = new THREE.MeshBasicMaterial({
    map: bandTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const planMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coral,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const warmCore = ribbon(planned, 0.045, coreMat, FLOOR_Y + 0.012);
  const warmHalo = ribbon(planned, 0.3, haloMat, FLOOR_Y + 0.01);
  const plan = ribbon(redrawn, 0.05, planMat, FLOOR_Y + 0.013);
  set.add(warmHalo.mesh, warmCore.mesh, plan.mesh);

  // A warm light that rides the head of the trace and tints the road under it.
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 0.9, 2);
  set.add(warm);

  // The rest of the fleet runs the inner lane the other way round.
  const inner = floorPath(ringPoints(-LANE, 16).reverse());

  // The van's clock: parked, then out and round, home by 11.6 s.
  const LEAVE = 2.3;
  const HOME = 11.6;
  const driveS = (t) => {
    if (t <= LEAVE || t >= HOME) return 0;
    const k = (t - LEAVE) / (HOME - LEAVE);
    // Ease out of the dock and into it again, steady in between.
    const a = 0.12;
    const v = 1 / (1 - a);
    let f;
    if (k < a) f = (v * k * k) / (2 * a);
    else if (k > 1 - a) f = 1 - (v * (1 - k) * (1 - k)) / (2 * a);
    else f = v * (k - a / 2);
    return f * route.length;
  };

  function setOn(g, path, s, lift = 0) {
    const p = path.at(s);
    g.position.set(p.x, FLOOR_Y + lift, p.z);
    g.rotation.y = path.heading(s);
  }

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    setOn(reefer, route, driveS(t));
    setOn(van, inner, (t / LOOP) * inner.length + 1.1);
    setOn(lorry, inner, (t / LOOP) * inner.length + 1.1 + inner.length / 2);

    // The warm stretch traces ahead of the van, then the plan redraws.
    const trace = ramp(t, 0.5, 1.9);
    const fade = 1 - ramp(t, 6.2, 7.4);
    const redraw = ramp(t, 2.0, 2.9);
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    warmCore.reveal(trace);
    warmHalo.reveal(trace);
    // Once the new plan is down, the warm stretch steps back.
    const warmLevel = (t > 0.45 ? 1 : 0) * (1 - redraw * 0.55) * fade;
    coreMat.opacity = warmLevel * 0.9;
    haloMat.opacity = warmLevel * 0.6 * breathe;
    plan.reveal(redraw);
    planMat.opacity = (t > 1.95 ? 1 : 0) * fade * 0.95;
    const head = warmCore.path.at(warmCore.path.length * trace);
    warm.position.set(head.x, FLOOR_Y + 0.18, head.z);
    warm.intensity = warmLevel * 0.35 * (t < 2.1 ? 1 : 0.6);

    // The reefer's light blinks while the system raises the stretch, then rests.
    const blink = t > 0.45 && t < 2.0 ? (Math.sin((t - 0.45) * 18) > 0 ? 1 : 0.25) : 0.25 + warmLevel * 0.5;
    ledMat.color.setHex(PALETTE.coralHot).multiplyScalar(0.35 + blink * 0.65);
  }

  return { update };
}

/**
 * Rounded rectangle centred on the origin.
 *
 * @param {number} w Width.
 * @param {number} h Height.
 * @param {number} r Corner radius.
 * @returns {THREE.Shape}
 */
function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = w / 2 - r;
  const y = h / 2 - r;
  s.absarc(x, -y, r, -Math.PI / 2, 0, false);
  s.absarc(x, y, r, 0, Math.PI / 2, false);
  s.absarc(-x, y, r, Math.PI / 2, Math.PI, false);
  s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5, false);
  return s;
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
 * Soft copper band, bright down the middle and clear at both edges: the
 * homepage signal glow's gradient laid across a ribbon.
 *
 * @returns {THREE.CanvasTexture}
 */
function bandTexture() {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 64);
  grad.addColorStop(0, "rgba(217,119,87,0)");
  grad.addColorStop(0.3, "rgba(217,119,87,0.32)");
  grad.addColorStop(0.5, "rgba(255,138,92,0.85)");
  grad.addColorStop(0.7, "rgba(217,119,87,0.32)");
  grad.addColorStop(1, "rgba(217,119,87,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Mounts the logistics scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildDepot,
    view: {
      target: [0, 0.2, -0.15],
      distance: 12.2,
      sun: [6, 7, -2],
      azimuth: 0.52,
      elevation: 0.62,
      fov: 24,
      drift: 0.08,
      driftPeriod: 26,
    },
    shadowSpan: 5,
    tilt: { focusY: 0.5, amount: 1.0 },
    startTime,
  });
}
