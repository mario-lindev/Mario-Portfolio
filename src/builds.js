import * as THREE from 'three';

// Objects made in code for the projects that have no model file.
const paint = (color) => new THREE.MeshStandardMaterial({color});
function add(group, geometry, color, [x, y, z] = [0, 0, 0], [rx, ry, rz] = [0, 0, 0]){
  const mesh = new THREE.Mesh(geometry, paint(color));
  mesh.position.set(x, y, z); mesh.rotation.set(rx, ry, rz); group.add(mesh); return mesh;
}
const Q = Math.PI / 2;

// SignalGuard: a water pump, with the sound it gives off.
export function pump(){
  const g = new THREE.Group(), steel = 0x6f7478, body = 0x55704a, dark = 0x2f3336;
  add(g, new THREE.TorusGeometry(.62, .3, 28, 72), body, [-1, 0, 0]);
  add(g, new THREE.CylinderGeometry(.6, .6, .5, 48), body, [-1, 0, 0], [Q, 0, 0]);
  add(g, new THREE.TorusGeometry(.38, .06, 12, 48), steel, [-1, 0, .34]);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(g, new THREE.CylinderGeometry(.05, .05, .12, 12), dark, [-1 + Math.cos(a) * .38, Math.sin(a) * .38, .4], [Q, 0, 0]); }
  add(g, new THREE.CylinderGeometry(.24, .24, .8, 32), steel, [-1.62, .72, 0]);
  add(g, new THREE.CylinderGeometry(.38, .38, .1, 32), dark, [-1.62, 1.14, 0]);
  add(g, new THREE.CylinderGeometry(.3, .3, .7, 32), steel, [-1, 0, .7], [Q, 0, 0]);
  add(g, new THREE.CylinderGeometry(.44, .44, .1, 32), dark, [-1, 0, 1.08], [Q, 0, 0]);
  add(g, new THREE.CylinderGeometry(.18, .18, .5, 24), dark, [-.18, 0, 0], [0, 0, Q]);
  add(g, new THREE.CylinderGeometry(.55, .55, 1.5, 48), steel, [.8, 0, 0], [0, 0, Q]);
  for (let i = 0; i < 11; i++) add(g, new THREE.TorusGeometry(.58, .028, 8, 56), dark, [.2 + i * .12, 0, 0], [0, Q, 0]);
  add(g, new THREE.CylinderGeometry(.6, .6, .22, 48), body, [1.66, 0, 0], [0, 0, Q]);
  add(g, new THREE.BoxGeometry(.55, .28, .5), body, [.7, .68, 0]);
  add(g, new THREE.BoxGeometry(3.4, .16, 1.15), dark, [.1, -.98, 0]);
  [-1, .5, 1.3].forEach(x => add(g, new THREE.BoxGeometry(.3, .45, .8), steel, [x, -.7, 0]));
  [1.2, 1.55, 1.9].forEach(r => add(g, new THREE.TorusGeometry(r, .012, 6, 120, Math.PI * .7), 0x8a7a2c, [-1, 0, 0], [0, 0, Math.PI * .65]));
  return g;
}

// Weave: a strip of film with five coloured threads running through it.
export function reel(){
  const g = new THREE.Group();
  const bend = x => new THREE.Vector3(x, Math.sin(x * 1.15) * .55, Math.cos(x * .9) * .6);
  const place = (geometry, color, x, dy, lift = 0) => {
    const at = bend(x), next = bend(x + .01);
    const mesh = add(g, geometry, color, [at.x, at.y + dy, at.z + lift]);
    mesh.rotation.set(0, -Math.atan2(next.z - at.z, .01), Math.atan2(next.y - at.y, .01));
  };
  const frames = ['#7c2f45', '#9a5f3d', '#85793a', '#5d7052', '#4f6475'];
  for (let i = 0; i < 44; i++) {
    const x = -2.6 + i * .121;
    [-.68, .68].forEach(dy => { place(new THREE.BoxGeometry(.121, .09, .05), 0x2f2a2c, x, dy + .11); place(new THREE.BoxGeometry(.121, .09, .05), 0x2f2a2c, x, dy - .11); place(new THREE.BoxGeometry(.05, .13, .05), 0x2f2a2c, x, dy); });
  }
  frames.forEach((color, i) => place(new THREE.BoxGeometry(.82, .98, .04), color, -2.1 + i * 1.05, 0));
  frames.forEach((color, i) => {
    const curve = new THREE.CatmullRomCurve3(Array.from({length: 22}, (_, k) => {
      const x = -2.7 + k * .258, a = k * .62 + i * Math.PI * 2 / 5;
      return bend(x).add(new THREE.Vector3(0, Math.sin(a) * (1.15 + .25 * Math.sin(k * .5)), Math.cos(a) * .8));
    }));
    add(g, new THREE.TubeGeometry(curve, 180, .022, 8), color);
  });
  return g;
}

const tube = (g, points, radius, color, closed = false) => add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)), closed), Math.max(40, points.length * 8), radius, 10, closed), color);

