// Threads: cables, ropes, streets, the beam of the lighthouse. They are drawn after the fog, straight onto the finished picture, as clean unbroken lines that never get thinner than about a pixel. Each one works out for itself how much fog lies in front of it and what hides it.
import * as THREE from 'three';
import {COMMON, FOG, REVEAL} from './glsl.js';
import {uniforms} from './palette.js';
export const AFTER = COMMON + FOG + REVEAL + /* glsl */`
  float through(vec3 P){ vec3 d = P - cameraPosition; float L = length(d), T = 0.; for (int i = 0; i < 9; i++) { float a = (float(i) + .5) / 9.; T += dens(cameraPosition + d * a * a) * a * 2.; } return exp(-T / 9. * L * 1.15) * exp(-pow(L / 150., 1.6)); }`;
export const HIDDEN = /* glsl */`
  uniform sampler2D tDepth; uniform vec2 uNearFar; float behind(float w, float give){ float z = texture2D(tDepth, gl_FragCoord.xy / uView.xy).r, d = 1. / (1. / uNearFar.x - z * (1. / uNearFar.x - 1. / uNearFar.y)); return smoothstep(give * 2., give, w - d); }
  vec4 finish(vec3 c, float a){ c *= 1. + (quick(gl_FragCoord.xy / uView.z * .9) - .5) * .12; return vec4(mix(1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, 12.92 * c, step(c, vec3(.0031308))), a); }`;
