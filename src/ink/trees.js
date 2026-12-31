// Street trees and woods as dabs of ink: one flat brush mark each, a crown of leaf dots over a short trunk.
import * as THREE from 'three';
import {COMMON, VE} from './glsl.js';
import {uniforms} from './palette.js';
const TILE = 16;
// list: numbers in fours: x, z (units), height of the ground (metres), size of the crown (metres). ground < -900 means: stand on the hills.
export async function trees(list, pause = null){ // pause: lets a frame through now and then
  const group = new THREE.Group(), tiles = new Map(), n = list.length / 4;
  for (let i = 0; i < n; i++) { const k = Math.floor(list[i * 4] / TILE) + ',' + Math.floor(list[i * 4 + 1] / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = []); t.push(i * 4); }
  const quad = new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3), index = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
  const material = new THREE.ShaderMaterial({uniforms, side: THREE.DoubleSide, vertexShader: COMMON + /* glsl */`
    attribute vec4 tree; varying vec2 vUv2; varying float vSeed, vPx, vLit, vBush;
    void main(){ vSeed = fract(dot(tree.xy, vec2(12.71, 7.37))); vBush = step(tree.w, 0.); float s = abs(tree.w) * .01 * (.85 + .4 * vSeed), y = (tree.z < -900. ? ground(tree.xy) : max(tree.z * .01, ground(tree.xy))) * ${VE}; vec3 base = vec3(tree.x, y - .01, tree.y), to = cameraPosition - base; float d = length(to); vec3 r = normalize(vec3(to.z, 0., -to.x));
      float px = d * uView.w; vPx = px / s; if (px > s * 1.4 || d > 130.) { gl_Position = vec4(2., 2., 2., 1.); return; } vUv2 = position.xy; vLit = dot(normalize(vec3(r.x, 0., r.z)), uSunDir);
      vec3 p = base + r * position.x * s * mix(.62, 1.15, vBush) * (vSeed > .5 ? 1. : -1.) + vec3(0., position.y * s * mix(1.28, .95, vBush) * ${(VE * .8).toFixed(3)}, 0.); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, fragmentShader: COMMON + /* glsl */`
    varying vec2 vUv2; varying float vSeed, vPx, vLit, vBush;
    void main(){
      vec2 p = vUv2; float o = vSeed * 60.; vec2 q = vec2(p.x, (p.y - mix(.62, .3, vBush)) / mix(.42, .55, vBush)); float close_ = exp2(clamp(floor(log2(.03 / vPx)), 0., 5.)); float edge = quick(p * 5. + o) * .34 + quick(p * 13. * close_ + o * 3.) * .3 * smoothstep(.09, .02, vPx);
      float crown = 1.12 - length(q * vec2(1.05, 1.) + vec2(.18 * sin(o), 0.)) - edge; crown = max(crown, .62 - length((q - vec2(.42 * cos(o * 3.), -.25)) * vec2(1.2, 1.7)) - edge * .7);
      float trunk = .045 + .05 * smoothstep(.5, 0., p.y) - abs(p.x - .1 * sin(p.y * 6. + o) * p.y); bool wood_ = vBush < .5 && trunk > 0. && p.y < .55 && vPx < .16; if (crown < 0. && !wood_) discard;
      float leaf = quick(p * vec2(17., 21.) * close_ + o * 5.) * .7 + quick(p * 9. + o) * .3, shade = smoothstep(.75, -.65, q.y + q.x * vLit * .8 + (quick(p * 4. + o) - .5) * 1.1); vec3 green = mix(mix(uMid, uLow, .45 * hash1(vSeed * 7.)), uShade, .3 + .4 * shade); vec3 col = mix(uPaper, green, clamp(uWash * .55 + .4, 0., .95));
      float detail = smoothstep(.12, .03, vPx), ink = mix(.32 + .3 * shade, smoothstep(.56 - .22 * shade, .66 - .2 * shade, leaf) * (.4 + .45 * shade), detail); ink = max(ink, smoothstep(.1, .0, crown) * .5 * detail); if (crown < 0.) ink = .72;
      gl_FragColor = vec4(mix(col, uInk, ink * uLine * mix(1., .2 + .4 * (1. - shade) * smoothstep(.12, .0, crown) + .1 * detail, uFlip)), .02);
    }`});
  const list2 = []; for (const t of tiles.values()) { if (pause && list2.length % 6 === 5) await pause(); const a = new Float32Array(t.length * 4), g = new THREE.InstancedBufferGeometry(), box = new THREE.Box3(), v = new THREE.Vector3(); let r = 5; for (let i = t.length - 1; i > 0; i--) { r = r * 16807 % 2147483647; const j = r % (i + 1), k = t[i]; t[i] = t[j]; t[j] = k; } t.forEach((o, i) => { for (let k = 0; k < 4; k++) a[i * 4 + k] = list[o + k]; box.expandByPoint(v.set(list[o], 0, list[o + 1])); }); box.max.y = 5;
    g.setAttribute('position', quad); g.setIndex(index); g.setAttribute('tree', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = t.length; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1; const m = new THREE.Mesh(g, material); m.matrixAutoUpdate = false; group.add(m); list2.push({g, n: t.length, c: g.boundingSphere.center, r: g.boundingSphere.radius}); }
  let part = 1; // grow: 0 to 1, how many trees are painted yet
  group.quality = p => { part = p; }; group.grow = 1; group.update = camera => { const e = camera.position; for (const t of list2) { const d = Math.max(0, e.distanceTo(t.c) - t.r); t.g.instanceCount = Math.ceil(t.n * part * group.grow * (d > 60 ? .3 : d > 30 ? .6 : 1)); } };
  return group;
}
