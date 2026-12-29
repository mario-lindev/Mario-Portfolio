// Turns a solid model into the ink particles it is drawn with elsewhere on the site, and back.
// Every surface gets a scatter of points that rides the same movements. A lens under the cursor shows
// points instead of surface, and `fade` / `loose` take the whole model to pieces.
import * as THREE from 'three';

export const inkState = () => ({inkLens: {value: new THREE.Vector4(-999, -999, 0, 0)}, inkFade: {value: 0}, inkLoose: {value: 0}, inkSize: {value: new THREE.Vector3(1, 1, 1)}});

const LENS = `uniform vec4 inkLens; uniform float inkFade;
float inkEdge(vec2 p){ vec2 d = p - inkLens.xy; float a = atan(d.y, d.x + .001); return length(d) - inkLens.z * (1. + .07 * sin(a * 3. + inkLens.w) + .045 * sin(a * 7. - inkLens.w * 1.7)); }
float inkHash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }`;

// Adds to whatever a material's shader already does, in place, once.
function extend(material, name, edit){
  const before = material.onBeforeCompile, key = Object.hasOwn(material, 'customProgramCacheKey') ? material.customProgramCacheKey() : 'plain';
  material.onBeforeCompile = (shader, renderer) => { before.call(material, shader, renderer); edit(shader); };
  material.customProgramCacheKey = () => key + '+' + name;
}
const erasable = (material, ink) => extend(material, 'erase', shader => {
  Object.assign(shader.uniforms, {inkLens: ink.inkLens, inkFade: ink.inkFade});
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + LENS).replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    { float speck = inkHash(floor(gl_FragCoord.xy / 2.));
      if (speck < inkFade) discard;
      if (cameraPosition.y >= 0. && inkLens.z > 1. && inkEdge(gl_FragCoord.xy) + (speck - .5) * inkLens.z * .16 < 0.) discard; }`);
});

function inkFor(source, ink){
  const material = new THREE.PointsMaterial({color: 0x0c0d0d, sizeAttenuation: false});
  // The surface's own movement first, so the points stay on it.
  material.onBeforeCompile = source.onBeforeCompile; if (Object.hasOwn(source, 'customProgramCacheKey')) material.customProgramCacheKey = source.customProgramCacheKey;
  extend(material, 'points', shader => {
    Object.assign(shader.uniforms, ink);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 seed; uniform float inkLoose; uniform vec3 inkSize; ' + LENS)
      .replace('#include <project_vertex>', `
        vec4 inkAt = modelMatrix * vec4(transformed, 1.);
        { // Loose ink turns in a slow vortex over the water; each speck leaves in its own time.
          float go = smoothstep(seed.w * .45, seed.w * .45 + .55, inkLoose), turn = seed.x * 6.2832 + inkLens.w * (.5 + seed.y * .5) + go * 2.2, high = .25 + seed.z * 2.9;
          float wide = (.35 + high * .42) * (.72 + .5 * seed.y) + .16 * sin(turn * 3. + high * 4.);
          inkAt.xyz = mix(inkAt.xyz, vec3(cos(turn) * wide, high + .12 * sin(turn * 2. + seed.y * 9.), sin(turn) * wide), go); }
        vec4 mvPosition = viewMatrix * inkAt; gl_Position = projectionMatrix * mvPosition;`)
      .replace('gl_PointSize = size;', `
        float inkShow = step(seed.w + .001, inkFade * 1.05);
        if (cameraPosition.y >= 0. && inkLens.z > 1.) inkShow = max(inkShow, step(inkEdge((gl_Position.xy / gl_Position.w * .5 + .5) * inkSize.xy), 0.));
        gl_PointSize = inkShow * (.65 + seed.y * .75) * inkSize.z; if (inkShow < .5) gl_Position = vec4(2., 2., 2., 1.);`);
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(gl_PointCoord - .5) > .5) discard;');
  });
  return material;
}

// Points spread evenly over a mesh, keeping any extra attributes its movement needs.
function scatter(mesh, count, random){
  const {position, away, limb} = mesh.geometry.attributes, index = mesh.geometry.index, n = (index ?? position).count / 3;
  const at = i => index ? index.getX(i) : i, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), sums = new Float32Array(n); let sum = 0;
  for (let t = 0; t < n; t++) {
    a.fromBufferAttribute(position, at(t * 3)); b.fromBufferAttribute(position, at(t * 3 + 1)).sub(a); c.fromBufferAttribute(position, at(t * 3 + 2)).sub(a);
    sum += b.cross(c).length() / 2; sums[t] = sum;
  }
  const g = new THREE.BufferGeometry(), out = {position: new Float32Array(count * 3), seed: new Float32Array(count * 4)}, extra = Object.entries({away, limb}).filter(([, v]) => v);
  extra.forEach(([name]) => { out[name] = new Float32Array(count * 3); });
  for (let i = 0; i < count; i++) {
    const goal = random() * sum; let low = 0, high = n - 1; while (low < high) { const mid = low + high >> 1; if (sums[mid] < goal) low = mid + 1; else high = mid; }
    let u = random(), v = random(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const first = at(low * 3); a.fromBufferAttribute(position, first); b.fromBufferAttribute(position, at(low * 3 + 1)).sub(a); c.fromBufferAttribute(position, at(low * 3 + 2)).sub(a);
    a.addScaledVector(b, u).addScaledVector(c, v).toArray(out.position, i * 3); out.seed.set([random(), random(), random(), random()], i * 4);
    extra.forEach(([name, from]) => out[name].set([from.getX(first), from.getY(first), from.getZ(first)], i * 3));
  }
  for (const [name, data] of Object.entries(out)) g.setAttribute(name, new THREE.BufferAttribute(data, name === 'seed' ? 4 : 3));
  return g;
}

// Prepares a finished model. Stones stay stone. Returns the parts that ink cannot draw (glass, fire, sparks, rings)
// and how high it reaches: as it stands, taken apart, and running; `wide` is the ground its loose parts take up.
export function inkable(group, ink, total, random){
  group.updateMatrixWorld(true);
  const solid = [], other = [], done = new Set(), size = new THREE.Vector3(), scale = new THREE.Vector3(), own = new THREE.Box3(), top = {still: 0, apart: 0, run: 0}; let leap = 0;
  group.traverse(o => {
    const {wide} = o.userData; if (wide) { top.wide = own.clone().copy(wide).applyMatrix4(o.matrixWorld); top.apart = top.wide.max.y; leap = (o.userData.leap ?? 0) * o.getWorldScale(scale).y; }
    if (o.isPoints) { other.push(o); return; }
    if (!o.isMesh || !o.layers.isEnabled(0)) return;
    if (!o.material.isMeshStandardMaterial || o.isInstancedMesh || o.geometry.isInstancedBufferGeometry || o.material.transparent) { other.push(o); return; }
    if (Object.hasOwn(o.material, 'customProgramCacheKey') && o.material.customProgramCacheKey() === 'stone') return;
    o.geometry.computeBoundingBox(); o.geometry.boundingBox.getSize(size).multiply(o.getWorldScale(scale));
    // Big parts get more ink, small ones enough to be read.
    solid.push([o, Math.sqrt(size.x * size.y + size.y * size.z + size.z * size.x) + .02]);
    top.still = Math.max(top.still, own.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).max.y);
  });
  top.run = top.still + leap;
  const all = solid.reduce((n, [, w]) => n + w, 0);
  const points = solid.map(([mesh, weight]) => { const p = new THREE.Points(scatter(mesh, Math.ceil(total * weight / all), random), inkFor(mesh.material, ink)); p.frustumCulled = false; return [mesh, p]; });
  points.forEach(([mesh, p]) => { mesh.add(p); if (!done.has(mesh.material)) { done.add(mesh.material); erasable(mesh.material, ink); } });
  return {solid: solid.map(([mesh]) => mesh), points: points.map(([, p]) => p), other, top};
}
