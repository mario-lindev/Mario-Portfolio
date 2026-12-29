// The landscape: still water, ink mountains in mist, stones, reeds, pines and a fire.
import * as THREE from 'three';
import {Reflector} from 'three/examples/jsm/objects/Reflector.js';
import {mergeGeometries, mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const MIST = new THREE.Color('#edefec');

/* ---------- noise ---------- */
export const seeded = seed => () => {
  seed = seed + 0x6D2B79F5 | 0;
  let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
};
const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
function noise(x, y, z){
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = ease(x - X), v = ease(y - Y), w = ease(z - Z);
  const row = (j, k) => mix(hash(X, Y + j, Z + k), hash(X + 1, Y + j, Z + k), u);
  return mix(mix(row(0, 0), row(1, 0), v), mix(row(0, 1), row(1, 1), v), w);
}
export const NOISE = `
float hash31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float noise3(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash31(i), hash31(i + vec3(1,0,0)), f.x), mix(hash31(i + vec3(0,1,0)), hash31(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0,0,1)), hash31(i + vec3(1,0,1)), f.x), mix(hash31(i + vec3(0,1,1)), hash31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise3(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
float fbm2(vec3 p){ return .64 * noise3(p) + .33 * noise3(p * 2.03 + 7.1); }
float fbm3(vec3 p){ return .55 * noise3(p) + .28 * noise3(p * 2.03 + 7.1) + .14 * noise3(p * 4.12 + 21.5); }`;

// Adds code to a standard material. `key` names the variant, so three.js compiles each one once.
export function dress(material, key, {uniforms = {}, vertex = '', normal = '', position = '', fragment = '', color = '', surface = ''}){
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\n' + vertex)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + normal)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + position);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + fragment)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + color)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + surface);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/* ---------- water ---------- */
export const DROPS = 12, ISLES = 9;
export function water(size){
  const mesh = new Reflector(new THREE.PlaneGeometry(260, 200), {
    textureWidth: size, textureHeight: size, multisample: 0, clipBias: .001,
    shader: {
      name: 'InkWater',
      uniforms: {color: {value: null}, tDiffuse: {value: null}, textureMatrix: {value: null}, time: {value: 0}, mist: {value: MIST.clone()}, haze: {value: new THREE.Vector2(26, 74)},
        drops: {value: Array.from({length: DROPS}, () => new THREE.Vector4(0, 0, -99, 0))}, isles: {value: Array.from({length: ISLES}, () => new THREE.Vector3(0, 0, 1))}},
      vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vAt;
        void main(){ vUv = textureMatrix * vec4(position, 1.); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform sampler2D tDiffuse; uniform float time; uniform vec3 mist; uniform vec2 haze; uniform vec4 drops[${DROPS}]; uniform vec3 isles[${ISLES}];
        varying vec4 vUv; varying vec3 vAt; ${NOISE}
        void main(){
          vec2 p = vAt.xz; vec3 toEye = cameraPosition - vAt; float far = length(toEye);
          float calm = exp(-far * .035);
          // A slow swell, the rings the pointer leaves, and the rings round every stone.
          vec2 slope = vec2(noise3(vec3(p * 1.1, time * .25)) - .5, noise3(vec3(p * 1.1 + 40., time * .25)) - .5) * .5
            + vec2(noise3(vec3(p.x * 3.2, p.y * 5., time * .5)) - .5, noise3(vec3(p.x * 3.2 + 9., p.y * 5., time * .5)) - .5) * .22;
          float line = 0.;
          for (int i = 0; i < ${DROPS}; i++) {
            float age = time - drops[i].z; if (age < 0. || age > 5.) continue;
            vec2 d = p - drops[i].xy; float r = length(d) + .001, w = r - age * 1.15;
            float a = exp(-w * w * 5.) * exp(-age * .9) * drops[i].w;
            slope += d / r * sin(w * 13.) * a * 1.6; line += a * smoothstep(.35, 1., cos(w * 13.));
          }
          for (int i = 0; i < ${ISLES}; i++) {
            vec2 d = p - isles[i].xy; float r = length(d) + .001;
            if (r > isles[i].z + 4.) continue;
            float w = r - isles[i].z * (1. + .14 * (noise3(vec3(d / r * 1.6, float(i) * 7.)) - .5));
            if (w > 3.2) continue;
            float a = exp(-max(w, 0.) * 1.5);
            slope += d / r * sin(w * 8. - time * 1.1) * a * .35;
            line += a * smoothstep(.8, 1., cos(w * 8. - time * 1.1)) * .55 * smoothstep(.25, .6, noise3(vec3(p * 1.4, time * .1)));
          }
          vec2 bend = slope * .09 * (.25 + calm);
          vec3 seen = texture2DProj(tDiffuse, vUv + vec4(bend * vUv.w * vec2(.5, 1.), 0., 0.)).rgb;
          float facing = clamp(toEye.y / far, 0., 1.);
          float mirror = mix(.5, .97, pow(1. - facing, 3.2));
          // The wash under the reflection: pale, with pools of thinner and thicker ink.
          float wash = fbm2(vec3(p * .16 + 3., 1.));
          vec3 deep = mix(vec3(.20, .26, .275), vec3(.46, .53, .54), smoothstep(.3, .7, wash));
          vec3 col = mix(deep, seen, mirror);
          col *= 1. - clamp(line, 0., 1.) * .42 * (.3 + calm);
          col = mix(col, mist, smoothstep(haze.x, haze.y, far));
          gl_FragColor = vec4(col, 1.);
          #include <colorspace_fragment>
        }`,
    },
  });
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

/* ---------- mountains ---------- */
// Each range is one sheet: a ridge line, dark along its crest and lost in mist below, with dry brushwork down the slopes.
export function mountains(renderer, across){
  const group = new THREE.Group();
  const ranges = [
    {z: -46, height: 6, tone: .62, seed: 11, wide: .06},
    {z: -62, height: 11.5, tone: .4, seed: 47, wide: .045},
    {z: -84, height: 18, tone: .2, seed: 83, wide: .034}];
  // Painted once into a picture each; the brushwork is far too slow to repeat every frame.
  const easel = new THREE.Camera(), frame = new THREE.Mesh(new THREE.PlaneGeometry(1, 1)), studio = new THREE.Scene(); frame.frustumCulled = false; studio.add(frame);
  ranges.forEach(({z, height, tone, seed, wide}, i) => {
    const span = 130 - z;
    const material = new THREE.ShaderMaterial({transparent: true, depthWrite: false, fog: false,
      uniforms: {height: {value: height}, tone: {value: tone}, seed: {value: seed}, wide: {value: wide}, mist: {value: MIST}},
      vertexShader: `varying vec2 vAt; uniform float height; void main(){ vAt = vec2(uv.x - .5, uv.y) * vec2(${span}., height * 2.); gl_Position = vec4(uv * 2. - 1., 0., 1.); }`,
      fragmentShader: `uniform float height, tone, seed, wide; uniform vec3 mist; varying vec2 vAt; ${NOISE}
        float ridge(float x){
          float n = fbm(vec3(x * wide, seed, 0.)), sharp = 1. - abs(noise3(vec3(x * wide * 2.3, seed + 9., 0.)) * 2. - 1.);
          float crag = 1. - abs(noise3(vec3(x * wide * 7., seed + 3., 2.)) * 2. - 1.);
          return height * (smoothstep(.22, .78, n) * .85 + sharp * sharp * .2 + crag * .09 + fbm(vec3(x * .9, seed, 4.)) * .1);
        }
        void main(){
          float top = ridge(vAt.x), below = top - vAt.y;
          float edge = smoothstep(0., fwidth(below) * 1.5 + .02, below);
          if (edge <= 0.) { gl_FragColor = vec4(pow(mist, vec3(1. / 2.2)), 0.); return; }
          float depth = clamp(below / top, 0., 1.), k = 12. / height;
          // Folds of rock: warped ridged noise, so spurs branch down from the crest and one side of each is in shadow.
          vec2 p = vec2(vAt.x, vAt.y) * k; vec2 warp = vec2(fbm(vec3(p * .35, seed)), fbm(vec3(p * .35 + 20., seed))) - .5;
          vec2 q = vec2(p.x * .55 + warp.x * 1.5 + sin(p.x * .4 + seed) * p.y * .16, p.y * .2 + warp.y * .8);
          float a = fbm(vec3(q, seed + 2.)), b = fbm(vec3(q + vec2(.09, .035), seed + 2.));
          float spur = 1. - abs(noise3(vec3(q * 1.6, seed + 6.)) * 2. - 1.);
          float shade = clamp((a - b) * 7. + .32, 0., 1.);
          float dry = smoothstep(.45, .7, fbm(vec3(p.x * 4., p.y * 2.4, seed + 5.)));
          float ink = exp(-below * k * .9) * .45 + shade * .8 + pow(spur, 6.) * .3 + dry * .22 * shade + .1;
          ink *= tone * pow(1. - depth, .85);
          gl_FragColor = vec4(mix(mist, vec3(.035, .05, .058), clamp(ink * 1.25, 0., .92)), edge * smoothstep(1., .55, depth));
          gl_FragColor.a *= smoothstep(.5, .4, abs(vAt.x) / ${span}.);
          gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(1. / 2.2));
        }`, blending: THREE.NoBlending});
    const canvas = new THREE.WebGLRenderTarget(across, Math.round(across / 7), {depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
    frame.material = material; renderer.setRenderTarget(canvas); renderer.setClearColor(MIST, 0); renderer.clear(); renderer.render(studio, easel); renderer.setRenderTarget(null); material.dispose();
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(span, height * 2), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {map: {value: canvas.texture}},
      vertexShader: 'varying vec2 vAt; void main(){ vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform sampler2D map; varying vec2 vAt; void main(){ vec4 c = texture2D(map, vAt); if (c.a < .004) discard; gl_FragColor = vec4(pow(c.rgb, vec3(2.2)), c.a);
        #include <colorspace_fragment>
      }`}));
    sheet.userData.canvas = canvas;
    sheet.position.set(0, height, z); sheet.renderOrder = -3 + (ranges.length - 1 - i) * .1; sheet.frustumCulled = false;
    group.add(sheet);
  });
  frame.geometry.dispose();
  return group;
}

