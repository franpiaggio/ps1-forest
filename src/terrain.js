// Shared terrain height field. The SAME formula lives in JS (trees, grass
// placement, the player's feet, collision) and GLSL (the ground mesh + grass),
// so every system sits on exactly the same rolling hills. A few sine octaves —
// trivially identical across JS and GLSL, and smooth.

// The creek meanders across the valley. The same floodplain goes dry
// in the meadow and autumn hollow. Distance is measured from its centre.
export function creekZ(x) {
  return -5.65 + 2.4*Math.sin(x*.18) + 1.15*Math.sin(.39*x);
}
export function creekDistance(x,z) {
  const d = (z-creekZ(x))/48;
  return Math.abs(d-Math.round(d))*48;
}
export function creekWidth(x) { return 1.56+.34*Math.sin(.37*x+2); }
export function terrainHeight(x,z) {
  const d=creekDistance(x,z);
  const k=Math.min(1,Math.max(0,(d-2.1)*.26));
  const h=hill(x,z);
  return h+(1-k*k*(3-2*k))*(.12-h);
}
function hill(x,z) {
  return 2.6 * Math.sin(0.021 * x) * Math.cos(0.018 * z)
       + 1.3 * Math.sin(0.052 * x + 0.041 * z)
       + 0.6 * Math.cos(0.090 * z - 0.070 * x);
}

// GLSL twin of terrainHeight + a finite-difference normal, injected into the
// ground and grass vertex shaders.
export const TERRAIN_GLSL = /* glsl */ `
  float creekDistance(vec2 p) {
    float z = -5.65 + 2.4*sin(p.x*.18) + 1.15*sin(p.x*.39);
    return abs(mod(p.y-z+24.,48.)-24.);
  }
  float creekWidth(float x){ return 1.56+.34*sin(.37*x+2.); }
  float terrainH(vec2 p) {
    float k=smoothstep(2.1,2.1+1./.26,creekDistance(p));
    return mix(.12, 2.6 * sin(0.021 * p.x) * cos(0.018 * p.y)
         + 1.3 * sin(0.052 * p.x + 0.041 * p.y)
         + 0.6 * cos(0.090 * p.y - 0.070 * p.x),k);
  }
  vec3 terrainNormal(vec2 p) {
    float e = 0.6;
    float hL = terrainH(p - vec2(e, 0.0));
    float hR = terrainH(p + vec2(e, 0.0));
    float hD = terrainH(p - vec2(0.0, e));
    float hU = terrainH(p + vec2(0.0, e));
    return normalize(vec3(hL - hR, 2.0 * e, hD - hU));
  }
`;
