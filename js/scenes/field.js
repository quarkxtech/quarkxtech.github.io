/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Field hero scene: four blocks of an oil-palm estate in clay.
 *
 * A twelve second loop acts out the product. The estate sits quiet: palms in
 * their planting rows, a water channel down the middle, a track and a shed.
 * Three palms in one block are under stress, and a copper ring pulses round
 * their bases. The tractor leaves the shed, turns down the harvest path to
 * that block and waits while the ring fades, then finishes its round and parks.
 * Nothing in the scene is text, so the page copy beside it carries the words.
 *
 * Built from the Kenney nature and car kits (CC0) on the shared mini stage,
 * so it shades exactly like the homepage diorama.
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
} from "./mini-stage.js?v=8";
import { gableShed } from "../experience/primitives.js?v=8";

/** Seconds per loop. */
const LOOP = 12;

/** Top of the plinth; everything stands on it. */
const FLOOR_Y = 0.14;

const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const ramp = (t, a, b) => ease((t - a) / (b - a));

/* Estate plan, in plinth units. */
const PL_W = 5.2;
const PL_D = 3.6;
const PL_Z = -0.15;
/** The main track, east to west across the estate. */
const TRACK_Z = -0.35;
const TRACK_W = 0.3;
/** The water channel, front to back. */
const CHANNEL_X = -0.2;
const CHANNEL_W = 0.15;
/** Harvest paths in the front right block, and the collection road joining them. */
const PATH_OUT_X = 0.86;
const PATH_BACK_X = 0.05;
const COLLECT_Z = 0.95;
const PATH_W = 0.2;
/** Where the stressed palms stand, and where the tractor stops beside them. */
const STRESS_AT = new THREE.Vector2(1.34, 0.3);
/** The shed yard, north of the track at the west end. */
const YARD_X = -2.0;

/** Seeded random, so every load plants the same estate. */
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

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
      mat.name = m.name;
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
 * Builds the estate into a scene and returns its per-frame hook.
 *
 * @param {{scene: THREE.Scene}} ctx Mini-stage build context.
 * @returns {Promise<{update: (t: number) => void}>}
 */
