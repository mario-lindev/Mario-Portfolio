import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshSurfaceSampler} from 'three/addons/math/MeshSurfaceSampler.js';
import {buildBiped} from './bipedModel.js';
import {loupe, pump, reel, yard} from './builds.js';

// Every shape is the same number of points, so any one can morph into any other.
// `tone` is a grey written straight to the screen; `size` is one point's diameter.
const blank = (n, size) => ({position: new Float32Array(n * 3), tone: new Float32Array(n), size});
const put = (shape, i, x, y, z, tone) => { shape.position[i * 3] = x; shape.position[i * 3 + 1] = y; shape.position[i * 3 + 2] = z; shape.tone[i] = tone; };
const luminance = (r, g, b) => .2126 * r + .7152 * g + .0722 * b;
// First index whose running total reaches the pick.
const find = (totals, pick) => { let low = 0, high = totals.length - 1; while (low < high) { const mid = low + high >> 1; if (totals[mid] < pick) low = mid + 1; else high = mid; } return low; };

// A wildfire in a clearing of pines. A tone below zero marks a point as burning: the shader
// moves and colours those itself. The pines stand all round, so the scene holds up from any side.
function fire(n){
  const shape = blank(n, .015);
  const ridge = x => -1.5 + .12 * Math.sin(x * 1.7 + .6) + .07 * Math.sin(x * 4.1);
  // Each pine: across, height, towards you.
  const pines = [[-1.95, .75, .4], [-1.62, 1.15, .6], [-1.3, .65, .85], [-.98, .92, .55], [-.55, .48, .8], [-.12, .62, .7],
    [.34, .45, .85], [.72, .86, .6], [1.08, 1.28, .5], [1.42, .72, .8], [1.76, 1.02, .45], [2.05, .6, .25],
    [-1.7, .8, -.55], [-.9, .6, -.85], [0, .7, -1], [.95, .65, -.8], [1.75, .85, -.5], [-2.15, .55, -.1]];
  const totals = pines.reduce((all, [, h]) => [...all, (all.at(-1) ?? 0) + h * h], []);
  for (let i = 0; i < n; i++) {
    const pick = Math.random();
    if (pick < .25) { put(shape, i, 0, 0, 0, -1); continue; }
    if (pick < .47) {
      // The ground: a round clearing, thinning out below the skyline.
      const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()), x = Math.cos(a) * r * 2.35, depth = Math.random() ** 2 * .3;
      put(shape, i, x, ridge(x) - depth, Math.sin(a) * r * 1.5, .1 + depth * 1.6);
      continue;
    }
    const [at, height, front] = pines[find(totals, Math.random() * totals.at(-1))];
    // Up the tree, favouring the broad foot; each bough flares and then tucks in.
    const u = 1 - Math.sqrt(Math.random()), bough = 1 - (u * 6 % 1);
    const half = height * .22 * (1 - u) * (.45 + .75 * bough) + .008;
    const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * half;
    put(shape, i, at + Math.cos(a) * r, ridge(at) - .04 + u * height, front + Math.sin(a) * r, .07 + Math.random() * .09);
  }
  return shape;
}

// The biped, ready to be run by the shader (see gait.js).
function running(n, spec){
  const built = buildBiped();
  const shape = model(n, built.model, {...spec, still: true});
  const {center, scale} = shape;
  const at = ([y, z]) => [(y - center.y) * scale, (z - center.z) * scale];
  for (let i = 0; i < n; i++) shape.tone[i] += 2;
  const {hip, knee, ankle} = built.joints;
  shape.rig = {hip: at(hip), knee: at(knee), ankle: at(ankle), scale,
    turn: new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(shape.rotation))};
  return shape;
}

