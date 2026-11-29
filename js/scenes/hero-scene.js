/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Hero scene loader for the sector pages.
 *
 * Markup carries a still image of the scene inside [data-scene="<name>"]. The
 * still is the poster, the no-WebGL picture and the reduced-motion picture all
 * at once, so this loader only ever adds to it: when the hero comes near the
 * viewport it fetches three.js and js/scenes/<name>.js, and once the first live
 * frame is drawn the canvas fades in over the still. Any failure on the way
 * leaves the still exactly where it was.
 *
 * A scene module exports `mount(container, {startTime})` and resolves to a
 * mini-stage handle (see mini-stage.js).
 */

/** Cache-bust for the scene modules, bumped together with this file. */
const SCENE_VERSION = 6;

function webglAvailable() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

async function boot(host) {
  const name = host.dataset.scene;
  const startTime = Number(host.dataset.sceneStart || 0);
  try {
    const mod = await import(`./${name}.js?v=${SCENE_VERSION}`);
    const stage = await mod.mount(host, { startTime });
    // A wide signature frame can ask for a closer crop of the same set.
    const narrow = !window.matchMedia("(min-width: 961px)").matches;
    const zoom = Number((narrow && host.dataset.sceneZoomNarrow) || host.dataset.sceneZoom || 1);
    if (zoom !== 1 && stage.camera) {
      stage.camera.zoom = zoom;
      stage.camera.updateProjectionMatrix();
    }
    // ...and can slide the set sideways to leave room for notes beside it.
    // The offset is a fraction of the frame, so it holds through resizes.
    const shift = Number(host.dataset.sceneShift || 0);
    if (shift && stage.camera && !narrow) {
      stage.camera.setViewOffset(1, 1, shift, 0, 1, 1);
    }
    // Draw before revealing, so the fade never shows an empty canvas.
    stage.renderAt(startTime);
    requestAnimationFrame(() => host.classList.add("is-live"));
    stage.start();
    // ?scenedebug exposes the handle, for regenerating the still image.
    if (new URLSearchParams(location.search).has("scenedebug")) host.stage = stage;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    motion.addEventListener?.("change", () => {
      if (motion.matches) {
        host.classList.remove("is-live");
        stage.dispose();
      }
    });
  } catch (err) {
    console.warn(`Scene "${name}" unavailable, keeping the still:`, err?.message || err);
    host.classList.remove("is-live");
  }
}

document.querySelectorAll("[data-scene]").forEach((host) => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduced || !webglAvailable() || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      io.disconnect();
      boot(host);
    },
    { rootMargin: "300px 0px" }
  );
  io.observe(host);
});
