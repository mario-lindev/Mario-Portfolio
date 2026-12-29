// One solid model for each project, each on its own stone. The rover is the team's CAD and the city is
// the competition model; everything else is drawn in code.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {buildBiped} from '../bipedModel.js';
import {ENDS, loupe, pump, reel, track, yard} from '../builds.js';
import {dress, fire, pebbles, pines, reeds, seeded, stone} from './nature.js';

const Q = Math.PI / 2;
const paint = (color, roughness = .5, metalness = 0, extra) => new THREE.MeshStandardMaterial({color, roughness, metalness, ...extra});
function add(group, geometry, material, at = [0, 0, 0], turn = [0, 0, 0]){
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at); mesh.rotation.set(...turn); mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh); return mesh;
}
const box = (w, h, d, r = .02) => new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
const tube = (points, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), 60, r, 10);

// Materials that look alike are one material, so their meshes can be drawn together.
const signature = m => m.map || m.transparent ? m.uuid : [m.color.getHex(), m.roughness, m.metalness, m.emissive.getHex()].join();
// Joins the fixed parts of a group into one mesh per material. Meshes marked `loose` keep moving on their own.
function pack(root){
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), groups = new Map(), used = [];
  root.traverse(o => {
    if (!o.isMesh || o.userData.loose || !o.material.isMeshStandardMaterial || o.material.map || o.material.transparent || o.customDepthMaterial) return;
    const g = clean(o.geometry.clone()); g.applyMatrix4(back.clone().multiply(o.matrixWorld));
    const key = signature(o.material); if (!groups.has(key)) groups.set(key, {material: o.material, parts: []}); groups.get(key).parts.push(g); used.push(o);
  });
  used.forEach(o => { o.removeFromParent(); o.geometry.dispose(); });
  for (const {material, parts} of groups.values()) { const mesh = new THREE.Mesh(mergeGeometries(parts), material); parts.forEach(g => g.dispose()); mesh.castShadow = mesh.receiveShadow = true; root.add(mesh); }
  return root;
}

// Smooths over edges that bend less than `angle` and keeps the rest sharp. three.js has the same step, but it
// matches corners as text, which held a phone up for most of a second.
function creased(g, angle){
  const at = g.attributes.position, n = at.count, p = new Float32Array(n * 3), flat = new Float32Array(n), out = new Float32Array(n * 3), limit = Math.cos(angle);
  for (let i = 0; i < n; i++) { p[i * 3] = at.getX(i); p[i * 3 + 1] = at.getY(i); p[i * 3 + 2] = at.getZ(i); }
  // Which way each triangle faces.
  for (let t = 0; t < n; t += 3) {
    const a = t * 3, b = a + 3, c = a + 6, ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, k = 1 / (Math.hypot(x, y, z) || 1);
    flat[t] = x * k; flat[t + 1] = y * k; flat[t + 2] = z * k;
  }
  // Corners standing on the same spot are chained together through a table.
  g.computeBoundingSphere();
  const fine = 3e4 / (g.boundingSphere.radius || 1), mask = 2 ** Math.ceil(Math.log2(n + 1)) * 2 - 1, head = new Int32Array(mask + 1).fill(-1), next = new Int32Array(n), slot = new Int32Array(n), key = new Int32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = key[i * 3] = Math.round(p[i * 3] * fine), y = key[i * 3 + 1] = Math.round(p[i * 3 + 1] * fine), z = key[i * 3 + 2] = Math.round(p[i * 3 + 2] * fine);
    const h = slot[i] = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791)) & mask; next[i] = head[h]; head[h] = i;
  }
  for (let i = 0; i < n; i++) {
    const f = i - i % 3, a = i * 3; let x = 0, y = 0, z = 0;
    for (let j = head[slot[i]]; j >= 0; j = next[j]) {
      const b = j * 3, o = j - j % 3; if (key[a] !== key[b] || key[a + 1] !== key[b + 1] || key[a + 2] !== key[b + 2]) continue;
      if (flat[f] * flat[o] + flat[f + 1] * flat[o + 1] + flat[f + 2] * flat[o + 2] > limit) { x += flat[o]; y += flat[o + 1]; z += flat[o + 2]; }
    }
    const k = 1 / (Math.hypot(x, y, z) || 1); out[a] = x * k; out[a + 1] = y * k; out[a + 2] = z * k;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
}