// list: {a: [x, y, z], b: [x, y, z], w: width, order?: 0..1 when it appears, gap?: distance between neighbours, for thinning far away}. All in painting units.
// kind: 'red' | 'ink' | 'street' | 'lamp', or a uniform name. steps > 1 lets a thread swing (see swing()).
export function strands(list, {kind = 'red', min = 1.05, steps = 1, give = .02, fade = 1, show = {value: 9}, far = 400, near = 0} = {}){
  const g = new THREE.InstancedBufferGeometry(), p = [], ix = [], n = list.length; for (let i = 0; i <= steps; i++) { p.push(i / steps, -1, 0, i / steps, 1, 0); if (i) { const o = i * 2; ix.push(o - 2, o - 1, o, o, o - 1, o + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const a = new Float32Array(n * 4), b = new Float32Array(n * 4), c = new Float32Array(n * 3); list.forEach((l, i) => { a.set(l.a, i * 4); a[i * 4 + 3] = l.w; b.set(l.b, i * 4); b[i * 4 + 3] = l.gap ?? 9; c[i * 3] = l.order ?? 0; c[i * 3 + 1] = -99; });
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); const swing = new THREE.InstancedBufferAttribute(c, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('c', swing); g.instanceCount = n;
  const street = kind === 'street', color = {red: 'mix(uRed, uRedDark, .12)', ink: 'uInk', lamp: 'uLamp'}[kind] ?? kind, U = {uShow: show};
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: {...uniforms, ...U}, vertexShader: AFTER + /* glsl */`
    attribute vec4 a, b; attribute vec3 c; uniform float uShow; varying float vA, vX, vHalf2, vW2, vAlong, vGlow, vT;
    vec3 on(float t, float amp, float age){ vec3 p = mix(a.xyz, b.xyz, t); ${steps > 1 ? `float len = distance(a.xyz, b.xyz) * 64.5, f = clamp(260. / len, 5., 26.), s = sin(3.14159 * t) * cos(age * f) + .35 * sin(6.28318 * t) * cos(age * f * 2.) + .16 * sin(9.42478 * t) * cos(age * f * 3.); p.xz += vec2(.35, 1.) * s * amp * min(.02, len * .0004) * (1. + distance(p, cameraPosition) * .12);` : ''} return p; }
    void main(){
      float grow = clamp((uShow - c.x) / .05, 0., 1.), t = position.x * grow, age = uTime - c.y, amp = c.z * exp(-age * 1.15) * smoothstep(0., .04, age) * step(age, 7.); vec3 P = on(t, amp, age), Q = on(t + .04, amp, age), O = on(t - .04, amp, age); ${street ? `P.y = ground(P.xz) * 1.55 + .012;` : ''}
      vec4 A = projectionMatrix * viewMatrix * vec4(O, 1.), B = projectionMatrix * viewMatrix * vec4(Q, 1.), C = projectionMatrix * viewMatrix * vec4(P, 1.); float d = distance(P, cameraPosition);
      if (grow <= 0. || A.w < .03 || B.w < .03 || d > ${far.toFixed(1)}) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec2 r = normalize((B.xy / B.w - A.xy / A.w) * uView.xy + 1e-6), nn = vec2(-r.y, r.x); float k = projectionMatrix[1][1] * uView.y * .5 / C.w, px = a.w * k, w = max(px, ${street ? `(${min.toFixed(2)} + 3.6 * min(1., uLamps * 1.4))` : min.toFixed(2)} * uView.z);
      vHalf2 = w * .5; vX = position.y * (vHalf2 + 1.); C.xy += nn * vX * 2. / uView.xy * C.w; vW2 = C.w; vAlong = t * distance(a.xyz, b.xyz); vGlow = min(1., amp); vT = stage(P, .5);
      vA = mix(${(.42 * fade).toFixed(2)}, 1., clamp(px / w, 0., 1.)) * clamp(b.w * k / (4. * uView.z), .12, 1.) * through(P) ${near ? `* smoothstep(${near.toFixed(1)}, ${(near * 1.4).toFixed(1)}, d)` : ''}; gl_Position = C;
    }`, fragmentShader: AFTER.split('float through')[0] + HIDDEN + /* glsl */`
    varying float vA, vX, vHalf2, vW2, vAlong, vGlow, vT;
    void main(){
      float a = clamp(vHalf2 + .5 - abs(vX), 0., 1.) * vA * behind(vW2, ${give.toFixed(3)} + vW2 * .003) * smoothstep(.1, .3, vT) * (1. - uBlank); if (a < .004) discard; vec3 col = ${color.startsWith('u') || color.startsWith('mix') ? color : 'uPaper'};
      ${street ? `float dx = max(fwidth(vAlong), 1e-5), dot_ = abs(fract(vAlong / .33) - .5) * .33 / dx, many = smoothstep(6., 2.5, .33 / dx); float night = min(1., uLamps * 1.4), r2 = dot(vec2(dot_, vX), vec2(dot_, vX)) / (uView.z * uView.z), lamp = mix(exp(-r2 / 1.6) + .34 * exp(-r2 / 18.), .5 * exp(-vX * vX / (uView.z * uView.z) / 1.5) + .12, many); vec3 pale = mix(uPaper, uLight, .75); col = mix(pale, mix(uLamp, uInk, .25), night); float soft = mix(1., .1, smoothstep(5., 26., vHalf2 / uView.z)); a = min(1., a * mix(.5 * soft, .1 * soft + 1.5 * lamp, night)) * mix(1., .55, uLamps * step(uFlip, .5));` : `col = mix(col, uLamp, max(vGlow * .7, 0.)); a = min(1., a * (1. + vGlow));`}
      gl_FragColor = finish(col, a);
    }`})); m.frustumCulled = false; m.swing = (i, k, t) => { c[i * 3 + 1] = t; c[i * 3 + 2] = k; swing.needsUpdate = true; }; return m;
}
// Two beams of gold dust from a lamp. at: position in painting units. Set .angle and .power each frame.
export function beam(at, length = 7.5){
  const g = new THREE.BufferGeometry(), p = [], ix = []; for (const s of [1, -1]) for (let i = 0; i <= 12; i++) { const k = p.length / 3; p.push(i / 12, -1, s, i / 12, 1, s); if (i) ix.push(k - 2, k - 1, k, k, k - 1, k + 1); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
  const own = {uAt: {value: at.clone()}, uTo: {value: new THREE.Vector3(1, 0, 0)}, uPower: {value: 1}}, m = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: {...uniforms, ...own}, vertexShader: AFTER + /* glsl */`
    uniform vec3 uAt, uTo; varying vec3 vB; varying float vW2;
    void main(){ vec3 P = uAt + uTo * position.z * position.x * ${length.toFixed(2)}; vec4 C = projectionMatrix * viewMatrix * vec4(P, 1.), A = projectionMatrix * viewMatrix * vec4(uAt - uTo * .05, 1.), B = projectionMatrix * viewMatrix * vec4(uAt + uTo * .05, 1.); if (C.w < .05 || A.w < .05 || B.w < .05) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec2 r = normalize((B.xy / B.w - A.xy / A.w) * uView.xy + 1e-6); float k = projectionMatrix[1][1] * uView.y * .5 / C.w, w = (.014 + position.x * .42) * k; C.xy += vec2(-r.y, r.x) * position.y * w * 2. / uView.xy * C.w; vB = vec3(position.x, position.y, w); vW2 = C.w; gl_Position = C; }`, fragmentShader: AFTER.split('float through')[0] + HIDDEN + /* glsl */`
    uniform float uPower; varying vec3 vB; varying float vW2;
    void main(){ float x = vB.x, across = 1. - vB.y * vB.y, body = pow(1. - x, 1.7) * across; vec2 q = floor(gl_FragCoord.xy / uView.z / 1.3); float speck = step(1. - .55 * sqrt(body), hash(q)); float tw = .6 + .4 * sin(uTime * 2. + hash(q + 3.) * 40.);
      float a = (body * .62 + speck * sqrt(body) * tw * .95) * uPower * smoothstep(.0, .6, uFlip + uLamps * .5) * behind(vW2, .05) * (1. - uBlank) * step(.999, uReveal.x); if (a < .004) discard; gl_FragColor = finish(uLamp * 1.15, min(a, .95)); }`}));
  m.frustumCulled = false; m.aim = angle => own.uTo.value.set(Math.sin(angle), 0, Math.cos(angle)); m.power = own.uPower; return m;
}
