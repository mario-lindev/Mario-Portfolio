// A small workshop: parts are put together as coloured faces plus the edges a pen would draw. Metres in, units of 100 m out.
import * as THREE from 'three';
export class Build {
  constructor(){ this.p = []; this.n = []; this.c = []; this.k = []; this.e = []; this.stack = [new THREE.Matrix4()]; this.col = new THREE.Color(1, 1, 1); this.kind = 0; this.weight = 1; }
  get m(){ return this.stack[this.stack.length - 1]; }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0){ this.stack.push(this.m.clone().multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z))); return this; }
  pop(){ this.stack.pop(); return this; }
  color(c, kind = 0){ this.col = c.isColor ? c : new THREE.Color(c); this.kind = kind; return this; }
  // One flat face from its corners, counter-clockwise seen from outside.
  face(pts, edges = true){
    const v = pts.map(p => new THREE.Vector3(...p).applyMatrix4(this.m)), n = new THREE.Vector3(); for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); } n.normalize();
    for (let i = 1; i < v.length - 1; i++) for (const q of [v[0], v[i], v[i + 1]]) { this.p.push(q.x, q.y, q.z); this.n.push(n.x, n.y, n.z); this.c.push(this.col.r, this.col.g, this.col.b); this.k.push(this.kind); }
    if (edges) for (let i = 0; i < v.length; i++) if (edges === true || edges[i]) this.edge(v[i], v[(i + 1) % v.length]);
    return this;
  }
  edge(a, b, w = this.weight){ this.e.push(a.x, a.y, a.z, b.x, b.y, b.z, w); return this; }
  line(a, b, w = this.weight){ return this.edge(new THREE.Vector3(...a).applyMatrix4(this.m), new THREE.Vector3(...b).applyMatrix4(this.m), w); }
  path(pts, w, closed){ for (let i = 0; i < pts.length - (closed ? 0 : 1); i++) this.line(pts[i], pts[(i + 1) % pts.length], w); return this; }
  // Box by its middle in x and z and its bottom in y. sides: which faces to draw (f b l r t u).
  box(x, y, z, w, h, d, sides = 'fblrt', edges = true){
    const X = w / 2, Z = d / 2, a = [x - X, y, z + Z], b = [x + X, y, z + Z], c = [x + X, y + h, z + Z], e = [x - X, y + h, z + Z], f = [x - X, y, z - Z], g = [x + X, y, z - Z], i = [x + X, y + h, z - Z], j = [x - X, y + h, z - Z];
    if (sides.includes('f')) this.face([a, b, c, e], edges); if (sides.includes('b')) this.face([g, f, j, i], edges && [0, 1, 0, 1]); if (sides.includes('l')) this.face([f, a, e, j], edges && [1, 0, 1, 1]); if (sides.includes('r')) this.face([b, g, i, c], edges && [1, 1, 1, 0]); if (sides.includes('t')) this.face([e, c, i, j], edges && [0, 0, 1, 0]); if (sides.includes('u')) this.face([f, g, b, a], edges && [1, 0, 0, 0]);
    return this;
  }
  // Upright prism over a floor plan given as [x, z] corners (counter-clockwise from above, seen with z towards you).
  prism(plan, y, h, top = true, bottom = false, edges = true){
    const n = plan.length; for (let i = 0; i < n; i++) { const [ax, az] = plan[i], [bx, bz] = plan[(i + 1) % n]; this.face([[ax, y, az], [bx, y, bz], [bx, y + h, bz], [ax, y + h, az]], edges); }
    if (top) this.face(plan.map(([x, z]) => [x, y + h, z]), false); if (bottom) this.face([...plan].reverse().map(([x, z]) => [x, y, z]), false); return this;
  }
  // Turned part: profile of [radius, y], drawn with a few upright lines and its rings.
  lathe(x, y, z, profile, seg = 10, rings = true, sides = 2){
    for (let i = 0; i < profile.length - 1; i++) { const [r0, y0] = profile[i], [r1, y1] = profile[i + 1]; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, b = (k + 1) / seg * Math.PI * 2, P = (r, t, h) => [x + Math.cos(t) * r, y + h, z - Math.sin(t) * r]; this.face([P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1)], false); if (rings) this.line(P(r1, a, y1), P(r1, b, y1), this.weight * .7); } } return this;
  }
  tube(points, r, seg = 6, lines = 2){
    const c = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p))), n = Math.max(6, points.length * 5), f = c.computeFrenetFrames(n), at = (i, k) => { const u = i / n, q = c.getPointAt(u), a = k / seg * Math.PI * 2, R = typeof r === 'function' ? r(u) : r; return q.addScaledVector(f.normals[i], Math.cos(a) * R).addScaledVector(f.binormals[i], Math.sin(a) * R).toArray(); };
    for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { this.face([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)], false); if (lines && k % Math.ceil(seg / lines) === 0) this.line(at(i, k), at(i + 1, k)); } return this;
  }
  done(){
    const g = new THREE.BufferGeometry(), s = .01, sc = a => { const o = new Float32Array(a.length); for (let i = 0; i < o.length; i++) o[i] = a[i] * s; return o; };
    g.setAttribute('position', new THREE.BufferAttribute(sc(this.p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(this.n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3)); g.setAttribute('kind', new THREE.BufferAttribute(new Float32Array(this.k), 1));
    const e = new Float32Array(this.e.length); for (let i = 0; i < e.length; i++) e[i] = i % 7 === 6 ? this.e[i] : this.e[i] * s; return {solid: g, edges: e, faces: this.p.length / 9, lines: e.length / 7};
  }
}