/* ---------- models that come apart ---------- */
// Joins a model into one mesh per material. Every point remembers which way its part leaves, so the shader
// can take the whole thing to pieces without moving a mesh.
function solid(source, {spread = .7, finish = m => m, limb} = {}){
  source.updateMatrixWorld(true);
  const whole = new THREE.Box3().setFromObject(source), middle = whole.getCenter(new THREE.Vector3());
  const apart = {value: 0}, groups = new Map(), own = new THREE.Box3(), wide = new THREE.Box3(), at = new THREE.Vector3();
  source.traverse(o => {
    if (!o.isMesh) return;
    let g = new THREE.BufferGeometry();
    g.setAttribute('position', o.geometry.attributes.position.clone());
    if (o.geometry.attributes.normal) g.setAttribute('normal', o.geometry.attributes.normal.clone());
    if (o.geometry.index) g.setIndex(o.geometry.index);
    if (g.index) g = g.toNonIndexed();
    if (!g.attributes.normal) creased(g, .6);
    g.applyMatrix4(o.matrixWorld);
    // Quantized files store whole numbers; plain floats let every part be joined.
    for (const name of ['position', 'normal']) { const a = g.attributes[name]; if (!(a.array instanceof Float32Array) || a.isInterleavedBufferAttribute) { const f = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) f.set([a.getX(i), a.getY(i), a.getZ(i)], i * 3); g.setAttribute(name, new THREE.BufferAttribute(f, 3)); } }
    g.computeBoundingBox(); own.copy(g.boundingBox).getCenter(at);
    const n = g.attributes.position.count, away = new Float32Array(n * 3), out = [(at.x - middle.x) * spread, (at.y - whole.min.y) * spread, (at.z - middle.z) * spread];
    for (let i = 0; i < n; i++) away.set(out, i * 3);
    const moved = new THREE.Vector3(...out); wide.expandByPoint(own.min.add(moved)).expandByPoint(own.max.add(moved));
    g.setAttribute('away', new THREE.BufferAttribute(away, 3));
    if (limb) g.setAttribute('limb', new THREE.BufferAttribute(limb(g, at, o.material), 3));
    const key = signature(o.material); if (!groups.has(key)) groups.set(key, {material: o.material, parts: []}); groups.get(key).parts.push(g);
  });
  const model = new THREE.Group(); model.userData.wide = wide;
  for (const {material, parts} of groups.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(parts), finish(material.clone()));
    parts.forEach(p => p.dispose());
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; model.add(mesh);
  }
  return {model, apart, bounds: whole};
}
const APART = {vertex: 'attribute vec3 away; uniform float apart;', position: 'transformed += away * apart;'};
// Gives every material of a model, and its shadow, the same movement.
function moves(model, key, code){
  model.children.forEach(mesh => {
    dress(mesh.material, key, code);
    mesh.customDepthMaterial = dress(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}), key + '-depth', {...code, normal: ''});
  });
}
function seat(model, bounds, size, along = 'x'){
  const span = bounds.getSize(new THREE.Vector3()), c = bounds.getCenter(new THREE.Vector3()), k = size / (along === 'y' ? span.y : Math.max(span.x, span.z));
  const holder = new THREE.Group(); model.position.set(-c.x, -bounds.min.y, -c.z); holder.add(model); holder.scale.setScalar(k);
  return holder;
}
const load = url => new GLTFLoader().loadAsync(url).then(file => file.scene);
const clean = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute('uv'); return n; };

