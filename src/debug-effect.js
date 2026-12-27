import { Effect } from 'postprocessing';
import * as THREE from 'three';
// ── 15-bit quantise + 4×4 Bayer ordered dither (postprocessing Effect) ───────
const PS1_FRAG = /* glsl */`
uniform float uLevels;
uniform float uDither;

// Compact 4×4 Bayer, returns 0..1.
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }

void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
  // Dither amplitude is one quantisation step, so it nudges values across colour
  // bands without adding visible noise on flat areas.
  float d = (bayer4(gl_FragCoord.xy) - 0.5) * uDither;
  vec3 c = floor(inputColor.rgb * uLevels + 0.5 + d) / uLevels;
  outputColor = vec4(clamp(c, 0.0, 1.0), inputColor.a);
}`;

export class PS1Effect extends Effect {
  // 32 levels = true 5-bit-per-channel (15-bit colour). dither ~0.8 is a gentle,
  // tasteful grain rather than the heavy shimmer of a full-step dither.
  constructor({ levels = 56, dither = 0 } = {}) {
    super('PS1Effect', PS1_FRAG, {
      uniforms: new Map([
        ['uLevels', new THREE.Uniform(levels)],
        ['uDither', new THREE.Uniform(dither)],
      ]),
    });
  }
  get levels() { return this.uniforms.get('uLevels').value; }
  set levels(v) { this.uniforms.get('uLevels').value = v; }
  get dither() { return this.uniforms.get('uDither').value; }
  set dither(v) { this.uniforms.get('uDither').value = v; }
}
