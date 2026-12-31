// How built parts are painted: pigment, sun, soft shadow, then the pen.
import * as THREE from 'three';
import {COMMON} from './glsl.js';
import {uniforms} from './palette.js';
Object.assign(uniforms, {uPig: {value: .92}, uPigTint: {value: new THREE.Color(1, 1, 1)}, tShadow: {value: null}, uShadowM: {value: new THREE.Matrix4()}, uShadowOn: {value: 0}});
export const SHADOW = /* glsl */`
  uniform sampler2D tShadow; uniform mat4 uShadowM; uniform float uShadowOn;
  float sunlight(vec3 p, vec3 n){ if (uShadowOn < .5) return 1.; vec4 s = uShadowM * vec4(p + n * .0035, 1.); vec3 q = s.xyz / s.w * .5 + .5; if (q.x < .0 || q.x > 1. || q.y < 0. || q.y > 1. || q.z > 1.) return 1.; float a = 0., t = 1. / 2048.; vec2 r = (vec2(hash(p.xz * 731.), hash(p.zy * 517.)) - .5) * t * 1.6; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) a += step(q.z - .0011, texture2D(tShadow, q.xy + (vec2(i, j) * 1.5) * t + r).r); return a / 9.; }`;
const FRAG = COMMON + SHADOW + /* glsl */`
  uniform float uPig; uniform vec3 uPigTint; varying vec3 vC, vN2, vAt, vL; varying float vK;
  void main(){
    vec3 n = normalize(vN2); float px = max(length(fwidth(vL)), 1e-6) * 100.; // metres in a pixel
    float lit = max(dot(n, uSunDir), 0.); float s = sunlight(vAt, n) * smoothstep(.02, .3, lit); vec3 c = vC; float ink = 0.;
    float blot = fbm(vAt.xz * 42. + vAt.y * 37.); c *= .93 + .14 * blot;
    if (vK > .5 && vK < 1.5 || vK > 2.5 && vK < 3.5) { float y = vL.y * 100. / (vK > 2. ? .26 : .19), f = fract(y); if (vK > 2.) f = fract(y); ink = (1. - smoothstep(.06, .06 + px / .19 * 1.4, min(f, 1. - f))) * .3 * (1. - smoothstep(.02, .09, px)); if (vK > 2.) { float x = fract(vL.x * 100. / .3 + floor(y) * .5); ink = max(ink, (1. - smoothstep(.05, .05 + px / .3 * 1.4, min(x, 1. - x))) * .24 * (1. - smoothstep(.02, .09, px))); } }
    if (vK > 1.5 && vK < 2.5) { float sky = .5 + .5 * noise(vec2(vAt.x * 60. + vAt.z * 60., vAt.y * 25.)); c = mix(c, vec3(.86, .92, .95), sky * .45); s = mix(s, 1., .5); }
    if (vK > 3.5 && vK < 4.5) { vec2 q = vec2(length(vL.xz) , vL.y) * 100. / vec2(.35, .28); float y = fract(vL.y * 100. / .3), x = fract((vL.z) * 100. / .4 + floor(vL.y * 100. / .3) * .5); ink = ((1. - smoothstep(.08, .08 + px / .3 * 1.4, y)) * .4 + (1. - smoothstep(.05, .05 + px / .4 * 1.4, x)) * .25) * (1. - smoothstep(.03, .14, px)); }
    if (vK > 4.5 && vK < 5.5) { float y = vL.y * 100. / .1, x = (vL.x + vL.z) * 100. / .28 + floor(y) * .5; ink = max(1. - smoothstep(.1, .1 + px / .1, fract(y)), 1. - smoothstep(.05, .05 + px / .28, fract(x))) * .35 * (1. - smoothstep(.015, .06, px)); }
    vec3 col = mix(uPaper, c * uPigTint, uPig); vec3 sh = mix(uShade, col, .42); col = mix(col, sh, (1. - s) * (.5 + .35 * uShadeAmt)); col = mix(col, col * vec3(1.03, 1.01, .95), s * .6);
    float under = 1. - smoothstep(-.9, .35, n.y); col = mix(col, sh, under * .18);
    gl_FragColor = vec4(mix(col, uInk, ink * uLine), 1.);
  }`;
