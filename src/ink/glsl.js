// Shared drawing rules: every surface mixes ground (paper), washes, shade and ink. The palette decides what paper and ink are.
export const VE = 1.55; // hills and houses are drawn taller than they are, as in the old paintings
export const COMMON = /* glsl */`
precision highp float; precision highp sampler3D;
uniform vec3 uPaper, uInk, uLow, uMid, uHigh, uShade, uRed, uRedDark, uWater, uLamp, uSunDir, uLight;
uniform float uDawn, uLine, uWash, uShadeAmt, uLamps, uFlip, uTime;
uniform vec4 uView; // picture width, height, pixels per CSS pixel, size of a pixel one unit away
uniform sampler2D tPen; // r fine noise, g soft noise, b clouds, a white noise
uniform sampler2D uHeight, uLines; uniform vec4 uMap; // west, south, 1/width, 1/height (in units of 100 m)
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash1(float n){ return fract(sin(n) * 43758.5453); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
float quick(vec2 p){ return texture2D(tPen, p / 128.).r; } // noise with one bump per unit, from a picture
float cloud(vec2 p){ return texture2D(tPen, p / 8.).b; }
vec2 mapUv(vec2 xz){ return vec2((xz.x - uMap.x) * uMap.z, (-xz.y - uMap.y) * uMap.w); }
float ground(vec2 xz){ return texture2D(uHeight, mapUv(xz)).r; }
`;
// Fog: how thick it is at a point. Shared by the big fog pass and by the threads, which are drawn after it.
export const FOG = /* glsl */`
  uniform sampler3D tNoise; uniform float uFogAmt; const float TOP = 1.75 * ${VE};
  // Fog lies over the ocean, squeezes through the strait, thins out in the Bay, and leaves long low bands between the hills of the city.
  float cover(vec2 p){ float gate = exp(-pow((p.y - .3) / 11., 2.)), west = smoothstep(22., -16., p.x), strait = exp(-pow((p.y - .1 + p.x * .05) / 7.5, 2.)) * smoothstep(52., 0., p.x); return clamp(max(west * mix(.5, 1., gate), strait), 0., 1.); }
  float dens(vec3 p){
    vec3 q = vec3(p.x - uTime * .1, p.y, p.z); float n = texture(tNoise, vec3(q.x * .012, p.y * .02 + uTime * .0012, q.z * .024)).r, m = texture(tNoise, vec3(q.x * .045, p.y * .16, q.z * .085) + 3.1).r;
    float c = cover(p.xz) * uFogAmt, top = TOP * (c * 1.2 - .3) * (.4 + 1.1 * n), sea = clamp((top - p.y) / .75 + (m - .5) * 2.2, 0., 1.) * smoothstep(.02, .3, c) * mix(.3, 1., smoothstep(.34, .5, n));
    float hang = .75 + 1.1 * n, band = smoothstep(.5, .72, n * .55 + m * .45) * smoothstep(.42, 0., abs(p.y - hang) - .1) * .3 * (.1 + .8 * uFogAmt);
    return max(sea, band);
  }`;
// The opening: ink spreads over blank paper from a point. land first, then lines, then colour. x is the stage at this place (below 0 = still paper).
export const REVEAL = /* glsl */`
  uniform vec4 uReveal; uniform float uBlank;
  float stage(vec3 P, float torn){ float r = log2(1. + distance(P.xz, uReveal.yz) / 3.) / 6.2; return uReveal.x * 1.75 - r + (torn - .5) * .16; }`;