// Proven: a lens over a tick, for claims that have been checked.
export function loupe(){
  const g = new THREE.Group(), rim = 0x2b2f33, ink = 0x14161a, glass = 0xb8c0c6;
  add(g, new THREE.TorusGeometry(1.2, .14, 24, 120), rim);
  add(g, new THREE.TorusGeometry(1.0, .03, 8, 120), glass, [0, 0, .08]);
  add(g, new THREE.TorusGeometry(1.34, .02, 8, 140), glass, [0, 0, -.05]);
  tube(g, [[-.58, .04, .1], [-.2, -.4, .1]], .13, ink);
  tube(g, [[-.2, -.4, .1], [.62, .46, .1]], .13, ink);
  [[-.58, .04], [-.2, -.4], [.62, .46]].forEach(([x, y]) => add(g, new THREE.SphereGeometry(.13, 20, 16), ink, [x, y, .1]));
  const out = Math.SQRT1_2, along = d => [d * out, -d * out, 0];
  add(g, new THREE.CylinderGeometry(.15, .15, .35, 32), glass, along(1.45), [0, 0, Math.PI / 4]);
  add(g, new THREE.CylinderGeometry(.22, .19, 1.25, 32), rim, along(2.22), [0, 0, Math.PI / 4]);
  [1.72, 2.8].forEach(d => add(g, new THREE.CylinderGeometry(.26, .26, .1, 32), ink, along(d), [0, 0, Math.PI / 4]));
  return g;
}

// Switchyard: one track fanning out into several, the way a rollout does.
export function yard(){
  const g = new THREE.Group(), rail = 0x23272b, tie = 0x8d8478;
  const ends = [-1.35, -.45, .45, 1.35];
  const track = z => new THREE.CatmullRomCurve3([[-2.8, 0], [-1.7, 0], [-.9, z * .12], [.1, z * .82], [.9, z], [2.8, z]].map(([x, d]) => new THREE.Vector3(x, 0, d)));
  ends.forEach((z, n) => {
    const path = track(z), steps = 60;
    [-.14, .14].forEach(side => {
      const points = Array.from({length: steps + 1}, (_, i) => {
        const at = path.getPointAt(i / steps), t = path.getTangentAt(i / steps);
        return new THREE.Vector3(at.x - t.z * side, .07, at.z + t.x * side);
      });
      add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 160, .028, 8), rail);
    });
    for (let i = 0; i <= 34; i++) {
      const u = i / 34, at = path.getPointAt(u), t = path.getTangentAt(u);
      // The shared stretch only needs one set of sleepers.
      if (n && at.x < -1.1) continue;
      add(g, new THREE.BoxGeometry(.075, .05, .46), tie, [at.x, 0, at.z], [0, -Math.atan2(t.z, t.x), 0]);
    }
  });
  [[1.9, -1.35], [.95, .45]].forEach(([x, z]) => {
    add(g, new THREE.BoxGeometry(.8, .34, .34), 0x3a4046, [x, .34, z]);
    add(g, new THREE.BoxGeometry(.3, .2, .34), 0x6d747b, [x - .22, .61, z]);
    [-.28, .28].forEach(dx => [-.15, .15].forEach(dz => add(g, new THREE.CylinderGeometry(.09, .09, .05, 20), rail, [x + dx, .16, z + dz], [Math.PI / 2, 0, 0])));
  });
  ends.forEach((z, i) => {
    add(g, new THREE.CylinderGeometry(.025, .025, .6, 10), rail, [2.9, .3, z]);
    add(g, new THREE.SphereGeometry(.09, 16, 12), i === 1 ? 0xd9d9d9 : rail, [2.9, .66, z]);
  });
  return g;
}

// HOUND: a four-legged robot dog. A long rounded body, a sensor head with a guard under the chin,
// a motor at every hip and knee, and legs that fold back at the knee.
export function dog(){
  const g = new THREE.Group(), shell = 0xa3a7ab, joint = 0x55595d, dark = 0x1d1f22;
  // A capsule from a to b.
  const limb = (a, b, r, color) => {
    const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), along = to.clone().sub(from);
    const mesh = add(g, new THREE.CapsuleGeometry(r, Math.max(.01, along.length() - r * 2), 12, 28), color);
    mesh.position.copy(from).add(to).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along.normalize());
  };
  // Body: a long capsule, flattened, with a dark strip along the spine.
  const body = add(g, new THREE.CapsuleGeometry(.4, 1.75, 16, 40), shell, [0, 1, 0], [0, 0, Q]);
  body.scale.set(.72, 1, 1);
  add(g, new THREE.BoxGeometry(1.3, .04, .2), dark, [-.05, 1.29, 0]);
  // Head: a rounded block with a camera, and a guard of curved bars under the chin.
  const head = add(g, new THREE.CapsuleGeometry(.24, .2, 12, 28), shell, [1.28, .98, 0], [Q, 0, 0]);
  head.scale.set(.9, 1, 1);
  add(g, new THREE.CylinderGeometry(.06, .06, .05, 24), dark, [1.52, 1.04, 0], [0, 0, Q]);
  [-.14, -.05, .05, .14].forEach(z => add(g, new THREE.TorusGeometry(.1, .016, 8, 28, Math.PI), dark, [1.4, .8, z], [0, 0, -Q]));
  // Legs: hip motor, a thick thigh back and down, knee motor, a slim shin forward and down, a rubber foot.
  [[.92, 1], [.92, -1], [-.95, 1], [-.95, -1]].forEach(([x, s]) => {
    const z = s * .52, hip = [x, .92, z], knee = [x - .36, .28, z], foot = [x + .02, -.42, z];
    add(g, new THREE.CylinderGeometry(.24, .24, .22, 40), shell, [x, .96, s * .46], [Q, 0, 0]);
    limb(hip, knee, .17, shell);
    add(g, new THREE.CylinderGeometry(.11, .11, .26, 28), joint, knee, [Q, 0, 0]);
    limb(knee, foot, .07, shell);
    add(g, new THREE.SphereGeometry(.1, 20, 14), dark, foot);
  });
  return g;
}
