import * as THREE from 'three';

// Conceptual biped, used by the viewer and the particle story.
// Motors sit in the torso truss and drive the leg joints through capstan cables.
// Every mesh has its transform baked into the geometry. The +x side is built once and mirrored.
// Points written as [z, y] lie in the side view; x runs from the centreline outwards.

const TAU = Math.PI * 2;
const LEG = .555;                                   // x of the leg centreline
const HIP = [0, 2.28], KNEE = [.2, 1.3], ANKLE = [-.04, .32];
const MOTORS = {hip: [0, 3.12], knee: [.2, 2.76], ankle: [-.2, 2.76]};
const PLANE = {hip: .7, knee: .76, ankle: .82};     // one x plane per cable, so none cross
const PINION = .082, IDLER = .09;

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- geometry ---------- */

// Joins geometries into one, so a bolt circle or a cable run costs a single mesh.
function merge(list){
  const parts = list.map(g => g.index ? g.toNonIndexed() : g);
  const result = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) {
    const data = new Float32Array(parts.reduce((sum, g) => sum + g.attributes[name].array.length, 0));
    let at = 0;
    for (const g of parts) { data.set(g.attributes[name].array, at); at += g.attributes[name].array.length; }
    result.setAttribute(name, new THREE.BufferAttribute(data, 3));
  }
  list.forEach((g, i) => { g.dispose(); parts[i].dispose(); });
  return result;
}

// A straight round bar from a to b.
function rod(a, b, radius, segments = 8){
  const from = v3(...a), axis = v3(...b).sub(from), length = axis.length();
  const g = new THREE.CylinderGeometry(radius, radius, length, segments);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), axis.clone().normalize()));
  const middle = from.addScaledVector(axis, .5);
  return g.translate(middle.x, middle.y, middle.z);
}

// A round part on an axis parallel to x.
const barrel = (x0, x1, [z, y], radius, segments = 20) => rod([x0, y, z], [x1, y, z], radius, segments);

// Turns a [radius, x] profile about the axis through [z, y]. Faceted, so grooves and fins stay crisp.
function turned(profile, x, [z, y], segments = 32){
  const lathe = new THREE.LatheGeometry(profile.map(([r, h]) => new THREE.Vector2(r, h)), segments);
  const g = lathe.toNonIndexed();
  lathe.dispose();
  g.computeVertexNormals();
  return g.rotateZ(-Math.PI / 2).translate(x, y, z);
}

// Rim of a capstan drum: two flanges and a row of V grooves between them.
function drumRim(radius, inner, width, grooves){
  const half = width / 2, lip = .009, pitch = (width - lip * 2) / grooves;
  const profile = [[inner, -half], [radius + .012, -half], [radius + .012, -half + lip]];
  for (let i = 0; i < grooves; i++) {
    const start = -half + lip + i * pitch;
    profile.push([radius, start + pitch * .1], [radius - .02, start + pitch * .5], [radius, start + pitch * .9]);
  }
  profile.push([radius + .012, half - lip], [radius + .012, half], [inner, half], [inner, -half]);
  return profile;
}

const circle = (cx, cy, r) => new THREE.Path().absarc(cx, cy, r, 0, TAU, true);

// Closed outline through the points, with each corner rounded off by up to `round`.
function loop(points, round = 0, path = new THREE.Shape()){
  const list = points.map(p => new THREE.Vector2(...p));
  list.forEach((p, i) => {
    const before = list[(i + list.length - 1) % list.length], after = list[(i + 1) % list.length];
    const enter = p.clone().lerp(before, Math.min(.4, round / p.distanceTo(before)));
    const leave = p.clone().lerp(after, Math.min(.4, round / p.distanceTo(after)));
    if (i === 0) path.moveTo(enter.x, enter.y); else path.lineTo(enter.x, enter.y);
    if (round) path.quadraticCurveTo(p.x, p.y, leave.x, leave.y);
  });
  path.closePath();
  return path;
}
const cut = (points, round = .022) => loop(points, round, new THREE.Path());

const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false, curveSegments: 10});
// A plate in the side view: shape in [z, y], thickness from x to x + depth.
const sidePlate = (shape, x, depth) => extrude(shape, depth).rotateY(-Math.PI / 2).translate(x + depth, 0, 0);
// A flat plate: shape in [x, -z], thickness from y to y + depth.
const deckPlate = (shape, y, depth) => extrude(shape, depth).rotateX(-Math.PI / 2).translate(0, y, 0);