/* ---------- HOUND: the rover among fallen slabs, sending out Wi-Fi ---------- */
async function hound({clock, detail}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 1.95, top, seed: 3, detail, stretch: 1.2}));
  const rubble = new THREE.Group(), random = seeded(8), slab = paint(0x6f7371, .95), rust = paint(0x6b3d2a, .7, .4);
  // Broken floor slabs with their steel showing.
  for (const [x, z, w, d, rx, ry, rz, y] of [[-1.05, -1.3, 1.7, .8, 1.0, .35, .12, .32], [.55, -1.45, 1.5, .85, 1.2, -.3, -.2, .36], [-2.0, -.6, .8, .55, .5, 1.1, .35, .14], [1.75, -.95, .85, .6, .4, -.8, -.4, .15]]) {
    const outline = new THREE.Shape(), n = 13;
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = .84 + random() * .2, c = Math.cos(a), s = Math.sin(a), k = 1 / Math.max(Math.abs(c), Math.abs(s)); outline[i ? 'lineTo' : 'moveTo'](c * k * r * w / 2, s * k * r * d / 2); }
    const piece = add(rubble, new THREE.ExtrudeGeometry(outline, {depth: .13, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 1}), slab, [x, top + y, z], [rx - Q, ry, rz]);
    for (let i = 0; i < 4; i++) add(piece, new THREE.CylinderGeometry(.011, .011, .45, 6), rust, [(i / 3 - .5) * w * .7, d / 2 + .06, .065], [(random() - .5) * .7, 0, (random() - .5) * .5]);
  }
  g.add(pack(rubble));
  g.add(pebbles(Array.from({length: 26}, () => { const a = random() * 6.28, r = 1.3 + random() * .8; return [Math.cos(a) * r * 1.1, top + .03, Math.sin(a) * r * .85, .04 + random() * .09]; }), 4));
  const source = await load('/models/hound-rover.lite.glb');
  source.rotation.x = -Q;
  const {model, apart, bounds} = solid(source, {spread: .8, finish: m => { const c = m.color, light = (c.r + c.g + c.b) / 3; m.roughness = light > .3 ? .32 : .48; m.metalness = light > .3 && Math.abs(c.r - c.b) < .2 ? .65 : .05; return m; }});
  moves(model, 'apart', {...APART, uniforms: {apart}});
  const rover = seat(model, bounds, 2.75); rover.position.set(.05, top, .35); rover.rotation.y = -.5; g.add(rover);
  // The signal: thin arcs leaving the rover and passing through the slabs.
  const waves = Array.from({length: 4}, () => { const ring = new THREE.Mesh(new THREE.TorusGeometry(1, .006, 6, 120), new THREE.MeshBasicMaterial({color: 0x101314, transparent: true, depthWrite: false})); ring.rotation.x = Q; g.add(ring); return ring; });
  return {group: g, apart, tick(){ waves.forEach((ring, i) => { const u = (clock.value * .22 + i / 4) % 1; ring.scale.setScalar(.5 + u * 2.6); ring.position.set(.05, top + .8 + u * .12, .35); ring.material.opacity = (1 - u) * .5 * Math.min(1, u * 8); }); }};
}

/* ---------- Capstan-Biped ---------- */
const GAIT = `attribute vec3 away; attribute vec3 limb; uniform float apart, clock, stride; uniform vec2 rigHip, rigKnee, rigAnkle;
vec2 swing(vec2 v, vec2 joint, float a){ vec2 d = v - joint; return joint + vec2(d.x * cos(a) + d.y * sin(a), -d.x * sin(a) + d.y * cos(a)); }
float pulse(float s, float a, float b, float c){ return smoothstep(a, b, s) * (1. - smoothstep(b, c, s)); }
// The side says which leg a point belongs to; a surface direction cannot tell by itself.
vec3 walk(vec3 q, float side, float solid){
  float pace = clock * 6.6, phase = pace + side * 3.14159, s = clamp((mod(clock, 5.) - 3.4) / 1.35, 0., 1.);
  float dip = pulse(s, 0., .17, .32) + pulse(s, .72, .86, 1.), air = sin(3.14159 * clamp((s - .22) / .58, 0., 1.));
  float jumping = smoothstep(0., .16, s) * (1. - smoothstep(.84, 1., s)), lift = .5 + .5 * cos(phase - .25);
  // At rest it settles gently on bent knees.
  float rest = (.2 + .07 * sin(clock * 1.3)) * (1. - apart);
  float thigh = mix(rest, mix(.62 * sin(phase) + .14, .08 + .62 * dip + .7 * air, jumping), stride);
  float flex = mix(rest * 2., mix(.26 + 1.35 * lift * lift, .14 + 1.2 * dip + 1.35 * air, jumping), stride);
  float high = mix(-1.96 * (1. - cos(rest)), mix(-.085 * cos(2. * pace), .85 * air - .32 * dip, jumping), stride);
  vec2 v = q.yz;
  v = swing(v, rigAnkle * solid, mix(flex - thigh, (flex - thigh) * .72, stride) * limb.z);
  v = swing(v, rigKnee * solid, -flex * limb.y);
  v = swing(v, rigHip * solid, thigh * limb.x);
  v = swing(v, rigHip * solid, -.17 * stride * (1. - limb.x));
  v.x += high * solid;
  return vec3(q.x, v);
}`;
function capstan({clock, detail}){
  const g = new THREE.Group(), top = .55;
  g.add(stone({radius: 1.45, top, seed: 21, detail}));
  const {model: source, materials, joints} = buildBiped(), cable = materials.at(-1), ramp = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  // Rigid parts belong wholly to one link; only the cables stretch across joints.
  const limb = (geometry, at, material) => {
    const p = geometry.attributes.position, out = new Float32Array(p.count * 3), side = Math.abs(at.x) > .42;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (!side) continue;
      if (material === cable) out.set([ramp(y, joints.hip[0] + .1, joints.hip[0] - .1), ramp(y, joints.knee[0] + .1, joints.knee[0] - .1), 0], i * 3);
      else out.set([at.y < joints.hip[0] - .03, at.y < joints.knee[0] - .03, at.y < joints.ankle[0] - .02].map(Number), i * 3);
    }
    return out;
  };
  const {model, apart, bounds} = solid(source, {spread: .55, limb, finish: m => { m.roughness *= .8; return m; }});
  const stride = {value: 0}, uniforms = {apart, clock, stride, rigHip: {value: new THREE.Vector2(...joints.hip)}, rigKnee: {value: new THREE.Vector2(...joints.knee)}, rigAnkle: {value: new THREE.Vector2(...joints.ankle)}};
  model.userData.leap = .85;
  moves(model, 'gait', {uniforms, vertex: GAIT, normal: 'objectNormal = walk(objectNormal, step(0., position.x), 0.);', position: 'transformed = walk(transformed, step(0., position.x), 1.) + away * apart;'});
  const biped = seat(model, bounds, 2.9, 'y'); biped.position.y = top - .035; biped.rotation.y = -.45; g.add(biped);
  return {group: g, apart, stride};
}

