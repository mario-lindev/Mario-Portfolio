// The hills: one small grid drawn many times, finer near the eye. Heights come from a texture. Painted with hemp-fibre strokes that run down the slope, ink dots on the ridges, washes that pool at their edges.
import * as THREE from 'three';
import {COMMON, VE} from './glsl.js';
import {uniforms} from './palette.js';
const N = 32, MAX = 900;
export const HILL = /* glsl */`
  // Strokes: fine noise smeared along the fall of the land. s = width of a stroke in units.
  float hemp(vec2 p, vec2 dn, float s){ p /= s; float a = 0.; for (int i = -5; i <= 5; i++) a += quick(p + dn * float(i) * 1.23); return a / 11.; }
  float dots(vec2 p, float s, float want){ vec2 q = p / s, id = floor(q); float r = hash(id + 3.7); vec2 c = vec2(hash(id + 11.), hash(id + 27.)) * .5 + .25; float size = .1 + .3 * hash(id + 5.) * hash(id + 8.); return step(1. - want, r) * (1. - smoothstep(size - .1, size, length((fract(q) - c) * vec2(1., 1.25)))); }
  vec3 hill(vec3 at, vec3 n, float valley, float ridge){
    float slope = length(n.xz) / max(n.y, .12); vec2 dn = length(n.xz) > 1e-4 ? normalize(n.xz) : vec2(1, 0); float d = distance(at, cameraPosition), px = d * uView.w * uView.z;
    // steep faces are read from the side, so that strokes do not smear there
    vec2 p = at.xz + dn * at.y * smoothstep(.8, 2., slope) * .8; float lv = log2(max(px * 1.9, .0035)), l0 = floor(lv), t = lv - l0, s = exp2(l0);
    float grain = cloud(at.xz * .9), fine = cloud(at.xz * 4.3 + 7.); float str = mix(hemp(p, dn, s), hemp(p + 31.7, dn, s * 2.), t), broad = hemp(p * 1.3 + 9., dn, max(s * 5., .05)), steep = smoothstep(.03, .14, slope); str = mix(.5, str, steep); broad = mix(.5, broad, steep); /* level ground has no fall to follow: no strokes there */ float wild = smoothstep(.1, .4, slope + (grain - .5) * .5 + (str - .5) * .55);
    float lit = dot(n, uSunDir), up = clamp(at.y / ${(2.7 * VE).toFixed(3)} + (grain - .5) * .7 - .3 * clamp(lit, 0., 1.) * (1. - .5 * uFlip), 0., 1.); // warm where the sun falls, blue in the shade and on the heights
    vec3 pig = mix(uLow, uMid, smoothstep(.06, .42, up + (broad - .5) * .5)); pig = mix(pig, uHigh, smoothstep(.56, 1., up + (broad - .5) * .7 + (cloud(at.xz * .35 + 5.) - .5) * .7));
    float wash = uWash * (.1 + .9 * wild) * (.5 + .75 * fine), rim = smoothstep(.04, .2, wild) * (1. - smoothstep(.2, .5, wild));
    vec3 col = mix(uPaper, pig, clamp(wash + rim * .12 * uWash, 0., 1.));
    float dark = smoothstep(.6, -.08, lit + (str - .5) * .85 + (broad - .5) * .5); col = mix(col, uShade, clamp(dark * uShadeAmt * (.25 + .6 * wild) * (.7 + .6 * broad) + smoothstep(.35, .9, valley) * wild * .3 * uShadeAmt, 0., .8));
    float press = .45 + .9 * cloud(at.xz * 1.7 + 3.), ink = smoothstep(.52, .62, str) * wild * (.34 + .55 * dark + .35 * smoothstep(.2, .8, valley)) * press;
    ink = max(ink, smoothstep(.56, .66, broad) * wild * .26 * press); ink = max(ink, smoothstep(.5, .72, valley + (str - .5) * 1.5) * (1. - .6 * uFlip) * (.12 + .5 * wild) * press * smoothstep(.05, .2, slope)); ink = max(ink, smoothstep(.62, .8, ridge + (str - .5) * 1.8) * (.34 - .16 * uFlip) * wild * press);
    float want = .035 + wild * (.06 + .4 * smoothstep(.25, .7, ridge) + .3 * smoothstep(.5, .9, valley)) * smoothstep(.35, .65, grain); ink = max(ink, mix(dots(at.xz, s * 6., want), dots(at.xz + 5.3, s * 12., want), t) * .62);
    return mix(col, uInk, clamp(ink * uLine * mix(1., .22 + .45 * (1. - dark), uFlip), 0., .92));
  }`;