// Hex bolt heads on a circle, their faces along x.
function boltCircle(x, [z, y], radius, count, size = .017, phase = 0){
  return merge(Array.from({length: count}, (_, i) => {
    const a = phase + i / count * TAU;
    return barrel(x, x + .018, [z + Math.cos(a) * radius, y + Math.sin(a) * radius], size, 6);
  }));
}

// A tapered link between two joints: rounded ends, two bores and a row of lightening holes.
function linkPlate(a, b, ra, rb, holes){
  const from = new THREE.Vector2(...a), axis = new THREE.Vector2(...b).sub(from), length = axis.length();
  axis.normalize();
  const side = new THREE.Vector2(-axis.y, axis.x), heading = Math.atan2(axis.y, axis.x);
  const at = (s, w) => [from.x + axis.x * s + side.x * w, from.y + axis.y * s + side.y * w];
  const lean = Math.acos((ra - rb) / length);
  const shape = new THREE.Shape();
  shape.absarc(a[0], a[1], ra, heading + lean, heading - lean + TAU, false);
  shape.absarc(b[0], b[1], rb, heading - lean, heading + lean, false);
  shape.closePath();
  shape.holes.push(circle(...a, ra * .4), circle(...b, rb * .4));
  const halfWidth = s => ra + (rb - ra) * s / length - .032;
  for (const [s0, s1] of holes) {
    const w0 = halfWidth(s0), w1 = halfWidth(s1);
    shape.holes.push(cut([at(s0, w0), at(s1, w1), at(s1, -w1), at(s0, -w0)], .035));
  }
  return {shape, at: s => at(s, 0)};
}

// One capstan loop in the plane x: over the motor pinion, past any idlers, round the joint drum.
function cableRun(x, wheels, radius = .0105){
  const point = ([z, y]) => v3(x, y, z);
  const on = ({c, r}, angle) => [c[0] + Math.cos(angle) * r, c[1] + Math.sin(angle) * r];
  // Angle of the outer tangent leaving wheel a for wheel b, on the front (+1) or rear (-1).
  const tangent = (a, b, side) => {
    const dz = b.c[0] - a.c[0], dy = b.c[1] - a.c[1];
    return Math.atan2(dy, dz) + side * Math.acos((a.r - b.r) / Math.hypot(dz, dy));
  };
  const parts = [];
  const line = (p, q) => parts.push(new THREE.TubeGeometry(new THREE.LineCurve3(point(p), point(q)), 1, radius, 6, false));
  const arc = (wheel, start, sweep) => {
    const steps = Math.max(2, Math.ceil(Math.abs(sweep) / .22));
    const points = Array.from({length: steps + 1}, (_, i) => point(on(wheel, start + sweep * i / steps)));
    parts.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, radius, 6, false));
  };
  const clockwise = (from, to) => -(((from - to) % TAU + TAU) % TAU);
  const ends = [];
  for (const side of [1, -1]) {
    const angles = wheels.slice(1).map((wheel, i) => tangent(wheels[i], wheel, side));
    let start = on(wheels[0], angles[0]);
    for (let i = 1; i < wheels.length - 1; i++) {
      const wheel = wheels[i], incoming = angles[i - 1], outgoing = angles[i];
      const turn = Math.atan2(Math.sin(outgoing - incoming), Math.cos(outgoing - incoming));
      if (turn * side < -.02) {                       // the cable bears on this idler
        line(start, on(wheel, incoming));
        arc(wheel, incoming, turn);
        start = on(wheel, outgoing);
      } else {
        const touch = on(wheel, incoming + turn / 2);
        line(start, touch);
        start = touch;
      }
    }
    line(start, on(wheels[wheels.length - 1], angles[angles.length - 1]));
    ends.push([angles[0], angles[angles.length - 1]]);
  }
  const [[frontTop, frontLow], [rearTop, rearLow]] = ends;
  arc(wheels[0], rearTop, clockwise(rearTop, frontTop));
  arc(wheels[wheels.length - 1], frontLow, clockwise(frontLow, rearLow));
  return merge(parts);
}

