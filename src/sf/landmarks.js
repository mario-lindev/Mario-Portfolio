// The buildings and bridges everybody knows. Shapes come from public/sf/landmarks.glb (made in Blender); the long cables, ropes and roadway are laid out here.
import {ll, ground, loadGround} from './geo.js';

const HS = 640.1, SIDE = 342.9, END = HS + SIDE, HALF = 13.7, TOP = 227.4, SAG = 84, SEG = 15.24;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), ease = v => { v = clamp(v); return v * v * (3 - 2 * v); }, out = v => 1 - (1 - clamp(v)) ** 3;

// Height of the road above the water, s metres along the bridge from the middle (north is positive).
export function deckY(s){ const a = Math.abs(s); if (a <= HS) return 78.5 - 3.5 * (a / HS) ** 2; if (a <= END) return 75 - .011 * (a - HS); const u = a - END; return 71.23 - .011 * u + (s < 0 ? -.000036 : .000054) * u * u; }
export function cableY(s){ const a = Math.abs(s); if (a <= HS) return SAG + (TOP - SAG) * (a / HS) ** 2; if (a <= END) { const t = (a - HS) / SIDE; return TOP + (deckY(END) + 5 - TOP) * t - 40 * t * (1 - t); } return deckY(END) + 5 - (a - END) * .24; }

