// The New Year dragon of Grant Avenue: a painted head with a jaw that opens, a cloth body that follows the way the head went, and the people who carry it on poles.
import * as THREE from 'three';
import {VE} from './glsl.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
const RED = 0, GOLD = 1, IVORY = 2, BLACK = 3, MOUTH = 4, FLAME = 5, JADE = 6; // what a part is painted with
const LENGTH = 88, WIDE = 2.05; // metres, as long as the parade's own

// onRoad(u, side, h, out): a point on the street, u along it, side and h in metres.
export function createDragon({ink, join, tube, curve, onRoad, metres, phone}){
  // Every vertex carries: paint, how much it moves with the jaw, how much it sways, and how far along its own length it is.
  const tag = (g, paint, jaw = 0, sway = 0, along = null) => { const n = g.attributes.position.count, c = new Float32Array(n * 3), x = new Float32Array(n).fill(paint); for (let i = 0; i < n; i++) { const f = along ? along(i) : 0; c[i * 3] = jaw; c[i * 3 + 1] = sway * f; c[i * 3 + 2] = f; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('aX', new THREE.BufferAttribute(x, 1)); if (!g.index) g.setIndex([...Array(n).keys()]); return g; };
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler();
  const egg = (paint, x, y, z, rx, ry, rz, jaw = 0, tilt = 0, n = 18) => tag(new THREE.SphereGeometry(1, n, Math.round(n * .7)).applyMatrix4(m4.compose(V(x, y, z), q4.setFromEuler(e4.set(tilt, 0, 0)), V(rx, ry, rz))), paint, jaw);
  const rope = (paint, pts, radii, jaw = 0, sway = 0, sides = 8, n = 14) => { const p = curve(pts, n), r = p.map((_, i) => { const f = i / n * (radii.length - 1), a = Math.min(radii.length - 2, f | 0), g = f - a, A = [radii[a]].flat(), B = [radii[a + 1]].flat(); return [mix(A[0], B[0], g), mix(A.at(-1), B.at(-1), g)]; }); return tag(tube(p, r, sides), paint, jaw, sway, i => Math.floor(i / (sides + 1)) / n); };
  // A tongue of flame: flat, wide in the middle, with a bent tip.
  const flame = (from, dir, long, wide, bend = 0, jaw = 0, paint = FLAME) => { const d = V(...dir).normalize(), s = V(-d.y, d.x, 0).normalize(), p = f => { const v = V(...from).addScaledVector(d, long * f).addScaledVector(s, bend * f * f); return [v.x, v.y, v.z]; }; return rope(paint, [p(0), p(.35), p(.7), p(1)], [[.1, wide * .6], [.11, wide], [.07, wide * .62], [.01, .01]], jaw, 1, 6, 8); };
  const both = f => [f(-1), f(1)].flat();

  // Front of the face is +z, up is +y; the skull is about 2.4 wide.
  const parts = [
    egg(RED, 0, .42, -.05, 1.22, .98, 1.25), egg(RED, 0, .2, 1.2, .98, .46, 1.2, 0, .06), egg(MOUTH, 0, -.04, 1.15, .86, .26, 1.12),
    egg(GOLD, 0, .55, 2.12, .56, .3, .36), egg(GOLD, 0, 1.22, .72, .34, .34, .22), egg(JADE, 0, 1.24, .86, .22, .22, .16),
    rope(GOLD, [[-1.16, .3, .1], [-1.12, -.08, .8], [-.86, -.12, 1.7], [-.4, .06, 2.36], [0, .14, 2.46], [.4, .06, 2.36], [.86, -.12, 1.7], [1.12, -.08, .8], [1.16, .3, .1]], [.12, .15, .13, .15, .12], 0, 0, 8, 30),
    // lower jaw
    egg(RED, 0, -.66, 1.0, .84, .25, 1.1, 1), egg(MOUTH, 0, -.52, 1.05, .72, .16, .98, 1),
    rope(GOLD, [[-1.0, -.3, .1], [-.96, -.52, .8], [-.7, -.54, 1.6], [0, -.48, 2.12], [.7, -.54, 1.6], [.96, -.52, .8], [1.0, -.3, .1]], [.1, .12, .12, .12, .1], 1, 0, 8, 26),
    rope(FLAME, [[0, -.42, .5], [0, -.34, 1.3], [0, -.36, 1.95], [0, -.22, 2.45], [0, .0, 2.62]], [[.3, .08], [.34, .07], [.28, .06], [.16, .05], [.02, .02]], 1, 0, 8, 12),
    ...[-.62, -.32, 0, .32, .62].map((x, i) => flame([x, -.72, 1.35 - Math.abs(x) * .5], [x * .5, -1, .25], i % 2 ? 1.0 : 1.35, .2, x * .4, 1)),
    ...both(s => [
      // nose, fangs, teeth
      egg(GOLD, s * .34, .52, 2.3, .25, .22, .24), egg(BLACK, s * .37, .52, 2.5, .11, .1, .09, 0, 0, 10),
      ...[[.52, 2.16, .6, .13], [.8, 1.72, .28, .09], [.92, 1.3, .26, .09], [.24, 2.36, .24, .08]].map(([x, z, h, r]) => tag(new THREE.ConeGeometry(r, h, 8).applyMatrix4(m4.compose(V(s * x, -.02 - h / 2, z), q4.setFromEuler(e4.set(Math.PI, 0, 0)), V(1, 1, 1))), IVORY)),
      ...[[.4, 1.94, .46, .11], [.68, 1.55, .22, .08], [.8, 1.15, .22, .08]].map(([x, z, h, r]) => tag(new THREE.ConeGeometry(r, h, 8).translate(s * x, -.46 + h / 2, z), IVORY, 1)),
      // eyes under flaming brows
      egg(GOLD, s * .66, .9, .98, .5, .5, .42), egg(IVORY, s * .68, .92, 1.12, .42, .42, .42), egg(BLACK, s * .68, .92, 1.36, .21, .23, .2), egg(IVORY, s * .68 - .07, 1.02, 1.54, .06, .06, .04, 0, 0, 8),
      rope(JADE, [[s * .16, 1.12, 1.42], [s * .6, 1.46, 1.3], [s * 1.12, 1.52, .95], [s * 1.62, 1.95, .6]], [[.1, .14], [.13, .2], [.1, .17], [.01, .01]], 0, .4), rope(JADE, [[s * .8, 1.44, 1.1], [s * 1.1, 1.75, .9], [s * 1.2, 2.15, .7]], [[.1, .14], [.08, .12], [.01, .01]], 0, .4),
      // antlers
      rope(GOLD, [[s * .45, 1.15, .15], [s * .62, 1.8, -.15], [s * 1.08, 2.35, -.35], [s * 1.12, 3.0, -.6], [s * .95, 3.45, -.8]], [.2, .17, .14, .1, .02]), rope(GOLD, [[s * .68, 1.9, -.2], [s * 1.2, 2.05, 0], [s * 1.62, 2.45, .05]], [.13, .1, .02]), rope(GOLD, [[s * 1.1, 2.5, -.4], [s * 1.5, 2.8, -.4], [s * 1.68, 3.2, -.5]], [.1, .08, .02]),
      // ears, cheeks, whiskers
      flame([s * 1.05, .78, .1], [s, .28, -.1], .95, .24, s * .15, 0, RED), egg(GOLD, s * 1.08, .14, .45, .24, .3, .4),
      rope(GOLD, [[s * .5, .36, 2.2], [s * 1.25, .5, 2.55], [s * 1.9, .1, 2.35], [s * 2.45, .55, 2.0], [s * 2.95, .95, 1.8]], [.1, .08, .06, .045, .01], 0, 1, 6, 18),
    ]),
    // the mane, two rows of flames round the back of the head
    ...Array.from({length: 17}, (_, i) => { const a = mix(-.95, Math.PI + .95, i / 16), c = Math.cos(a), s = Math.sin(a); return flame([c * 1.0, .4 + s * .82, -.55], [c, s, -.28], i % 2 ? 1.75 : 1.4, .32, (c > 0 ? 1 : -1) * .3); }),
    ...Array.from({length: 14}, (_, i) => { const a = mix(-.75, Math.PI + .75, i / 13), c = Math.cos(a), s = Math.sin(a); return flame([c * 1.04, .4 + s * .84, -.15], [c, s, -.2], i % 2 ? .95 : 1.15, .26, (c > 0 ? 1 : -1) * .16, 0, i % 2 ? RED : GOLD); }),
  ];
  const own = {uJaw: {value: .3}, uSwing: {value: 0}, uScale: {value: 1}}, PAINT = `
    vec3 paint(float k, float along){ vec3 red = vec3(.62, .035, .018), gold = vec3(1., .56, .13); vec3 c = red; if (k > .5) c = gold; if (k > 1.5) c = vec3(1., .9, .72); if (k > 2.5) c = vec3(.012, .008, .014); if (k > 3.5) c = vec3(.16, .008, .012); if (k > 4.5) c = mix(vec3(.7, .05, .015), vec3(1., .5, .08), smoothstep(.15, .95, along)); if (k > 5.5) c = mix(vec3(.02, .3, .24), vec3(.1, .62, .42), along); return c; }
    float lit(vec3 n, vec3 eye){ return .42 + .4 * max(0., n.y) + .5 * max(0., dot(n, eye)); }`;
  const lacquer = ink(`attribute float aX; uniform float uJaw, uSwing; varying float vX, vF; varying vec3 vN, vE; void main(){ vX = aX; vF = color.b; vec3 p = position, n = normal; float a = uJaw * color.r, c = cos(a), s = sin(a); vec3 o = vec3(0., -.2, .1); p -= o; p.yz = mix(p.yz, vec2(p.y * c - p.z * s, p.y * s + p.z * c), step(.001, color.r)); p += o; n.yz = mix(n.yz, vec2(n.y * c - n.z * s, n.y * s + n.z * c), step(.001, color.r));
    p.x += color.g * (.16 * sin(uSwing * 2.3 + p.y * 1.4)); p.y += color.g * .13 * sin(uSwing * 2.9 + p.x * 1.7); vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.); vN = normalize(mat3(instanceMatrix) * n); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying float vX, vF; varying vec3 vN, vE; ${PAINT} void main(){ float k = floor(vX + .5); vec3 n = normalize(vN); if (dot(n, vE) < 0.) n = -n; gl_FragColor = vec4(paint(k, vF) * (k > 1.5 && k < 2.5 ? .55 + .5 * lit(n, vE) : lit(n, vE)), .6); }`, own, {side: THREE.DoubleSide, vertexColors: true});
  const single = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, 1); m.frustumCulled = false; return m; };
  const head = single(join(parts), lacquer), tail = single(join([[0, 1, 2.6], [.55, .85, 2.0], [-.55, .85, 2.0], [1, .35, 1.5], [-1, .35, 1.5], [0, -1, 1.2]].map(([x, y, l]) => flame([0, 0, 0], [x, y, .01], l, .3, x * .5))), lacquer);

  // The body: one long sleeve of cloth, made again every frame along the path, with a comb of flames on its back.
  const RINGS = phone ? 84 : 132, SIDES = 14, FINS = phone ? 40 : 62, count = RINGS * (SIDES + 1) + FINS * 3, pos = new Float32Array(count * 3), nor = new Float32Array(count * 3), info = new Float32Array(count * 3), index = [];
  for (let i = 0, k = 0; i < RINGS; i++) for (let j = 0; j <= SIDES; j++, k++) { info.set([i / (RINGS - 1) * LENGTH, j / SIDES, 0], k * 3); if (i < RINGS - 1 && j < SIDES) { const a = k, b = k + SIDES + 1; index.push(a, a + 1, b, b, a + 1, b + 1); } }
  for (let i = 0; i < FINS; i++) { const k = RINGS * (SIDES + 1) + i * 3; for (let j = 0; j < 3; j++) info.set([0, j === 2 ? 1 : 0, 1], (k + j) * 3); index.push(k, k + 1, k + 2); }
  const cloth = new THREE.BufferGeometry(); cloth.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); cloth.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); cloth.setAttribute('aI', new THREE.BufferAttribute(info, 3)); cloth.setIndex(index);
  const body = new THREE.Mesh(cloth, ink(`attribute vec3 aI; varying vec3 vI, vN, vE; void main(){ vI = aI; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vE = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    `varying vec3 vI, vN, vE; ${PAINT} void main(){ vec3 n = normalize(vN); if (dot(n, vE) < 0.) n = -n; vec3 c; if (vI.z > .5) c = paint(5., vI.y); else { // fish scales, each row half a step on; the belly is gold bands
      vec2 p = vec2(vI.y * 14., vI.x / 1.05); float row = floor(p.y); vec2 f = vec2(fract(p.x + .5 * mod(row, 2.)) - .5, fract(p.y)); float d = length(vec2(f.x, f.y * .8)); vec2 g = vec2(fract(p.x + .5 * mod(row + 1., 2.)) - .5, f.y - 1.); float e = length(vec2(g.x, g.y * .8 )); float rim = f.y > .0 && e < .5 ? smoothstep(.36, .46, e) : smoothstep(.36, .46, d);
      float far = smoothstep(.35, 1.1, fwidth(p.x) + fwidth(p.y)); c = mix(paint(0., 0.), paint(1., 0.), mix(rim * .85, .32, far)); float low = smoothstep(.13, .1, abs(vI.y - .75)); c = mix(c, paint(1., 0.) * (.62 + .38 * step(.22, fract(vI.x / 1.6))), low); }
    gl_FragColor = vec4(c * lit(n, vE), .6); }`, {}, {side: THREE.DoubleSide})); body.frustumCulled = false;

  // The people under it, one to a pole.
  const TEAM = 11, bit = (g, paint) => tag(g, paint), man = join([bit(new THREE.CapsuleGeometry(.24, .5, 3, 8).translate(0, 1.15, 0), RED), bit(new THREE.SphereGeometry(.17, 10, 8).translate(0, 1.78, 0), IVORY), bit(new THREE.CylinderGeometry(.18, .18, .07, 10).translate(0, 1.86, 0), GOLD), ...[-1, 1].flatMap(s => [bit(new THREE.CapsuleGeometry(.1, .7, 3, 6).applyMatrix4(m4.makeRotationX(s * .32)).translate(s * .12, .42, 0), GOLD), rope(RED, [[s * .24, 1.42, 0], [s * .26, 1.6, .26], [s * .04, 1.95, .34]], [.08, .07, .06], 0, 0, 6, 5)])]);
  const men = new THREE.InstancedMesh(man, lacquer, TEAM); men.frustumCulled = false; const poles = new THREE.InstancedMesh(tag(new THREE.CylinderGeometry(.06, .06, 1, 6).translate(0, .5, 0), GOLD), lacquer, TEAM); poles.frustumCulled = false;
  const pearl = single(join([egg(IVORY, 0, 0, 0, .62, .62, .62), ...Array.from({length: 7}, (_, i) => { const a = i / 7 * TAU; return flame([Math.cos(a) * .5, Math.sin(a) * .5, -.1], [Math.cos(a), Math.sin(a), 0], i % 2 ? .6 : .8, .2, .2); })]), lacquer);

  // Where the cloth is, d metres behind the head: the wave starts at the head and runs back along the body.
  const sway = (d, t) => Math.sin(t * .75 - d * .19) * mix(1.3, 7.2, smooth(2, 22, d));
  const way = (u, d, t, wild, out) => { const grow = smooth(2, 20, d); return onRoad(u - d / metres, sway(d, t), 7.4 + Math.sin(t * 1.5 - d * .21) * mix(.55, 2.3 + .7 * wild, grow) + 1.6 * grow, out); };
  const spine = Array.from({length: RINGS}, () => V()), dir = V(), side = V(), up = V(), UP = V(0, 1, 0), A = V(), B = V(), S = V(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), E2 = new THREE.Euler();
  const girth = d => WIDE * (smooth(-3, 5, d) * .3 + .7) * mix(1, .3, smooth(LENGTH * .62, LENGTH, d)), axes = (a, b) => { dir.subVectors(a, b).normalize(); side.crossVectors(UP, dir).normalize(); up.crossVectors(dir, side); };
  // u: where the head is on the street (0..1). wild: 1 just after a press.
  function pose(u, t, wild){
    const on = u > 0 && u < 1; for (const m of [head, tail, pearl, body, men, poles]) m.visible = on; if (!on) return; own.uSwing.value = t; own.uJaw.value = .1 + .22 * (.5 + .5 * Math.sin(t * 1.9)) + .3 * wild * (.5 + .5 * Math.sin(t * 5));
    for (let i = 0; i < RINGS; i++) way(u, i / (RINGS - 1) * LENGTH, t, wild, spine[i]);
    let k = 0; for (let i = 0; i < RINGS; i++) { axes(spine[Math.max(0, i - 1)], spine[Math.min(RINGS - 1, i + 1)]); const r = girth(i / (RINGS - 1) * LENGTH) / 100, c = spine[i]; for (let j = 0; j <= SIDES; j++, k += 3) { const a = j / SIDES * TAU, x = Math.cos(a), y = Math.sin(a); nor[k] = side.x * x + up.x * y; nor[k + 1] = side.y * x + up.y * y; nor[k + 2] = side.z * x + up.z * y; pos[k] = c.x + nor[k] * r; pos[k + 1] = c.y + nor[k + 1] * r * 1.08; pos[k + 2] = c.z + nor[k + 2] * r; } }
    for (let i = 0; i < FINS; i++) { const f = (i + .4) / FINS * (RINGS - 3), a = f | 0, r = girth(f / (RINGS - 1) * LENGTH) / 100; axes(spine[a], spine[a + 2]); A.lerpVectors(spine[a], spine[a + 1], f - a); const w = LENGTH / FINS * .0055, sway = Math.sin(t * 3 + i) * .15 * r; for (let j = 0; j < 3; j++, k += 3) { const h = j === 2 ? r * 2.05 : r * .98, z = j === 0 ? w : j === 1 ? -w : -w * 1.5; pos[k] = A.x + up.x * h + dir.x * z + (j === 2 ? side.x * sway : 0); pos[k + 1] = A.y + up.y * h + dir.y * z; pos[k + 2] = A.z + up.z * h + dir.z * z + (j === 2 ? side.z * sway : 0); nor[k] = side.x; nor[k + 1] = side.y; nor[k + 2] = side.z; } }
    cloth.attributes.position.needsUpdate = cloth.attributes.normal.needsUpdate = true;
    // The head follows the pearl, which a runner swings in front of it.
    axes(spine[0], spine[3]); Q.setFromRotationMatrix(M.makeBasis(side, up, dir)); Q2.setFromEuler(E2.set(-.06 + .1 * Math.sin(t * 1.9 + .6), .34 * Math.sin(t * .75 + .5), .12 * Math.sin(t * .95) * (1 + wild), 'YXZ')); Q.multiply(Q2); A.copy(spine[0]).addScaledVector(dir, .024); A.y += .006; head.setMatrixAt(0, M.compose(A, Q, S.setScalar(.0225)));
    { const a = Math.PI / 2 - 1.15 * Math.sin(t * .75 + .7); onRoad(u + 5 / metres, 7.6 * Math.cos(a), 7 + 7 * Math.sin(a), B); } // over the head from side to side, never across the face
    pearl.setMatrixAt(0, M.compose(B, Q, S.setScalar(.013)));
    axes(spine[RINGS - 3], spine[RINGS - 1]); tail.setMatrixAt(0, M.compose(spine[RINGS - 1], Q.setFromRotationMatrix(M.makeBasis(side, up, dir)), S.setScalar(.013)));
    for (let i = 0; i < TEAM; i++) { const d = i / (TEAM - 1) * (LENGTH - 6) + 1.5, c = spine[Math.round(d / LENGTH * (RINGS - 1))], a = Math.round(d / LENGTH * (RINGS - 1)); axes(spine[Math.max(0, a - 1)], spine[Math.min(RINGS - 1, a + 1)]); onRoad(u - d / metres, sway(d, t), .15 + .25 * Math.abs(Math.sin(t * 4 + i * 2)), A); dir.y = 0; dir.normalize(); side.crossVectors(UP, dir); Q.setFromRotationMatrix(M.makeBasis(side, UP, dir)); men.setMatrixAt(i, M.compose(A, Q, S.set(.0125, .0155, .0125))); A.y += .024; poles.setMatrixAt(i, M.compose(A, Q.identity(), S.set(.0125, Math.max(.004, c.y - A.y), .0125))); }
    for (const m of [head, tail, pearl, men, poles]) m.instanceMatrix.needsUpdate = true;
  }
  return {meshes: [head, tail, body, pearl, men, poles], head: spine[0], pose};
}
