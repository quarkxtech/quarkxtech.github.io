/* Copyright (c) 2026 QuarkX Sdn. Bhd. (202501056786 / 1658192-K). All rights reserved. */

/*
 * Final grade, applied after tone mapping in display space.
 *
 * ACES greys and cools a high-key scene: the clay ground comes out a flat
 * stone grey a shade off the page's own paper, and every form sits within a
 * few percent of its neighbour. This pass puts the warmth back and gives the
 * clay a little more modelling, without touching the palette itself:
 *
 *   - a white balance that lands the rendered ground on the page's paper
 *     tone, so the diorama and the HTML scrims read as one sheet
 *   - a gentle contrast curve pivoted at that paper tone, so the background
 *     holds and only the forms on it gain depth (shadows a touch deeper,
 *     lit faces a touch brighter)
 *   - a small saturation lift, enough for the clay and copper to read as
 *     warm rather than beige, well short of colourful
 */

/**
 * Shader definition in the shape ShaderPass expects.
 *
 * @type {{uniforms: object, vertexShader: string, fragmentShader: string}}
 */
export const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    // Rendered ground (about 230,226,219) mapped one step below the paper,
    // about (233,223,208), so the clay forms stand off a ground of their own.
    uBalance: { value: [1.026, 1.0, 0.968] },
    uPivot: { value: 0.88 },
    uContrast: { value: 1.32 },
    uSaturation: { value: 1.16 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uBalance;
    uniform float uPivot;
    uniform float uContrast;
    uniform float uSaturation;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb * uBalance;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // Contrast on luminance only, so the curve never shifts hue.
      float l2 = uPivot + (l - uPivot) * uContrast;
      col *= l2 / max(l, 1e-4);
      col = mix(vec3(l2), col, uSaturation);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), c.a);
    }
  `,
};
