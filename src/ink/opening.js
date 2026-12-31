// The first nine seconds: a red maple leaf falls on blank paper, its veins run out as red threads and become the Golden Gate, the city grows from the bridge in ink, and the name stands in the sky.
// Everything is drawn over the finished painting (after E.render), reads its depth, and is a function of one gsap timeline, so it can be skipped or set to any second.
// Leaf: "LeafSet 027", ambientCG.com, CC0. Letters: EB Garamond, SIL Open Font License, baked as a distance field.
import * as THREE from 'three';
import gsap from 'gsap';
import {uniforms} from './palette.js';
import {VE} from './glsl.js';

const {sin, cos, min, max, PI, exp, hypot, abs} = Math, clamp = (v, a = 0, b = 1) => min(b, max(a, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), END = 9.2;
// The leaf's real veins, traced on the scan (u right, v down).
const VEINS = [[.5, .6806, .506, .5426, .5111, .4496, .5214, .3333, .5385, .2248, .5556, .1008, .559, .031], [.5, .6806, .4444, .6124, .3632, .5271, .3376, .4884, .265, .3992, .2094, .314, .1538, .2442, .1043, .1884], [.5, .6806, .5812, .6008, .6667, .5155, .7265, .4496, .8205, .3798, .906, .3062, .9359, .2636],
  [.5, .6806, .4274, .6574, .3761, .6434, .265, .6124, .1538, .5953, .0385, .5868], [.5, .6806, .5983, .655, .735, .6279, .8547, .6085, .9513, .5783], [.5, .6806, .5128, .7442, .5231, .8372, .5265, .9147, .5282, .9752]];
const ASPECT = 1.1026, SIZE = .66, JV = .6806;
// The bridge in metres: x across, s along (north positive), h up. The same line as the model in landmarks.js.
const HALF = 13.7, TOWER = 640.1, SIDE = 342.9, TOP = 227.4, LOW = 84, DECK = 75, ANG = Math.atan2(138, 1277.5), CA = cos(ANG), SA = sin(ANG), OX = -19, OZ = 8;
const NAME = {cap: 157 / 2048, base: 227 / 2048, words: [[.0195, .4611], [.5, .7244]]}; // where the letters stand on their picture, in widths

const NOISE = /* glsl */`
precision highp float;
uniform vec3 uPaper, uInk, uShade, uRed, uRedDark, uFog, uSky; uniform float uTime, uFlip, uGrain; uniform vec4 uScreen; // drawing buffer size, pixels per css pixel, css height
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float grainAt(vec2 px){ float fib = noise(vec2(px.x * .018 + noise(px * .02) * 3., px.y * .55)) * .5 + noise(vec2(px.x * .45, px.y * .02 + noise(px * .013) * 3.)) * .5; return 1. + uGrain * ((fib - .5) * .07 + (fbm(px * .0065) - .5) * .06 + (hash(px) - .5) * .035); }
vec4 onScreen(vec3 c, float a){ vec2 px = gl_FragCoord.xy / uScreen.z, q = gl_FragCoord.xy / uScreen.xy - .5; c = max(c * grainAt(px) * (1. - dot(q, q) * .16), 0.); return vec4(mix(1.055 * pow(c, vec3(1. / 2.4)) - .055, 12.92 * c, step(c, vec3(.0031308))), a); }
`;
const flat2 = o => new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, ...o});

function soften(a, stride, w){ // gaussian blur of a table of samples, ends held
  const n = a.length / stride, r = Math.ceil(w * 2.6), out = new Float32Array(a.length), g = []; let sum = 0; for (let j = -r; j <= r; j++) { const v = exp(-j * j / (2 * w * w)); g.push(v); sum += v; }
  for (let i = 0; i < n; i++) for (let k = 0; k < stride; k++) { let v = 0; for (let j = -r; j <= r; j++) v += g[j + r] * a[clamp(i + j, 0, n - 1) * stride + k]; out[i * stride + k] = v / sum; } return out; }