/* ---------- stones ---------- */
const stoneMaterial = dress(new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .92, metalness: 0}), 'stone', {
  vertex: 'varying vec3 vStone; varying vec3 vUp;', position: 'vStone = (modelMatrix * vec4(position, 1.)).xyz; vUp = normal;',
  fragment: `varying vec3 vStone; varying vec3 vUp; ${NOISE}
    float grain(vec3 p){ return fbm(p * vec3(2.2, 5.5, 2.2)) * .7 + fbm3(p * 9.) * .24; }`,
  color: `{
    // The reflection is seen from under the water, and needs less detail.
    float layers = fbm3(vStone * vec3(1.1, 5., 1.1)), fleck = cameraPosition.y < 0. ? .5 : fbm3(vStone * 7.), up = smoothstep(.55, .9, vUp.y);
    vec3 rock = mix(vec3(.035, .042, .045), vec3(.21, .22, .215), smoothstep(.28, .68, layers));
    rock = mix(rock, vec3(.36, .36, .335) * (.7 + fleck * .6), up * .85);
    rock *= mix(1., .55, smoothstep(.56, .7, fleck) * (1. - up * .55));
    rock = mix(rock, vec3(.07, .10, .062), smoothstep(.5, .62, fbm2(vStone * 1.7 + 5.)) * up * .55);
    rock *= mix(.38, 1., smoothstep(.0, .22, vStone.y));
    diffuseColor.rgb = rock; }`,
  surface: `if (cameraPosition.y >= 0.) {
    float h = grain(vStone); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx);
    float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    normal = normalize(abs(det) * normal - .16 * g); }`});