/* ---------- assembly ---------- */

export function buildBiped(){
  const standard = (color, metalness, roughness) => new THREE.MeshStandardMaterial({color, metalness, roughness});
  const shell = standard(0xe2e7e8, .3, .42);
  const metal = standard(0x9aabb5, .55, .34);
  const steel = standard(0x5d6d79, .55, .36);
  const dark = standard(0x232d36, .45, .45);
  const cable = standard(0x58a7bd, .5, .34);
  const materials = [shell, metal, steel, dark, cable];

  const model = new THREE.Group();
  const add = (geometry, material, group = model) => {
    const mesh = new THREE.Mesh(geometry, material);
    group.add(mesh);
    return mesh;
  };

  // Reflects a side across x = 0, rewinding the triangles so surfaces still face outwards.
  const mirror = group => {
    for (const source of [...group.children]) {
      const g = source.geometry.index ? source.geometry.toNonIndexed() : source.geometry.clone();
      g.scale(-1, 1, 1);
      for (const attribute of Object.values(g.attributes)) {
        const {array, itemSize} = attribute;
        for (let i = 0; i < array.length; i += itemSize * 3) {
          for (let k = 0; k < itemSize; k++) {
            const b = i + itemSize + k, c = i + itemSize * 2 + k, held = array[b];
            array[b] = array[c];
            array[c] = held;
          }
        }
      }
      add(g, source.material);
    }
  };

  const half = new THREE.Group();
  const part = (geometry, material) => add(geometry, material, half);

  // A grooved drum with a spoked web, hub and bolt circle.
  const drum = (x, centre, radius, spokes) => {
    const inner = radius * .74, hub = radius * .3;
    part(turned(drumRim(radius, inner, .054, 3), x, centre), metal);
    const web = new THREE.Shape().absarc(...centre, inner + .004, 0, TAU, false);
    web.holes.push(circle(...centre, .036));
    const from = hub + .022, to = inner - .02;
    for (let i = 0; i < spokes; i++) {
      const a = i / spokes * TAU + .35, sweep = TAU / spokes;
      const at = (r, t) => [centre[0] + Math.cos(a + sweep * t) * r, centre[1] + Math.sin(a + sweep * t) * r];
      web.holes.push(cut([at(from, .2), at(to, .12), at(to, .5), at(to, .88), at(from, .8)], .016));
    }
    part(sidePlate(web, x - .009, .018), shell);
    part(turned([[.036, -.034], [hub, -.034], [hub, .034], [.036, .034], [.036, -.034]], x, centre, 24), steel);
    part(boltCircle(x + .032, centre, hub * .7, 6, .012), dark);
  };

  const pulley = (x, centre, radius) => {
    part(turned(drumRim(radius, radius * .5, .044, 1), x, centre, 28), steel);
    part(barrel(x - .024, x + .026, centre, radius * .5, 16), shell);
    part(boltCircle(x + .024, centre, radius * .3, 3, .01), dark);
  };

  /* Torso side frame */
  const frame = loop([[-.13, 2.2], [.13, 2.2], [.38, 2.64], [.38, 3.18], [.22, 3.34], [-.22, 3.34], [-.38, 3.18], [-.38, 2.64]], .05);
  frame.holes.push(circle(...HIP, .052), ...Object.values(MOTORS).map(c => circle(...c, .048)));
  frame.holes.push(
    cut([[0, 2.39], [.13, 2.62], [-.13, 2.62]], .03),
    cut([[0, 2.82], [.075, 2.925], [0, 3.02], [-.075, 2.925]], .018));
  for (const f of [-1, 1]) {
    frame.holes.push(
      cut([[f * .17, 2.45], [f * .19, 2.57], [f * .29, 2.6]], .018),
      cut([[f * .13, 2.96], [f * .33, 2.9], [f * .33, 3.14], [f * .21, 3.19]], .03));
  }
  part(sidePlate(frame, .4, .034), shell);

  /* Motors, their pinions and the shafts out to each cable plane */
  for (const [name, centre] of Object.entries(MOTORS)) {
    const fins = [[.045, .15], [.108, .15]];
    for (let i = 0; i < 3; i++) {
      const x = .17 + i * .07;
      fins.push([.108, x], [.138, x], [.138, x + .02], [.108, x + .02]);
    }
    fins.push([.108, .375], [.128, .375], [.128, .4], [.045, .4]);
    part(turned(fins, 0, centre, 24), steel);
    part(turned([[.025, .105], [.082, .105], [.098, .122], [.098, .15], [.025, .15], [.025, .105]], 0, centre, 24), dark);
    part(boltCircle(.089, centre, .062, 6, .012), shell);
    part(boltCircle(.434, centre, .092, 8, .012, .2), dark);

    const x = PLANE[name];
    part(merge([barrel(.434, .5, centre, .056), barrel(.5, x, centre, .027, 12)]), steel);
    part(turned(drumRim(PINION, .027, .05, 3), x, centre, 28), metal);
    part(barrel(x + .025, x + .043, centre, .034, 6), dark);
  }

  /* Joint axles */
  for (const [centre, x0, x1] of [[HIP, .38, .845], [KNEE, .43, .845], [ANKLE, .43, .852]]) {
    part(barrel(x0, x1, centre, .032, 16), steel);
    part(merge([barrel(x1, x1 + .022, centre, .045, 6), barrel(x0 - .02, x0, centre, .045, 6)]), dark);
  }

  /* Thigh and shank: paired plates, spacers and their screws */
  const link = (a, b, ra, rb, holes, spacers, inner, outer, material) => {
    const {shape, at} = linkPlate(a, b, ra, rb, holes);
    const t = .026;
    part(merge([sidePlate(shape, inner, t), sidePlate(shape, outer - t, t)]), material);
    part(merge(spacers.map(s => barrel(inner + t, outer - t, at(s), .021, 12))), steel);
    part(merge(spacers.map(s => barrel(outer, outer + .016, at(s), .017, 6))), dark);
    for (const [c, r] of [[a, ra], [b, rb]]) part(boltCircle(outer, c, r * .68, 6, .01, .5), dark);
  };
  link(HIP, KNEE, .15, .115, [[.19, .42], [.49, .67], [.74, .86]], [.155, .455, .705], LEG - .105, LEG + .105, shell);
  link(KNEE, ANKLE, .112, .08, [[.17, .41], [.48, .69], [.76, .9]], [.14, .445, .725], LEG - .067, LEG + .067, metal);

  /* Joint drums, each carried on a hub from the link it turns */
  drum(PLANE.hip, HIP, .25, 6);
  drum(PLANE.knee, KNEE, .215, 5);
  drum(PLANE.ankle, ANKLE, .165, 4);
  part(barrel(LEG + .067, PLANE.knee - .034, KNEE, .062), steel);
  part(barrel(LEG + .105, PLANE.ankle - .034, ANKLE, .052), steel);

  /* Idlers on the joint axes, so passing cables keep their length as the leg bends */
  pulley(PLANE.knee, HIP, IDLER);
  pulley(PLANE.ankle, HIP, IDLER);
  pulley(PLANE.ankle, KNEE, IDLER);

  /* Cables */
  const wheel = (c, r) => ({c, r: r - .006});
  part(cableRun(PLANE.hip, [wheel(MOTORS.hip, PINION), wheel(HIP, .25)]), cable);
  part(cableRun(PLANE.knee, [wheel(MOTORS.knee, PINION), wheel(HIP, IDLER), wheel(KNEE, .215)]), cable);
  part(cableRun(PLANE.ankle, [wheel(MOTORS.ankle, PINION), wheel(HIP, IDLER), wheel(KNEE, IDLER), wheel(ANKLE, .165)]), cable);

  /* Foot: ankle yoke, shaped sole plate, toe and heel pads */
  const yoke = new THREE.Shape();
  yoke.moveTo(-.19, .105);
  yoke.lineTo(.15, .105);
  yoke.lineTo(.036, .334);
  yoke.absarc(...ANKLE, .077, .18, Math.PI - .18, false);
  yoke.closePath();
  yoke.holes.push(circle(...ANKLE, .034), cut([[-.11, .145], [.075, .145], [-.035, .24]], .02));
  part(merge([sidePlate(yoke, LEG - .105, .028), sidePlate(yoke, LEG + .077, .028)]), shell);

  // Outline points are [offset from the leg centreline, z].
  const flat = points => points.map(([dx, z]) => [LEG + dx, -z]);
  const sole = loop(flat([[-.11, -.32], [.11, -.32], [.15, -.14], [.12, .12], [.19, .34], [.17, .53], [.045, .57],
    [.025, .43], [-.025, .43], [-.045, .57], [-.17, .53], [-.19, .34], [-.12, .12], [-.15, -.14]]), .035);
  sole.holes.push(
    cut(flat([[-.07, .15], [.07, .15], [.11, .31], [-.11, .31]]), .03),
    cut(flat([[-.065, -.27], [.065, -.27], [.085, -.17], [-.085, -.17]]), .025));
  for (const dx of [-.1, .1]) sole.holes.push(circle(LEG + dx, -.46, .032));
  part(deckPlate(sole, .066, .04), metal);

  const pad = points => deckPlate(loop(flat(points), .04), 0, .066);
  part(pad([[-.17, .38], [-.045, .39], [-.045, .56], [-.16, .54]]), dark);
  part(pad([[.045, .39], [.17, .38], [.16, .54], [.045, .56]]), dark);
  part(pad([[-.115, -.31], [.115, -.31], [.14, -.16], [-.14, -.16]]), dark);
  part(merge([-.1, .1].flatMap(dx => [-.13, .09, .37].map(z => rod([LEG + dx, .106, z], [LEG + dx, .124, z], .016, 6)))), dark);
  // Diagonal braces from the yoke down to the toe.
  part(merge([-.091, .091].map(dx => rod([LEG + dx, .27, .01], [LEG + dx, .11, .31], .014))), steel);

  for (const mesh of [...half.children]) model.add(mesh);
  mirror(model);

  /* Centre structure: pelvis tube, cross struts and bracing */
  add(barrel(-.4, .4, HIP, .058, 24), steel);
  add(turned([[.06, -.09], [.095, -.09], [.095, -.06], [.075, -.06], [.075, .06], [.095, .06], [.095, .09], [.06, .09], [.06, -.09]], 0, HIP, 24), metal);
  const corners = [[.34, 2.65], [.34, 3.18], [-.34, 2.65], [-.34, 3.18]];
  add(merge(corners.map(c => barrel(-.4, .4, c, .022, 10))), steel);
  add(merge(corners.flatMap(c => [-.39, .36].map(x => barrel(x, x + .03, c, .036, 10)))), dark);
  add(merge([.35, -.35].flatMap(z => [
    rod([-.4, 2.65, z], [.4, 3.18, z], .013),
    rod([.4, 2.65, z], [-.4, 3.18, z], .013),
  ])), metal);

  /* Top deck and stereo sensor head */
  const deck = loop([[-.434, -.2], [.434, -.2], [.434, .2], [-.434, .2]], .09);
  for (const x of [-.22, .22]) deck.holes.push(cut([[x - .13, -.12], [x + .13, -.12], [x + .13, .12], [x - .13, .12]], .05));
  deck.holes.push(circle(0, 0, .04));
  add(deckPlate(deck, 3.335, .024), metal);
  add(merge([-.13, .13].map(x => rod([x, 3.355, .13], [x, 3.38, .13], .018))), steel);
  add(barrel(-.21, .21, [.13, 3.41], .046, 24), shell);
  add(merge([-.235, .21].map(x => barrel(x, x + .025, [.13, 3.41], .054, 24))), dark);
  for (const x of [-.115, .115]) {
    add(new THREE.TorusGeometry(.031, .009, 6, 20).translate(x, 3.41, .181), dark);
    add(rod([x, 3.41, .164], [x, 3.41, .184], .017, 16), steel);
  }

  // Stand on y = 0 and centre the footprint on x and z.
  const bounds = new THREE.Box3().setFromObject(model, true);
  const centre = bounds.getCenter(new THREE.Vector3());
  for (const mesh of model.children) mesh.geometry.translate(-centre.x, -bounds.min.y, -centre.z);

  // Where the leg joints ended up, as [height, forward], for anything that bends the legs.
  const place = ([z, y]) => [y - bounds.min.y, z - centre.z];
  return {model, materials, joints: {hip: place(HIP), knee: place(KNEE), ankle: place(ANKLE)}};
}
