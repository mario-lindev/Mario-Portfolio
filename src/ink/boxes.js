// Houses and anything else made of straight edges: boxes whose edges are drawn as ink lines, always about a pixel wide.
import * as THREE from 'three';
import {COMMON, VE} from './glsl.js';
import {uniforms} from './palette.js';
const LINES = /* glsl */`
  varying vec3 vP, vH, vN, vW; varying float vSeed, vKind;
  float edges(out vec2 px, out vec2 at, out vec2 half2){
    vec3 a = abs(vN); at = a.x > .5 ? vP.zy : a.y > .5 ? vP.xz : vP.xy; half2 = a.x > .5 ? vH.zy : a.y > .5 ? vH.xz : vH.xy;
    px = max(fwidth(at), vec2(1e-5)); vec2 d = (half2 - abs(at)) / px; float m = min(d.x, d.y);
    float wob = noise(at * 3. + vSeed * 91.) ; return (1. - smoothstep(.45 + wob * .5, 1.35 + wob * .6, m));
  }`;
const FRAG = COMMON + LINES + /* glsl */`
  // Lit windows. Far away several windows join into one speck of gold, so the city always glitters and never flickers.
  vec3 lamps(vec3 col, vec2 q, vec2 px, float seed){
    if (uLamps < .02) return col; vec2 c = vec2(.032, .034), k = exp2(max(vec2(0.), ceil(log2(px * 3.2 / c)))); c *= k; vec2 id = floor(q / c), f = fract(q / c); float r = hash(id + seed * 57. + k.x * 3.), on = step(1. - .4 * uLamps, r);
    float pane = step(.24, f.x) * step(f.x, .76) * step(.22, f.y) * step(f.y, .78); return mix(col, mix(uLamp, uInk, .35 * hash(id + 9.)) * (1. + .6 * uFlip), on * pane * (.55 + .45 * hash(id + 4.)));
  }
  void main(){
    vec2 px, at, h2; float line = edges(px, at, h2); vec3 n = normalize(vW);
    float size = min(h2.x / px.x, h2.y / px.y); line *= clamp(size / 5., .12, 1.) * uLine * mix(1., .42, uFlip);
    float lit = dot(n, uSunDir), dark = smoothstep(.45, -.25, lit); vec3 col; float ink = line;
    if (vKind > .5) { col = mix(uRed, uRedDark, dark * .55); col *= .94 + .12 * noise(at * 6.); ink = line * .7; gl_FragColor = vec4(mix(col, uRedDark, ink), 1.); return; }
    float tint = hash1(vSeed * 17.3);
    col = mix(uPaper, uLight, .5 * (1. - uFlip)); col = mix(col, tint < .3 ? uLow : tint < .42 ? uMid : tint < .5 ? uHigh : uPaper, .2 * uWash);
    col = mix(col, uShade, dark * uShadeAmt * .62 * mix(1., .4, uFlip));
    if (vN.y < .5) {
      vec2 cell = vec2(.032, .034), q = (at + h2) / cell, id = floor(q), f = fract(q); float seen = clamp(cell.x / px.x / 4. - .35, 0., 1.);
      float pane = step(.26, f.x) * step(f.x, .74) * step(.22, f.y) * step(f.y, .8);
      ink = max(ink, pane * seen * .46 * uLine * (1. - uFlip * .6));
      col = lamps(col, at + h2, px, vSeed);
      col = mix(col, uShade, .12 * (1. - smoothstep(-1., -.55, at.y / h2.y)) * uShadeAmt);
    } else { ink = max(ink, .06 * (1. - uFlip)); }
    gl_FragColor = vec4(mix(col, uInk, clamp(ink, 0., 1.)), .22);
  }`;