/* ---------- Bob: the logo, standing at his bench ---------- */
function bob({clock, detail, pointer}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 1.75, top, seed: 5, detail, stretch: 1.12}));
  const him = new THREE.Group(), orange = paint(0xe8691c, .5), yellow = paint(0xf2c21e, .28), black = paint(0x141414, .25);
  const puff = (r, x, y, z, k = .82) => { const m = add(him, new THREE.SphereGeometry(r, 48, 32), orange, [x, y, z]); m.scale.z = k; };
  puff(.86, 0, .95, 0, .9); puff(.56, -.62, .72, .02); puff(.56, .62, .72, .02); puff(.62, 0, .5, .06); puff(.5, -.32, .62, -.3); puff(.5, .32, .62, -.3); puff(.4, -.66, 1.08, 0); puff(.4, .66, 1.08, 0);
  // Hard hat: shell, brim and three raised ribs.
  const hat = new THREE.Group(); hat.position.set(0, 1.22, 0); hat.rotation.set(-.08, 0, -.05); him.add(hat);
  add(hat, new THREE.SphereGeometry(.86, 56, 28, 0, Math.PI * 2, 0, Q), yellow).scale.set(1, .92, .95);
  const brim = add(hat, new THREE.TorusGeometry(.86, .1, 18, 72), yellow, [0, .02, .05], [Q, 0, 0]); brim.scale.set(1.06, 1.04, .8);
  const rib = (tilt, r, reach) => { const arc = new THREE.TorusGeometry(.84, r, 14, 48, Math.PI * reach); arc.rotateZ(Math.PI * (1 - reach) / 2); add(hat, arc, yellow, [tilt * .32, .02, 0], [0, Q, 0]).scale.set(.98, tilt ? .87 : .98, 1); };
  rib(0, .17, .94); rib(-1, .09, .86); rib(1, .09, .86);
  const eyes = [-1, 1].map(s => { const eye = add(him, new THREE.CapsuleGeometry(.075, .2, 8, 20), black, [s * .19 + .06, .96, .775], [-.05, .1, .28]); eye.scale.z = .5; eye.userData.loose = true; return eye; });
  him.position.set(-.35, top - .02, -.35); him.scale.setScalar(.98); g.add(pack(him));
  // The bench, with a camera looking down on the build.
  const bench = new THREE.Group(), wood = paint(0xb98a57, .6), metal = paint(0x30353a, .4, .7), pale = paint(0xf4f3ee, .55);
  bench.position.set(.55, top, .85); bench.rotation.y = -.22; g.add(bench);
  add(bench, box(1.5, .06, .72), wood, [0, .5, 0]);
  for (const x of [-.66, .66]) for (const z of [-.28, .28]) add(bench, new THREE.CylinderGeometry(.022, .022, .5, 12), metal, [x, .25, z]);
  add(bench, box(.56, .035, .32, .01), pale, [-.12, .548, .05]);
  const holes = []; for (let i = 0; i < 18; i++) for (let j = 0; j < 8; j++) holes.push(clean(new THREE.BoxGeometry(.011, .004, .011).translate(-.12 + (i - 8.5) * .028, .567, .05 + (j - 3.5) * .032)));
  add(bench, mergeGeometries(holes), black);
  add(bench, box(.24, .03, .17, .008), paint(0x14603f, .45), [.42, .546, -.02], [0, .3, 0]); add(bench, box(.08, .02, .08, .004), black, [.42, .57, -.02], [0, .3, 0]);
  [[0xd0342c, -.3, .36, -.04], [0x2457b8, -.16, .4, .06], [0xe5b71e, -.02, .44, .1], [0x1b1b1b, .06, .38, 0]].forEach(([color, x, to, z]) => add(bench, tube([[x, .565, z], [x + .04, .65, z + .02], [(x + to) / 2, .7, z * .5], [to - .02, .63, -.02], [to, .56, -.03]], .008), paint(color, .4)));
  const led = add(bench, new THREE.SphereGeometry(.022, 16, 12), new THREE.MeshStandardMaterial({color: 0x65130e, emissive: 0xff2a14}), [-.27, .6, .13]); led.userData.loose = true;
  add(bench, new THREE.CylinderGeometry(.02, .024, .95, 14), metal, [-.62, 1, -.26]);
  add(bench, tube([[-.62, 1.46, -.26], [-.6, 1.6, -.24], [-.42, 1.66, -.14], [-.2, 1.62, -.02]], .02), metal);
  add(bench, box(.2, .1, .13, .03), pale, [-.12, 1.58, .02]); add(bench, new THREE.CylinderGeometry(.04, .046, .06, 24), black, [-.12, 1.51, .02]); pack(bench);
  return {group: g, tick(){
    const t = clock.value; him.position.y = top - .02 + Math.abs(Math.sin(t * 1.7)) * .05; him.scale.y = .98 + Math.sin(t * 3.4) * .012;
    him.rotation.y = pointer.x * .35; const blink = t % 4.1 < .13 ? .1 : 1; eyes.forEach((eye, i) => { eye.scale.y = blink; eye.position.x = (i ? .19 : -.19) + .06 + pointer.x * .05; eye.position.y = .96 + pointer.y * .04; });
    led.material.emissiveIntensity = t % 1 < .5 ? 2.4 : .1;
  }};
}