// A model drawn in points: some trace its hard edges, the rest shade its surfaces.
// `explode` pushes each part away from the middle.
function model(n, object, {turn = 0, tilt = 0, size = 4.6, point = .016, explode = 0, still = false}){
  object.updateMatrixWorld(true);
  const middle = new THREE.Box3().setFromObject(object).getCenter(new THREE.Vector3());
  const meshes = [], surfaceTotals = [], segments = [], edgeTotals = [], box = new THREE.Box3(), part = new THREE.Vector3();
  let area = 0, length = 0;
  object.traverse(child => {
    if (!child.isMesh) return;
    const geometry = child.geometry.index ? child.geometry.toNonIndexed() : child.geometry.clone();
    geometry.applyMatrix4(child.matrixWorld);
    geometry.computeBoundingBox();
    if (explode) {
      geometry.boundingBox.getCenter(part).sub(middle).multiplyScalar(explode);
      geometry.translate(part.x, part.y, part.z); geometry.computeBoundingBox();
    }
    box.union(geometry.boundingBox);
    const base = ([].concat(child.material)[0].color?.clone() ?? new THREE.Color(.25, .25, .25)).convertLinearToSRGB();
    const sampler = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
    area += sampler.distribution[sampler.distribution.length - 1];
    meshes.push({sampler, tone: luminance(base.r, base.g, base.b)}); surfaceTotals.push(area);
    const edges = new THREE.EdgesGeometry(geometry, 28).attributes.position.array;
    for (let i = 0; i < edges.length; i += 6) {
      const a = new THREE.Vector3(edges[i], edges[i + 1], edges[i + 2]), b = new THREE.Vector3(edges[i + 3], edges[i + 4], edges[i + 5]);
      length += a.distanceTo(b); segments.push([a, b]); edgeTotals.push(length);
    }
  });
  const center = box.getCenter(new THREE.Vector3()), extent = box.getSize(new THREE.Vector3());
  const scale = size / Math.max(extent.x, extent.y, extent.z);
  const rotation = new THREE.Euler(tilt, turn, 0, 'XYZ'), light = new THREE.Vector3(.35, .8, .5).normalize();
  const shape = blank(n, point), p = new THREE.Vector3(), normal = new THREE.Vector3();
  const outlined = segments.length ? Math.floor(n * .42) : 0;
  for (let i = 0; i < n; i++) {
    let tone;
    if (i < outlined) {
      const along = (i + .5) / outlined * length, at = find(edgeTotals, along), [a, b] = segments[at];
      const long = a.distanceTo(b);
      p.lerpVectors(a, b, long ? Math.min(1, Math.max(0, 1 - (edgeTotals[at] - along) / long)) : 0); tone = .1;
    } else {
      const mesh = meshes[find(surfaceTotals, Math.random() * area)];
      mesh.sampler.sample(p, normal);
      tone = Math.min(.86, .18 + mesh.tone * .34 + Math.max(0, normal.applyEuler(rotation).dot(light)) * .42);
    }
    p.sub(center).multiplyScalar(scale);
    // `still` leaves the turning to the shader, which has to bend the parts first.
    if (!still) p.applyEuler(rotation);
    put(shape, i, p.x, p.y, p.z, tone);
  }
  for (let i = n - 1; i > 0; i--) {
    const j = Math.random() * (i + 1) | 0;
    for (let k = 0; k < 3; k++) { const t = shape.position[i * 3 + k]; shape.position[i * 3 + k] = shape.position[j * 3 + k]; shape.position[j * 3 + k] = t; }
    const t = shape.tone[i]; shape.tone[i] = shape.tone[j]; shape.tone[j] = t;
  }
  shape.center = center; shape.scale = scale; shape.rotation = rotation;
  return shape;
}