const cube = () => { const b = new THREE.BoxGeometry(1, 1, 1), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', b.getAttribute('position')); g.setAttribute('normal', b.getAttribute('normal')); const ix = [...b.getIndex().array]; g.setIndex(ix.filter((_, i) => ix.slice(i - i % 3, i - i % 3 + 3).some(v => b.getAttribute('normal').getY(v) > -.5))); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); return g; };
// The city. Seven numbers a house: east, north, width, depth, angle, height, area (metres). Kept in squares of 1.6 km so that only what is in view is drawn; near the eye real houses take over from the boxes.
const TILE = 16;
export async function city(boxes, count, {sorted = false, pause = null} = {}){ // sorted: the list is already in drawing order; pause: lets a frame through between two squares
  const n = Math.min(count, boxes.length / 7), group = new THREE.Group(), tiles = new Map(), near = {value: new THREE.Vector3(0, 0, -1)};
  const material = new THREE.ShaderMaterial({uniforms: {...uniforms, uNearBy: near}, vertexShader: COMMON + LINES.split('float edges')[0] + /* glsl */`
    attribute vec4 where; attribute vec3 size; uniform vec3 uNearBy;
    void main(){
      float c = cos(where.z), s = sin(where.z); vec3 sz = vec3(size.x, size.y * ${VE} + .06, size.z), p = position * sz;
      vP = p; vH = sz * .5; vN = normal; vW = vec3(normal.x * c + normal.z * s, normal.y, -normal.x * s + normal.z * c); vSeed = where.w; vKind = 0.;
      if (distance(where.xy, uNearBy.xy) < uNearBy.z) { gl_Position = vec4(2., 2., 2., 1.); return; }
      vec3 at = vec3(where.x + p.x * c + p.z * s, ground(where.xy) * ${VE} - .06 + p.y + vH.y, where.y - p.x * s + p.z * c);
      gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.);
    }`, fragmentShader: FRAG});
  for (let i = 0; i < n; i++) { const o = i * 7, k = Math.floor(boxes[o] / 100 / TILE) + ',' + Math.floor(-boxes[o + 1] / 100 / TILE); let t = tiles.get(k); if (!t) tiles.set(k, t = []); t.push(o); }
  const list = [], base = cube(); let r = 1; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647;
  for (const t of tiles.values()) {
    await pause?.(); if (!sorted) t.sort((p, q) => boxes[q + 6] * boxes[q + 5] - boxes[p + 6] * boxes[p + 5]); const m = t.length, a = new Float32Array(m * 4), b = new Float32Array(m * 3), g = new THREE.InstancedBufferGeometry(), sphere = new THREE.Box3();
    t.forEach((o, i) => { a[i * 4] = boxes[o] / 100; a[i * 4 + 1] = -boxes[o + 1] / 100; a[i * 4 + 2] = boxes[o + 4]; a[i * 4 + 3] = rnd(); b[i * 3] = boxes[o + 2] / 100; b[i * 3 + 1] = boxes[o + 5] / 100; b[i * 3 + 2] = boxes[o + 3] / 100; sphere.expandByPoint(P.set(a[i * 4], 0, a[i * 4 + 1])); });
    sphere.max.y = 6; g.setAttribute('position', base.getAttribute('position')); g.setAttribute('normal', base.getAttribute('normal')); g.setIndex(base.getIndex()); g.setAttribute('where', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('size', new THREE.InstancedBufferAttribute(b, 3)); g.instanceCount = m; g.boundingSphere = sphere.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 1.5;
    const mesh = new THREE.Mesh(g, material); mesh.matrixAutoUpdate = false; group.add(mesh); list.push({mesh, a, b, m, c: g.boundingSphere.center, r: g.boundingSphere.radius});
  }
  const close = houses(9000); group.add(close); let part = 1, reach = 4.6, seen = 0, last = new THREE.Vector3(1e9, 0, 0);
  group.quality = (share, radius) => { part = share; reach = radius; last.set(1e9, 0, 0); };
  group.update = camera => {
    const e = camera.position; for (const t of list) { const d = Math.hypot(e.x - t.c.x, e.y - t.c.y, e.z - t.c.z) - t.r, k = d > 55 ? .55 : d > 28 ? .8 : 1; t.mesh.geometry.instanceCount = Math.ceil(t.m * k * part); }
    const R = Math.max(0, reach - Math.max(0, e.y - 6) * .5); if (R < 1) { near.value.z = -1; close.visible = false; return; } let v = 0; for (const t of list) v += t.mesh.geometry.attributes.where.version; if (v === seen && close.visible && Math.hypot(e.x - last.x, e.z - last.z) < .6 && Math.abs(e.y - last.y) < 1) return; seen = v;
    last.copy(e); near.value.set(e.x, e.z, R); let k = 0; const A = close.a, B = close.b, max = close.max; for (const t of list) { if (Math.hypot(e.x - t.c.x, e.z - t.c.z) > t.r + R) continue; for (let i = 0; i < t.m && k < max; i++) { const x = t.a[i * 4], z = t.a[i * 4 + 1]; if ((x - e.x) ** 2 + (z - e.z) ** 2 >= R * R) continue; const wide = t.b[i * 3] > t.b[i * 3 + 2]; A[k * 4] = x; A[k * 4 + 1] = z; A[k * 4 + 2] = t.a[i * 4 + 2] + (wide ? Math.PI / 2 : 0); A[k * 4 + 3] = t.a[i * 4 + 3]; B[k * 3] = t.b[i * 3 + (wide ? 2 : 0)]; B[k * 3 + 1] = t.b[i * 3 + 1]; B[k * 3 + 2] = t.b[i * 3 + (wide ? 0 : 2)]; k++; } }
    close.geometry.instanceCount = k; close.geometry.getAttribute('where').needsUpdate = close.geometry.getAttribute('size').needsUpdate = true; close.visible = k > 0;
  };
  return group;
}
const P = new THREE.Vector3();
// A San Francisco house: narrow front, bay windows, cornice, gable or flat roof. One shape, bent into thousands by its seed. Front and back look the same because the city data does not say which side is the street.
function houses(max){
  const pos = [], uv = [], nor = [], part = [], ix = [];
  // corners as [x, y, z] codes that the shader turns into metres; f: where the corner sits on its face (-1..1), n: normal
  const quad = (k, c, n, f = [[-1, -1], [1, -1], [1, 1], [-1, 1]]) => { const o = pos.length / 3; c.forEach((p, i) => { pos.push(...p); uv.push(...f[i]); nor.push(...n); part.push(k); }); ix.push(o, o + 1, o + 2); if (c.length > 3) ix.push(o, o + 2, o + 3); };
  const box = (k, bottom) => { quad(k, [[-1, 0, 1], [1, 0, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1]); quad(k, [[1, 0, -1], [-1, 0, -1], [-1, 1, -1], [1, 1, -1]], [0, 0, -1]); quad(k, [[1, 0, 1], [1, 0, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0]); quad(k, [[-1, 0, -1], [-1, 0, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0]); quad(k, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0]); if (bottom) quad(k, [[-1, 0, -1], [1, 0, -1], [1, 0, 1], [-1, 0, 1]], [0, -1, 0]); };
  box(0); box(1, true); // body, cornice
  quad(2, [[-1, 0, 1], [0, 1, 1], [0, 1, -1], [-1, 0, -1]], [-1, 1, 0], [[-1, -1], [-1, 1], [1, 1], [1, -1]]); quad(2, [[1, 0, -1], [0, 1, -1], [0, 1, 1], [1, 0, 1]], [1, 1, 0], [[-1, -1], [-1, 1], [1, 1], [1, -1]]); // roof
  for (const z of [1, -1]) quad(3, [[-z, 0, z], [z, 0, z], [0, 1, z]], [0, 0, z], [[-1, 0], [1, 0], [0, 1]]); // gables
  for (const z of [1, -1]) { const k = 4; quad(k, [[-z, 0, 2 * z], [z, 0, 2 * z], [z, 1, 2 * z], [-z, 1, 2 * z]], [0, 0, z]); quad(k, [[z, 0, 2 * z], [z * 2, 0, z], [z * 2, 1, z], [z, 1, 2 * z]], [z * .75, 0, z * .66]); quad(k, [[-z * 2, 0, z], [-z, 0, 2 * z], [-z, 1, 2 * z], [-z * 2, 1, z]], [-z * .75, 0, z * .66]);
    for (const [y, ny] of [[1, 1], [0, -1]]) quad(k, ny * z > 0 ? [[-z * 2, y, z], [-z, y, 2 * z], [z, y, 2 * z], [z * 2, y, z]] : [[z * 2, y, z], [z, y, 2 * z], [-z, y, 2 * z], [-z * 2, y, z]], [0, ny, 0]); }
  const g = new THREE.InstancedBufferGeometry(); for (const [k, v, s] of [['position', pos, 3], ['normal', nor, 3], ['face', uv, 2], ['part', part, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, s)); g.setIndex(ix);
  const a = new Float32Array(max * 4), b = new Float32Array(max * 3); g.setAttribute('where', new THREE.InstancedBufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('size', new THREE.InstancedBufferAttribute(b, 3).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = 0;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({side: THREE.DoubleSide, uniforms, vertexShader: COMMON + /* glsl */`
    attribute vec4 where; attribute vec3 size; attribute vec2 face; attribute float part; varying vec3 vW; varying vec2 vM, vHalf; varying float vSeed, vPart, vUp;
    void main(){
      float W = size.x * 50., D = size.z * 50., H = size.y * 100., h1 = hash1(where.w * 91.7), h2 = hash1(where.w * 37.1); vec3 q = position, p; vec2 hf; // metres
      bool small = W < 6.5 && H < 15. && D < 30., gable = small && h1 < .5, bay = W > 2.2 && W < 8. && H > 5.5 && H < 19. && h2 < .82; float roof = gable ? W * .52 : 0., foot = 4.;
      if (part < .5) { p = vec3(q.x * W, mix(-foot, H, q.y), q.z * D); hf = vec2(abs(normal.x) > .5 ? D : W, abs(normal.y) > .5 ? D : (H + foot) * .5); }
      else if (part < 1.5) { float o = gable ? .3 : .42, t = gable ? .3 : .75; p = vec3(q.x * (W + o), H - (gable ? .3 : .45) + q.y * t, q.z * (D + o)); hf = vec2((abs(normal.x) > .5 ? D : W) + o, abs(normal.y) > .5 ? D : t * .5); if (H > 40.) p.y = H; }
      else if (part < 2.5) { p = gable ? vec3(q.x * (W + .45), H + q.y * roof, q.z * (D + .45)) : vec3(0., H - 1., 0.); hf = vec2(D + .45, length(vec2(W, roof)) * .5); }
      else if (part < 3.5) { p = gable ? vec3(q.x * W, H + q.y * (roof - .4), q.z * (D + .12)) : vec3(0., H - 1., 0.); hf = vec2(W, roof); }
      else { float bw = min(W * .36, 1.5), off = W > 4.4 ? W * .38 * sign(h1 - .25) : W * .3, x = (abs(q.x) > 1.5 ? sign(q.x) * (bw + .75) : q.x * bw) + off * sign(q.z), out_ = abs(q.z) > 1.5 ? .95 : -.02; float lo = 2.9, hi = gable ? H - .3 : H - .45; p = bay ? vec3(x, mix(lo, hi, q.y), sign(q.z) * (D + out_)) : vec3(0., H - 1., 0.); hf = abs(normal.y) > .5 ? vec2(1.) : vec2(abs(normal.x) > .1 ? .6 : bw, (hi - lo) * .5); }
      vM = part > 2.5 && part < 3.5 ? vec2(face.x * hf.x, face.y * hf.y) : face * hf; vHalf = hf; vPart = part; vSeed = where.w; vUp = p.y;
      vec3 nn = normal; if (part > 1.5 && part < 2.5) nn = normalize(vec3(sign(normal.x) * roof, W, 0.)); float c = cos(where.z), s = sin(where.z); vW = vec3(nn.x * c + nn.z * s, nn.y, -nn.x * s + nn.z * c); p *= vec3(.01, ${(.01 * VE).toFixed(5)}, .01);
      gl_Position = projectionMatrix * viewMatrix * vec4(where.x + p.x * c + p.z * s, ground(where.xy) * ${VE} + p.y, where.y - p.x * s + p.z * c, 1.);
    }`, fragmentShader: COMMON + /* glsl */`
    varying vec3 vW; varying vec2 vM, vHalf; varying float vSeed, vPart, vUp;
    float box(vec2 p, vec2 h){ vec2 d = abs(p) - h; return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
    void main(){
      vec3 n = normalize(vW); if (!gl_FrontFacing && vPart > 1.5) n = -n; vec2 px = max(fwidth(vM), vec2(1e-4)); float p1 = max(px.x, px.y), ink = 0.; vec2 e = (vHalf - abs(vM)) / px; float m = vPart > 2.5 && vPart < 3.5 ? min(vM.y / px.y, (1. - abs(vM.x) / vHalf.x - vM.y / vHalf.y) * vHalf.x / p1) : min(e.x, e.y);
      float press = .7 + .5 * quick(gl_FragCoord.xy * .06 + vSeed * 50.), size = min(vHalf.x / px.x, vHalf.y / px.y); ink = (1. - smoothstep(.5, mix(1.5, 1.15, uFlip) * uView.z, m)) * clamp(size / 4., .15, 1.) * press * mix(1., .62, uFlip);
      float lit = dot(n, uSunDir), dark = smoothstep(.4, -.25, lit), tint = hash1(vSeed * 17.3), near = 1. - smoothstep(.05, .16, p1), fine = 1. - smoothstep(.02, .06, p1);
      vec3 pig = tint < .34 ? uLow : tint < .52 ? uMid : tint < .7 ? uHigh : uPaper, col = mix(uPaper, uLight, .5 * (1. - uFlip)); col = mix(col, pig, (tint < .7 ? .24 : .1) * uWash); bool wall = abs(n.y) < .35; float glow = 0.;
      if (vPart > 1.5 && vPart < 2.5) { col = mix(col, mix(uShade, pig, .35), .5 * uWash * (1. - .4 * uFlip)); float row = abs(fract((vM.y) / .42) - .5) * .42; ink = max(ink, (1. - smoothstep(.02, .02 + px.y * 1.2, .21 - row)) * .3 * near); float cx = fract(vM.x / .35 + floor(vM.y / .42) * .5); ink = max(ink, (1. - smoothstep(.04, .04 + px.x / .35, cx)) * .22 * fine); }
      else if (vPart > 2.5 && vPart < 3.5) { float a = length(vec2(vM.x, vM.y - .1)), r = vHalf.y * .42, fan = abs(fract(atan(vM.y - .1, vM.x) * 2.86) - .5); ink = max(ink, step(a, r) * step(r * .3, a) * (1. - smoothstep(.06, .06 + p1 / a / .35, .5 - fan)) * .5 * near); ink = max(ink, (1. - smoothstep(.03, .03 + p1 * 1.2, abs(a - r))) * .55 * near * step(.1, vM.y)); float in2 = (1. - abs(vM.x) / vHalf.x - vM.y / vHalf.y) * vHalf.x; ink = max(ink, (1. - smoothstep(.03, .03 + p1, abs(in2 - .4))) * .5 * near); }
      else if (vPart > .5 && vPart < 1.5 && wall) { float dent = step(.5, fract(vM.x / .5)); ink = max(ink, dent * step(vM.y, -vHalf.y * .15) * .4 * near); ink = max(ink, (1. - smoothstep(.02, .02 + px.y, abs(vM.y - vHalf.y * .2))) * .6 * near); }
      else if (wall) {
        bool bay = vPart > 3.5, big = vHalf.x > 8. || vHalf.y > 11.; float H = vHalf.y, y = bay ? vM.y + H : vUp - .2, W = vHalf.x, floors = bay ? max(1., floor(2. * H / 3.1 + .3)) : 1., fh = bay ? 2. * H / floors : 3.2, fl = floor(y / fh), cw = bay ? 2. * W : 2. * W / max(1., floor(2. * W / (big ? 2.4 : 2.7))); vec2 id = vec2(floor((vM.x + W) / cw), fl), q = vec2((fract((vM.x + W) / cw) - .5) * cw, y - fl * fh - fh * .54);
        bool side = !bay && !big && W > 7.; float have = side ? step(.62, hash(id + vSeed * 31.)) : 1.; vec2 half_ = bay ? vec2(min(W - .22, .72), fh * .31) : vec2(big ? .72 : .52, .92); have *= step(0., fl) * step(.3, vHalf.y * 2. - 4. - y + (bay ? 9. : 0.) - 1.1 );
        float b = box(q, half_), seen = 1. - smoothstep(.12, .42, p1), pane = clamp(.5 - b / p1, 0., 1.) * have * seen, frame = (1. - smoothstep(.03, .03 + p1 * 1.1, abs(b - .13))) * have * near, bar = (1. - smoothstep(.02, .02 + p1, abs(q.y - .05))) * pane * near;
        float curtain = smoothstep(.25, .8, abs(q.x) / half_.x) * .35 + .25 * quick(vec2(q.x * 9., id.y + vSeed * 40.)); glow = pane * step(1. - .5 * uLamps, hash(id + vSeed * 57.)) * step(.02, uLamps);
        ink = max(ink, max(pane * (1. - glow) * mix(.62 - curtain * .5, .16, uFlip), max(frame * .62, bar * .8))); float sill = abs(q.y + half_.y + .2); ink = max(ink, (1. - smoothstep(.05, .05 + px.y, sill)) * step(abs(q.x), half_.x + .2) * have * .7 * near);
        float belt = abs(fract(y / fh + .5) - .5) * fh; ink = max(ink, (1. - smoothstep(.03, .03 + px.y * 1.1, belt)) * (side ? .1 : .45) * near); float board = abs(fract(y / .24) - .5) * .24; if (!big) ink = max(ink, (1. - smoothstep(.0, px.y * 1.1, .12 - board)) * .2 * fine);
        col = mix(col, uShade, .16 * smoothstep(3., 0., y) * uShadeAmt * (bay ? 0. : 1.)); col = mix(col, mix(uLamp, uInk, .3 * hash(id + 2.)) * (1. + .3 * uFlip) * (.8 + .3 * curtain), glow);
      }
      col = mix(col, uShade, dark * uShadeAmt * .72 * mix(1., .4, uFlip) * (1. - glow) * (.8 + .4 * cloud(vM * .4 + vSeed * 9.)));
      gl_FragColor = vec4(mix(col, uInk, clamp(ink * uLine * (1. - glow * .5), 0., 1.)), .1);
    }`})); mesh.frustumCulled = false; mesh.a = a; mesh.b = b; mesh.max = max; return mesh;
}
// Free boxes: [x, y, z, sx, sy, sz, matrix?]; kind 1 is painted red.
export function blocks(list, kind = 0){
  const g = cube(), m = new Float32Array(list.length * 16), s = new Float32Array(list.length * 4), M = new THREE.Matrix4();
  list.forEach((b, i) => { M.makeRotationFromEuler(b.r ?? new THREE.Euler()); M.setPosition(...b.at); if (b.m) M.premultiply(b.m); M.toArray(m, i * 16); s.set([...b.size, Math.random()], i * 4); });
  g.setAttribute('m0', new THREE.InstancedBufferAttribute(m, 16)); g.instanceCount = list.length;
  const ib = new THREE.InstancedInterleavedBuffer(m, 16); for (let k = 0; k < 4; k++) g.setAttribute('m' + k, new THREE.InterleavedBufferAttribute(ib, 4, k * 4)); g.setAttribute('size', new THREE.InstancedBufferAttribute(s, 4));
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms, vertexShader: COMMON + LINES.split('float edges')[0] + /* glsl */`
    attribute vec4 m0, m1, m2, m3, size;
    void main(){ mat4 M = modelMatrix * mat4(m0, m1, m2, m3); vec3 p = position * size.xyz; vP = p; vH = size.xyz * .5; vN = normal; vW = normalize(mat3(M) * normal); vSeed = size.w; vKind = ${kind.toFixed(1)}; gl_Position = projectionMatrix * viewMatrix * M * vec4(p, 1.); }`, fragmentShader: FRAG}));
  mesh.frustumCulled = false; return mesh;
}
// Threads: thin lines with a real thickness that never fall below one pixel; thinner ones fade instead.
export function threads(list, color = 'uRed'){
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4); list.forEach((l, i) => { a.set([...l.a, l.w], i * 4); b.set([...l.b, l.id ?? -1], i * 4); });
  g.setAttribute('a', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: {...uniforms, uRes: {value: new THREE.Vector2(1440, 900)}}, vertexShader: COMMON + /* glsl */`
    attribute vec4 a, b; uniform vec2 uRes; varying float vA;
    void main(){ vec4 A = projectionMatrix * modelViewMatrix * vec4(a.xyz, 1.), B = projectionMatrix * modelViewMatrix * vec4(b.xyz, 1.); vec4 P = mix(A, B, position.x);
      vec2 d = normalize((B.xy / B.w - A.xy / A.w) * uRes + 1e-6), n = vec2(-d.y, d.x); float px = a.w * projectionMatrix[1][1] * uRes.y * .5 / P.w; float w = max(px, 1.1); vA = clamp(px / 1.1, .28, 1.);
      P.xy += n * position.y * w / uRes * P.w; gl_Position = P; }`, fragmentShader: COMMON + `varying float vA; void main(){ gl_FragColor = vec4(${color}, vA); }`}));
  mesh.frustumCulled = false; return mesh;
}