/* ---------- SignalGuard: a pump drawing from the water ---------- */
function signalguard({clock, detail}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 1.5, top, seed: 9, detail, stretch: 1.35}));
  const {model, apart, bounds} = solid(pump(false), {spread: .8, finish: m => { const light = m.color.r + m.color.g + m.color.b; m.metalness = light > .35 ? .55 : .3; m.roughness = .34; if (m.color.g > m.color.r * 1.2) { m.metalness = .1; m.color.set(0x3f6b4e); } return m; }});
  moves(model, 'apart', {...APART, uniforms: {apart}});
  const machine = seat(model, bounds, 2.5); machine.position.set(.1, top, 0); g.add(machine);
  const k = machine.scale.x, spot = (x, y, z) => new THREE.Vector3(x, y, z).add(model.position).multiplyScalar(k).add(machine.position);
  const pipes = new THREE.Group(), steel = paint(0x8d959a, .3, .75), dark = paint(0x2b3034, .4, .6); g.add(pipes);
  const inlet = spot(-1, 0, 1.1), outlet = spot(-1.62, 1.2, 0);
  add(pipes, tube([[inlet.x, inlet.y, inlet.z], [inlet.x, inlet.y, inlet.z + .6], [inlet.x, inlet.y - .12, inlet.z + 1.1], [inlet.x, 0, inlet.z + 1.3], [inlet.x, -.5, inlet.z + 1.32]], .17), steel);
  add(pipes, tube([[outlet.x, outlet.y, 0], [outlet.x, outlet.y + .25, 0], [outlet.x - .2, outlet.y + .48, 0], [outlet.x - .55, outlet.y + .45, 0], [outlet.x - .72, outlet.y + .22, 0]], .13), steel);
  add(pipes, new THREE.TorusGeometry(.14, .03, 10, 32), dark, [outlet.x - .73, outlet.y + .2, 0], [Q - .5, 0, 0]);
  const fall = new THREE.Mesh(new THREE.CylinderGeometry(.085, .12, outlet.y + .2, 20, 12, true).translate(outlet.x - .82, (outlet.y + .2) / 2, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, uniforms: {clock},
    vertexShader: 'varying vec2 vAt; varying float vRim; void main(){ vAt = uv; vec3 n = normalize(normalMatrix * normal); vRim = abs(n.z); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform float clock; varying vec2 vAt; varying float vRim; void main(){ float s = sin(vAt.x * 44. + sin(vAt.y * 6. + clock * 9.) * 1.5) * .5 + .5; gl_FragColor = vec4(mix(vec3(.45,.55,.58), vec3(1.), s * vRim), .5 + s * .35);\n#include <colorspace_fragment>\n}'}));
  g.add(fall);
  // A phone on a tripod listens to it.
  const phone = new THREE.Group(); phone.position.set(1.35, top, 1.05); phone.rotation.y = .5; g.add(phone);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; add(phone, tube([[0, .5, 0], [Math.cos(a) * .1, .25, Math.sin(a) * .1], [Math.cos(a) * .2, 0, Math.sin(a) * .2]], .012), dark); }
  add(phone, box(.23, .44, .03, .025), dark, [0, .72, 0]);
  const screen = document.createElement('canvas'); screen.width = 128; screen.height = 256; const c = screen.getContext('2d'), picture = new THREE.CanvasTexture(screen); picture.colorSpace = THREE.SRGBColorSpace;
  pack(pipes); pack(phone);
  const display = new THREE.Mesh(new THREE.PlaneGeometry(.2, .4), new THREE.MeshBasicMaterial({map: picture}));
  display.position.set(0, .72, .0165); phone.add(display);
  let last = -1;
  return {group: g, apart, spout: [outlet.x - .82, 0], tick(){
    const t = clock.value; machine.position.y = top + Math.sin(t * 60) * .0025 * (1 - apart.value); pipes.visible = apart.value < .02; fall.visible = pipes.visible;
    if (Math.abs(t - last) < .08) return; last = t;
    c.fillStyle = '#0d1110'; c.fillRect(0, 0, 128, 256); c.strokeStyle = '#8fd6a8'; c.lineWidth = 3; c.beginPath();
    for (let x = 0; x <= 128; x += 3) c.lineTo(x, 128 + Math.sin(x * .3 + t * 9) * Math.sin(x * .09 + t * 2) * 38); c.stroke(); picture.needsUpdate = true;
  }};
}