// A weathered stone with a level top at `top`, about `radius` across the shoulders.
export function stone({radius, top, seed, detail = 30, stretch = 1}){
  let g = new THREE.IcosahedronGeometry(1, detail);
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  g = mergeVertices(g, 1e-4);
  const at = g.attributes.position, s = seed * 13.7;
  for (let i = 0; i < at.count; i++) {
    let x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    const big = noise(x * 1.5 + s, y * 1.2, z * 1.5) - .5, crag = 1 - Math.abs(noise(x * 3.4 + s, y * 2.2 + 5, z * 3.4) * 2 - 1);
    const small = noise(x * 8 + s, y * 11, z * 8) - .5, step = Math.abs(Math.sin(y * 9 + big * 4)) * .05;
    const out = 1 + big * .34 + crag * .13 - .08 + small * .07 + step;
    x *= out * radius * stretch; z *= out * radius; y *= 1.05 * top * (1 + big * .4 + crag * .15) * 1.7;
    // Level the top, leaving a little unevenness.
    const lid = top + small * .035 + big * .03, over = y - lid;
    if (over > -.12) y = lid - .12 * Math.exp(-(over + .12) / .12);
    at.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, stoneMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

export function pebbles(list, seed){
  const random = seeded(seed), parts = list.map(([x, y, z, r]) => {
    const g = new THREE.IcosahedronGeometry(r, 2); g.deleteAttribute('uv');
    const welded = mergeVertices((g.deleteAttribute('normal'), g), 1e-4), at = welded.attributes.position, s = random() * 90;
    for (let i = 0; i < at.count; i++) { const k = .75 + noise(at.getX(i) / r * 1.4 + s, at.getY(i) / r * 1.4, at.getZ(i) / r * 1.4) * .6; at.setXYZ(i, at.getX(i) * k * 1.2, at.getY(i) * k * .75, at.getZ(i) * k); }
    welded.computeVertexNormals();
    return welded.rotateY(random() * 6).translate(x, y, z);
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), stoneMaterial);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/* ---------- reeds ---------- */
// Clumps of thin blades standing in the shallows; `clumps` is [x, z, how many, height].
export function reeds(clumps, seed, clock){
  const random = seeded(seed), blade = new THREE.PlaneGeometry(.034, 1, 1, 7).translate(0, .5, 0);
  { const at = blade.attributes.position; for (let i = 0; i < at.count; i++) at.setX(i, at.getX(i) * (1 - at.getY(i) ** 2.2)); }
  const total = clumps.reduce((n, c) => n + c[2], 0);
  const place = new Float32Array(total * 4), form = new Float32Array(total * 3);
  let n = 0;
  for (const [x, z, count, height] of clumps) for (let i = 0; i < count; i++, n++) {
    const a = random() * 6.283, r = Math.sqrt(random()) * .34;
    place.set([x + Math.cos(a) * r, z + Math.sin(a) * r, random() * 6.283, height * (.45 + random() * .6)], n * 4);
    form.set([.15 + random() * .5, random(), random()], n * 3);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.index = blade.index; g.setAttribute('position', blade.attributes.position); g.setAttribute('normal', blade.attributes.normal);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(place, 4)); g.setAttribute('form', new THREE.InstancedBufferAttribute(form, 3));
  g.instanceCount = total;
  const code = {uniforms: {clock}, vertex: 'attribute vec4 place; attribute vec3 form; uniform float clock; varying vec2 vBlade;',
    position: `{ float up = position.y, lean = form.x * up * up + sin(clock * 1.1 + place.x * .7 + form.y * 2.) * .05 * up * up;
      vec2 dir = vec2(cos(place.z), sin(place.z)); vBlade = vec2(up, form.z);
      transformed = vec3(place.x + dir.x * lean * place.w - dir.y * position.x, up * place.w * (1. - form.x * .22 * up) - .08, place.y + dir.y * lean * place.w + dir.x * position.x); }`};
  const material = dress(new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .8, side: THREE.DoubleSide}), 'reed', {...code, normal: 'objectNormal = vec3(0., .8, .6);',
    fragment: 'varying vec2 vBlade;', color: 'diffuseColor.rgb = mix(vec3(.045, .06, .05), mix(vec3(.19, .23, .13), vec3(.42, .36, .2), vBlade.y), vBlade.x);'});
  const mesh = new THREE.Mesh(g, material);
  mesh.customDepthMaterial = dress(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide}), 'reed-depth', code);
  mesh.frustumCulled = false; mesh.castShadow = true;
  return mesh;
}