export async function create(E){
  const {renderer, camera, world} = E, over = new THREE.Scene(), scr = {value: new THREE.Vector4(1, 1, 1, 1)}, base = {...uniforms, uScreen: scr}, canvas = renderer.domElement;
  const loader = new THREE.TextureLoader(), tex = async (u, srgb) => { const t = await loader.loadAsync(u); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; return t; };
  const [map, data, bump, name] = await Promise.all([tex('/ink/leaf.webp', true), tex('/ink/leaf-data.webp'), tex('/ink/leaf-n.webp'), tex('/ink/leaf-name.webp')]);
  const bridge = E.marks?.bridge, cableY = bridge?.cableY ?? (s => { const a = abs(s); if (a <= TOWER) return LOW + (TOP - LOW) * (a / TOWER) ** 2; const t = (a - TOWER) / SIDE; return TOP + (DECK + 6 - TOP) * t - 57 * t * (1 - t); }), deckY = bridge?.deckY ?? (s => DECK + 3.5 - 5.5 * min(1, abs(s) / (TOWER + SIDE)) ** 2);
  const P = (x, s, h, o = V()) => o.set((OX + x * CA - s * SA) / 100, h / 100 * VE, (OZ - x * SA - s * CA) / 100);
  // S is everything the timeline moves.
  const S = {fall: 0, wet: 0, ink: 0, stain: 1, erode: 0, head: 0, tail: 0, thread: 1, strut: 0, hang: 0, bridge: 0, city: 0, grow: 0, sky: 0, sun: 0, cam: 0, name: 0, fly: 0, seal: 0, veil: 1};

  // ---------- the sheet of paper that lies over the painting, and what soaks into it ----------
  const depth = {value: null}, inv = {value: new THREE.Matrix4()}, eye = {value: V()}, shadowAt = {value: new THREE.Vector4()}, shadowTo = {value: new THREE.Vector4()};
  const paperU = {...base, tDepth: depth, uInv: inv, uEye: eye, tLeaf: {value: map}, uLand: {value: new THREE.Vector2()}, uShadeAt: shadowAt, uShadeTo: shadowTo, uWet: {value: 0}, uInkIn: {value: 0}, uStain: {value: 1}, uBridge: {value: 0}, uCity: {value: 0}, uSkyIn: {value: 0}, uVeil: {value: 1}};
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), flat2({uniforms: paperU, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: NOISE + /* glsl */`
    varying vec2 vUv; uniform sampler2D tDepth, tLeaf; uniform mat4 uInv; uniform vec3 uEye; uniform vec2 uLand; uniform vec4 uShadeAt, uShadeTo; uniform float uWet, uInkIn, uStain, uBridge, uCity, uSkyIn, uVeil;
    void main(){
      vec2 px = gl_FragCoord.xy / uScreen.z; float z = texture2D(tDepth, vUv).r; vec4 a = uInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 Q = a.xyz / a.w, d = normalize(Q - uEye); float far = distance(Q, uEye); bool sky = far > 330.;
      vec3 c = mix(uPaper, uSky, .6); float open = 0., rim = 0.; // the same blank sheet as in paint.js
      // The drop: water runs ahead, ink follows it along the fibres.
      if (d.y < -.02 && uStain > .001) { vec2 p = (uEye - d * uEye.y / d.y).xz - uLand; float r = length(p), th = atan(p.y, p.x);
        if (r < 3.4 && uWet > .001) { vec2 w = p * 1.7 + vec2(fbm(p * 2.1 + 3.), fbm(p * 2.1 + 11.)) * 1.5; float fray = fbm(w * 1.6) , fine = fbm(p * 15. + 5.);
          float front = uWet * (.72 + .75 * fray + .1 * fine), k = front - r; float wet = smoothstep(0., .05 + .10 * uWet, k), edge = wet * exp(-max(k, 0.) * (13. - 5. * uWet));
          float inkR = uInkIn * (.42 + 1.05 * fbm(w * 2.3 + 7.) + .22 * fine), body = smoothstep(-.02, .42 * uInkIn + .02, inkR - r) , tide = smoothstep(0., .02, inkR - r) * exp(-max(inkR - r, 0.) * 26.);
          c *= 1. - wet * .045 * uStain; c = mix(c, uShade, edge * .20 * uStain); c = mix(c, mix(uShade, uInk, .5), body * (.16 + .34 * fbm(p * 5. + 2.)) * uStain); c = mix(c, uInk, tide * .28 * uStain);
          float warm = exp(-r * r / (.10 + .32 * uWet * uWet)); c = mix(c, uRed, warm * smoothstep(0., .5, uWet) * (.18 + .3 * fray) * uStain * wet);
          float cell = hash(floor(p * 9.)); vec2 o = fract(p * 9.) - .5 - (vec2(hash(floor(p * 9.) + 7.), hash(floor(p * 9.) + 19.)) - .5) * .6; float drop = step(.90, cell) * smoothstep(.16 * (cell - .9) * 10. + .03, .0, length(o) - .02) * smoothstep(.45, .8, r) * smoothstep(uInkIn * 2.4, uInkIn * 1.6, r); c = mix(c, uInk, drop * .5 * uStain); }
        // The leaf's shadow, soft while it is high and sharp when it lies.
        if (uShadeTo.w > 0.) { vec2 s = p + uLand - uShadeAt.xy; float det = uShadeTo.x * uShadeAt.w - uShadeAt.z * uShadeTo.y; det = abs(det) < .02 ? .02 : det; vec2 l = vec2(s.x * uShadeAt.w - s.y * uShadeAt.z, uShadeTo.x * s.y - uShadeTo.y * s.x) / det; vec2 u = l + vec2(.5, 1. - ${JV});
          if (u.x > -.6 && u.x < 1.6 && u.y > -.6 && u.y < 1.6) { float bl = uShadeTo.z, sh = 0.; for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) { vec2 v = u + vec2(i, j) * bl * .055; sh += (v.x > 0. && v.x < 1. && v.y > 0. && v.y < 1.) ? textureLod(tLeaf, v, 2.4 + bl * 4.5).a : 0.; } c = mix(c, mix(uShade, uPaper, .25), sh / 25. * uShadeTo.w * (.8 + .4 * fray0(px))); } }
      }
      // The bridge soaks through first, then the city spreads out from it.
      if (uBridge > 0. && !sky) { vec2 q = Q.xz - vec2(${OX / 100}, ${OZ / 100}); float x = q.x * ${CA.toFixed(5)} - q.y * ${SA.toFixed(5)}, s = -(q.x * ${SA.toFixed(5)} + q.y * ${CA.toFixed(5)}), al = abs(s); float on = smoothstep(.30, .24, abs(x)) * smoothstep(.02, .09, Q.y) * smoothstep(10.6, 9.9, al); float ord = clamp(Q.y / 3.6, 0., 1.) * .5 * exp(-abs(al - 6.4) * 1.2) + min(1., abs(al - 6.4) / 6.4) * .8; open = on * smoothstep(0., .16, uBridge * 1.35 - ord - (noise(px * .16) + noise(px * .05)) * .10); }
      if (uCity > 0.) { float al = clamp(-(Q.z + Q.x * .1), -6.4, 6.4); float r = length(Q.xz - vec2(-.1 * al, -al)), lr = sky ? 1. : log(1. + r * .55) / log(1. + 330. * .55); vec2 dir = normalize(Q.xz + 1e-4);
        float n = fbm(vec2(dir.x * 5. + lr * 7., dir.y * 5. - lr * 9.)) * .7 + fbm(px * .013) * .3; float k = uCity * 1.34 - lr - (n - .5) * .34 ; float m = smoothstep(0., .15, k); if (sky) m = uSkyIn; else rim = smoothstep(-.012, .012, k) * exp(-max(k, 0.) * 17.); open = max(open, m); }
      float al2 = (1. - open) * uVeil; c = mix(c, mix(uShade, uInk, .35), rim * .3 * (1. - uSkyIn)); if (al2 < .003) discard; gl_FragColor = onScreen(c, al2);
    }`.replace('void main(){', 'float fray0(vec2 p){ return noise(p * .09); }\n    void main(){')}));
  paper.frustumCulled = false; paper.renderOrder = 1; paper.visible = false; over.add(paper);

  // ---------- the leaf ----------
  const leafU = {...base, map: {value: map}, tData: {value: data}, tBump: {value: bump}, uErode: {value: 0}, uFlat: {value: 0}, uFlutter: {value: 1}, uAlpha: {value: 1}, uSmall: {value: 0}, uLight: {value: V(-.45, .8, -.35).normalize()}};
  const leafGeo = new THREE.PlaneGeometry(1, 1, 40, 44); { const p = leafGeo.attributes.position, uv = leafGeo.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), v = 1 - uv.getY(i), x = u - .5, y = (JV - v) * ASPECT, r = hypot(x, y), a = Math.atan2(x, y);
    let c = .19 * r * r; c -= .045 * (.5 + .5 * cos(a * 5.2)) * smooth(.05, .5, r); c += .07 * sin(x * 5.1 + 1.1) * r * r; c -= .26 * max(0, r - .34) * (1 + .7 * sin(a * 2.3 + .7)); p.setXYZ(i, x * SIZE, y * SIZE, c * SIZE); } leafGeo.computeVertexNormals(); }
  const leafMat = flat2({side: THREE.DoubleSide, uniforms: leafU, vertexShader: /* glsl */`varying vec2 vUv; varying vec3 vN, vX, vY; uniform float uFlat, uFlutter, uTime;
    void main(){ vUv = uv; vec3 p = position; float r = length(p.xy) / ${SIZE.toFixed(2)}; p.z *= 1. - uFlat * .86; p.z += uFlutter * r * r * ${SIZE.toFixed(2)} * (.085 * sin(p.x * 9. + uTime * 5.1) + .07 * sin(p.y * 11. - uTime * 6.3)); mat3 M = mat3(modelMatrix); vN = M * normalize(mix(normal, vec3(0., 0., 1.), uFlat * .75)); vX = M * vec3(1., 0., 0.); vY = M * vec3(0., 1., 0.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`, fragmentShader: NOISE + /* glsl */`
    varying vec2 vUv; varying vec3 vN, vX, vY; uniform sampler2D map, tData, tBump; uniform float uErode, uAlpha, uSmall; uniform vec3 uLight;
    void main(){
      vec4 t = texture2D(map, vUv); vec3 dt = texture2D(tData, vUv).rgb; float stem = smoothstep(.62, .46, dt.g) * step(vUv.y, 1.012 - ${JV}) * smoothstep(.030, .020, abs(vUv.x - .515)) * step(.02, vUv.y); float cov = max(smoothstep(.35, .65, t.a), stem);
      vec2 b = texture2D(tBump, vUv).xy * 2. - 1.; vec3 n = normalize(normalize(vN) + (normalize(vX) * b.x + normalize(vY) * b.y) * .55); float side = gl_FrontFacing ? 1. : -1.; float lit = dot(n, uLight) * .5 + .5; lit = mix(lit, 1. - lit, step(side, 0.) * .35);
      float v = dot(t.rgb, vec3(.55, .35, .1)) / .45, pool = fbm(vUv * 7. + 2.), dry = noise(gl_FragCoord.xy / uScreen.z * .5);
      // Three washes of one red: thin where the light falls, deep in the folds, pooled along the edge.
      vec3 c = mix(uRed, uRedDark, smoothstep(.70, .34, lit + (pool - .5) * .34) * .78); c = mix(c, mix(uRed, uPaper, .40), smoothstep(.80, 1.25, lit * .8 + (v - .3) * .55 + (pool - .5) * .7) * .34); c = mix(c, uRedDark, smoothstep(.75, .25, v) * .5);
      float inner = smoothstep(.62, .99, textureLod(map, vUv, 3.2).a), line = (1. - inner) * (1. - stem); c = mix(c, mix(uRedDark, uInk, .45), line * .62 * (1. - uSmall));
      float vein = smoothstep(.25, .75, dt.b); c = mix(c, mix(uRed, uPaper, .55), vein * .42 * (1. - uSmall)); c = mix(c, uRedDark, stem * .75); c = mix(c, uRed, uSmall * .7);
      float e = pow(clamp(dt.r, 0., 1.), .42) * .75 + pool * .3; float keep = 1. - smoothstep(1.06 - uErode * 1.12 - .07, 1.06 - uErode * 1.12, e); float wetEdge = smoothstep(.25, .02, 1.06 - uErode * 1.12 - e) * step(.001, uErode); c = mix(c, uRedDark, wetEdge * .5 * keep);
      float veins = max(smoothstep(.35, .7, dt.b), stem) * smoothstep(1., .82, uErode); c = mix(c, uRed, (1. - keep)); float al = cov * max(keep, veins * step(.001, uErode)) * uAlpha * (.965 + .035 * dry); if (al < .004) discard; gl_FragColor = onScreen(c, al);
    }`});
  const leaf = new THREE.Mesh(leafGeo, leafMat); leaf.frustumCulled = false; leaf.renderOrder = 4; leaf.visible = false; over.add(leaf);
  // It comes to rest on the water in the middle of the strait, its tip to San Francisco. Local x is west, y south, z up.
  const south = V(SA, 0, CA), west = V(-CA, 0, SA), rest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(west, south, V(0, 1, 0))), home = V(OX / 100, .004, OZ / 100); paperU.uLand.value.set(home.x + south.x * .15, home.z + south.z * .15);
  const onPaper = (u, v, o = V()) => o.set((u - .5) * SIZE, (JV - v) * ASPECT * SIZE, 0).applyQuaternion(rest).add(home);

  // ---------- the veins that become towers and cables ----------
  const W = 512, routes = []; let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const route = pts => { const dense = [], step = .022; for (let i = 0; i < pts.length - 1; i++) { const [a, r] = pts[i], [b, q] = pts[i + 1], n = max(1, Math.round(a.distanceTo(b) / step)); for (let j = 0; j < n; j++) { const k = j / n; dense.push(mix(a.x, b.x, k), mix(a.y, b.y, k), mix(a.z, b.z, k), mix(r, q, k)); } } const l = pts.at(-1); dense.push(l[0].x, l[0].y, l[0].z, l[1]);
    const s = soften(new Float32Array(dense), 4, 2.6), n = s.length / 4, len = [0]; for (let i = 1; i < n; i++) len.push(len[i - 1] + hypot(s[i * 4] - s[i * 4 - 4], s[i * 4 + 1] - s[i * 4 - 3], s[i * 4 + 2] - s[i * 4 - 2])); const L = len[n - 1], out = new Float32Array(W * 4); let k = 0;
    for (let i = 0; i < W; i++) { const d = L * (i / (W - 1)) ** 1.5; while (k < n - 2 && len[k + 1] < d) k++; const t = (d - len[k]) / max(1e-6, len[k + 1] - len[k]); for (let j = 0; j < 4; j++) out[i * 4 + j] = mix(s[k * 4 + j], s[k * 4 + 4 + j], t); } return out; };
  const EACH = E.phone ? 6 : 9;
  for (const ts of [-1, 1]) for (const xs of [-1, 1]) for (let i = 0; i < EACH; i++) { // ts: -1 the San Francisco tower, 1 the Marin tower
    const use = ts < 0 ? (i % 3 === 0 ? 0 : xs > 0 ? 1 : 2) : (i % 3 === 0 ? 5 : xs > 0 ? 3 : 4), v = VEINS[use], m = v.length / 2, pts = [], upTo = m - 1 - (i % 2 && use < 3 ? 1 : 0);
    for (let j = 0; j <= upTo; j++) { const q = onPaper(v[j * 2], v[j * 2 + 1]); q.x += (rnd() - .5) * .006; q.z += (rnd() - .5) * .006; pts.push([q, mix(.0055, .0028, j / m)]); }
    const last = pts.at(-1)[0].clone(), dir = last.clone().sub(pts.at(-2)[0]).setY(0).normalize(), a = i / EACH * PI * 2, bx = cos(a) * 5.4, bs = sin(a) * 8.4, f1 = 1.2 + rnd() * 1.6, f2 = rnd() * 6, wide = (14 + rnd() * 60) / 100;
    const foot = P(xs * HALF + bx, ts * TOWER + bs, .5), far = last.distanceTo(foot), c1 = last.clone().addScaledVector(dir, far * .12), c2 = foot.clone().addScaledVector(P(0, -ts, 0).sub(P(0, 0, 0)), far * 34), across = P(100, 0, 0).sub(P(0, 0, 0));
    for (let j = 1; j <= 40; j++) { const k = j / 40, n = 1 - k, q = last.clone().multiplyScalar(n * n * n).addScaledVector(c1, 3 * n * n * k).addScaledVector(c2, 3 * n * k * k).addScaledVector(foot, k * k * k), o = sin(k * PI) ** .7 * (sin(k * PI * f1 * 2 + f2) * wide * .5 + sin(k * 21 + f2 * 3) * .035); q.addScaledVector(across, o); q.y = .004; pts.push([q, mix(.004, .009, k * k)]); }
    const main = i < EACH * .5, low = i >= EACH * .78, climb = low ? DECK - 6 : TOP + 2;
    for (let j = 1; j <= 16; j++) { const h = climb * j / 16, tp = mix(1, .5, h / TOP); pts.push([P(xs * HALF + bx * tp, ts * TOWER + bs * tp, h), mix(.014, .010, h / TOP)]); }
    const len = main || low ? TOWER : SIDE; for (let j = 1; j <= 40; j++) { const k = j / 40, s = ts * (main || low ? TOWER - k * len : TOWER + k * len), t2 = a + k * 16, r = low ? 0 : .6 * smooth(0, .08, k); pts.push([low ? P(xs * HALF, s, deckY(s) - (i % 2 ? 1 : 8)) : P(xs * HALF + cos(t2) * r, s, cableY(s) + sin(t2) * r), low ? .008 : .0065]); }
    routes.push(route(pts));
  }
  const N = routes.length, td = new Float32Array(W * N * 4); routes.forEach((r, i) => td.set(r, i * W * 4)); const tRoute = new THREE.DataTexture(td, W, N, THREE.RGBAFormat, THREE.FloatType); tRoute.needsUpdate = true;
  const threadU = {...base, tRoute: {value: tRoute}, uHead: {value: 0}, uTail: {value: 0}, uThread: {value: 1}, uHang: {value: 0}, uStrut: {value: 0}, tDepth: depth, uBehind: {value: 0}, uNearFar: {value: new THREE.Vector2(.05, 900)}};
  const LINE = /* glsl */`uniform vec4 uScreen; varying float vAlong, vAcross, vW; varying vec2 vS;
    vec4 stroke(vec3 p, vec3 q, float side, float rad, float least){ mat4 M = projectionMatrix * viewMatrix; vec4 A = M * vec4(p, 1.), B = M * vec4(q, 1.); vec2 d = (B.xy / max(B.w, .02) - A.xy / max(A.w, .02)) * uScreen.xy; d /= max(length(d), 1e-4); float w = rad * projectionMatrix[1][1] * uScreen.y * .5 / max(A.w, .02); vW = min(1., w / (least * uScreen.z)); w = max(w, least * uScreen.z) + uScreen.z * .7; A.xy += vec2(-d.y, d.x) * side * w * 2. / uScreen.xy * A.w; vAcross = side * w / uScreen.z; vS = A.xy / A.w; return A; }`;
  const INKED = NOISE + /* glsl */`varying float vAlong, vAcross, vW, vHot; varying float vWide; uniform float uThread, uBehind; uniform sampler2D tDepth; uniform vec2 uNearFar; void main(){ vec2 px = gl_FragCoord.xy / uScreen.z; float e = smoothstep(vWide, vWide - 1.1, abs(vAcross) + (noise(px * .7) - .5) * .5), dry = .72 + .4 * noise(vec2(vAlong * 260., vAcross * .8)); vec3 c = mix(uRed, uRedDark, .35 * smoothstep(.2, 1., abs(vAcross) / vWide)); float a = e * dry * uThread * mix(.62, 1., vW); if (uBehind > 0.) { float z = texture2D(tDepth, gl_FragCoord.xy / uScreen.xy).r, seen = uNearFar.x * uNearFar.y / (uNearFar.y - z * (uNearFar.y - uNearFar.x)); a *= 1. - uBehind * step(seen + .4, 1. / gl_FragCoord.w); } if (a < .01) discard; gl_FragColor = onScreen(c, min(a, 1.)); }`;
  const ribbon = seg => { const p = [], ix = []; for (let i = 0; i <= seg; i++) p.push(i / seg, -1, 0, i / seg, 1, 0); for (let i = 0; i < seg; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
  const threadGeo = ribbon(E.phone ? 170 : 260); { const a = new Float32Array(N * 2); for (let i = 0; i < N; i++) { a[i * 2] = i; a[i * 2 + 1] = (i % EACH) / EACH * .13; } threadGeo.setAttribute('aRow', new THREE.InstancedBufferAttribute(a, 2)); threadGeo.instanceCount = N; }
  const threads = new THREE.Mesh(threadGeo, flat2({side: THREE.DoubleSide, uniforms: threadU, fragmentShader: INKED, vertexShader: LINE + /* glsl */`
    attribute vec2 aRow; uniform highp sampler2D tRoute; uniform float uHead, uTail; varying float vHot, vWide; vec4 at(float s){ float x = clamp(s, 0., 1.) * ${W - 1}.; int i = int(min(floor(x), ${W - 2}.)), r = int(aRow.x + .5); return mix(texelFetch(tRoute, ivec2(i, r), 0), texelFetch(tRoute, ivec2(i + 1, r), 0), x - float(i)); }
    void main(){ float h = clamp((uHead * 1.13 - aRow.y), 0., 1.), t = min(clamp(uTail * 1.13 - aRow.y, 0., 1.), h), s = mix(t, h, position.x); vec4 c = at(s), n = at(s + .004), b = at(s - .004); vAlong = s; vHot = 0.; float thin = smoothstep(0., .035, h - s) * smoothstep(-.001, .02, s - t); gl_Position = stroke(c.xyz, c.xyz + (n.xyz - b.xyz) + vec3(1e-6), position.y, c.w * mix(.25, 1., thin), .75 * mix(.4, 1., thin)); vWide = abs(vAcross); if (h <= .0001) gl_Position = vec4(2., 2., 2., 1.); }`})); threads.frustumCulled = false; threads.renderOrder = 3; threads.visible = false; over.add(threads);
  // Hangers drop from the cables; struts tie the legs together.
  const bars = [], bar = (a, b, start, kind, w) => bars.push(a.x, a.y, a.z, b.x, b.y, b.z, start, kind, w);
  for (const x of [-HALF, HALF]) for (let s = -TOWER - SIDE + 15.24; s < TOWER + SIDE - 10; s += 15.24 * (E.phone ? 2 : 1)) if (cableY(s) - deckY(s) > 3 && abs(abs(s) - TOWER) > 9) bar(P(x, s, cableY(s)), P(x, s, deckY(s)), abs(abs(s) - TOWER) / TOWER, 0, .0016);
  for (const s of [-TOWER, TOWER]) for (const [h, k] of [[100, .35], [111, .4], [138, .5], [149, .55], [176, .65], [186, .7], [212, .85], [222, .9]]) bar(P(-HALF, s, h), P(HALF, s, h), k, 1, .018); for (const s of [-TOWER, TOWER]) for (const [a, b, k] of [[18, 44, .05], [44, 68, .2]]) for (const f of [-1, 1]) bar(P(-HALF * f, s, a), P(HALF * f, s, b), k, 1, .012);
  const barGeo = ribbon(1), ib = new THREE.InstancedInterleavedBuffer(new Float32Array(bars), 9); ['aA', 'aB', 'aK'].forEach((n, i) => barGeo.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 3, i * 3))); barGeo.instanceCount = bars.length / 9;
  const ties = new THREE.Mesh(barGeo, flat2({side: THREE.DoubleSide, uniforms: threadU, fragmentShader: INKED, vertexShader: LINE + /* glsl */`attribute vec3 aA, aB, aK; uniform float uHang, uStrut; varying float vHot, vWide; void main(){ float g = clamp(((aK.y > .5 ? uStrut : uHang) * 1.25 - aK.x) / .25, 0., 1.); g = 1. - (1. - g) * (1. - g); vec3 b = mix(aA, aB, g), p = mix(aA, b, position.x); vAlong = position.x; vHot = 0.; gl_Position = stroke(p, p + (aB - aA), position.y, aK.z, aK.y > .5 ? .8 : .42); vWide = abs(vAcross); if (g <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`})); ties.frustumCulled = false; ties.renderOrder = 2; ties.visible = false; over.add(ties);

  // ---------- the name, a range of ink behind the city, and the seal ----------
  const sealTex = (() => { // 林 in seal script, two trees, cut out of the red
    const c = document.createElement('canvas'); c.width = c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(10, 14); g.quadraticCurveTo(96, 6, 181, 11); g.quadraticCurveTo(187, 96, 182, 182); g.quadraticCurveTo(100, 187, 12, 181); g.quadraticCurveTo(6, 90, 10, 14); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 12.5; g.lineCap = 'round';
    for (const x of [58, 134]) { g.beginPath(); g.moveTo(x, 30); g.lineTo(x, 164); g.stroke(); g.beginPath(); g.moveTo(x - 27, 44); g.bezierCurveTo(x - 27, 82, x - 14, 86, x, 88); g.bezierCurveTo(x + 14, 86, x + 27, 82, x + 27, 44); g.stroke(); g.beginPath(); g.moveTo(x - 27, 160); g.bezierCurveTo(x - 27, 122, x - 14, 112, x, 108); g.bezierCurveTo(x + 14, 112, x + 27, 122, x + 27, 160); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; return t; })();
  const nameU = {...base, tName: {value: name}, tSeal: {value: sealTex}, tDepth: depth, uAlpha: {value: 1}, uIn: {value: 0}, uSealIn: {value: 0}, uNear: {value: .05}, uFar: {value: 900}, uAway: {value: 200}};
  const nameGeo = new THREE.BufferGeometry(); nameGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(36), 3)); nameGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(24), 2)); nameGeo.setAttribute('aL', new THREE.BufferAttribute(new Float32Array(36), 3)); nameGeo.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7, 8, 9, 10, 10, 9, 11]);
  const title = new THREE.Mesh(nameGeo, flat2({side: THREE.DoubleSide, uniforms: nameU, vertexShader: 'attribute vec3 aL; varying vec2 vUv; varying vec3 vL; void main(){ vUv = uv; vL = aL; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: NOISE + /* glsl */`
    varying vec2 vUv; varying vec3 vL; uniform sampler2D tName, tSeal, tDepth; uniform float uAlpha, uIn, uSealIn, uNear, uFar, uAway; // vL: along the name 0..1, height in capitals, 1 for the seal
    float open(vec2 p){ float z = texture2D(tDepth, p).r; return step(uAway, uNear * uFar / (uFar - z * (uFar - uNear))); }
    void main(){
      vec2 px = gl_FragCoord.xy / uScreen.z, uv = gl_FragCoord.xy / uScreen.xy, e = .75 / uScreen.xy; float free = (open(uv + e) + open(uv - e) + open(uv + vec2(e.x, -e.y)) + open(uv + vec2(-e.x, e.y))) * .25; if (free < .01) discard;
      if (vL.z > .5) { float s = texture2D(tSeal, vUv).r, worn = smoothstep(.16, .34, noise(px * .55) * .6 + fbm(px * .16) * .6); float a = s * mix(1., worn, .75) * smoothstep(0., .5, uSealIn) * uAlpha * free; if (a < .01) discard; gl_FragColor = onScreen(mix(uRed, uRedDark, .12 + .2 * fbm(px * .05)), a * .95); return; }
      float d = (texture2D(tName, vUv).r - .5) * 2.; float order = vL.x * .62 + (1. - clamp(vL.y, 0., 1.)) * .10, p = clamp((uIn * 1.0 - order) / .28, 0., 1.); if (p <= 0.) discard;
      float soak = (fbm(px * .06) - .5) * .5 + (noise(px * .5) - .5) * .13; float w = max(fwidth(d), .012); float grow = mix(-.95, 0., 1. - (1. - p) * (1. - p)); float body = smoothstep(-w, w, d + grow + soak * mix(.9, .045, p));
      float halo = smoothstep(-.42 * p, 0., d + soak * .5) * (1. - body) * .10 * (1. - p * .55);
      // The ink is dark at the top of each letter, runs thin, and stands in moving fog.
      float mist = fbm(vec2(px.x * .0042 - uTime * .035, px.y * .011 + uTime * .006)); float up = vL.y + (mist - .5) * .8; float fog = smoothstep(-.30, .44, up); float pool = fbm(px * .011 + 4.), brush = noise(vec2(px.x * .035, px.y * .9)) * .5 + noise(vec2(px.x * .3, px.y * .06)) * .5;
      float dens = mix(.60, .93, smoothstep(.25, 1., vL.y + (pool - .5) * .6)) * (.86 + .26 * pool) - (1. - brush) * .10; dens += .10 * smoothstep(.22, .0, d) * body;
      float a = (body * clamp(dens, 0., .96) + halo) * fog * uAlpha * free; if (a < .004) discard; gl_FragColor = onScreen(mix(mix(uInk, uShade, .22 * (1. - uFlip)), uInk, smoothstep(.3, 1., vL.y)), a);
    }`})); title.frustumCulled = false; title.renderOrder = 6; title.visible = false; over.add(title);
  const sealAt = V(); let sealSize = 1, placed = false;
  const T = {v: 0, goal: 0, own: false}, q0 = V(), q1 = V(), up = V(), right = V(), fwd = V();
  // Stand the name behind the city for the camera as it is now (the cover). width: share of the picture.
  function placeName(cam = camera){
    cam.updateMatrixWorld(); const D = 230, asp = cam.aspect, H = 2 * D * Math.tan(cam.fov * PI / 360), tall = asp < .95; fwd.set(0, 0, -1).applyQuaternion(cam.quaternion); right.set(fwd.z * -1, 0, fwd.x).normalize(); up.set(0, 1, 0);
    // the middle of the picture (with a view offset, if the journey uses one) on the plane at distance D
    const mid = q0.set(0, 0, .5).unproject(cam).sub(cam.position).normalize(); const flatF = V(fwd.x, 0, fwd.z).normalize(), s = D / mid.dot(flatF), c = V().copy(cam.position).addScaledVector(mid, s), horizon = cam.position.y; // eye level is the horizon
    const wM = NAME.words[0][1] - NAME.words[0][0], wL = NAME.words[1][1] - NAME.words[1][0], wA = .062; // widths of the two words and of the space between them
    // The near tower stands between the two words, if the picture allows it.
    let gap = wA; P(0, TOWER, 226, tmp).project(cam); const tw = tmp.x * .5 + .5, clear = tall && tmp.z < 1 && tw > .6 && tw < 1.1 ? tw - .16 : 1, share = tall ? min(.86, clear) : min(.80, 1.62 / asp), seenT = !tall && tmp.z < 1 && tw > .5 && tw < .78; let k = share * H * asp / (tall ? wM : wM + wL + wA), left = tall && share < .86 ? .07 : (1 - share) / 2; // upright: both words stand left of the tower
    if (seenT) { gap = wA + .035; k = min((tw - .045) / (wM + gap / 2), (.93 - tw) / (wL + gap / 2)) * H * asp; k = min(k, .86 * H * asp / (wM + wL + gap)); left = tw - (wM + gap / 2) * k / (H * asp); }
    const wide = k * (tall ? wM : wM + wL + gap), cap = NAME.cap * k; // k: width of the whole letter picture in units
    const x0 = V(c.x, 0, c.z).addScaledVector(right, (left - .5) * H * asp), pos = nameGeo.attributes.position, uv = nameGeo.attributes.uv, aL = nameGeo.attributes.aL; let n = 0; const baseY = horizon + (title.userData.lift ?? -.012) * H;
    const word = ([a, b], x, y) => { const m = .014, lo = -.16 * cap, hi = 1.16 * cap; for (const v of [hi, lo]) for (const u of [a - m, b + m]) { const l = (x + (u - a) * k) / wide; pos.setXYZ(n, x0.x + right.x * (x + (u - a) * k), y + v, x0.z + right.z * (x + (u - a) * k)); uv.setXY(n, u, 1 - (NAME.base - v / k) * 4); aL.setXYZ(n, l, v / cap, 0); n++; } };
    let endX, endY; if (tall) { word(NAME.words[0], 0, baseY + cap * 1.28); word(NAME.words[1], 0, baseY); endX = (NAME.words[1][1] - NAME.words[1][0]) * k + cap * .22; endY = baseY; } else { word(NAME.words[0], 0, baseY); word(NAME.words[1], (wM + gap) * k, baseY); endX = wide + cap * .20; endY = baseY; }
    sealSize = cap * .27; const sy = endY + cap * .60; for (const [i, j] of [[0, 1], [1, 1], [0, 0], [1, 0]]) { pos.setXYZ(n, x0.x + right.x * (endX + i * sealSize), sy + j * sealSize, x0.z + right.z * (endX + i * sealSize)); uv.setXY(n, i, j); aL.setXYZ(n, 1, 1, 1); n++; }
    sealAt.set(x0.x + right.x * (endX + sealSize / 2), sy + sealSize / 2, x0.z + right.z * (endX + sealSize / 2)); pos.needsUpdate = uv.needsUpdate = aL.needsUpdate = true; placed = true; nameU.uAway.value = D * .8;
  }
  const show = (v = 1) => { if (T.own) return; T.goal = v; };

  // ---------- one timeline ----------
  let tl = null, playing = false, resolve = null, skipB = null, skipping = false; const cover = {p: V(), q: new THREE.Quaternion(), fov: 24, look: V()};
  function long(){ return gsap.timeline({paused: true})
    .to(S, {fall: 1, duration: 2.9, ease: 'none'}, .15)
    .to(S, {wet: 1, duration: 2.6, ease: 'power3.out'}, 2.94).to(S, {ink: 1, duration: 2.8, ease: 'power2.out'}, 3.0)
    .to(S, {erode: 1, duration: 1.7, ease: 'power1.in'}, 3.35)
    .to(S, {head: 1, duration: 3.1, ease: 'power1.inOut'}, 3.1).to(S, {tail: .60, duration: 1.7, ease: 'power2.in'}, 4.5)
    .to(S, {strut: 1, duration: 1.1, ease: 'none'}, 4.7).to(S, {hang: 1, duration: 1.2, ease: 'power1.out'}, 5.3)
    .to(S, {stain: 0, duration: 1.8, ease: 'power1.inOut'}, 4.6)
    .to(S, {bridge: 1, duration: 1.3, ease: 'none'}, 5.3).to(S, {thread: 0, duration: .8, ease: 'power1.inOut'}, 7.3)
    .to(S, {city: 1, duration: 2.3, ease: 'power1.inOut'}, 5.75).to(S, {grow: 1, duration: 2.7, ease: 'power1.inOut'}, 6.2).to(S, {sky: 1, duration: 1.0, ease: 'power1.inOut'}, 6.6).to(S, {sun: 1, duration: .9, ease: 'power2.out'}, 7.4)
    .to(S, {cam: 1, duration: 7.0, ease: 'sine.inOut'}, 1.5)
    .to(S, {name: 1, duration: 2.0, ease: 'power1.inOut'}, 7.05).to(S, {fly: 1, duration: 1.7, ease: 'power1.inOut'}, 7.05).to(S, {seal: 1, duration: .35, ease: 'power2.out'}, 8.7).to({}, {duration: .15}, END - .15); }
  function short(){ Object.assign(S, {fall: 1, wet: 1, ink: 1, stain: 0, erode: 1, head: 1, tail: 1, thread: 0, strut: 1, hang: 1, bridge: 0, city: 0, sky: 0, sun: 0, cam: .72, name: 0, fly: 1, seal: 0});
    return gsap.timeline({paused: true}).to(S, {bridge: 1, duration: .7, ease: 'none'}, .05).to(S, {city: 1, duration: 1.2, ease: 'power1.inOut'}, .25).to(S, {grow: 1, duration: 1.5, ease: 'power1.inOut'}, .4).to(S, {sky: 1, duration: .9}, .75).to(S, {sun: 1, duration: .6}, 1.1).to(S, {cam: 1, duration: 2, ease: 'power2.out'}, 0).to(S, {name: 1, duration: 1.3, ease: 'power1.inOut'}, .65).to(S, {seal: 1, duration: .25}, 1.75); }
  function calm(){ Object.assign(S, {fall: 1, stain: 0, erode: 1, thread: 0, bridge: 1, city: 0, grow: 1, sky: 0, sun: 1, cam: 1, name: 1, fly: 1, seal: 1, veil: 1}); return gsap.timeline({paused: true}).to(S, {veil: 0, duration: .8, ease: 'power1.inOut'}, .1); }
  const RESET = {...S}; let kind = 'long';
  function button(){ if (!E.ui) return; skipB = document.createElement('button'); skipB.type = 'button'; skipB.textContent = 'Skip'; skipB.setAttribute('aria-label', 'Skip the opening'); skipB.className = 'ink-skip';
    skipB.style.cssText = 'position:fixed;right:max(28px,env(safe-area-inset-right));bottom:max(24px,env(safe-area-inset-bottom));z-index:20;min-width:44px;min-height:44px;padding:8px 6px;border:0;background:none;color:#4a4038;font:500 15px/1 "EB Garamond",Garamond,Baskerville,Georgia,serif;letter-spacing:.06em;cursor:pointer;opacity:0;transition:opacity .5s;pointer-events:auto;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px'; E.ui.append(skipB); skipB.addEventListener('click', e => { e.stopPropagation(); skip(); }); setTimeout(() => { if (skipB) skipB.style.opacity = '.8'; }, 700); }
  const onKey = e => { if (!playing || e.metaKey || e.ctrlKey || e.altKey || e.key === 'Shift' || (e.key === 'Tab')) return; if (e.target === skipB && (e.key === 'Enter' || e.key === ' ')) return; skip(); }, onDown = () => playing && skip();
  function play({force} = {}){
    if (playing) return new Promise(r => { const f = resolve; resolve = v => { f(v); r(v); }; }); let seen = false; try { seen = sessionStorage.getItem('ink-opened') === '1'; sessionStorage.setItem('ink-opened', '1'); } catch {}
    kind = force ?? (E.reduced ? 'calm' : seen ? 'short' : 'long'); Object.assign(S, RESET); placed = false; tl?.kill(); tl = kind === 'calm' ? calm() : kind === 'short' ? short() : long(); playing = true; skipping = false; T.own = true; T.v = 0; T.goal = 1; clock = 0;
    canvas.addEventListener('pointerdown', onDown); addEventListener('keydown', onKey); if (kind === 'long') button(); E.blank?.(0); E.emit?.('reveal', 0);
    return new Promise(r => { resolve = r; });
  }
  function skip(){ if (!playing || skipping || !tl) return; skipping = true; gsap.to(tl, {time: tl.duration(), duration: kind === 'long' ? .75 : .3, ease: 'power2.inOut', overwrite: true}); }
  function finish(){ E.setReveal?.(1); E.blank?.(0);
    playing = false; T.own = false; T.v = 1; T.goal = 1; for (const o of [paper, leaf, threads, ties]) o.visible = false; canvas.removeEventListener('pointerdown', onDown); removeEventListener('keydown', onKey);
    if (skipB) { const b = skipB; skipB = null; b.style.opacity = 0; b.style.pointerEvents = 'none'; setTimeout(() => b.remove(), 500); } E.emit?.('reveal', 1); const r = resolve; resolve = null; r?.();
    // these are never drawn again: give the memory back
    if (kind === 'long') setTimeout(() => { if (playing) return; threadGeo.dispose(); barGeo.dispose(); tRoute.dispose(); }, 1500);
  }
  E.on?.('leave', () => show(0)); E.on?.('place', () => show(0)); E.on?.('end', () => show(0)); E.on?.('home', () => show(1));

  // ---------- the pointer is a breath of wind ----------
  const wind = {x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, ox: 0, oy: 0, tx: 0, ty: 0, pt: 0, seen: false}, ndc = V();
  addEventListener('pointermove', e => { const x = e.clientX / innerWidth * 2 - 1, y = 1 - e.clientY / innerHeight * 2, now = performance.now(), dt = max(8, now - wind.pt) / 1000; if (wind.seen && playing && dt < .2) { const d = hypot((x - ndc.x) * camera.aspect, y - ndc.y), k = exp(-d * d * 3.2); wind.vx += clamp((x - wind.x) / dt, -6, 6) * k * .030; wind.vy += clamp((y - wind.y) / dt, -6, 6) * k * .030; } wind.x = x; wind.y = y; wind.pt = now; wind.seen = true; }, {passive: true});

  // ---------- every frame ----------
  let clock = 0; const start = {dist: 3.05, pitch: 62 * PI / 180}, H = V(), R = V(), U = V(0, 1, 0), pos = V(), look = V(), eul = new THREE.Euler(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), m = new THREE.Matrix4(), X = V(), Y = V(), tmp = V(), flyA = V(), flyB = V();
  const REV = 1.75;
  function fly(dt){ // The falling leaf: it swings like a pendulum, slides fastest at the bottom of each swing, stalls and tips at the ends.
    const u = S.fall, w = 1 - u, amp = .42 * w ** .55 * smooth(0, .2, u) + .04 * w, f = REV * 2 * PI * (u ** .92) + 5, live = 1 - smooth(.80, 1, u);
    wind.vx += (-wind.ox * 7 - wind.vx * 2.6) * dt; wind.vy += (-wind.oy * 7 - wind.vy * 2.6) * dt; wind.ox = clamp(wind.ox + wind.vx * dt * 5, -.8, .8); wind.oy = clamp(wind.oy + wind.vy * dt * 5, -.6, .6);
    const a = -.98 * min(1, camera.aspect * .85) * w ** 1.25 + amp * sin(f) + wind.ox * live, b = .02 * w + amp * .28 * cos(f * .7 + 1) + wind.oy * live, h = .80 * w ** 1.1 - amp * .20 * cos(2 * f) * live + .10 * amp + .012 * live;
    leaf.position.copy(home).addScaledVector(R, a).addScaledVector(H, b); leaf.position.y = max(.004, home.y + h);
    const roll = -1.05 * amp / .42 * cos(f) - wind.vx * 1.6 * live, pitch = .62 * amp / .42 * sin(f * .83 + .6) + wind.vy * 1.4 * live - .30 * smooth(.72, .92, u) * (1 - smooth(.92, 1, u)), yaw = 1.75 * w ** 1.3 + .22 * amp * sin(f + .8);
    qa.setFromAxisAngle(U, yaw).multiply(rest); qb.setFromAxisAngle(H, roll); qa.premultiply(qb); qb.setFromAxisAngle(R, pitch); leaf.quaternion.copy(qa.premultiply(qb)); leaf.scale.setScalar(1);
    leafU.uFlat.value = smooth(.90, 1, u) * .9; leafU.uFlutter.value = (.35 + min(1.6, hypot(wind.vx, wind.vy) * 3)) * (1 - smooth(.88, 1, u)); leafU.uErode.value = S.erode; leafU.uSmall.value = 0; leafU.uAlpha.value = smooth(0, .05, u) * (1 - smooth(.90, 1, S.erode));
    // shadow: the leaf's plane dropped along the light onto the paper
    m.makeRotationFromQuaternion(leaf.quaternion); const L = leafU.uLight.value, drop = (v, o) => { o.x = v.x - L.x * v.y / L.y; o.z = v.z - L.z * v.y / L.y; }; X.setFromMatrixColumn(m, 0).multiplyScalar(SIZE); Y.setFromMatrixColumn(m, 1).multiplyScalar(SIZE * ASPECT); drop(X, X); drop(Y, Y); drop(leaf.position, tmp); shadowAt.value.set(tmp.x, tmp.z, Y.x, Y.z); shadowTo.value.set(X.x, X.z, clamp(leaf.position.y * 1.1, .12, 1.3), (1 - S.erode) * mix(.46, .20, clamp(leaf.position.y / 1.3)));
    ndc.copy(leaf.position).project(camera);
  }
  function toSeal(){ // a last small leaf leaves the bridge, crosses the sky and presses the seal
    const k = S.fly; P(-HALF, -TOWER, 230, flyA); const near = flyB.copy(sealAt).sub(camera.position), D = near.length(); flyA.sub(camera.position); flyA.multiplyScalar(D / flyA.length()); // same distance: it travels on the sky, not through the city
    leaf.position.copy(flyA).lerp(near, k).add(camera.position); const arc = sin(PI * k) * D * .05; leaf.position.y += arc; leaf.position.addScaledVector(R, sin(k * 9) * (1 - k) * D * .012); const s = sealSize * mix(1.5, .95, smooth(0, 1, k)) * mix(.4, 1, smooth(0, .15, k)) / SIZE;
    leaf.quaternion.copy(camera.quaternion); qb.setFromEuler(eul.set(sin(k * 11) * .9 * (1 - k), cos(k * 8) * .8 * (1 - k), (1 - k) * 5)); leaf.quaternion.multiply(qb); leaf.scale.setScalar(s); leafU.uFlat.value = k; leafU.uFlutter.value = .4 * (1 - k); leafU.uErode.value = 0; leafU.uSmall.value = 1; leafU.uAlpha.value = smooth(0, .12, k) * (1 - smooth(.4, 1, S.seal)); ndc.set(9, 9, 9);
  }
  function update(dt, t){
    const w = canvas.width, h = canvas.height, css = canvas.clientHeight || innerHeight; scr.value.set(w, h, h / css, css);
    if (playing) {
      // The journey holds the camera at the cover; the opening starts from its own place and ends exactly there.
      if (!E.parts?.journey && !E.coverPose) E.coverPose = {eye: [-640, 1360, 190], look: [1500, -1500, 150], fov: 25};
      if (E.coverPose && !E.parts?.journey) { const c = E.coverPose; camera.position.set(c.eye[0] / 100, c.eye[2] / 100 * VE, -c.eye[1] / 100); camera.up.set(0, 1, 0); camera.lookAt(c.look[0] / 100, c.look[2] / 100 * VE, -c.look[1] / 100); camera.fov = c.fov; }
      camera.updateProjectionMatrix(); camera.updateMatrixWorld(); if (!placed) placeName(); E.setReveal?.(kind === 'calm' ? 1 : mix(.56, 1, S.grow), home.x, home.z);
      if (!E.frozen) { clock += dt; if (!skipping) tl.time(min(tl.duration(), clock)); }
      cover.p.copy(camera.position); cover.q.copy(camera.quaternion); fwd.set(0, 0, -1).applyQuaternion(cover.q); H.set(fwd.x, 0, fwd.z).normalize(); R.set(-H.z, 0, H.x);
      const k = S.cam; if (k < 1) {
        // around the leaf: distance grows evenly to the eye, the eye comes down from above, the heading turns into the cover's
        tmp.copy(cover.p).sub(home); const D = tmp.length(), pit = Math.asin(tmp.y / D), hd = Math.atan2(tmp.x, tmp.z), h0 = Math.atan2(-H.x, -H.z); let dh = hd - h0; dh -= Math.round(dh / (2 * PI)) * 2 * PI; const tall = camera.aspect < .95 ? 1.45 : 1, d0 = start.dist * tall * Math.tan(12.5 * PI / 180) / Math.tan(camera.fov * PI / 360), e = k, dd = d0 * (D / d0) ** e, pp = mix(start.pitch, pit, smooth(0, 1, e) * .55 + e * .45), hh = h0 + dh * smooth(.0, 1, e);
        pos.set(sin(hh) * cos(pp), sin(pp), cos(hh) * cos(pp)).multiplyScalar(dd).add(home); cover.look.copy(cover.p).addScaledVector(fwd, D * 1.05); look.copy(home).addScaledVector(H, .12).setY(home.y + (.4 * smooth(.3, .62, e) + .85 * smooth(.55, .9, e))).lerp(cover.look, smooth(.34, 1, e) ** 1.1);
        camera.position.copy(pos); camera.up.set(0, 1, 0); camera.lookAt(look); camera.updateMatrixWorld(); }
      if (E.sunAt) E.sunAt.w *= S.sun;
      const p = paperU; p.uWet.value = S.wet; p.uInkIn.value = S.ink; p.uStain.value = S.stain; p.uBridge.value = S.bridge; p.uCity.value = S.city; p.uSkyIn.value = S.sky; p.uVeil.value = S.veil; paper.visible = !(S.city >= 1 && S.sky >= 1) && S.veil > 0;
      const small = S.fly > 0 && S.erode >= 1 && kind === 'long'; leaf.visible = small ? S.seal < 1 : S.fall > 0 && S.erode < 1; if (leaf.visible) small ? toSeal() : fly(dt); else shadowTo.value.w = 0; if (small) shadowTo.value.w = 0;
      threadU.uHead.value = S.head; threadU.uTail.value = S.tail; threadU.uThread.value = S.thread; threadU.uHang.value = S.hang; threadU.uStrut.value = S.strut; threadU.uBehind.value = smooth(.25, .6, S.city); threads.visible = S.head > 0 && S.thread > 0; ties.visible = threads.visible && (S.strut > 0 || S.hang > 0);
      T.v = 1; nameU.uIn.value = S.name; nameU.uSealIn.value = S.seal; E.emit?.('reveal', S.city); if (tl.time() >= tl.duration() - 1e-3 && !E.frozen) finish();
    } else { if (T.goal > 0 && !placed) { camera.updateMatrixWorld(); placeName(); } T.v += clamp(T.goal - T.v, -dt / .7, dt / .7); nameU.uIn.value = nameU.uSealIn.value = 1; }
    title.visible = T.v > .003 && nameU.uIn.value > 0; nameU.uAlpha.value = T.v;
  }
  // Drawn after the painting, on the same picture.
  const paint = E.render; E.render = (dt, t) => { paint(dt, t); if (!paper.visible && !title.visible && !leaf.visible && !threads.visible) return; depth.value = E.paint?.scene?.depthTexture ?? null; inv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); eye.value.copy(camera.position); threadU.uNearFar.value.set(camera.near, camera.far); nameU.uNear.value = camera.near; nameU.uFar.value = camera.far; renderer.setRenderTarget(null); renderer.render(over, camera); };
  // Build every shader now, so that nothing stops in the middle of the fall.
  { const all = [paper, leaf, threads, ties, title], was = all.map(o => o.visible), rt = new THREE.WebGLRenderTarget(8, 8); placeName(); placed = false; threadU.uHead.value = 1; all.forEach(o => { o.visible = true; }); renderer.setRenderTarget(rt); renderer.render(over, camera); renderer.setRenderTarget(null); rt.dispose(); all.forEach((o, i) => { o.visible = was[i]; }); }
  addEventListener('resize', () => { if (!playing && T.goal > 0) placed = false; });
  return {play, skip, update, title: {show, place: () => { placed = false; }, mesh: title}, get playing(){ return playing; }, get timeline(){ return tl; }, seconds: END, state: S};
}