/* ---------- Proven: a lens over a page of claims ---------- */
function proven({clock, detail}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 1.35, top, seed: 14, detail}));
  const page = document.createElement('canvas'); page.width = 512; page.height = 680; const c = page.getContext('2d'), random = seeded(3);
  c.fillStyle = '#fbfaf6'; c.fillRect(0, 0, 512, 680); c.fillStyle = '#16181a'; c.fillRect(48, 52, 250, 30);
  for (let i = 0; i < 15; i++) { const y = 128 + i * 34; if ([2, 3, 8, 12].includes(i)) { c.fillStyle = '#f4dc6a'; c.fillRect(42, y - 7, 350, 26); } c.fillStyle = '#5a6064'; let x = 48; while (x < 420) { const w = 18 + random() * 60; c.fillRect(x, y, Math.min(w, 464 - x), 11); x += w + 11; } }
  const map = new THREE.CanvasTexture(page); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const sheet = paint(0xf3f1ea, .8), face = new THREE.MeshStandardMaterial({map, roughness: .8});
  for (const [x, z, turn, lean] of [[-.42, -.42, .3, -.1], [.34, -.55, -.22, -.13]]) {
    const holder = new THREE.Group(); holder.position.set(x, top + .92, z); holder.rotation.set(lean, turn, 0); g.add(holder);
    add(holder, box(1.36, 1.8, .035, .01), sheet); const print = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.76), face); print.position.z = .0195; print.receiveShadow = true; holder.add(print);
  }
  const lens = loupe(), glass = new THREE.Mesh(new THREE.SphereGeometry(1.12, 48, 24), new THREE.MeshStandardMaterial({color: 0xe8f4f4, transparent: true, opacity: .2, roughness: .02, metalness: .1, envMapIntensity: 2.4, depthWrite: false}));
  glass.scale.z = .1; glass.renderOrder = 1;
  lens.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material.metalness = .75; m.material.roughness = .25; if (m.material.color.getHex() === 0x14161a) { m.material.metalness = .1; m.material.roughness = .35; } } });
  pack(lens); lens.add(glass); lens.scale.setScalar(.62); g.add(lens);
  return {group: g, tick(){ const t = clock.value; lens.position.set(-.08 + Math.sin(t * .5) * .16, top + 1.4 + Math.sin(t * .9) * .06, .62); lens.rotation.set(-.08, .12 + Math.sin(t * .5) * .16, 0); }};
}

