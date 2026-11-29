/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Scroll choreography: where the camera and the sun are, for a given progress.
 *
 * This is the one place that turns scroll progress into a shot. It owns the
 * hero framing, the glide along the path, the arrival orbit at the edge station
 * and the sideways offset that keeps the diorama clear of the text column.
 */

import * as THREE from "three";
import { CORE_POS, MOBILE_BREAKPOINT } from "./world.js?v=6";

/**
 * The camera stops short of the very end of the curve so the station is seen
 * from in front rather than from directly overhead.
 */
const PATH_END = 0.96;

/** The signal head runs slightly ahead of the camera, so it arrives on screen. */
const HEAD_LEAD = 0.045;

/**
 * One subject per step, as [progress, x, z]: the town, the plant, the check
 * grid and the edge room. The camera leans towards whichever is current, so
 * no frame of the scroll is only road and ground.
 */
const SUBJECTS = [
  [0.0, 4, -14],
  [0.28, 4, -30],
  [0.38, 32, -106],
  [0.52, 30, -114],
  [0.6, -20, -168],
  [0.8, -22, -178],
  [0.88, 9, -232],
  [1.0, 0, -270],
];

/**
 * Subject anchor for a scroll progress, eased between neighbouring keys.
 *
 * @param {number} p Progress, 0 to 1.
 * @param {THREE.Vector3} out Vector to write into.
 * @returns {THREE.Vector3} `out`.
 */
function subjectAt(p, out) {
  let i = 0;
  while (i < SUBJECTS.length - 2 && p > SUBJECTS[i + 1][0]) i++;
  const [p0, x0, z0] = SUBJECTS[i];
  const [p1, x1, z1] = SUBJECTS[i + 1];
  const t = THREE.MathUtils.smootherstep(p, p0, p1);
  return out.set(x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t);
}

/**
 * Creates the camera rig.
 *
 * @param {object} deps Rig dependencies.
 * @param {THREE.Curve<THREE.Vector3>} deps.curve Ground path to glide along.
 * @param {THREE.PerspectiveCamera} deps.camera Camera to drive.
 * @param {THREE.DirectionalLight} deps.sun Key light, kept over the camera focus.
 * @returns {{headPos: THREE.Vector3, update: (elapsed: number, progress: number, mouse: THREE.Vector2) => number}}
 *   Rig handle. `headPos` is the signal head's world position, rewritten each update.
 */
export function createCameraRig({ curve, camera, sun }) {
  const focus = new THREE.Vector3();
  const headPos = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const tangent = new THREE.Vector3();
  const subject = new THREE.Vector3();

  /**
   * Places the camera and the sun for one frame.
   *
   * @param {number} elapsed Seconds since start, for the idle drift.
   * @param {number} progress Scroll progress through the journey, 0 to 1.
   * @param {THREE.Vector2} mouse Smoothed pointer position in clip space.
   * @returns {number} Signal head position along the path, 0 to 1.
   */
  function update(elapsed, progress, mouse) {
    const pathU = Math.min(progress * PATH_END, PATH_END);
    const headU = Math.min(pathU + HEAD_LEAD, 0.999);

    const heroAmt = 1 - THREE.MathUtils.smoothstep(progress, 0, 0.06);
    // The arrival turn is spread across the whole of step 4 (from 0.84), so
    // it reads as a slow settle rather than a whip-spin in the last few
    // percent of the scroll.
    const endAmt = THREE.MathUtils.smoothstep(progress, 0.84, 1);

    curve.getPointAt(pathU, focus);
    curve.getTangentAt(pathU, tangent);
    curve.getPointAt(headU, headPos);

    // Lean the shot towards the current step's subject; harder on a phone,
    // where the frame is narrow and the road alone would fill it.
    const narrow = window.innerWidth <= MOBILE_BREAKPOINT;
    const lean = (narrow ? 0.78 : 0.5) * (1 - heroAmt) * (1 - endAmt);
    focus.lerp(subjectAt(progress, subject), lean);

    // World-fixed azimuth with one slow, even drift across the whole journey.
    // Deliberately not coupled to the path tangent: coupling makes the camera
    // whip-turn every time the road bends.
    const az =
      -0.78 +
      pathU * 1.05 +
      Math.sin(elapsed * 0.1) * 0.03 * heroAmt +
      mouse.x * 0.05;
    // Portrait phones: the copy takes the top third, so the camera stands a
    // little further back and aims a little higher, which settles the focus
    // into the lower part of the frame. Zero on any landscape screen.
    const portrait =
      window.innerWidth <= MOBILE_BREAKPOINT
        ? THREE.MathUtils.clamp((1 - camera.aspect) / 0.55, 0, 1)
        : 0;
    const radius = (33 + heroAmt * 12 - endAmt * 13) * (1 - portrait * 0.16);
    const height = (52 + heroAmt * 28 - endAmt * 24 - mouse.y * 2.4) * (1 - portrait * 0.12);

    camPos.set(
      focus.x + Math.sin(az) * radius,
      height,
      focus.z + Math.cos(az) * radius
    );

    lookPos.copy(focus).addScaledVector(tangent, 7);
    // During the hero, tilt up so the town settles into the lower frame.
    lookPos.y += heroAmt * 8;
    lookPos.lerp(CORE_POS, endAmt);
    lookPos.y += portrait * 7;

    if (endAmt > 0) {
      const oa = az + elapsed * 0.015 * endAmt;
      camPos.x = THREE.MathUtils.lerp(camPos.x, CORE_POS.x + Math.sin(oa) * 25, endAmt);
      camPos.z = THREE.MathUtils.lerp(camPos.z, CORE_POS.z + Math.cos(oa) * 25, endAmt);
    }

    // Keep the diorama clear of the text column: shift the look target screen
    // left so the scene composes into the right two thirds.
    if (window.innerWidth > MOBILE_BREAKPOINT) {
      const dirX = lookPos.x - camPos.x;
      const dirZ = lookPos.z - camPos.z;
      const len = Math.hypot(dirX, dirZ) || 1;
      // Camera-right on the ground plane is (-dirZ, dirX) / len.
      const shift = -(7 + heroAmt * 2.5) * (1 - endAmt * 0.6);
      lookPos.x += (-dirZ / len) * shift;
      lookPos.z += (dirX / len) * shift;
    }

    camera.position.copy(camPos);
    camera.lookAt(lookPos);

    // A slightly lower key than straight overhead, so shadows have length and
    // the facades facing the camera separate from the roofs.
    sun.position.set(focus.x + 34, 40, focus.z + 26);
    sun.target.position.copy(focus);

    return headU;
  }

  return { headPos, update };
}
