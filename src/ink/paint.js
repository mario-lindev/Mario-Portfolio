// Two passes over the drawn scene: fog, marched at low resolution, then the pen, paper, sky, sun and grain. After that come the threads (threads.js).
import * as THREE from 'three';
import {uniforms} from './palette.js';
import {COMMON, FOG, REVEAL} from './glsl.js';
const VERT = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
export function noise3(seed = 2, n = 48){ // tileable cloud noise in a small volume; the seed decides where the fog banks lie
  let sd = seed * 7919; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  const d = new Uint8Array(n ** 3), r = k => { const g = new Float32Array(k ** 3).map(rnd); return (x, y, z) => { x *= k; y *= k; z *= k; const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), s = t => t * t * (3 - 2 * t), fx = s(x - X), fy = s(y - Y), fz = s(z - Z), v = (i, j, l) => g[((Z + l) % k * k + (Y + j) % k) * k + (X + i) % k], m = (a, b, t) => a + (b - a) * t; return m(m(m(v(0, 0, 0), v(1, 0, 0), fx), m(v(0, 1, 0), v(1, 1, 0), fx), fy), m(m(v(0, 0, 1), v(1, 0, 1), fx), m(v(0, 1, 1), v(1, 1, 1), fx), fy), fz); }; };
  const a = r(4), b = r(8), c = r(16); for (let i = 0, z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, i++) d[i] = 255 * (a(x / n, y / n, z / n) * .55 + b(x / n, y / n, z / n) * .3 + c(x / n, y / n, z / n) * .15);
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