/* ---------- Auquara: the floating city ---------- */
async function auquara({clock}){
  const g = new THREE.Group(), source = await load('/models/auquara.glb');
  const glass = [];
  const {model, apart, bounds} = solid(source, {spread: .75, finish: m => { m.roughness = .55; if (m.opacity < 1 || m.transparent) { glass.push(m); m.transparent = true; m.opacity = .4; } return m; }});
  moves(model, 'apart', {...APART, uniforms: {apart}});
  const city = seat(model, bounds, 6.4); city.rotation.y = Q; city.position.y = -.12; g.add(city);
  return {group: g, apart, radius: 0, tick(){ city.position.y = -.12 + Math.sin(clock.value * .7) * .018; }};
}

/* ---------- Switchyard: trains taking different branches ---------- */
function switchyard({clock, detail}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 2.05, top, seed: 17, detail, stretch: 1.5}));
  const table = new THREE.Group(); table.position.y = top + .04; g.add(table);
  const {model} = solid(yard(false), {finish: m => { const dark = m.color.r < .1; m.metalness = dark ? .8 : 0; m.roughness = dark ? .3 : .85; return m; }}); table.add(model);
  const paths = ENDS.map(track), coat = [0x1f2a33, 0xb9402f, 0xd9d6cc, 0xd9d6cc], iron = paint(0x181b1e, .4, .6), pane = paint(0x9fc4d4, .1, .3);
  const train = first => Array.from({length: 4}, (_, i) => {
    const car = new THREE.Group(), body = paint(i ? (i === 2 ? 0xc9a227 : 0xd9d6cc) : first, .35, .1); table.add(car);
    add(car, box(.52, .07, .3, .01), iron, [0, .17, 0]);
    if (i) { add(car, box(.48, .24, .3, .025), body, [0, .33, 0]); for (let k = 0; k < 7; k++) add(car, box(.012, .2, .312, .003), iron, [(k - 3) * .068, .33, 0]); }
    else { add(car, box(.5, .2, .24, .05), body, [.02, .31, 0]); add(car, box(.2, .34, .3, .03), body, [-.14, .38, 0]); add(car, box(.206, .1, .24, .01), pane, [-.14, .45, 0]); add(car, new THREE.CylinderGeometry(.03, .04, .12, 18), iron, [.16, .46, 0]); add(car, new THREE.SphereGeometry(.028, 16, 12), new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0xfff0c0, emissiveIntensity: 2}), [.275, .33, 0]); }
    for (const x of [-.15, .15]) for (const z of [-.14, .14]) add(car, new THREE.CylinderGeometry(.062, .062, .035, 22), iron, [x, .13, z], [Q, 0, 0]);
    return pack(car);
  });
  const trains = [[train(0x1f2a33), 0], [train(0xb9402f), .5]], at = new THREE.Vector3(), way = new THREE.Vector3();
  const lamps = ENDS.map(z => { const lamp = new THREE.Mesh(new THREE.SphereGeometry(.1, 20, 14), new THREE.MeshStandardMaterial({color: 0x222222, emissive: 0x000000})); lamp.position.set(2.9, .66, z); table.add(lamp); return lamp; });
  return {group: g, tick(){
    const t = clock.value * .085, lit = new Set();
    trains.forEach(([cars, late], n) => { const lap = Math.floor(t + late), u = (t + late) % 1, branch = (lap * 2 + n * 3 + (lap >> 1)) % 4, path = paths[branch]; if (u > .25) lit.add(branch);
      cars.forEach((car, i) => { const s = u * 1.36 - i * .098, on = Math.min(1, Math.max(0, s)); path.getPointAt(on, at); path.getTangentAt(on, way); car.position.copy(at); car.rotation.y = -Math.atan2(way.z, way.x); const k = Math.min(1, Math.max(0, Math.min(s, 1 - s) * 18)); car.visible = k > .02; car.scale.setScalar(k || .001); }); });
    lamps.forEach((lamp, i) => lamp.material.emissive.setHex(lit.has(i) ? 0x2fbf62 : 0x7a1712));
  }};
}