/* ---------- pines ---------- */
// Tiers of needled boughs. `burnt` ones have lost most of theirs.
export function pines(list, seed){
  const random = seeded(seed), needles = [], bark = [];
  for (const [x, y, z, h, burnt] of list) {
    bark.push(new THREE.CylinderGeometry(h * .008, h * .034, h, 9).translate(x, y + h / 2, z));
    const tiers = burnt ? 7 : 11;
    for (let t = 0; t < tiers; t++) {
      const u = t / tiers, level = h * (.2 + u * .76), reach = h * .27 * (1 - u) ** .8 + h * .03, boughs = burnt ? 4 : Math.round(13 - u * 5);
      for (let b = 0; b < boughs; b++) {
        const a = b / boughs * 6.283 + t * 1.3 + random() * .4, long = reach * (.75 + random() * .4), drop = burnt ? .02 : .3 + random() * .18;
        const dir = [Math.cos(a), Math.sin(a)], root = [x, y + level, z];
        if (burnt) { bark.push(stick(root, [x + dir[0] * long * .7, y + level + long * .12, z + dir[1] * long * .7], h * .006)); continue; }
        // One bough: a thin folded leaf with a toothed edge.
        const steps = 6, pos = [];
        const point = (s, side) => { const w = (side ? 1 : 0) * long * .24 * Math.sin(Math.PI * Math.min(1, s * .85 + .12)) * (side ? (Math.round(s * steps) % 2 ? 1 : .62) : 1);
          return [root[0] + dir[0] * long * s - dir[1] * w * side, root[1] - long * s * drop - Math.abs(w) * .45, root[2] + dir[1] * long * s + dir[0] * w * side]; };
        for (let k = 0; k < steps; k++) { const s0 = k / steps, s1 = (k + 1) / steps;
          for (const side of [-1, 1]) { const quad = [point(s0, 0), point(s1, 0), point(s1, side), point(s0, side)]; const order = side > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]; order.forEach(i => pos.push(...quad[i])); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); needles.push(g);
      }
    }
  }
  const group = new THREE.Group(), clean = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };
  if (needles.length) group.add(new THREE.Mesh(mergeGeometries(needles), new THREE.MeshStandardMaterial({color: 0x2c4436, roughness: .85, side: THREE.DoubleSide})));
  group.add(new THREE.Mesh(mergeGeometries(bark.map(clean)), new THREE.MeshStandardMaterial({color: 0x2a2522, roughness: .95})));
  group.children.forEach(m => { m.castShadow = m.receiveShadow = true; });
  return group;
}
function stick(a, b, r){
  const from = new THREE.Vector3(...a), way = new THREE.Vector3(...b).sub(from), g = new THREE.CylinderGeometry(r * .4, r, way.length(), 5).translate(0, way.length() / 2, 0);
  return g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...a);
}