export function terrain(meta){
  const g = new THREE.InstancedBufferGeometry(), p = new Float32Array((N + 1) ** 2 * 3), ix = [];
  for (let j = 0, k = 0; j <= N; j++) for (let i = 0; i <= N; i++) { p[k++] = i / N; p[k++] = 0; p[k++] = j / N; }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i, b = a + 1, c = a + N + 1, d = c + 1; (i + j) % 2 ? ix.push(a, c, b, b, c, d) : ix.push(a, c, d, a, d, b); }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix);
  const cell = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('cell', cell); g.instanceCount = 0;
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const material = new THREE.ShaderMaterial({uniforms: {...uniforms, uEye: {value: new THREE.Vector3()}}, vertexShader: COMMON + /* glsl */`
    attribute vec4 cell; uniform vec3 uEye; varying vec3 vAt;
    // The sea bed is pushed far down, and land stops at the edge of the map: no loose slivers.
    float land(vec2 xz){ float h = ground(xz); vec2 u = mapUv(xz); if (u.x < .002 || u.y < .002 || u.x > .998 || u.y > .998) h = -.3; 
      vec4 q = vec4(ground(xz + vec2(.11, 0)), ground(xz - vec2(.11, 0)), ground(xz + vec2(0, .11)), ground(xz - vec2(0, .11))); if (min(min(q.x, q.y), min(q.z, q.w)) < 0. && h > -.29) h = (dot(max(q, vec4(-.03)), vec4(.2)) + max(h, -.03) * .2); // a soft shore
      return (h < .002 ? (cell.z > 9. ? -.3 : -.03) : h) * ${VE}; }
    void main(){
      vec2 q = position.xz; vec2 xz = cell.xy + q * cell.z;
      float d = distance(vec3(xz.x, max(0., ground(xz)) * ${VE}, xz.y), uEye) / (cell.z * cell.w);
      float k = clamp((d - .72) / .24, 0., 1.);
      q -= fract(q * ${N / 2}.) * 2. / ${N}. * k; xz = cell.xy + q * cell.z;
      vAt = vec3(xz.x, land(xz), xz.y); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.);
    }`, fragmentShader: COMMON + HILL + /* glsl */`
    varying vec3 vAt;
    void main(){
      if (vAt.y < .006 + .012 * quick(vAt.xz * 4.)) discard; vec2 w = (vec2(quick(vAt.xz * 7.), quick(vAt.zx * 7. + 40.)) - .5) * .12;
      float e = .17; vec2 gr = vec2(ground(vAt.xz + vec2(e, 0)) - ground(vAt.xz - vec2(e, 0)), ground(vAt.xz + vec2(0, e)) - ground(vAt.xz - vec2(0, e))) / (2. * e) * ${VE};
      vec4 lines = texture2D(uLines, mapUv(vAt.xz + w)); gl_FragColor = vec4(hill(vAt, normalize(vec3(-gr.x, 1., -gr.y)), lines.r, lines.g), .5);
    }`});
  const mesh = new THREE.Mesh(g, material); mesh.frustumCulled = false;
  const west = meta.west / 100, south = -meta.south / 100, size = Math.max(meta.east - meta.west, meta.north - meta.south) / 100, frustum = new THREE.Frustum(), m = new THREE.Matrix4(), box = new THREE.Box3(), RANGE = 2.6; let n = 0, eye;
  const walk = (x, z, s, level) => {
    box.min.set(x, -.1, z); box.max.set(x + s, 4.2 * VE, z + s); if (!frustum.intersectsBox(box)) return;
    if (level < 6 && box.distanceToPoint(eye) < s * RANGE * .5) { const k = s / 2; walk(x, z, k, level + 1); walk(x + k, z, k, level + 1); walk(x, z + k, k, level + 1); walk(x + k, z + k, k, level + 1); return; }
    if (n < MAX) { const a = cell.array; a[n * 4] = x; a[n * 4 + 1] = z; a[n * 4 + 2] = s; a[n * 4 + 3] = RANGE; n++; }
  };
  mesh.update = camera => { eye = camera.position; material.uniforms.uEye.value.copy(eye); frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); n = 0; walk(west, south - size, size, 0); g.instanceCount = n; cell.needsUpdate = true; return n; };
  return mesh;
}
// The same brush for modelled rocks (metres, inside E.metre).
export const rockMaterial = () => new THREE.ShaderMaterial({uniforms, vertexShader: `varying vec3 vAt, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; vN = normalize(mat3(modelMatrix) * normal / vec3(1e-4, ${(1e-4 * VE * VE).toExponential(4)}, 1e-4)); gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: COMMON + HILL + `varying vec3 vAt, vN; void main(){ float v = cloud(vAt.xz * 5.) ; gl_FragColor = vec4(hill(vAt, normalize(vN), .62 * smoothstep(.55, .75, v), .55 * smoothstep(.42, .25, v)), .5); }`});
