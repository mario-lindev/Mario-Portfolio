// The painted city: hills, houses, water, landmarks, fog, paper. 1 unit = 100 m, heights stretched by VE.
import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import {uniforms, setPalette, HOURS} from './palette.js';
import {terrain, rockMaterial} from './terrain.js';
import {city} from './boxes.js';
import {water} from './water.js';
import {painter} from './paint.js';
import {VE} from './glsl.js';
import {trees} from './trees.js';
import {strands, beam} from './threads.js';
import {gunzip, loadGround, MAP} from '../sf/geo.js';
import * as landmarks from '../sf/landmarks.js';
import {COVER} from './places.js';
export {uniforms, HOURS, VE};
export const at = (e, n, h = 0) => new THREE.Vector3(e / 100, h / 100 * VE, -n / 100); // metres east, north, up -> painting
// ---- Loading. The big files are sent in a smaller form (scripts/pack-ink.mjs); if one is missing or broken, the original is used.
const wait = ms => new Promise(r => setTimeout(r, ms)), pause = () => wait(0); // pause: let a frame through
const get = async (u, tries = 3) => { for (let i = 1; ; i++) try { return await gunzip(u); } catch (e) { if (i >= tries) throw e; await wait(500 * i * i); } };
const packed = (name, open, old) => get(`/ink/${name}.pack.gz`, 2).then(open).catch(e => { console.warn(name, e); return old(); });
const cell = (u, n, c, i, at = 0) => u[at + c * 2 * n + i] | u[at + (c * 2 + 1) * n + i] << 8, SIZE = MAP.w * MAP.h, need = (b, n) => { if (b.byteLength !== n) throw new Error('wrong size ' + b.byteLength); return new Uint8Array(b); };
const openHeight = b => { const u = need(b, SIZE * 2), h = new Int16Array(SIZE), W = MAP.w; for (let y = 0, i = 0; y < MAP.h; y++) for (let x = 0; x < W; x++, i++) { const z = u[i] | u[SIZE + i] << 8; h[i] = (z >> 1 ^ -(z & 1)) + (x ? y ? h[i - 1] + h[i - W] - h[i - W - 1] : h[i - 1] : y ? h[i - W] : 0); } return h.buffer; };
const openColumns = k => b => { const u = new Uint8Array(b), n = b.byteLength / 2 / k, o = new Int16Array(n * k); if (n % 1 || !n) throw new Error('wrong size ' + b.byteLength); for (let c = 0; c < k; c++) for (let i = 0; i < n; i++) o[i * k + c] = cell(u, n, c, i); return o; };
const openBoxes = b => { const count = new Int32Array(b, 0, 1)[0]; if (!(count > 0 && count < 1000)) throw new Error('not houses'); const t = new Int32Array(b, 4, count * 3), at = 4 + count * 12, n = (b.byteLength - at) / 12, u = new Uint8Array(b), o = new Float32Array(n * 7); if (n % 1) throw new Error('wrong size ' + b.byteLength); for (let k = 0, i = 0; k < count; k++) for (let j = 0; j < t[k * 3 + 2]; j++, i++) { const q = i * 7; o[q] = t[k * 3] * 1600 + cell(u, n, 0, i, at) * .025; o[q + 1] = -(t[k * 3 + 1] * 1600 + cell(u, n, 1, i, at) * .025); o[q + 2] = cell(u, n, 2, i, at) * .02; o[q + 3] = cell(u, n, 3, i, at) * .02; o[q + 4] = cell(u, n, 4, i, at) * .0005 - Math.PI; o[q + 5] = cell(u, n, 5, i, at) * .01; } o.sorted = true; return o; };
const PACKED = new Set(['/sf/landmarks.glb', '/ink/a-rover.glb', '/ink/a-cablecar.glb', '/models/auquara.glb']);
// geo.js and journey.js ask for the two old files by name. The shelf hands them the numbers that are already here, so nothing is downloaded or unpacked twice.
const shelf = new Map(); let shelved = false;
function openShelf(){ if (shelved) return; shelved = true; const real = window.fetch; window.fetch = function(u, ...more){ return shelf.has(u) ? shelf.get(u).then(b => new Response(b)) : real.call(this, u, ...more); }; }
// early: true gives E back at once, with blank paper to draw on; E.build() then loads and builds the city, and E.green is the promise of its trees and streets. Without it everything is ready when engine() returns.
export async function engine(canvas, {dpr = Math.min(devicePixelRatio, 1.5), reduced = false, emit = () => {}, on = () => {}, early = false} = {}){
  const renderer = new THREE.WebGLRenderer({canvas, antialias: false, powerPreference: 'high-performance'}); renderer.setPixelRatio(1); renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  const paint = painter(renderer), sea0 = new THREE.DataTexture(new Float32Array([-1]), 1, 1, THREE.RedFormat, THREE.FloatType); sea0.needsUpdate = true; uniforms.uHeight.value ??= sea0;
  uniforms.uMap.value.set(MAP.west / 100, MAP.south / 100, 100 / (MAP.east - MAP.west), 100 / (MAP.north - MAP.south));
  const world = new THREE.Scene(), bare = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .05, 900), sea = water(); world.add(sea);
  // Landmarks are modelled in metres; this frame turns them into painting units.
  const metre = new THREE.Group(); metre.scale.set(.01, .01 * VE, .01); world.add(metre); metre.updateMatrixWorld(true);
  const key = new THREE.DirectionalLight(0xffffff, 1.5), fill = new THREE.HemisphereLight(0xffffff, 0xcfc6b4, 2.1); world.add(key, key.target, fill);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), eye = new THREE.PerspectiveCamera(), hits = [];
  const gltf = async u => { if (PACKED.has(u)) try { return await loader.parseAsync(await get('/ink/' + u.split('/').pop() + '.gz', 2), ''); } catch (e) { console.warn(u, e); } for (let i = 1; ; i++) try { return await loader.loadAsync(u); } catch (e) { if (i >= 3) throw e; await wait(500 * i * i); } };
  const ctx = {THREE, scene: metre, camera: eye, renderer, canvas, sun: new THREE.Vector3(.5, .6, .4), gltf, reduced, hits, on, emit, audio: () => null, ui: document.createElement('div'), ink: {rock: rockMaterial(), strands, beam, after: paint.after, uniforms, VE}};
  const sunAt = uniforms.uSunAt.value, white = new THREE.Color(1, 1, 1); let W = 0, h = 0, D = dpr, level = 2, marks = null, houses = null, hills = null, dabs = null, built = false, building = null, coming = null;
  const fitLines = () => world.traverse(o => o.material?.uniforms?.uRes?.value?.set?.(W * E.size.dpr, h * E.size.dpr)), share = () => { houses?.quality([.6, .85, 1][level], [2.2, 3.4, 4.6][level]); dabs?.quality([.4, .7, 1][level]); };

  async function build(){
    openShelf(); // the ?0 below keeps the originals off the shelf, where they would wait for themselves
    const none = (u, e) => (console.warn(u, e), new ArrayBuffer(0)), columns = (name, k, old) => packed(name, openColumns(k), () => get(old, 2).then(b => new Int16Array(b))).catch(e => new Int16Array(none(name, e)));
    const height = packed('height', openHeight, () => get('/sf/height.i16.gz?0')), houseList = packed('boxes', openBoxes, () => get('/ink/boxes.f32.gz?0').then(b => new Float32Array(b))).catch(e => new Float32Array(none('houses', e)));
    height.catch(() => {}); shelf.set('/sf/height.i16.gz', height); shelf.set('/ink/boxes.f32.gz', houseList.then(a => a.buffer));
    const lineMap = packed('lines', b => need(b, SIZE * 2), () => get('/ink/lines.rgba.gz').then(b => { const u = new Uint8Array(b), o = new Uint8Array(SIZE * 2); for (let i = 0; i < SIZE; i++) { o[i] = u[i * 4]; o[SIZE + i] = u[i * 4 + 1]; } return o; })).catch(e => (none('lines', e), null));
    const made = height.then(() => landmarks.create(ctx)).catch(e => (console.error('landmarks', e), null));
    // the hills
    const H = await loadGround(); await pause(); const smooth = renderer.extensions.has('OES_texture_float_linear'), F = new Float32Array(SIZE); for (let y = 0; y < MAP.h; y++) for (let x = 0, i = y * MAP.w, o = (MAP.h - 1 - y) * MAP.w; x < MAP.w; x++) F[o + x] = H[i + x] * MAP.step / 100;
    const th = new THREE.DataTexture(smooth ? F : Uint16Array.from(F, v => THREE.DataUtils.toHalfFloat(v)), MAP.w, MAP.h, THREE.RedFormat, smooth ? THREE.FloatType : THREE.HalfFloatType); th.minFilter = th.magFilter = THREE.LinearFilter; th.unpackAlignment = 1; th.needsUpdate = true; await pause(); renderer.initTexture(th); uniforms.uHeight.value = th;
    const L = await lineMap; await pause(); const R = new Uint8Array(SIZE * 2).fill(128); if (L) for (let k = 0; k < 2; k++) for (let y = 0; y < MAP.h; y++) for (let x = 0, i = k * SIZE + y * MAP.w, o = (MAP.h - 1 - y) * MAP.w * 2 + k; x < MAP.w; x++) R[o + x * 2] = L[i + x];
    const tl = new THREE.DataTexture(R, MAP.w, MAP.h, THREE.RGFormat); tl.minFilter = THREE.LinearMipmapLinearFilter; tl.magFilter = THREE.LinearFilter; tl.generateMipmaps = true; tl.anisotropy = 8; tl.unpackAlignment = 1; tl.needsUpdate = true; await pause(); renderer.initTexture(tl); uniforms.uLines.value = tl;
    hills = terrain(MAP); world.add(hills); await pause();
    // landmarks, then every house that does not stand in their way
    marks = await made; if (marks?.group && !marks.group.parent) metre.add(marks.group); await pause();
    const zones = (marks?.clear ?? []).map(c => [c.x, -c.z, c.r]); zones.push([2240, -7175, 60]);
    const inside = (e, n, more = 0) => { for (const z of zones) if ((e - z[0]) ** 2 + (n - z[1]) ** 2 < (z[2] + more) ** 2) return true; return false; };
    const all = await houseList, keep = new Float32Array(all.length); let n = 0; for (let i = 0; i < all.length; i += 7) if (!inside(all[i], all[i + 1])) for (let k = 0; k < 7; k++) keep[n++] = all[i + k];
    await pause(); houses = await city(keep.subarray(0, n), 2e5, {sorted: all.sorted, pause}); world.add(houses); Object.assign(E, {marks, houses, hills}); share(); fitLines(); await E.warm(); built = true; E.green = plant(inside, columns).catch(e => console.error('trees', e)); return E;
  }
  // Trees and streets come second, so that the city does not wait for them. If the visitor already sees the city, they are drawn into it.
  async function plant(inside, columns){
    const green = Promise.all([columns('trees', 4, '/sf/trees.bin.gz'), columns('woods', 4, '/ink/woods.i16.gz')]), streets = columns('streets', 5, '/ink/streets.i16.gz');
    // Trees: planted ones from the city's list, woods from the map, and the few that landmarks bring along.
    const [P16, W16] = await green, wood = []; for (let i = 0; i < P16.length; i += 4) { const e = P16[i] / 2, n = P16[i + 1] / 2; wood.push(e / 100, -n / 100, P16[i + 2] / 10, 4.6 + Math.min(7, P16[i + 3] / 10 * .27)); }
    for (let i = 0; i < W16.length; i += 4) { const e = W16[i] / 2, n = W16[i + 1] / 2; if (!inside(e, n, -8)) wood.push(e / 100, -n / 100, W16[i + 2] / 10, W16[i + 3] / 10 * 1.25); } for (const [x, y, z, s] of marks?.trees ?? []) wood.push(x / 100, z / 100, y, 10 * s);
    await pause(); const wood32 = new Float32Array(wood), grove = await trees(wood32, pause); grove.visible = false; world.add(grove); await pause();
    const S16 = await streets, road = []; for (let i = 0; i < S16.length; i += 5) road.push({a: [S16[i] / 200, 0, -S16[i + 1] / 200], b: [S16[i + 2] / 200, 0, -S16[i + 3] / 200], w: [.07, .1, .13, .2][S16[i + 4]], gap: 1});
    const show = {value: 0}, ways = strands(road, {kind: 'street', min: .7, give: .012, far: 120, fade: .8, show}); ways.renderOrder = -1; paint.after.add(ways); Object.assign(E, {trees: grove, streets: ways}); await E.warm();
    dabs = grove; dabs.grow = early ? .02 : 1; share(); dabs.visible = true; show.value = early ? 0 : 9; coming = early ? show : null; return E;
  }
  const E = {renderer, world, camera, metre, hits, ctx, uniforms, sunAt, key, fill, sea, paint, after: paint.after, strands, setPalette, size: {w: 0, h: 0, dpr}, marks: {bridge: {cableY: landmarks.cableY, deckY: landmarks.deckY}}, houses, hills, trees: null, streets: null, green: null, // before the city is built, marks knows only the lines of the bridge
    build: () => building ??= build().catch(e => { building = null; throw e; }), get built(){ return built; }, empty: () => shelf.clear(),
    // Compile every shader that is not compiled yet, without stopping the picture.
    async warm(){ if (renderer.getContext().isContextLost()) return; try { renderer.setRenderTarget(paint.scene ?? null); const a = renderer.compileAsync(world, camera); renderer.setRenderTarget(null); const b = renderer.compileAsync(paint.after, camera); await Promise.race([Promise.all([a, b]), wait(8000)]); } catch (e) { console.warn('shaders', e); } finally { renderer.setRenderTarget(null); } },
    resize(w, hh, d = D){ if (!(w > 0 && hh > 0)) return; const k = d * [.7, .85, 1][level]; if (w === W && hh === h && k === E.size.dpr) return; W = w; h = hh; D = d; E.size.w = w; E.size.h = hh; E.size.dpr = k; renderer.setSize(Math.round(w * k), Math.round(hh * k), false); camera.aspect = w / hh; camera.updateProjectionMatrix(); paint.resize(w, hh, k); fitLines(); },
    setSun(az, el){ const a = az * Math.PI / 180, e = el * Math.PI / 180; uniforms.uSunDir.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); key.position.copy(uniforms.uSunDir.value).multiplyScalar(100); },
    // The cover's colours, light and camera, for the time before journey.js takes over.
    cover(){ const v = W / h < .8 ? {...COVER, ...COVER.tall} : COVER, d = v.disc; if (!E.coverPose) { setPalette(...v.hour); uniforms.uFogAmt.value = v.fog; E.setSun(...v.sun); } E.coverPose = {eye: [v.eye[0], v.eye[1], v.eye[2]], look: v.look, fov: v.fov}; sunAt.set(...d); camera.setViewOffset(W, h, (v.side ?? 0) * W, (v.lens ?? 0) * h, W, h); },
    // The opening: v 0 = blank paper, 1 = finished. x, z: where the ink starts, in painting units (at(east, north) gives them).
    setReveal(v, x = 0, z = 0){ uniforms.uReveal.value.set(v, x, z, 0); }, blank(v){ uniforms.uBlank.value = v; },
    // 0 slow phone or computer, 1 middle (every phone starts here; main.js steps down if it is slow), 2 full.
    quality(l){ level = l === 'phone' ? 1 : Math.max(0, Math.min(2, l | 0)); paint.detail([16, 24, 32][level], [0, 2, 4][level]); share(); const w = W; W = 0; if (w) E.resize(w, h, D); }, get level(){ return level; },
    render(dt, t){ renderer.info.reset(); uniforms.uTime.value = t; camera.updateMatrixWorld(); if (!built) { paint.after.visible = false; paint.draw(bare, camera); paint.after.visible = true; return; } eye.copy(camera, false); eye.position.set(camera.position.x * 100, camera.position.y * 100 / VE, camera.position.z * 100); eye.updateMatrixWorld(); const f = uniforms.uFlip.value; marks?.update?.(dt, t); key.color.copy(white); fill.intensity = 2.1 - 1.1 * f; key.intensity = 1.5 - .7 * f; hills.update(camera); sea.update(camera); houses.update(camera); if (coming) { dabs.grow = Math.min(1, dabs.grow + dt / 1.6); coming.value += dt * .035; if (dabs.grow >= 1 && coming.value > .06) { coming.value = 9; coming = null; } } dabs?.update(camera); paint.draw(world, camera); }};
  if (!early) { await E.build(); await E.green; E.empty(); }
  return E;
}