/* ---------- fire ---------- */
// Upright sheets that turn to face the viewer, each burning with its own noise; sparks rise above.
export function fire(list, clock){
  const group = new THREE.Group();
  const sheet = new THREE.PlaneGeometry(1, 1).translate(0, .5, 0);
  list.forEach(([x, y, z, wide, high], i) => {
    const mesh = new THREE.Mesh(sheet, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {clock, seed: {value: i * 17.3}, size: {value: new THREE.Vector2(wide, high)}},
      vertexShader: `uniform vec2 size; varying vec2 vAt; void main(){ vAt = vec2(position.x * 2., position.y);
        vec4 root = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.), up = viewMatrix * vec4(0., 1., 0., 0.);
        gl_Position = projectionMatrix * vec4(root.xyz + vec3(position.x * size.x, 0., .12) + up.xyz * position.y * size.y, 1.); }`,
      fragmentShader: `uniform float clock, seed; varying vec2 vAt; ${NOISE}
        void main(){
          vec2 p = vAt; float t = clock * 1.5;
          p.x += (fbm(vec3(p.x * 1.4, p.y * 1.8 - t, seed)) - .5) * .9 * p.y;
          float n = fbm(vec3(p.x * 2.2, p.y * 2.1 - t * 1.25, seed + t * .25));
          float body = (1. - p.y) * 1.25 - abs(p.x) * (.9 + p.y * 1.7) + (n - .5) * 1.5 * (.35 + p.y);
          float a = smoothstep(.12, .3, body) * smoothstep(0., .05, vAt.y);
          if (a < .01) discard;
          vec3 col = mix(vec3(.75, .07, .01), vec3(1., .33, .03), smoothstep(.15, .5, body));
          col = mix(col, vec3(1., .74, .25), smoothstep(.45, .85, body)); col = mix(col, vec3(1., .95, .75), smoothstep(.85, 1.25, body));
          gl_FragColor = vec4(col, a);
          #include <colorspace_fragment>
        }`}));
    mesh.position.set(x, y, z); mesh.frustumCulled = false; mesh.renderOrder = 2; group.add(mesh);
  });
  const random = seeded(5), count = 90, seedOf = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const [x, , z, wide] = list[i % list.length]; seedOf.set([x + (random() - .5) * wide, random(), z + (random() - .5) * .3, random()], i * 4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3)); g.setAttribute('spark', new THREE.BufferAttribute(seedOf, 4));
  const sparks = new THREE.Points(g, new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {clock},
    vertexShader: `attribute vec4 spark; uniform float clock; varying float vLife; void main(){ float life = fract(spark.y + clock * (.12 + spark.w * .14)); vLife = life;
      vec3 p = vec3(spark.x + sin(clock * 1.7 + spark.w * 40.) * .25 * life + life * .5, .5 + life * (2.4 + spark.w * 1.6), spark.z + cos(clock * 1.3 + spark.w * 30.) * .2 * life);
      vec4 v = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v; gl_PointSize = (1. - life * .6) * (24. + spark.w * 26.) / -v.z; }`,
    fragmentShader: `varying float vLife; void main(){ float d = length(gl_PointCoord - .5); if (d > .5) discard; gl_FragColor = vec4(1., mix(.5, .12, vLife), .03, (1. - vLife) * smoothstep(.5, .3, d));
      #include <colorspace_fragment>
    }`}));
  sparks.frustumCulled = false; sparks.renderOrder = 3; group.add(sparks);
  return group;
}