export async function create(ctx){
  const {THREE, renderer, reduced, ink} = ctx, INK = (x, y, z) => [x * .01, y * .01 * ink.VE, z * .01], group = new THREE.Group(); group.name = 'landmarks';
  await loadGround();
  const file = await ctx.gltf('/sf/landmarks.glb'), shapes = {};
  (file.scene ?? file).traverse(o => { if (o.isMesh) shapes[o.name] = o.geometry; });
  const U = {time: {value: 0}, high: {value: 900}, deck: {value: 1e4}, cable: {value: 2}, rope: {value: 2}};
  const m4 = new THREE.Matrix4(), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), eu = new THREE.Euler();

  // ---------- materials
  const grain = (() => { // one small tiling noise picture: r broad patches, g fine grain, b long streaks
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n); let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const layer = (fx, fy) => { const a = Float32Array.from({length: fx * fy}, rnd); return (x, y) => { const u = x / n * fx, v = y / n * fy, i = u | 0, j = v | 0, f = u - i, h = v - j, k = f * f * (3 - 2 * f), l = h * h * (3 - 2 * h), at = (p, q) => a[(q % fy) * fx + p % fx]; return (at(i, j) * (1 - k) + at(i + 1, j) * k) * (1 - l) + (at(i, j + 1) * (1 - k) + at(i + 1, j + 1) * k) * l; }; };
    const A = [layer(5, 5), layer(13, 13), layer(31, 31)], B = [layer(64, 64), layer(128, 128)], C = [layer(48, 4), layer(110, 7)];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4; d.data[i] = 255 * (A[0](x, y) * .5 + A[1](x, y) * .32 + A[2](x, y) * .18); d.data[i + 1] = 255 * (B[0](x, y) * .6 + B[1](x, y) * .4); d.data[i + 2] = 255 * (C[0](x, y) * .6 + C[1](x, y) * .4); d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; return t; })();
  const LOCAL = {
    head: `varying vec3 vLP; varying vec3 vLN;\n`,
    body: `vLP = position; vLN = normal;\n#ifdef USE_INSTANCING\n vLP = (instanceMatrix * vec4(position, 1.)).xyz; vLN = mat3(instanceMatrix) * normal;\n#endif\n`,
    frag: `varying vec3 vLP; varying vec3 vLN; uniform sampler2D uGrain; uniform float uDeck, uLamps;
      vec3 grainAt(vec3 p, float k){ vec3 n = abs(vLN); vec2 q = n.y > .6 ? p.xz : (n.x > n.z ? p.zy : p.xy); return texture2D(uGrain, q * k).rgb; }
      float lineAt(float x, float every, float half_){ float f = fwidth(x), d = abs(fract(x / every + .5) - .5) * every, w = max(half_, f * .7); return (1. - smoothstep(w - f * .6, w + f * .6, d)) * min(1., half_ / w); }
      float bar(float x, float a, float b){ float f = max(fwidth(x), 1e-4); return clamp((x - a) / f + .5, 0., 1.) - clamp((x - b) / f + .5, 0., 1.); }\n`,
  };
  const CLIP = `if (vViewPosition.z > 3.1) discard; if (abs(abs(vLP.z) - ${HS}) > uDeck) discard;\n`;
  function dress(mat, {color = '', rough = '', normal = '', clip = false, key}){
    mat.onBeforeCompile = s => { s.uniforms.uGrain = {value: grain}; s.uniforms.uDeck = U.deck; s.uniforms.uLamps = ink.uniforms.uLamps;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LOCAL.head).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + LOCAL.body);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LOCAL.frag).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n' + (clip ? CLIP : '')).replace('#include <color_fragment>', '#include <color_fragment>\n' + color).replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal); };
    mat.customProgramCacheKey = () => 'lm-' + key; return mat;
  }
  const depthClip = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking});
  depthClip.onBeforeCompile = s => { s.uniforms.uDeck = U.deck; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = position.z;\n#ifdef USE_INSTANCING\nvS = (instanceMatrix * vec4(position, 1.)).z;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vS; uniform float uDeck;').replace('#include <clipping_planes_fragment>', `if (abs(abs(vS) - ${HS}) > uDeck) discard;`); };
  depthClip.customProgramCacheKey = () => 'lm-depth';

  const ORANGE = new THREE.Color(0xc84420);
  const STEEL = `if (vColor.a < .5) { diffuseColor.rgb = vColor.rgb * (.8 + .4 * grainAt(vLP, .12).r); } else { vec3 g1 = grainAt(vLP, .021), g2 = grainAt(vLP, .23); float up = step(.6, abs(vLN.y));
    float streak = mix(texture2D(uGrain, vec2((abs(vLN.x) > abs(vLN.z) ? vLP.z : vLP.x) * .06, vLP.y * .012)).b, .5, up);
    float near = 1. - smoothstep(1.2, 3., vViewPosition.z);
    float seam = near * (1. - up) * max(lineAt(vLP.y, 3.4, .03), .7 * lineAt((abs(vLN.x) > abs(vLN.z) ? vLP.z : vLP.x) + .4, 1.12, .02));
    diffuseColor.rgb *= .86 + .22 * g1.r + .10 * (g2.g - .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .55, .55), smoothstep(.56, .86, streak) * .55);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.4))) * vec3(1.25, .95, .85), .10 + .10 * smoothstep(.45, .75, g1.r));
    diffuseColor.rgb *= 1. - .30 * seam; }`;
  const steel = clip => dress(new THREE.MeshStandardMaterial({color: ORANGE, vertexColors: true, roughness: .52, metalness: .08, envMapIntensity: .9}), {color: STEEL, rough: `roughnessFactor = clamp(roughnessFactor + .3 * (grainAt(vLP, .05).r - .5), .3, .9);`, clip, key: 'steel' + clip});
  const STONE = `{ vec3 g1 = grainAt(vLP, .03), g2 = grainAt(vLP, .3); float s = abs(vLN.y) > .35 ? .5 : texture2D(uGrain, vec2((vLP.x + vLP.z) * .05, vLP.y * .011)).b; diffuseColor.rgb *= (.80 + .30 * g1.r + .16 * (g2.g - .5)) * (1. - .28 * smoothstep(.55, .85, s)); diffuseColor.r = min(diffuseColor.r, max(diffuseColor.g, diffuseColor.b) * 1.3); }`; // only the bridge may be red
  const stone = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .88}), {color: STONE + `diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .055, .045), .7 * (1. - smoothstep(.6, 2.6, vLP.y + grainAt(vLP, .11).r * 1.6)) * step(vLP.y, 6.));`, key: 'stone'});
  // Rock and turf: broken up close by, with a bumpy surface.
  const rock = ink.rock; dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .95}), {key: 'rock', color: `float rockTop = smoothstep(.72, .92, vLN.y); { vec3 a = grainAt(vLP, .045), b = grainAt(vLP + 3., .19); float strata = texture2D(uGrain, vec2(vLP.y * .11 + a.r * .25 + dot(vLP.xz, vec2(.012, .02)), (vLP.x - vLP.z) * .006)).b; diffuseColor.rgb *= .62 + .42 * a.r + .42 * (b.r - .3) + .25 * (b.g - .5); diffuseColor.rgb *= mix(.55 + .85 * strata, 1., rockTop); }`,
    normal: `{ vec3 q = vLP; float h = (grainAt(q, .04).r * 6.5 + grainAt(q, .11).r * 2.4 + grainAt(q, .31).r * .8 + texture2D(uGrain, vec2(q.y * .11 + dot(q.xz, vec2(.012, .02)), (q.x - q.z) * .006)).b * 1.4) * mix(1., .22, rockTop) * (1. - smoothstep(500., 1600., vViewPosition.z));
      vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); normal = normalize(abs(det) * normal - gr * .8); }`});
  // Walls with windows: the alpha of the corner colours says which kind (1 plain, .8 single windows, .6 bands, .4 glass tower, .2 pale glass, 0 mirror).
  const FACADE = `float glassy = 0., lit_ = 0.; { ${STONE.slice(1, -1)} float kind = floor(vColor.a * 5. + .5); vec3 n = vLN; if (kind < 4.5 && abs(n.y) < .55) { vec2 t = normalize(vec2(-n.z, n.x)); float u = dot(vLP.xz, t), y = vLP.y; vec2 cell = kind > 3.5 ? vec2(3.1, 3.7) : kind > 2.5 ? vec2(1.75, 3.95) : kind > 1.5 ? vec2(1.52, 4.4) : vec2(1.6, 4.0);
      vec2 part = kind > 3.5 ? vec2(.24, .26) : kind > 2.5 ? vec2(.09, .27) : kind > 1.5 ? vec2(.07, .10) : vec2(.05, .07); vec2 q = vec2(u, y) / cell, f = fract(q), w = clamp(fwidth(q), vec2(1e-4), vec2(1.)), id = floor(q);
      vec2 e = clamp((f - part) / w + .5, 0., 1.) * clamp((1. - part - f) / w + .5, 0., 1.); e = mix(e, 1. - 2. * part, smoothstep(.35, .9, w)); glassy = e.x * e.y;
      float r = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5), calm = 1. - smoothstep(.3, .8, max(w.x, w.y)); r = mix(.45, r, calm);
      vec3 pane = kind > 2.5 ? mix(vec3(.030, .042, .052), vec3(.16, .16, .14), step(.82, r) * .8) : kind > 1.5 ? vec3(.10, .145, .165) * (.75 + .5 * r) : vec3(.14, .19, .20) * (.8 + .4 * r);
      diffuseColor.rgb = mix(diffuseColor.rgb, pane * mix(1., vColor.r * 2.2, .5), glassy); vec2 pw = max(fwidth(vec2(u, y)), vec2(1e-4)), c2 = cell * exp2(max(vec2(0.), ceil(log2(pw * 3.2 / cell)))), f2 = fract(vec2(u, y) / c2), i2 = floor(vec2(u, y) / c2); lit_ = step(.5, fract(sin(dot(i2, vec2(12.99, 78.23))) * 43758.5)) * step(.2, f2.x) * step(f2.x, .8) * step(.22, f2.y) * step(f2.y, .78) * uLamps; } }`;
  const facade = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .8}), {color: FACADE, rough: `roughnessFactor = mix(roughnessFactor, .09 + .05 * grainAt(vLP, .02).r, glassy); `, key: 'facade'});
  facade.onBeforeCompile = (o => s => { o(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .55, glassy);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(4.) * lit_;'); })(facade.onBeforeCompile);
  const road = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .93}), {clip: false, key: 'road', color: `{ float x = vLP.x, s = vLP.z; vec3 g = grainAt(vLP, .12); diffuseColor.rgb *= .8 + .45 * g.r + .12 * (g.g - .5); diffuseColor.rgb *= 1. - .16 * (lineAt(x + 1.6 - .9, 3.2, .4) + lineAt(x + 1.6 + .9, 3.2, .4));
      float dash = bar(fract(s / 12.2) * 12.2, 0., 3.7), l = (lineAt(abs(x) - 3.2, 100., .075) + lineAt(abs(x) - 6.35, 100., .075)) * dash + lineAt(abs(x) - 9.35, 100., .08); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .61, .57), clamp(l, 0., 1.) * .85);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .42, .05), clamp(lineAt(abs(x) - .5, 100., .07), 0., 1.) * .8); }`});
  const plain = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .75}), {color: STONE, key: 'plain'});
  const mesh = (name, mat, parent = group, shadow = true) => { const g = shapes[name]; if (!g) return null; const o = new THREE.Mesh(g, mat); o.name = name; o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o; };

  // ---------- the Golden Gate Bridge. Inside `gate` x is east and -z is north along the bridge.
  const gate = new THREE.Group(); gate.name = 'golden-gate'; gate.position.set(-19, 0, 8); gate.rotation.y = Math.atan2(138, 1277.5); group.add(gate);
  const orange = steel(false), orangeClip = steel(true), towers = [], piers = [];
  for (const k of [-1, 1]) { const t = mesh('gg_tower', orange, gate); t.name = k < 0 ? 'tower-south' : 'tower-north'; t.position.z = -k * HS; towers.push(t); const p = mesh(k < 0 ? 'gg_pier_s' : 'gg_pier_n', stone, gate); p.position.z = -k * HS; piers.push(p); }
  const pylons = mesh('gg_pylons', stone, gate), arch = mesh('gg_arch', orange, gate), fort = mesh('gg_fort', plain, gate);
  const instances = (name, mat, list, parent = gate, shadow = true) => { const o = new THREE.InstancedMesh(shapes[name], mat, list.length); o.name = name; list.forEach((p, i) => { eu.set(p[4] ?? 0, p[3] ?? 0, 0); o.setMatrixAt(i, m4.compose(v3.set(p[0], p[1], p[2]), q4.setFromEuler(eu), s3.setScalar(p[5] ?? 1))); }); s3.setScalar(1); o.castShadow = shadow; o.receiveShadow = true; o.computeBoundingSphere(); parent.add(o); return o; };
  const spans = [], lamps = []; for (let i = -92; i <= 92; i++) { const s = i * SEG; spans.push([0, deckY(s), -s, 0, Math.atan((deckY(s + 5) - deckY(s - 5)) / 10), 1.0005]); if (i % 3 === 0) for (const k of [-1, 1]) lamps.push([k * 10.15, deckY(s) + .2, -s - 3, k < 0 ? Math.PI : 0]); }
  const deck = new THREE.Group(); deck.name = 'deck'; gate.add(deck);
  const truss = instances('gg_module', orangeClip, spans, deck), way = instances('gg_road', road, spans, deck, false), posts = instances('gg_lamp', orangeClip, lamps, deck); truss.customDepthMaterial = posts.customDepthMaterial = depthClip;
  { const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(28, 1.9, SEG + .1), new THREE.MeshStandardMaterial({color: ORANGE}), spans.length); slab.name = 'slab'; spans.forEach((p, i) => { eu.set(p[4], 0, 0); slab.setMatrixAt(i, m4.compose(v3.set(p[0], p[1] - 1.15, p[2]), q4.setFromEuler(eu), s3)); }); slab.frustumCulled = false; deck.add(slab); }
  if (0) { // the railing: upright bars drawn in the material so that they never flicker
    const p = [], ix = []; for (const x of [-13.35, 13.35, -9.75, 9.75]) { const low = Math.abs(x) < 10 ? .15 : .25, high = Math.abs(x) < 10 ? .95 : 1.2; for (let i = -92; i <= 92; i++) { const s = i * SEG, k = p.length / 3; p.push(x, deckY(s) + low, -s, x, deckY(s) + high, -s); if (i < 92) ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const rail = new THREE.Mesh(g, dress(new THREE.MeshStandardMaterial({color: ORANGE, roughness: .6, side: THREE.DoubleSide, transparent: true, depthWrite: false}), {clip: true, key: 'rail', color: `{ float a = lineAt(vLP.z, .3, .055); diffuseColor.rgb *= .8; diffuseColor.a = clamp(a + .04, 0., .95); }`})); rail.name = 'railing'; rail.renderOrder = 1; deck.add(rail);
  }
  // Round things that never get thinner than about one pixel.
  const THICK = `float dpx = -(modelViewMatrix * vec4(axis_, 1.)).z * 2. / (projectionMatrix[1][1] * uHigh), rr = max(aR, dpx * uMin); vFade = clamp(aR / rr, 0., 1.);`;
  function cableMaterial(color, clip, min = .62, fade = false, key = ''){
    const m = new THREE.MeshStandardMaterial({color, roughness: .5, metalness: .1, transparent: fade});
    m.onBeforeCompile = s => { Object.assign(s.uniforms, {uHigh: U.high, uCable: U.cable, uMin: {value: min}});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aR; uniform float uHigh, uMin; varying float vFade; varying vec3 vLP;').replace('#include <begin_vertex>', `vec3 axis_ = position - normal * aR; ${THICK} vec3 transformed = axis_ + normal * rr; vLP = axis_;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uCable; varying float vFade; varying vec3 vLP;').replace('#include <clipping_planes_fragment>', clip ? `{ float s = -vLP.z, a = abs(s); float p = a <= ${HS} ? (vLP.x > 0. ? s + ${HS} : ${HS} - s) / ${2 * HS} : (a - ${HS}) / ${SIDE}; if (p > uCable) discard; }` : '').replace('#include <color_fragment>', fade ? 'diffuseColor.a *= mix(.35, 1., vFade);' : ''); };
    m.customProgramCacheKey = () => 'lm-cable' + clip + fade + key; return m;
  }
  // A tube along points [x, y, z, radius].
  function tubes(lines, sides){
    const p = [], n = [], r = [], ix = [], a = new THREE.Vector3(), b = new THREE.Vector3(), u = new THREE.Vector3(), w = new THREE.Vector3();
    for (const pts of lines) { const base = p.length / 3; pts.forEach((c, i) => { const A = pts[Math.max(0, i - 1)], B = pts[Math.min(pts.length - 1, i + 1)]; a.set(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(); u.crossVectors(a, b.set(0, 1, 0)).normalize(); w.crossVectors(u, a);
        for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2, x = Math.cos(t), y = Math.sin(t); b.set(u.x * x + w.x * y, u.y * x + w.y * y, u.z * x + w.z * y); n.push(b.x, b.y, b.z); p.push(c[0] + b.x * c[3], c[1] + b.y * c[3], c[2] + b.z * c[3]); r.push(c[3]); }
        if (i) for (let k = 0; k < sides; k++) { const e = base + (i - 1) * sides, k2 = (k + 1) % sides; ix.push(e + k, e + sides + k, e + k2, e + k2, e + sides + k, e + sides + k2); } }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 1)); g.setIndex(ix); return g;
  }
  const stations = []; for (let i = -64; i <= 64; i++) { const s = i * SEG; if (Math.abs(s) < END - 14 && cableY(s) - deckY(s) > 2.2 && Math.abs(Math.abs(s) - HS) > 8) stations.push(s); }
  const lines = [], hand = [];
  for (const x of [-HALF, HALF]) { const at = []; for (let s = -END - 180; s <= END + 180; s += 7.62) at.push([s, .47]); for (const s of stations) at.push([s - .75, .47], [s - .74, .62], [s + .74, .62], [s + .75, .47]); for (const s of [-HS, HS, -END, END]) at.push([s, .47]); at.sort((a, b) => a[0] - b[0]); lines.push(at.map(([s, r]) => [x, cableY(s), -s, r])); for (const d of [-.55, .55]) { const h = []; for (let s = -END; s <= END; s += 15.24) h.push([x + d, cableY(s) + 1.35, -s, .035]); hand.push(h); } }
  gate.updateMatrixWorld(true); const out3 = (x, y, z) => { v3.set(x, y, z).applyMatrix4(gate.matrixWorld); return INK(v3.x, v3.y, v3.z); };
  const cableList = [], trussList = [], order = (x, s) => { const a = Math.abs(s); return a <= HS ? (x > 0 ? s + HS : HS - s) / (2 * HS) : (a - HS) / SIDE; };
  for (const x of [-HALF, HALF]) { for (let s = -END - 60; s < END + 60; s += SEG / 2) cableList.push({a: out3(x, cableY(s), -s), b: out3(x, cableY(s + SEG / 2), -s - SEG / 2), w: .0125, order: order(x, s + SEG / 4)});
    for (let i = -92; i < 92; i++) { const s = i * SEG, m = s + SEG / 2, e = s + SEG, o = Math.abs(Math.abs(s) - HS) / 800, L = (s0, y0, s1, y1, w) => trussList.push({a: out3(x, y0, -s0), b: out3(x, y1, -s1), w: w * .01, order: o, gap: .076}); const t = s => deckY(s) - 1.6, b = s => deckY(s) - 8.2; L(s, b(s), e, b(e), 1.15); L(s, t(s), m, b(m), .6); L(m, b(m), e, t(e), .6); L(s, t(s), s, b(s), .45); L(s, deckY(s) + 1.2, e, deckY(e) + 1.2, .3); } }
  const cables = ink.strands(cableList, {show: U.cable, give: .012, min: 1.5, fade: 2}), web = ink.strands(trussList, {show: {get value(){ return U.deck.value / 800; }}, give: .06, near: 2.2, min: .9}); cables.name = 'cables'; web.name = 'truss-lines'; ink.after.add(web, cables);

  // Ropes: one instance each; two pairs of strands, able to swing like a string.
  function ropeSet(list, parent, {color, r = .05, gap = .3, steps = 14, lively = false}){
    const p = [], n = [], ix = [], sides = 5; for (const o of gap ? [-gap, gap] : [0]) { const base = p.length / 3; for (let j = 0; j <= steps; j++) for (let k = 0; k < sides; k++) { const t = k / sides * Math.PI * 2; p.push(0, j / steps, o); n.push(Math.cos(t), 0, Math.sin(t)); if (j) { const e = base + (j - 1) * sides, k2 = (k + 1) % sides; ix.push(e + k, e + sides + k, e + k2, e + k2, e + sides + k, e + sides + k2); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setIndex(ix);
    const pl = new THREE.InstancedBufferAttribute(new Float32Array(list.length * 3), 3); pl.setUsage(THREE.DynamicDrawUsage); list.forEach((q, i) => pl.setXYZ(i, -99, 0, q.order ?? 0)); g.setAttribute('aPluck', pl);
    const m = new THREE.MeshStandardMaterial({color, roughness: .55, transparent: true});
    m.onBeforeCompile = s => { Object.assign(s.uniforms, {uHigh: U.high, uTime: U.time, uRope: lively ? U.rope : {value: 9}});
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aPluck; uniform float uHigh, uTime, uRope; varying float vFade; varying float vGlow;`).replace('#include <begin_vertex>', `
        float len = length(instanceMatrix[1].xyz), grow = clamp((uRope * 1.12 - aPluck.z) / .12, 0., 1.), h = 1. - (1. - position.y) * grow; vec3 transformed = vec3(position.x, h, position.z);
        vec4 far_ = modelViewMatrix * instanceMatrix * vec4(transformed, 1.); float dpx = -far_.z * 2. / (projectionMatrix[1][1] * uHigh), rr = max(${r.toFixed(3)}, dpx * .5);
        float age = uTime - aPluck.x, amp = aPluck.y * exp(-age * 1.15) * smoothstep(0., .04, age) * step(age, 7.), f = clamp(260. / len, 5., 26.);
        float bend = sin(3.14159 * h) * cos(age * f) + .35 * sin(6.28318 * h) * cos(age * f * 2.) + .16 * sin(9.42478 * h) * cos(age * f * 3.);
        float wide = amp * min(1.5, len * .03) * bend * (1. + dpx * 3.); transformed.z += wide; transformed.x += wide * .35; rr *= 1. + min(1., amp) * .8;
        transformed += normal * rr; vFade = grow <= 0. ? 0. : clamp(${r.toFixed(3)} * ${gap ? '2.4' : '1.6'} / rr, .34, 1.); vGlow = min(1., amp);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFade; varying float vGlow;').replace('#include <color_fragment>', 'if (vFade <= 0.) discard; diffuseColor.a = min(1., vFade + vGlow); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .72, .42), vGlow * .6);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(1., .5, .2) * vGlow * .5;'); };
    m.customProgramCacheKey = () => 'lm-rope' + r + gap + lively;
    const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((q, i) => { m4.makeScale(1, q.yTop - q.yBottom, 1); m4.setPosition(q.lx, q.yBottom, q.lz); o.setMatrixAt(i, m4); }); o.frustumCulled = false; o.renderOrder = 3; parent.add(o); return o;
  }
  gate.updateMatrixWorld(true);
  const ropes = []; for (const x of [-HALF, HALF]) for (const s of stations) { const w = v3.set(x, 0, -s).applyMatrix4(gate.matrixWorld), a = Math.abs(Math.abs(s) - HS) / HS; ropes.push({index: ropes.length, x: w.x, z: w.z, yTop: cableY(s) - .4, yBottom: deckY(s) - .6, length: cableY(s) - deckY(s) + .2, s, side: x < 0 ? 'west' : 'east', lx: x, lz: -s, order: a * .94 + (x > 0 ? .04 : 0)}); }
  const ropeMesh = ink.strands(ropes.map(q => ({a: INK(q.x, q.yTop, q.z), b: INK(q.x, q.yBottom, q.z), w: .0022, order: q.order, gap: .1524})), {show: U.rope, steps: 14, give: .012, min: .95, fade: 1.35}); ropeMesh.name = 'ropes'; ink.after.add(ropeMesh);
  function pluck(index, strength = 1){ if (!ropes[index]) return; ropeMesh.swing(index, clamp(strength, 0, 2), ink.uniforms.uTime.value); }

  // Traffic on the deck.
  const paint = [0xd8d8d4, 0x25282c, 0x8d9296, 0x7a1f1a, 0x24405e, 0xc9c2b2, 0x3d4a41, 0xe9e7e1], cars = new THREE.InstancedMesh(shapes.car, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .35, metalness: .25}), 72), traffic = [];
  for (let i = 0; i < 72; i++) { const lane = i % 6, north = lane >= 3; traffic.push({x: (north ? 1 : -1) * (1.75 + (lane % 3) * 3.12), s: -1380 + (i / 72 * 2760 * 5.37) % 2760, v: (north ? 1 : -1) * (18 + (i * 7.3) % 5 - lane % 3)}); cars.setColorAt(i, new THREE.Color(paint[(i * 5) % 8])); }
  cars.name = 'cars'; cars.frustumCulled = false; cars.castShadow = true; gate.add(cars);
  function drive(dt){ for (let i = 0; i < 72; i++) { const c = traffic[i]; c.s += c.v * dt; if (c.s > 1380) c.s -= 2760; else if (c.s < -1380) c.s += 2760; const pitch = (deckY(c.s + 2) - deckY(c.s - 2)) / 4; eu.set(c.v > 0 ? pitch : -pitch, c.v > 0 ? 0 : Math.PI, 0); cars.setMatrixAt(i, m4.compose(v3.set(c.x, deckY(c.s), -c.s), q4.setFromEuler(eu), s3)); } cars.instanceMatrix.needsUpdate = true; }
  drive(0);

  // The opening: 0 nothing, 1 the finished bridge.
  let built = 1, carsOn = true; const seen = new THREE.Vector3();
  function setBuild(v){
    built = v = clamp(v); gate.visible = v > 0;
    [[0, .30], [.05, .36]].forEach(([a, b], i) => { const e = out((v - a) / (b - a)); towers[i].position.y = -238 * (1 - e); towers[i].visible = e > 0; const p = ease((v - a) / .12); piers[i].position.y = -20 * (1 - p); piers[i].visible = p > 0; });
    U.cable.value = v >= 1 ? 2 : ease((v - .30) / .30) * 1.001 - .001; cables.visible = v > .30;
    U.rope.value = v >= 1 ? 2 : clamp((v - .46) / .38); ropeMesh.visible = v > .46;
    const d = clamp((v - .58) / .40); U.deck.value = v >= 1 ? 1e4 : 800 * (d * .35 + .65 * d * d); deck.visible = web.visible = v > .58;
    const a = ease((v - .18) / .4); for (const o of [pylons, arch, fort]) { o.visible = a > 0; o.scale.y = Math.max(.001, a); }
    cars.visible = v >= .99; carsOn = cars.visible;
  }

  const extra = city({ink, INK, ctx, THREE, group, shapes, mesh, instances, tubes, ropeSet, cableMaterial, facade, plain, stone, rock, dress, U, ground, ll});
  // ---------- things to point at: simple hidden boxes, cheap to test
  const hit = (label, x, y, z, w, h, d, onClick, yaw = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial()); o.visible = false; o.position.set(x, y, z); o.rotation.y = yaw; group.add(o); o.updateMatrixWorld(true); ctx.hits?.push({object: o, label, onClick, onEnter(){}, onLeave(){}}); };
  for (const k of [-1, 1]) { v3.set(0, 0, -k * HS).applyMatrix4(gate.matrixWorld); hit('Golden Gate Bridge', v3.x, 115, v3.z, 44, 230, 26, () => ctx.emit?.('go', {view: 'bridge'}), gate.rotation.y); }
  (extra.hits ?? []).forEach(h => hit(...h));

  const size = new THREE.Vector2(); setBuild(1);
  return {
    group, bridge: {group: gate, ropes, pluck, setBuild, deckY, cableY, get built(){ return built; }}, ropes, pluck, setBuild, lighthouse: extra.lighthouse, trees: extra.trees, clear: extra.clear ?? [],
    update(dt, t){ dt = Math.min(.1, Math.max(0, dt)); U.time.value += dt; U.high.value = renderer.getDrawingBufferSize(size).y; seen.setFromMatrixPosition(ctx.camera.matrixWorld).sub(gate.position); cars.visible = carsOn && seen.length() < 1500; if (cars.visible && !reduced) drive(dt); extra.update?.(dt, U.time.value); },
  };
}


// Everything that is not the Golden Gate Bridge.
const ISLAND_TREES = [[5011.6,20.9,-605.7],[5048.8,20.1,-677.6],[5069.3,14.9,-598.6],[4734.7,18.0,-781.1],[4809.1,17.1,-883.3],[4848.1,30.7,-688.2],[4937.3,18.3,-597.7],[4807.7,16.8,-890.7],[5071.7,20.3,-637.1],[4803.6,22.8,-869.4],[5037.9,20.9,-634.7],[5032.6,20.1,-661.5],[4842.7,31.3,-696.5],[4780.8,24.9,-744.8],[4839.8,26.5,-853.6],[5052.7,20.7,-652.9],[4940.8,22.0,-634.6],[4811.0,22.5,-871.4],[4951.3,10.1,-798.5],[4927.1,22.2,-632.5],[4831.9,19.4,-869.4],[5060.7,21.2,-642.1],[4790.4,24.0,-729.1],[4802.9,17.4,-878.4],[4824.2,30.9,-708.6],[4806.6,32.6,-749.9],[4917.5,18.8,-612.0],[5065.7,19.0,-610.5],[4838.3,32.0,-711.6],[4830.4,31.0,-705.2],[4806.2,32.2,-746.6],[4760.4,23.7,-767.6],[4928.0,27.1,-761.7],[4862.8,25.8,-836.1],[4941.8,20.1,-602.9],[5062.5,20.9,-635.5],[5033.1,20.9,-612.9],[5053.1,20.7,-644.9],[5015.4,20.7,-614.7],[4725.0,13.5,-777.0],[4955.1,17.9,-773.2],[4798.8,32.6,-757.3],[4735.3,18.0,-777.2],[4809.7,14.7,-672.9],[4916.1,18.8,-611.7],[4786.2,16.1,-897.9],[5077.9,17.7,-667.0],[5041.4,20.3,-657.6],[4846.4,12.4,-878.1],[4829.9,30.5,-696.1],[4855.2,22.3,-852.4],[4955.5,22.1,-634.1],[4946.8,21.4,-605.1],[5035.9,20.3,-652.8],[4943.3,22.1,-623.2],[5054.2,20.3,-665.2],[4942.0,12.2,-583.9],[5032.8,20.1,-664.9],[4787.2,20.0,-721.1],[5030.1,20.2,-675.6],[4944.0,22.2,-639.9],[4802.5,17.1,-882.9],[5012.7,20.6,-598.3],[4948.3,24.4,-766.8],[5041.7,20.7,-667.1],[4971.5,22.8,-610.4],[4819.2,17.0,-878.0],[4928.7,27.5,-766.1],[4956.0,22.4,-651.5],[5044.0,20.6,-610.7],[5059.0,11.1,-704.5],[4747.2,21.2,-770.6],[4713.1,13.0,-788.5],[4961.4,21.6,-643.6],[4941.7,22.0,-635.9],[5059.1,19.0,-603.3],[4837.4,27.2,-853.5],[4931.9,27.1,-761.4],[4856.6,32.4,-706.0],[4923.0,36.8,-688.5],[5043.1,20.8,-634.6],[5064.7,19.5,-614.6],[4930.3,14.2,-595.0],[4847.1,30.1,-675.6],[4874.5,36.7,-702.9],[4738.2,18.0,-782.8],[4851.6,19.3,-855.5],[4778.5,15.8,-908.4],[4743.1,20.1,-906.4],[5038.5,20.6,-603.1],[4961.2,29.5,-665.5],[5023.3,20.4,-673.5],[4919.9,36.4,-686.3],[4796.6,10.3,-905.4],[4835.5,20.1,-864.7],[5005.7,21.2,-601.7],[4845.1,32.0,-708.1],[5014.3,20.3,-598.1],[5078.7,19.0,-622.7],[4930.6,21.4,-621.3],[4930.7,13.9,-814.2],[4714.3,14.3,-803.8],[4783.2,21.4,-729.1],[4739.9,19.8,-786.3],[4966.8,22.7,-620.5],[4845.6,30.1,-680.8],[4835.7,22.5,-860.5],[4822.5,30.7,-716.2],[4858.6,29.4,-823.6],[5030.5,20.4,-652.6],[4965.9,22.1,-630.2],[4825.5,23.1,-867.1],[5026.3,20.7,-609.8],[4765.3,22.7,-753.5],[4868.2,32.6,-700.2],[4833.7,22.5,-861.9],[5070.4,21.3,-657.0],[5058.0,20.5,-633.2],[4806.2,32.6,-750.7],[5046.1,20.1,-684.8],[5055.0,20.8,-636.1],[4952.0,22.1,-636.2],[4784.4,27.7,-751.4],[4875.5,26.4,-681.9],[4933.5,37.3,-688.0],[4742.9,19.8,-789.1],[4923.7,29.6,-760.2],[5082.4,16.4,-663.8],[4854.3,31.3,-685.1],[4760.3,23.1,-760.5],[4730.0,16.3,-786.5],[5016.2,20.1,-694.2],[4832.5,30.7,-701.3],[4830.5,32.5,-718.5],[4959.6,23.3,-674.2],[4776.8,24.9,-748.1],[4831.4,21.6,-867.1],[5025.5,20.9,-621.4],[4784.8,30.4,-759.0],[4792.2,16.1,-897.0],[4865.8,27.5,-824.5],[4844.8,12.8,-877.1],[4763.8,25.2,-768.2],[4794.1,18.4,-886.7],[4798.9,31.9,-750.7],[5015.1,20.5,-606.1],[4943.8,25.0,-755.6],[4868.7,24.1,-836.8],[4809.4,17.1,-885.1],[4791.5,26.6,-738.7]];
function city({ink, INK, ctx, THREE, group, shapes, mesh, instances, tubes, ropeSet, cableMaterial, facade, plain, stone, rock, dress, U}){
  const hits = [], clear = [], GRID = .158, SOMA = Math.PI / 4, go = data => () => ctx.emit?.('go', data);
  const put = (name, mat, lon, lat, yaw, r, label, h, sink = 0) => { const p = ll(lon, lat), o = mesh(name, mat); if (!o) return null; const y = ground(p.x, p.z) - sink; o.position.set(p.x, y, p.z); o.rotation.y = yaw; if (r) clear.push({name, x: p.x, z: p.z, r}); if (label) hits.push([label, p.x, y + h / 2, p.z, r * 1.3, h, r * 1.3, go({view: 'city'}), yaw]); return o; };
  put('pyramid', facade, -122.4028, 37.7952, GRID, 40, 'Transamerica Pyramid', 260);
  put('salesforce', facade, -122.3969, 37.7898, SOMA, 34, 'Salesforce Tower', 326);
  put('fremont', facade, -122.3954, 37.7897, SOMA, 24, '181 Fremont', 245);
  put('coit', plain, -122.4058, 37.8024, GRID, 24, 'Coit Tower', 67);
  put('ferrybuilding', plain, -122.3937, 37.7955, -141 * Math.PI / 180, 60, 'Ferry Building', 80);
  put('palace', plain, -122.4484, 37.8029, .12, 75, 'Palace of Fine Arts', 50);
  { const c = ll(-122.4484, 37.8029), pond = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({color: 0x24372f, roughness: .06, metalness: .1})); pond.name = 'lagoon'; pond.rotation.x = -Math.PI / 2; pond.scale.set(38, 78, 1); let y = 0; for (let a = 0; a < 6.3; a += .4) y = Math.max(y, ground(c.x + 72 + 38 * Math.cos(a), c.z + 78 * Math.sin(a))); pond.position.set(c.x + 72, y + .12, c.z); pond.receiveShadow = true; group.add(pond); }
  put('ghirardelli', plain, -122.4225, 37.8058, GRID, 40, 'Ghirardelli Square', 42);
  { const o = mesh('sutro', plain), y = ground(2240, 7175); o.position.set(2240, y, 7175); clear.push({name: 'sutro', x: 2240, z: 7175, r: 40}); hits.push(['Sutro Tower', 2240, y + 149, 7175, 60, 298, 60, go({view: 'city'})]); }

  // Alcatraz: the origin of its three meshes is the lighthouse.
  const ax = 4938, az = -710, top = ground(ax, az) + .6; for (const n of ['alcatraz_island', 'alcatraz']) { const o = mesh(n, n === 'alcatraz' ? plain : rock); o.position.set(ax, 0, az); }
  clear.push({name: 'alcatraz', x: 4840, z: -755, r: 330}); const light = mesh('lighthouse', plain); light.position.set(ax, top, az); light.rotation.y = .3;
  const lamp = new THREE.Group(); lamp.position.set(ax, top + 23.55, az); group.add(lamp);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.75, 16, 12), new THREE.MeshBasicMaterial({color: new THREE.Color(5, 4.1, 2.6), toneMapped: true})); lamp.add(bulb);
  const beamLine = ink.beam(new THREE.Vector3(...INK(ax, top + 23.55, az))); ink.after.add(beamLine);
  const beamMat = new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {uK: {value: 1}}, vertexShader: 'varying float vA; varying vec3 vN, vE; void main(){ vA = uv.y; vec4 e = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vE = normalize(-e.xyz); gl_Position = projectionMatrix * e; }', fragmentShader: 'varying float vA; varying vec3 vN, vE; uniform float uK; void main(){ float edge = pow(abs(dot(normalize(vN), normalize(vE))), 1.6); gl_FragColor = vec4(vec3(1., .86, .58) * edge * pow(vA, 2.2) * .17 * uK, 1.); }'});
  const cone = new THREE.CylinderGeometry(.7, 15, 300, 28, 1, true); cone.translate(0, -150, 0); cone.rotateX(-Math.PI / 2); const beams = new THREE.Group(); for (const k of [0, Math.PI]) { const b = new THREE.Mesh(cone, beamMat); b.rotation.y = k; b.renderOrder = 6; b.frustumCulled = false; beams.add(b); } beams.visible = false; lamp.add(beams);
  const glowPic = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,250,235,1)'); r.addColorStop(.12, 'rgba(255,232,180,.75)'); r.addColorStop(.4, 'rgba(255,200,120,.16)'); r.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowPic, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false})); glow.renderOrder = 7; lamp.add(glow);
  const lighthouse = {position: lamp.position.clone(), base: light.position.clone(), object: light, flash: 0, call(){ lighthouse.flash = 1; }};
  hits.push(['The lighthouse on Alcatraz', ax, top + 14, az, 14, 32, 14, () => { lighthouse.call(); ctx.emit?.('lighthouse', lighthouse.position); }]);

  // Trees where the city data has none.
  const wood = dress(new THREE.MeshStandardMaterial({vertexColors: true, roughness: .92}), {key: 'leaves', color: `{ vec3 a = grainAt(vLP, .33), b = grainAt(vLP + 5., .9); diffuseColor.rgb *= .45 + .75 * a.r + .8 * (b.g - .35); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.5, 1.25, .7), smoothstep(.5, .8, a.b) * .6); }`,
    normal: `{ vec3 q = vLP; float h = (grainAt(q, .33).r * 1.5 + grainAt(q, .9).r * .55) * (1. - smoothstep(250., 900., vViewPosition.z)); vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) * .8); }`}); let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const trees = [], grow = (name, list) => { for (const q of list) trees.push([q[0], q[1], q[2], q[5]]); }; // painted as dabs by the engine
  grow('trees-alcatraz', ISLAND_TREES.map(([x, y, z]) => [x, y, z, rnd() * 6.3, 0, .55 + rnd() * .5]));
  const scatter = (x, z, r0, r1, n, low, size) => { const a = []; for (let i = 0; i < n * 6 && a.length < n; i++) { const t = rnd() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(rnd()), X = x + Math.cos(t) * r, Z = z + Math.sin(t) * r, y = ground(X, Z); if (y > low) a.push([X, y - .2, Z, rnd() * 6.3, 0, size * (.7 + rnd() * .7)]); } return a; };
  const ct = ll(-122.4058, 37.8024); grow('trees-telegraph', scatter(ct.x, ct.z, 27, 95, 95, 62, 1.0)); grow('trees-yerba-buena', scatter(9880, 1090, 0, 430, 190, 14, 1.7));

  { const c = ll(-122.4484, 37.8029); grow('trees-palace', scatter(c.x + 30, c.z, 105, 165, 60, 1, 1.25)); }

  // The Bay Bridge, from the Embarcadero to Yerba Buena Island. Inside `bay` -z runs along the bridge.
  const bay = new THREE.Group(); bay.name = 'bay-bridge'; bay.position.set(8008, 0, 3475); bay.rotation.y = Math.atan2(-.6364, .7711); group.add(bay); bay.updateMatrixWorld(true);
  const LEN = 2822, road = u => 57 + 9 * Math.sin(Math.PI * Math.min(1, Math.max(0, u / LEN))), feet = [353, 1057, 1763, 2467], anchors = [0, 1411, LEN];
  const cable = u => { for (const f of feet) if (Math.abs(u - f) < .01) return 160; if (u < 353 || (u > 1057 && u < 1763) || u > 2467) { const [a, b] = u < 353 ? [353, 0] : u < 1411 ? [1057, 1411] : u < 1763 ? [1763, 1411] : [2467, LEN], t = (u - a) / (b - a), e = road(b) + 3; return 160 + (e - 160) * t - 34 * t * (1 - t); } const m = u < 1411 ? 705 : 2115, h = road(m) + 6; return h + (160 - h) * ((u - m) / 352) ** 2; };
  instances('bb_tower', plain, feet.map(u => [0, 0, -u]), bay); const mid = mesh('bb_anchor', plain, bay); mid.position.z = -1411;
  const decks = []; for (let u = -522 + 18; u < LEN + 20; u += 36) decks.push([0, u < 0 ? 57 + u * .02 : road(u), -u, 0, u < 0 ? .02 : Math.atan((road(u + 5) - road(u - 5)) / 10)]); instances('bb_deck', plain, decks, bay);
  const legs = new THREE.InstancedMesh(new THREE.BoxGeometry(3, 1, 3), new THREE.MeshStandardMaterial({color: 0x9c978c, roughness: .9}), 28), m4 = new THREE.Matrix4(); for (let i = 0; i < 28; i++) { const u = -504 + (i >> 1) * 36; m4.makeScale(1, 52, 1).setPosition((i % 2 ? 1 : -1) * 7.5, 21, -u); legs.setMatrixAt(i, m4); } legs.castShadow = legs.receiveShadow = true; bay.add(legs);
  const lines = [], hung = []; for (const x of [-10.4, 10.4]) { const l = []; for (let u = 0; u <= LEN; u += 17.6375) l.push([x, cable(Math.min(LEN, u)), -Math.min(LEN, u), .4]); lines.push(l); for (let u = 17.6375; u < LEN; u += 17.6375) if (cable(u) - road(u) > 4 && !feet.some(f => Math.abs(f - u) < 6)) hung.push({lx: x, lz: -u, yTop: cable(u), yBottom: road(u)}); }
  { const V = new THREE.Vector3(), at = (x, y, z) => { V.set(x, y, z).applyMatrix4(bay.matrixWorld); return INK(V.x, V.y, V.z); }, L = []; for (const l of lines) for (let i = 0; i < l.length - 1; i++) L.push({a: at(l[i][0], l[i][1], l[i][2]), b: at(l[i + 1][0], l[i + 1][1], l[i + 1][2]), w: .008}); for (const h of hung) L.push({a: at(h.lx, h.yTop, h.lz), b: at(h.lx, h.yBottom, h.lz), w: .0015, gap: .17}); const o = ink.strands(L, {kind: 'ink', min: .9, give: .02}); o.name = 'bay-cables'; ink.after.add(o); }

  // Boats.
  const sails = [[4560, 420, 260, 120, 0, 1], [5560, 520, 190, 150, 2, -1], [5250, 120, 330, 110, 4, 1], [3500, 260, 280, 160, 1, -1], [2300, 520, 300, 170, 3, 1], [900, 330, 260, 150, 5, 1], [6500, 1000, 200, 130, 2.4, -1], [4150, -60, 200, 200, .7, 1], [620, 980, 120, 90, 1.7, -1]];
  const fleet = new THREE.InstancedMesh(shapes.sailboat, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .6, side: THREE.FrontSide}), sails.length); fleet.name = 'sailboats'; fleet.castShadow = fleet.receiveShadow = true; fleet.frustumCulled = false; group.add(fleet);
  const ferry = mesh('ferry', plain); const route = new THREE.CatmullRomCurve3([[6450, 860], [5950, 330], [5480, -330], [5650, -800], [6500, -420], [7050, 380]].map(([x, z]) => new THREE.Vector3(x, 0, z)), true), far = route.getLength();
  const foam = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2600; i++) { const v = r(), e = r() < .5 ? 0 : 1, w = 3 + 26 * v, x = 32 + (r() < .5 ? -1 : 1) * (e ? w * (.86 + r() * .16) : w * r() * .7), a = (1 - v) ** 1.5 * (e ? .5 : .3); g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x, v * 256, 1 + r() * 2, 2 + r() * 5); } const t = new THREE.CanvasTexture(c); return t; })();
  const wakeMat = new THREE.MeshStandardMaterial({color: 0xeef4f4, alphaMap: foam, transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4}), wake = new THREE.PlaneGeometry(1, 1); wake.rotateX(-Math.PI / 2); wake.translate(0, 0, .5);
  const wakes = new THREE.InstancedMesh(wake, wakeMat, sails.length + 1); wakes.name = 'wakes'; wakes.frustumCulled = false; wakes.renderOrder = 1; wakes.receiveShadow = true; group.add(wakes);
  const e = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), p = new THREE.Vector3(), d = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), sc = new THREE.Vector3(), cam = new THREE.Vector3();
  function sail(t){
    for (let i = 0; i < sails.length; i++) { const [x, z, a, b, o, k] = sails[i], w = o + k * t * 3.1 / ((a + b) / 2), yaw = Math.atan2(a * Math.sin(w) * k, -b * Math.cos(w) * k);
      p.set(x + a * Math.cos(w), .12 * Math.sin(t * .9 + i), z + b * Math.sin(w)); e.set(.02 * Math.sin(t * .8 + i * 2), yaw, -.16 - .04 * Math.sin(t * .5 + i)); m4.compose(p, q.setFromEuler(e), one); fleet.setMatrixAt(i, m4); e.set(0, yaw, 0); p.y = .35; p.x += Math.sin(yaw) * 2; p.z += Math.cos(yaw) * 2; wakes.setMatrixAt(i, m4.compose(p, q.setFromEuler(e), sc.set(9, 1, 42))); }
    fleet.instanceMatrix.needsUpdate = true; const u = Math.abs(t * 7 / far) % 1; route.getPointAt(u, p); route.getTangentAt(u, d); const yaw = Math.atan2(-d.x, -d.z); ferry.position.set(p.x, .15 * Math.sin(t * .7), p.z); ferry.rotation.set(.006 * Math.sin(t * .6), yaw, .012 * Math.sin(t * .8)); e.set(0, yaw, 0); p.y = .4; p.x -= d.x * 6; p.z -= d.z * 6; wakes.setMatrixAt(sails.length, m4.compose(p, q.setFromEuler(e), sc.set(38, 1, 190))); wakes.instanceMatrix.needsUpdate = true;
  }
  sail(0);
  return {hits, clear, lighthouse, trees, update(dt, t){
    if (!ctx.reduced) sail(t); beams.rotation.y = ctx.reduced ? .6 : -t * .42; lighthouse.flash = Math.max(0, lighthouse.flash - dt / 5); beamLine.aim(beams.rotation.y); beamLine.power.value = 1 + lighthouse.flash * 1.6;
    cam.setFromMatrixPosition(ctx.camera.matrixWorld).sub(lamp.position); const far_ = cam.length(), a = Math.atan2(cam.x, cam.z), face = Math.abs(Math.cos(a - beams.rotation.y)) ** 60, size = far_ * (.007 + .05 * face + .05 * lighthouse.flash); glow.scale.setScalar(Math.max(3, size)); glow.visible = ink.uniforms.uLamps.value > .05; glow.material.opacity = ink.uniforms.uLamps.value * (.45 + .55 * Math.max(face, lighthouse.flash));
  }};
}