async function buildEstate({ scene }) {
  const kit = await loadKit(
    ["estate/tree_palmShort", "estate/tree_palmDetailedShort", "estate/tractor"],
    { recolor: false }
  );
  Object.values(kit).forEach((m) => claySkin(m.scene));
  // Fronds in the homepage's sage and trunks in deep clay, so the palms read
  // as planting against the pale cover crop.
  const frond = clayMat(0xa9a984, 0.9);
  frond.name = "leafs";
  const bark = clayMat(0xcdb699, 0.92);
  bark.name = "bark";
  ["estate/tree_palmShort", "estate/tree_palmDetailedShort"].forEach((n) =>
    kit[n].scene.traverse((m) => {
      if (m.isMesh) m.material = /leaf/i.test(m.material.name) ? frond : bark;
    })
  );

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

  const flat = (w, d, color, x, z, y = 0.003, rough = 0.97) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), clayMat(color, rough));
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, FLOOR_Y + y, z);
    m.receiveShadow = true;
    set.add(m);
    return m;
  };

  const X0 = -PL_W / 2 + 0.15;
  const X1 = PL_W / 2 - 0.15;
  const Z0 = PL_Z - PL_D / 2 + 0.12;
  const Z1 = PL_Z + PL_D / 2 - 0.12;

  // The blocks: a faint sage cover crop under the palms, one plate per block.
  const coverMat = 0xe4dfc9;
  const blocks = [
    [X0, CHANNEL_X - CHANNEL_W / 2 - 0.08, Z0, TRACK_Z - TRACK_W / 2 - 0.06],
    [CHANNEL_X + CHANNEL_W / 2 + 0.08, X1, Z0, TRACK_Z - TRACK_W / 2 - 0.06],
    [X0, CHANNEL_X - CHANNEL_W / 2 - 0.08, TRACK_Z + TRACK_W / 2 + 0.06, Z1],
    [PATH_BACK_X + PATH_W / 2 + 0.04, X1, TRACK_Z + TRACK_W / 2 + 0.06, Z1],
  ];
  blocks.forEach(([x0, x1, z0, z1]) => {
    const p = box(x1 - x0, 0.018, z1 - z0, coverMat, 0.04);
    p.position.set((x0 + x1) / 2, FLOOR_Y, (z0 + z1) / 2);
    set.add(p);
  });

  // The track, the harvest paths and the collection road, in packed earth.
  const earth = 0xd8c8ae;
  flat(X1 - X0 + 0.1, TRACK_W, earth, 0, TRACK_Z, 0.004);
  const pathTop = TRACK_Z + TRACK_W / 2;
  const pathLen = COLLECT_Z + PATH_W / 2 - pathTop;
  flat(PATH_W, pathLen, earth, PATH_OUT_X, pathTop + pathLen / 2, 0.021);
  flat(PATH_W, pathLen, earth, PATH_BACK_X, pathTop + pathLen / 2, 0.005);
  flat(PATH_OUT_X - PATH_BACK_X + PATH_W, PATH_W, earth, (PATH_OUT_X + PATH_BACK_X) / 2, COLLECT_Z, 0.022);
  // The shed yard.
  flat(0.8, 0.62, earth, YARD_X + 0.05, TRACK_Z - 0.45, 0.021);

  // The water channel: earth banks with pale water between, and a culvert
  // slab where the track crosses it.
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(CHANNEL_W, Z1 - Z0 + 0.12),
    new THREE.MeshStandardMaterial({ color: 0xc9d0c8, roughness: 0.35, metalness: 0 })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(CHANNEL_X, FLOOR_Y + 0.006, (Z0 + Z1) / 2);
  water.receiveShadow = true;
  set.add(water);
  [-1, 1].forEach((side) => {
    const bank = box(0.05, 0.03, Z1 - Z0 + 0.12, 0xd3c2a5, 0.02);
    bank.position.set(CHANNEL_X + side * (CHANNEL_W / 2 + 0.025), FLOOR_Y, (Z0 + Z1) / 2);
    set.add(bank);
  });
  const culvert = box(CHANNEL_W + 0.2, 0.035, TRACK_W + 0.04, 0xeadfcc, 0.02);
  culvert.position.set(CHANNEL_X, FLOOR_Y, TRACK_Z);
  set.add(culvert);

  // The shed, its open end to the yard.
  const shed = gableShed(0.62, 0.3, 0.14, 0.5, PALETTE.ivory, 0xd9c7ab);
  shed.position.set(YARD_X + 0.05, FLOOR_Y, TRACK_Z - 1.08);
  set.add(shed);
  const drum = shadowed(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 16), clayMat(0xcbb89c, 0.9)));
  drum.position.set(YARD_X + 0.45, FLOOR_Y + 0.05, TRACK_Z - 1.05);
  set.add(drum);
  const drum2 = drum.clone();
  drum2.position.z += 0.1;
  set.add(drum2);

  // Palms on a triangular grid, kept off the track, paths, channel and yard.
  const rand = seeded(7);
  const SP_X = 0.44;
  const SP_Z = 0.38;
  const clear = (x, z) => {
    if (Math.abs(z - TRACK_Z) < TRACK_W / 2 + 0.17) return false;
    if (Math.abs(x - CHANNEL_X) < CHANNEL_W / 2 + 0.2) return false;
    if (z > TRACK_Z) {
      if (Math.abs(x - PATH_OUT_X) < PATH_W / 2 + 0.14 && z < COLLECT_Z + 0.2) return false;
      if (Math.abs(x - PATH_BACK_X) < PATH_W / 2 + 0.16) return false;
      if (x > PATH_BACK_X && x < PATH_OUT_X + 0.2 && Math.abs(z - COLLECT_Z) < PATH_W / 2 + 0.14) return false;
    }
    if (x < YARD_X + 0.55 && z < TRACK_Z && z > TRACK_Z - 1.32) return false;
    return x > X0 + 0.12 && x < X1 - 0.12 && z > Z0 + 0.1 && z < Z1 - 0.1;
  };
  const spots = [];
  let row = 0;
  for (let z = Z0 + 0.16; z < Z1; z += SP_Z, row++) {
    for (let x = X0 + 0.16 + (row % 2) * (SP_X / 2); x < X1; x += SP_X) {
      const jx = x + (rand() - 0.5) * 0.02;
      const jz = z + (rand() - 0.5) * 0.02;
      if (clear(jx, jz)) spots.push({ x: jx, z: jz, row });
    }
  }

  // The three palms nearest the stress point are the ones the system flags.
  const byStress = [...spots].sort(
    (a, b) => Math.hypot(a.x - STRESS_AT.x, a.z - STRESS_AT.y) - Math.hypot(b.x - STRESS_AT.x, b.z - STRESS_AT.y)
  );
  const stressed = new Set(byStress.slice(0, 3));

  // Planting rows: a low earth ridge under each run of palms.
  const ridgeMat = clayMat(0xd6c5a7, 0.97);
  const rows = new Map();
  spots.forEach((s) => {
    if (!rows.has(s.row)) rows.set(s.row, []);
    rows.get(s.row).push(s);
  });
  rows.forEach((list) => {
    list.sort((a, b) => a.x - b.x);
    let run = [list[0]];
    const flush = () => {
      if (run.length < 2) return;
      const x0 = run[0].x - 0.14;
      const x1 = run[run.length - 1].x + 0.14;
      const z = run.reduce((acc, s) => acc + s.z, 0) / run.length;
      const ridge = shadowed(
        new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.022, 0.12), ridgeMat),
        false,
        true
      );
      ridge.position.set((x0 + x1) / 2, FLOOR_Y + 0.02, z);
      set.add(ridge);
    };
    for (let i = 1; i < list.length; i++) {
      if (list[i].x - list[i - 1].x > SP_X * 1.5) {
        flush();
        run = [];
      }
      run.push(list[i]);
    }
    flush();
  });

  const palmNames = ["estate/tree_palmShort", "estate/tree_palmDetailedShort", "estate/tree_palmShort"];
  const palmSrc = palmNames.map((n) => {
    const inner = kit[n].scene.clone(true);
    fitToHeight(inner, 0.46, 0.46);
    const g = new THREE.Group();
    g.add(inner);
    return g;
  });
  // Stressed fronds lean from sage towards a dry sand: a cue, not an alarm.
  const tiredCache = new Map();
  const tire = (root) => {
    root.traverse((n) => {
      if (!n.isMesh) return;
      const m = n.material;
      if (!tiredCache.has(m)) {
        const next = m.clone();
        if (/leaf/i.test(m.name)) next.color.lerp(new THREE.Color(0xd8c08f), 0.75);
        tiredCache.set(m, next);
      }
      n.material = tiredCache.get(m);
    });
  };
  spots.forEach((s, i) => {
    const p = palmSrc[i % palmSrc.length].clone(true);
    p.position.set(s.x, FLOOR_Y + 0.02, s.z);
    p.rotation.y = rand() * Math.PI * 2;
    p.scale.setScalar(0.9 + rand() * 0.22);
    if (stressed.has(s)) tire(p);
    set.add(p);
  });

  // The copper rings: a steady band at each flagged base and a ripple that
  // spreads from it, with a soft halo on the ground under the group.
  const ringMat = new THREE.MeshBasicMaterial({
    color: PALETTE.coralHot,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const rippleMats = [];
  const ripples = [];
  const flagged = [...stressed];
  flagged.forEach((s, i) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.18, 48), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(s.x, FLOOR_Y + 0.045, s.z);
    ring.renderOrder = 5;
    ring.userData.noAO = true;
    set.add(ring);
    const rm = ringMat.clone();
    rippleMats.push(rm);
    const ripple = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.19, 48), rm);
    ripple.rotation.x = -Math.PI / 2;
    ripple.position.copy(ring.position);
    ripple.renderOrder = 5;
    ripple.userData.noAO = true;
    ripple.userData.phase = i * 0.33;
    ripples.push(ripple);
    set.add(ripple);
  });
  const centre = flagged.reduce((acc, s) => acc.add(new THREE.Vector3(s.x, 0, s.z)), new THREE.Vector3()).divideScalar(flagged.length);
  const haloMat = new THREE.MeshBasicMaterial({
    map: radialTexture(),
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(centre.x, FLOOR_Y + 0.04, centre.z);
  halo.renderOrder = 4;
  halo.userData.noAO = true;
  set.add(halo);
  const warm = new THREE.PointLight(PALETTE.coralHot, 0, 1.1, 2);
  warm.position.set(centre.x, FLOOR_Y + 0.55, centre.z);
  set.add(warm);

  // The tractor and its round: out of the yard, east on the track, down the
  // harvest path to the flagged palms, along the collection road and home up
  // the channel side.
  const tractorSrc = kit["estate/tractor"].scene;
  const tbb = new THREE.Box3().setFromObject(tractorSrc);
  const tsize = tbb.getSize(new THREE.Vector3());
  tractorSrc.scale.setScalar(0.48 / Math.max(tsize.x, tsize.z));
  const tbb2 = new THREE.Box3().setFromObject(tractorSrc);
  const tc = tbb2.getCenter(new THREE.Vector3());
  tractorSrc.position.set(-tc.x, -tbb2.min.y, -tc.z);
  const tractor = new THREE.Group();
  tractor.add(tractorSrc);
  tractor.name = "tractor";
  set.add(tractor);

  const r = 0.2;
  const yardZ = TRACK_Z - 0.5;
  const round = track()
    .line(YARD_X, yardZ)
    .arc(YARD_X + 0.15, yardZ + 0.25, 0.25, -Math.PI / 2, 0, 10)
    .arc(YARD_X + 0.65, TRACK_Z - 0.25, 0.25, Math.PI, Math.PI / 2, 10)
    .arc(PATH_OUT_X - r, TRACK_Z + r, r, -Math.PI / 2, 0, 10)
    .arc(PATH_OUT_X - r, COLLECT_Z - r, r, 0, Math.PI / 2, 10)
    .arc(PATH_BACK_X + r, COLLECT_Z - r, r, Math.PI / 2, Math.PI, 10)
    .arc(PATH_BACK_X - r, TRACK_Z + r, r, 0, -Math.PI / 2, 10)
    .arc(YARD_X, TRACK_Z - 0.25, 0.25, Math.PI / 2, Math.PI * 1.5, 18).pts;
  const path = floorPath(round);
  // Arc length of the stop beside the flagged palms.
  let sStop = 0;
  let best = Infinity;
  for (let s = 0; s < path.length * 0.6; s += 0.01) {
    const p = path.at(s);
    const d = Math.hypot(p.x - PATH_OUT_X, p.z - STRESS_AT.y);
    if (d < best) {
      best = d;
      sStop = s;
    }
  }

  /** Distance along a leg with a gentle start and stop, linear between. */
  const leg = (k) => {
    const a = 0.18;
    const v = 1 / (1 - a);
    if (k <= 0) return 0;
    if (k >= 1) return 1;
    if (k < a) return (v * k * k) / (2 * a);
    if (k > 1 - a) return 1 - (v * (1 - k) * (1 - k)) / (2 * a);
    return v * (k - a / 2);
  };
  const OUT0 = 1.7;
  const OUT1 = 5.0;
  const BACK0 = 7.4;
  const BACK1 = 11.6;
  const along = (t) => {
    if (t < OUT0) return 0;
    if (t < OUT1) return sStop * leg((t - OUT0) / (OUT1 - OUT0));
    if (t < BACK0) return sStop;
    if (t < BACK1) return sStop + (path.length - sStop) * leg((t - BACK0) / (BACK1 - BACK0));
    return path.length - 0.0001;
  };

  function update(time) {
    const t = ((time % LOOP) + LOOP) % LOOP;

    const s = along(t);
    const p = path.at(s);
    tractor.position.set(p.x, FLOOR_Y + 0.004, p.z);
    tractor.rotation.y = path.heading(s);
    // On the raised paths the tractor rides the same few millimetres higher.
    if (p.z > TRACK_Z + TRACK_W / 2) tractor.position.y = FLOOR_Y + 0.022;

    // Copper: in as the stress is found, out once the tractor has been there.
    const glow = ramp(t, 0.7, 1.5) * (1 - ramp(t, 6.4, 7.6));
    const breathe = 0.85 + Math.sin(t * 3.2) * 0.15;
    ringMat.opacity = glow * 0.95;
    haloMat.opacity = glow * 0.5 * breathe;
    warm.intensity = glow * 0.45;
    ripples.forEach((rp, i) => {
      const k = (((t * 0.8 + rp.userData.phase) % 1) + 1) % 1;
      rp.scale.setScalar(1 + k * 1.3);
      rippleMats[i].opacity = glow * (1 - k) * 0.7;
    });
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
 * Mounts the field scene into a container.
 *
 * @param {HTMLElement} container Sized element to render into.
 * @param {{startTime?: number}} [opts] Loop time of the first frame, matched to
 *   the still image so the live scene takes over without a jump.
 * @returns {ReturnType<typeof createMiniStage>}
 */
export function mount(container, { startTime = 0 } = {}) {
  return createMiniStage(container, {
    build: buildEstate,
    view: {
      target: [0.1, 0.25, -0.15],
      distance: 12.9,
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