// One tiling picture with four noises, so that brushes do not have to compute them.
function pens(n = 512){
  let s = 9; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, layer = k => { const g = Float32Array.from({length: k * k}, rnd), f = k / n; return (x, y) => { const u = x * f, v = y * f, i = u | 0, j = v | 0, a = u - i, b = v - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), I = (i + 1) % k, J = (j + 1) % k; return (g[j * k + i] * (1 - p) + g[j * k + I] * p) * (1 - q) + (g[J * k + i] * (1 - p) + g[J * k + I] * p) * q; }; };
  const d = new Uint8Array(n * n * 4), r = layer(128), g = layer(32), c = [8, 16, 32, 64, 128].map(layer); for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i += 4) { d[i] = r(x, y) * 255; d[i + 1] = g(x, y) * 255; d[i + 2] = Math.min(1, Math.max(0, (c[0](x, y) * .46 + c[1](x, y) * .26 + c[2](x, y) * .15 + c[3](x, y) * .08 + c[4](x, y) * .05 - .5) * 1.5 + .5)) * 255; d[i + 3] = rnd() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
// Scroll clouds of the old painters: rows of round heads with long tails. Red = cloud, green = its drawn line.
function scrolls(){
  const w = 2048, h = 512, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); let s = 77; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647; g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  // One cloud: a few long flat arms, each ending in round heads. First the whole shape with its outline, then a few inner curls.
  const cloud = (x, y, W, k) => { const arms = [], n = 4 + (rnd() * 3 | 0); for (let a = 0; a < n; a++) { const ww = W * (.42 + .55 * rnd()), ox = (rnd() - .5) * W * 1.3, yy = y + (a - n / 2) * 15 * k; arms.push([x + ox, yy, ww]); }
    const heads = []; for (const [ax, ay, ww] of arms) { const m = Math.max(4, ww / (15 * k) | 0); for (let i = 0; i <= m; i++) { const u = i / m * 2 - 1, e = 1 - Math.abs(u) ** 2.2; heads.push([ax + u * ww, ay - e * 5 * k + (rnd() - .5) * 5 * k, (2.2 + 10.5 * e * (.45 + .75 * rnd())) * k, 1.9 + rnd()]); } }
    const all = (grow, dx) => { for (const [X, Y, r, f] of heads) { g.beginPath(); g.ellipse(X + dx, Y, r * f + grow, r + grow, 0, 0, 7); g.fill(); } for (const [ax, ay, ww] of arms) { g.beginPath(); g.moveTo(ax + dx - ww * 1.35, ay + 2 * k); g.quadraticCurveTo(ax + dx, ay - 9 * k - grow, ax + dx + ww * 1.4, ay + 3 * k); g.quadraticCurveTo(ax + dx, ay + 11 * k + grow, ax + dx - ww * 1.35, ay + 2 * k); g.fill(); } };
    for (const dx of [-w, 0, w]) { g.fillStyle = '#ff0'; all(1.5, dx); g.fillStyle = '#f00'; all(0, dx); g.lineWidth = 1.1; for (const [X, Y, r, f] of heads) if (r > 7.5 * k) { g.strokeStyle = 'rgba(255,255,0,.6)'; g.beginPath(); g.ellipse(X + dx, Y + r * .35, r * f * .8, r * .8, 0, 3.5, 5.9); g.stroke(); } } };
  for (const [x, y, W, k] of [[230, 120, 150, 1.1], [560, 250, 130, .8], [800, 80, 140, .9], [1060, 190, 170, 1.05], [1340, 330, 130, .65], [1530, 100, 150, 1], [1820, 235, 140, .85], [1960, 385, 100, .5], [330, 395, 110, .5], [880, 380, 130, .5]]) cloud(x, y, W, k);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; return t;
}
export function painter(renderer){
  uniforms.tNoise.value ??= noise3(); uniforms.tPen.value ??= pens(); const sky = scrolls();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), cam = new THREE.Camera(), after = new THREE.Scene(); quad.frustumCulled = false; flat.add(quad); let scene, low, samples = 4;
  const shared = {uInv: {value: new THREE.Matrix4()}, uEye: {value: new THREE.Vector3()}, uFrame: {value: 0}, uSteps: {value: 34}};
  const fog = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {...uniforms, ...shared}, vertexShader: VERT, fragmentShader: COMMON + FOG + /* glsl */`
    varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv; uniform vec3 uEye; uniform float uSteps;
    void main(){
      float z = texture2D(tDepth, vUv).r; vec4 a = uInv * vec4(vUv * 2. - 1., z * 2. - 1., 1.); vec3 P = a.xyz / a.w, d = P - uEye; float L = length(d); d /= L; L = min(L, 420.); gl_FragColor = vec4(0, 0, 0, 1);
      float t0 = 0., t1 = L, hi = TOP * 1.35; if (uEye.y > hi) { if (d.y >= 0.) return; t0 = (hi - uEye.y) / d.y; } else if (d.y > 0.) t1 = min(t1, (hi - uEye.y) / d.y);
      if (t0 >= t1) return;
      float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))), T = 1., S = 0.; t1 = min(t1, t0 + 190.);
      for (int i = 0; i < 40; i++) { if (float(i) >= uSteps) break; float f0 = float(i) / uSteps, f1 = float(i + 1) / uSteps; f0 *= f0; f1 *= f1; float s = t0 + (t1 - t0) * mix(f0, f1, j), dt = (t1 - t0) * (f1 - f0); vec3 p = uEye + d * s; float k = dens(p) * smoothstep(1.5, 9., s); if (k > .003) { float sh = dens(p + uSunDir * .55), lit = 1. - .75 * sh, o = 1. - exp(-k * dt * 1.15); S += T * o * lit; T *= 1. - o; if (T < .01) break; } }
      gl_FragColor = vec4(S, 0, 0, T);
    }`});
  const last = new THREE.ShaderMaterial({depthTest: false, depthWrite: false, uniforms: {...uniforms, ...shared, tScene: {value: null}, tFog: {value: null}, tSky: {value: sky}, uPenAmt: {value: 1}}, vertexShader: VERT, fragmentShader: COMMON + REVEAL + /* glsl */`
    varying vec2 vUv; uniform sampler2D tScene, tFog, tDepth, tSky; uniform mat4 uInv; uniform vec3 uEye, uSky, uSkyTop, uFog, uSun; uniform vec4 uSunAt; uniform vec2 uNearFar; uniform float uGrain, uDust, uPenAmt, uClouds;
    // The pen. Depth stores 1/distance, which is straight across any flat face: whatever is not straight is an edge.
    float inv(vec2 p){ float z = texture2D(tDepth, p).r; return 1. / uNearFar.x - z * (1. / uNearFar.x - 1. / uNearFar.y); }
    float pen(vec2 p, float w){ w = floor(w + .5); /* whole pixels only: with a broken step the depth of flat ground is read unevenly and blotches appear */ vec2 e = w / uView.xy; float c = inv(p), a = inv(p + vec2(e.x, 0.)) + inv(p - vec2(e.x, 0.)) - 2. * c, b = inv(p + vec2(0., e.y)) + inv(p - vec2(0., e.y)) - 2. * c, s = inv(p + e) + inv(p - e) - 2. * c; float k = max(abs(s) * .8, max(abs(a), abs(b))) / (c * uView.w * w); float outer = max(max(a, b), s) / c; return max(smoothstep(.7, 2.2, k) * .7, smoothstep(.012, .05, outer)); }
    void main(){
      vec2 px = vUv * uView.xy / uView.z, wob = (vec2(texture2D(tPen, px / 900.).g, texture2D(tPen, px / 900. + .37).g) - .5) * 1.6 * uView.z / uView.xy;
      vec2 uv = (floor((vUv + wob) * uView.xy) + .5) / uView.xy; vec4 base = texture2D(tScene, vUv + wob); vec3 col = base.rgb;
      // Things made as models are repainted with the painter's few colours: paper, ink, a breath of their own tint, and the one red.
      float made = smoothstep(.9, .99, base.a), lum = dot(col, vec3(.3, .59, .11)), isRed = smoothstep(1.7, 2.6, col.r / max(max(col.g, col.b), .001)) * smoothstep(.003, .015, col.r); vec3 tone = mix(mix(uShade, uPaper, .3), mix(uPaper, uLight, .5 * (1. - uFlip)), smoothstep(.03, .5, lum)); tone = mix(tone, mix(uShade, uPaper, .55 + .35 * smoothstep(.1, .6, lum)), uFlip); tone = mix(tone, uInk, .3 * uFlip * smoothstep(.12, .7, lum)); col = mix(col, mix(mix(tone, col * uLight, .24 * (1. - uFlip)), mix(uRedDark, uRed, smoothstep(.04, .3, col.r)), isRed), made); col = mix(col, uLamp * 1.25, made * smoothstep(1.3, 2.2, lum) * smoothstep(.05, .5, uLamps)); float z = texture2D(tDepth, uv).r;
      vec4 a = uInv * vec4(uv * 2. - 1., z * 2. - 1., 1.); vec3 P = a.xyz / a.w, d = normalize(P - uEye); float far = distance(P, uEye), pool = texture2D(tPen, px / 2100.).b;
      vec3 sky = mix(uSky, uSkyTop, smoothstep(.0, .42, d.y + (pool - .5) * .16)); vec3 ground_ = sky; bool open = z >= .9999995 || far > 330.;
      if (open) { col = sky;
        vec2 s = (vUv - uSunAt.xy) * vec2(uView.x / uView.y, 1.); float r = length(s) / uSunAt.z, up = s.y / uSunAt.z; vec2 q = s / uSunAt.z;
        float mist = quick(px * .25) * .5 + quick(px * .9) * .5, leaf = 0.; if (uFlip > .02) { vec2 c = q * 5.; vec2 id = floor(c); float m1 = 9., m2 = 9.; for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 n = id + vec2(i, j), o = n + vec2(hash(n), hash(n + 7.)) - c; float e = dot(o, o); if (e < m1) { m2 = m1; m1 = e; leaf = hash(n + 3.); } else m2 = min(m2, e); } leaf = .86 + .2 * leaf + .12 * smoothstep(.1, .0, sqrt(m2) - sqrt(m1)) * step(.5, leaf) + .3 * (cloud(q * 9.) - .5) + .22 * smoothstep(.06, .0, abs(quick(q * 7. + 3.) - .5)); }
        vec3 paint = mix(uSun * (.93 + .16 * mist) * mix(vec3(1.), vec3(1.05, 1.28, 1.2), smoothstep(.2, -1., up) * .55), uSun * leaf * (.85 + .3 * mist), uFlip); float disc = 1. - smoothstep(1. - 1.6 / (uSunAt.z * uView.y / uView.z), 1., r + (quick(px * .12) - .5) * .012);
        col = mix(col, paint, disc * uSunAt.w); col += uSun * mix(.05, .12, uFlip) * exp(-r * .9) * uSunAt.w * (1. - disc);
        if (uClouds > .01) { vec2 u = vec2(atan(d.x, -d.z) * .4775 + uTime * .0006, (d.y - .06) / .44); vec4 k = u.y > 0. && u.y < 1. ? textureLod(tSky, vec2(u.x, u.y), 0.) : vec4(0.); float dry = .62 + .5 * quick(px * .3) * pool * 2.; vec3 gold = mix(uFog, uLamp, .3 + .25 * mist) * (.9 + .25 * mist); col = mix(col, gold, k.r * uClouds * clamp(dry, 0., 1.) * mix(1., .55, uFlip)); col = mix(col, mix(uShade, gold, .35), k.g * uClouds * .5); } }
      else { float press = .55 + .75 * quick(px * .05), ln = (pen(vUv + wob + vec2(.3, .12) / uView.xy, 1.) + pen(vUv + wob - vec2(.3, .28) / uView.xy, uView.z) + pen(vUv + wob + vec2(-.05, .4) / uView.xy, 1.)) * .3334 * base.a * uPenAmt * uLine * smoothstep(75., 6., far) * (.68 + .45 * quick(px * .4)); col = mix(col, mix(uInk, uRedDark, isRed * made * (1. - uFlip * .5)), clamp(ln * press * mix(1., .55, isRed * made), 0., .92)); float haze = 1. - exp(-pow(far / 150., 1.6)); col = mix(col, uSky, haze * .92);
        if (uDawn > .01) { float up_ = smoothstep(.35, 1.5, P.y - .25), away = smoothstep(.5, 3.5, far); col = mix(col, mix(vec3(.62, .27, .22), uSkyTop, smoothstep(.3, 2.2, P.y)), uDawn * max(up_ * .82, away * .6)); } } // before sunrise the light catches the tops first
      vec2 fe = 1.6 * uView.z / uView.xy; vec4 f = texture2D(tFog, vUv) * .36 + (texture2D(tFog, vUv + vec2(fe.x, fe.y * .5)) + texture2D(tFog, vUv - vec2(fe.x, fe.y * .5)) + texture2D(tFog, vUv + vec2(-fe.x * .5, fe.y)) + texture2D(tFog, vUv + vec2(fe.x * .5, -fe.y))) * .16; float alpha = (1. - f.a) * .97, shade = f.a < .999 ? f.r / (1. - f.a) : 1.; vec3 fc = mix(mix(uFog, uShade, .16), uFog, smoothstep(.25, .85, shade));
      float speck = step(.7, hash(floor(px * 1.35))) * step(.35, quick(px * .5)); fc = mix(mix(fc, uPaper, .35 * uFlip), uInk, uDust * speck * .5 * smoothstep(.2, .9, shade) * smoothstep(.12, .6, alpha)); col = mix(col, fc, alpha);
      // The opening: blank paper, then land in grey ink, then line, then colour.
      if (uReveal.x < .999 || uBlank > .001) { float torn = texture2D(tPen, px / 1300.).b * .7 + quick(px * .035) * .3, st = open ? uReveal.x * 1.75 - 1. + (torn - .5) * .3 : stage(P, torn * 1.6 - .3); vec3 empty = mix(uPaper, uSky, .6); float depth_ = clamp(distance(col, ground_) * 1.5, 0., 1.); vec3 wash = mix(empty, uInk, depth_ * .62); float wet = smoothstep(.0, .04, st) * (1. - smoothstep(.04, .16, st));
        vec3 c = mix(empty, mix(empty, wash, .45), smoothstep(0., .12, st)); c = mix(c, wash, smoothstep(.1, .3, st)); c = mix(c, col, smoothstep(.28, .62, st)); if (open) c = mix(empty, col, smoothstep(.05, .5, st)); else c = mix(c, uInk, wet * .16 * uLine); col = mix(c, empty, uBlank); }
      // Paper: long fibres, soft clouds in the sheet, fine tooth. Gold hours are painted on silk.
      float silk = quick(vec2(px.x * .03, px.y * .62)) * .5 + quick(vec2(px.x * .55, px.y * .03) + 40.) * .5 - .5, hair = smoothstep(.72, .86, quick(vec2(px.x * .035 + px.y * .02, px.y * .42 - px.x * .16))) + smoothstep(.74, .88, quick(vec2(px.x * .4 + px.y * .12, px.y * .03 - px.x * .012) + 9.)), tooth = texture2D(tPen, px / 512.).a - .5;
      col *= 1. + uGrain * (silk * mix(.05, .13, uClouds) + (pool - .5) * .07 + tooth * .045 - hair * .012); col += hair * uFlip * .0028 * uInk;
      vec2 q = vUv - .5; col *= 1. - dot(q, q) * .16; gl_FragColor = vec4(mix(1.055 * pow(max(col, 0.), vec3(1. / 2.4)) - .055, 12.92 * col, step(col, vec3(.0031308))), 1.);
    }`});
  const run = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(flat, cam); };
  const free = () => { if (scene) { scene.depthTexture.dispose(); scene.dispose(); low.dispose(); } };
  const P = {last, fog, after, get scene(){ return scene; },
    resize(w, h, dpr){ free(); const W = Math.max(2, Math.round(w * dpr)), H = Math.max(2, Math.round(h * dpr)); scene = new THREE.WebGLRenderTarget(W, H, {samples, type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType)}); low = new THREE.WebGLRenderTarget(Math.max(1, w / 2.2 | 0), Math.max(1, h / 2.2 | 0), {type: THREE.HalfFloatType}); uniforms.tDepth.value = scene.depthTexture; last.uniforms.tScene.value = scene.texture; last.uniforms.tFog.value = low.texture; uniforms.uView.value.set(W, H, dpr, .0006); },
    detail(steps, msaa){ shared.uSteps.value = steps; samples = msaa; },
    draw(world, camera){
      uniforms.uView.value.w = 2 * Math.tan(camera.fov * Math.PI / 360) / uniforms.uView.value.y; uniforms.uNearFar.value.set(camera.near, camera.far);
      renderer.setRenderTarget(scene); renderer.setClearColor(uniforms.uSky.value, 0); renderer.clear(); uniforms.tDepth.value = null; renderer.render(world, camera); uniforms.tDepth.value = scene.depthTexture;
      shared.uInv.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).invert(); shared.uEye.value.copy(camera.position); run(fog, low); run(last, null); renderer.render(after, camera);
    },
    dispose(){ free(); last.dispose(); fog.dispose(); sky.dispose(); quad.geometry.dispose(); }};
  return P;
}