export const solidMaterial = () => new THREE.ShaderMaterial({uniforms, polygonOffset: true, polygonOffsetFactor: 1.2, polygonOffsetUnits: 2, vertexShader: `attribute vec3 color; attribute float kind; varying vec3 vC, vN2, vAt, vL; varying float vK;
  void main(){ vC = color; vK = kind; vL = position; mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
  vN2 = normalize(mat3(M) * normal); vec4 w = M * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: FRAG});
// The pen: every edge as a thin ribbon. Lines get lighter with distance so that far things do not turn black.
export function penGeometry(edges){
  const n = edges.length / 7, a = new Float32Array(n * 12), b = new Float32Array(n * 12), c = new Float32Array(n * 12), ix = new Uint32Array(n * 6);
  for (let i = 0; i < n; i++) { const o = i * 7; for (let k = 0; k < 4; k++) { const j = i * 12 + k * 3; for (let q = 0; q < 3; q++) { a[j + q] = edges[o + q]; b[j + q] = edges[o + 3 + q]; } c[j] = k === 1 || k === 2 ? 1 : 0; c[j + 1] = k < 2 ? -1 : 1; c[j + 2] = edges[o + 6]; } ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('to', new THREE.BufferAttribute(b, 3)); g.setAttribute('corner', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
}
export const penUniforms = {uRes: {value: new THREE.Vector2(1440, 900)}, uPen: {value: 1}};
export const penMaterial = (o = {}) => new THREE.ShaderMaterial({uniforms: {...uniforms, ...penUniforms}, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`
  attribute vec3 to, corner; uniform vec2 uRes; uniform float uPen; varying float vA; varying vec3 vP;
  void main(){ mat4 M = modelMatrix;
  #ifdef USE_INSTANCING
    M = modelMatrix * instanceMatrix;
  #endif
    mat4 V = projectionMatrix * viewMatrix * M; vec4 A = V * vec4(position, 1.), B = V * vec4(to, 1.); float nz = .02; if (A.w < nz) A = mix(A, B, (nz - A.w) / (B.w - A.w + 1e-9)); if (B.w < nz) B = mix(B, A, (nz - B.w) / (A.w - B.w + 1e-9)); vec4 P = mix(A, B, corner.x);
    vec2 d = (B.xy / B.w - A.xy / A.w) * uRes; float len = length(d); d = d / max(len, 1e-4); vec2 nn = vec2(-d.y, d.x); vP = mix(position, to, corner.x) * 100.;
    float real = length(to - position) * projectionMatrix[1][1] * uRes.y * .5 / P.w; float wob = .75 + .5 * noise(vP.xy * 2.3 + vP.z);
    float w = corner.z * uPen * wob * clamp(1.5 - P.w * .12, .72, 1.5); vA = clamp(real / 9., .1, 1.) * clamp(1.15 - P.w * .1, .3, 1.) * clamp(corner.z, .35, 1.);
    P.xy += (nn * corner.y * w + d * (corner.x * 2. - 1.) * .4) / uRes * P.w * 1.; P.z -= .00002 * P.w; gl_Position = P; }`, fragmentShader: COMMON + /* glsl */`varying float vA; varying vec3 vP; void main(){ float dry = .72 + .4 * noise(vP.xy * 9. + vP.z * 7.); gl_FragColor = vec4(uInk, clamp(vA * dry * uLine, 0., 1.)); }`, ...o});
export function drawn(built, matrices){
  const g = new THREE.Group(), n = matrices?.length ?? 0, pen = penGeometry(built.edges); const s = n ? new THREE.InstancedMesh(built.solid, solidMaterial(), n) : new THREE.Mesh(built.solid, solidMaterial()), l = n ? new THREE.InstancedMesh(pen, penMaterial(), n) : new THREE.Mesh(pen, penMaterial());
  if (n) matrices.forEach((m, i) => { s.setMatrixAt(i, m); l.setMatrixAt(i, m); }); s.frustumCulled = l.frustumCulled = false; l.renderOrder = 2; s.userData.solid = true; g.add(s, l); return g;
}