/* ---------- Ember: fire moving through pines ---------- */
function ember({clock, detail}){
  const g = new THREE.Group(), top = .6;
  g.add(stone({radius: 2.3, top, seed: 29, detail, stretch: 1.2}));
  g.add(pines([[-1.9, top - .05, .35, 1.9], [-1.35, top - .05, -.75, 2.7], [-1.0, top - .05, .75, 1.55], [-.5, top - .05, -.2, 2.3], [.1, top - .05, -1.15, 2.9], [.15, top - .05, .85, 1.3], [.8, top - .05, -.35, 2, true], [1.45, top - .05, .45, 1.6, true], [1.35, top - .05, -.95, 2.4, true], [2.1, top - .05, -.25, 1.7, true]], 6));
  g.add(fire([[.75, top - .05, .15, .75, 1.25], [1.2, top - .05, -.3, 1, 1.7], [1.7, top - .05, .1, .8, 1.2], [1.95, top - .05, -.55, .75, 1.35], [.45, top - .05, -.55, .6, 1]], clock));
  const glow = new THREE.PointLight(0xff6a1a, 14, 6, 1.7); glow.position.set(1.2, top + .9, .5); g.add(glow);
  return {group: g, tick(){ const t = clock.value; glow.intensity = 13 + Math.sin(t * 11) * 1.8 + Math.sin(t * 17.3) * 1.6; }};
}

/* ---------- Weave: film running between two spools ---------- */
function weave({clock, detail}){
  const g = new THREE.Group(), top = .5;
  g.add(stone({radius: 1.75, top, seed: 33, detail, stretch: 1.45}));
  const film = reel(); film.traverse(m => { if (m.isMesh) { m.castShadow = true; m.material.roughness = .4; } });
  const dark = paint(0x1b1d1f, .35, .5), steel = paint(0xb4babd, .28, .85), threads = [0x9c2f4d, 0xc06a38, 0xb39a2c, 0x5f8a55, 0x3f6f91];
  const spools = []; [-2.75, 2.75].forEach(x => {
    const spool = new THREE.Group(); spool.position.set(x, 0, 0);
    const disc = new THREE.Shape().absarc(0, 0, 1, 0, Math.PI * 2); disc.holes.push(new THREE.Path().absarc(0, 0, .1, 0, Math.PI * 2, true));
    for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; disc.holes.push(new THREE.Path().absarc(Math.cos(a) * .58, Math.sin(a) * .58, .25, 0, Math.PI * 2, true)); }
    for (const z of [-.3, .24]) add(spool, new THREE.ExtrudeGeometry(disc, {depth: .05, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, curveSegments: 40}), steel, [0, 0, z]);
    add(spool, new THREE.CylinderGeometry(.26, .26, .5, 40), dark, [0, 0, 0], [Q, 0, 0]);
    threads.forEach((color, i) => add(spool, new THREE.TorusGeometry(.8, .045, 12, 80), paint(color, .5), [0, 0, (i - 2) * .095]));
    pack(spool); spools.push(spool);
    add(film, box(.16, 1.5, .1, .02), dark, [x, -.75, -.45]); add(film, new THREE.CylinderGeometry(.05, .05, .95, 20), dark, [x, 0, -.1], [Q, 0, 0]); add(film, box(.7, .08, .6, .03), dark, [x, -1.48, -.3]);
  });
  pack(film); spools.forEach(s => film.add(s));
  film.scale.setScalar(.72); film.position.y = top + 1.13; g.add(film);
  return {group: g, tick(){ spools.forEach(s => { s.rotation.z = -clock.value * .5; }); }};
}


// view: [turn, height angle, distance, what height to look at]; size: the stone's radius; reeds: clumps of [x, z, how many, height].
export const THINGS = {
  hound: {make: hound, view: [.34, .24, 9.2, 1], size: 2.7, reeds: [[-2.6, 1, 34, 1.1], [2.75, .7, 22, .8]]},
  bob: {make: bob, view: [.18, .17, 7.6, 1.25], size: 2, reeds: [[-2.1, .3, 30, 1]]},
  capstan: {make: capstan, view: [-.36, .13, 8.6, 1.8], size: 1.7, reeds: [[1.6, .5, 26, 1.2]]},
  signalguard: {make: signalguard, view: [.36, .2, 8.4, 1.15], size: 2.2, reeds: [[2.35, -.3, 34, 1.3]]},
  proven: {make: proven, view: [.2, .12, 7.4, 1.4], size: 1.6, reeds: [[-1.6, .2, 24, 1.1]]},
  switchyard: {make: switchyard, view: [-.5, .42, 10.4, .7], size: 3.1, reeds: [[-3.2, .7, 26, .9]]},
  weave: {make: weave, view: [.22, .14, 9.8, 1.5], size: 2.7, reeds: [[2.7, .5, 34, 1.2]]},
  work: {make: auquara, view: [-.25, .46, 11.5, .5], size: 3.4},
  ember: {make: ember, view: [-.3, .15, 10.4, 1.6], size: 2.8, reeds: [[-2.9, .6, 40, 1.3]]},
};