// A picture rebuilt as a stipple: points gather on dark areas and edges, so words stay readable.
async function picture(n, spec){
  // (Some networks answer with a page of their own instead of the picture. That is not kept.)
  const {cutout = false} = spec, image = await createImageBitmap(await fetched(spec)).catch(error => { files.delete(spec.url); throw error; });
  const aspect = Math.min(1.75, Math.max(.8, image.width / image.height));
  const w = Math.min(5.2, 4.1 * aspect), height = w / aspect;
  const columns = 840, rows = Math.round(columns / aspect), cells = columns * rows;
  const canvas = new OffscreenCanvas(columns, rows);
  const context = canvas.getContext('2d', {willReadFrequently: true});
  context.imageSmoothingQuality = 'high';
  // Fill the frame from the top left, cropping whatever overhangs.
  const cover = Math.max(w / image.width, height / image.height);
  context.drawImage(image, 0, 0, columns * image.width * cover / w, rows * image.height * cover / height);
  const data = context.getImageData(0, 0, columns, rows).data;

  // Stretch the greys so a pale or a murky picture uses the whole range.
  const grey = new Float32Array(cells), histogram = new Uint32Array(256);
  // With `cutout`, near-white paper is left out, so only the drawing itself is made of points.
  const paper = new Uint8Array(cells);
  for (let c = 0; c < cells; c++) { grey[c] = luminance(data[c * 4], data[c * 4 + 1], data[c * 4 + 2]); histogram[grey[c] | 0]++; paper[c] = cutout && (grey[c] > 238 || data[c * 4 + 3] < 20) ? 1 : 0; }
  const level = share => { let sum = 0, v = 0; while (v < 255 && (sum += histogram[v]) < cells * share) v++; return v; };
  const black = level(.01), range = Math.max(40, level(.97) - black);
  for (let c = 0; c < cells; c++) grey[c] = Math.min(1, Math.max(0, (grey[c] - black) / range));

  const totals = new Float64Array(cells), edges = new Float32Array(cells);
  let total = 0;
  for (let c = 0; c < cells; c++) {
    const across = c % columns < columns - 1 ? Math.abs(grey[c + 1] - grey[c]) : 0;
    const down = c + columns < cells ? Math.abs(grey[c + columns] - grey[c]) : 0;
    edges[c] = Math.min(1, (across + down) * 2.2);
    if (!paper[c]) total += .035 + Math.pow(1 - grey[c], 1.7) + edges[c] * 1.6;
    totals[c] = total;
  }

  const shape = blank(n, w / columns * 1.55);
  // Scatter the order so a morph into the picture arrives everywhere at once.
  const order = Uint32Array.from({length: n}, (_, i) => i);
  for (let i = n - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
  const framed = cutout ? 0 : Math.floor(n * .03), inside = n - framed, around = 2 * (w + height);
  for (let k = 0, c = 0; k < inside; k++) {
    const pick = (k + .5) / inside * total;
    while (totals[c] < pick) c++;
    const x = (c % columns + Math.random()) / columns, y = ((c / columns | 0) + Math.random()) / rows;
    const tone = Math.max(.05, .06 + .72 * Math.pow(grey[c], 1.5) - edges[c] * .3);
    put(shape, order[k], (x - .5) * w, (.5 - y) * height, (grey[c] - .5) * .2, tone);
  }
  // A fine border, so a pale screen still reads as a screen.
  for (let k = inside; k < n; k++) {
    let d = Math.random() * around, x, y;
    if (d < w) { x = d - w / 2; y = height / 2; }
    else if ((d -= w) < w) { x = d - w / 2; y = -height / 2; }
    else if ((d -= w) < height) { x = -w / 2; y = d - height / 2; }
    else { x = w / 2; y = d - height - height / 2; }
    put(shape, order[k], x, y, 0, .3);
  }
  return shape;
}

const load = async url => { const answer = await fetch(url); if (!answer.ok) throw new Error(url + ' ' + answer.status); return answer.blob(); };
// A file is fetched once and kept. One that did not arrive is asked for again.
const files = new Map();
export const fetched = ({type, url}, onMore) => {
  if (!files.has(url)) files.set(url, (type === 'picture' ? load(url) : new GLTFLoader().loadAsync(url, onMore)).catch(error => { files.delete(url); throw error; }));
  return files.get(url);
};

export async function make(n, spec){
  if (spec.type === 'picture') return picture(n, spec);
  if (spec.type === 'biped') return spec.run ? running(n, spec) : model(n, buildBiped().model, spec);
  if (spec.type === 'pump') return model(n, pump(), spec);
  if (spec.type === 'reel') return model(n, reel(), spec);
  if (spec.type === 'loupe') return model(n, loupe(), spec);
  if (spec.type === 'yard') return model(n, yard(), spec);
  if (spec.type === 'flame') return fire(n);
  const object = new THREE.Group(), scene = (await fetched(spec)).scene.clone();
  // CAD exports are z-up; `up` stands them upright.
  scene.rotation.x = spec.up ?? 0;
  object.add(scene);
  return model(n, object, spec);
}
