// One solid model on its stone, standing in still water that fades into the white page. The cursor is a lens
// that shows it in ink particles; changing the project lets all the ink loose and gathers it as the next one.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {DROPS, reeds, seeded, water} from './nature.js';
import {inkable, inkState} from './ink.js';
import {THINGS} from './things.js';

const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));
const ease = t => t * t * (3 - 2 * t);
const PAPER = new THREE.Color('#fff');

// `lift` moves the model up the picture, as a share of its height; `back` stands the camera further away.
export function createModel(canvas, {id, motion, lift = 0, back = 1, onReady, onFail}){
  const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio, 2);

  const scene = new THREE.Scene(); scene.background = PAPER;
  const baker = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = baker.fromScene(room, .03).texture; scene.environmentIntensity = .5; room.dispose(); baker.dispose();
  const camera = new THREE.PerspectiveCamera(36, 1, .3, 220);
  const sun = new THREE.DirectionalLight(0xfff3e2, 3.1); sun.position.set(-9, 15, 9);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 1024 : 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, {left: -5.2, right: 5.2, top: 5.2, bottom: -5.2, near: 1, far: 40});
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x9aa4a6, .55));

  const clock = {value: 0}, pointer = {x: 0, y: 0}, lake = water(small ? 512 : 1024), pool = lake.material.uniforms;
  pool.mist.value.copy(PAPER);
  pool.isles.value.forEach((isle, i) => isle.set(i ? 999 : 0, i ? 999 : 0, 1));
  scene.add(lake);
  const ink = inkState(), lens = {x: 0, y: 0, tx: 0, ty: 0, size: 0, on: false};

  let thing = null, want = id, gone = false, seen = true, ready = false, moving = motion, dirty = 3, apart = 0, stride = 0;
  let width = 1, height = 1, a = 0, e = 0, va = 0, ve = 0;
  // Where the camera stands now, easing towards the current model's own best view.
  const framing = id => { const {view: [turn, tilt, far, middle], size} = THINGS[id]; return [turn, tilt, far, middle, id === 'work' ? .1 : size * .88]; };
  const now = framing(id), to = new THREE.Vector3();
  function aim(){
    const [turnBy, tilt, distance, middle, shore] = now; to.y = middle; pool.isles.value[0].z = shore;
    const far = distance * back * Math.max(1, .92 / (width / height)), up = tilt + e;
    camera.position.set(Math.sin(turnBy + a) * Math.cos(up), Math.sin(up), Math.cos(turnBy + a) * Math.cos(up)).multiplyScalar(far).add(to);
    camera.position.y = Math.max(.35, camera.position.y);
    camera.setViewOffset(width, height, 0, (width < height ? lift - .1 : lift) * height, width, height); camera.lookAt(to); camera.updateMatrixWorld();
    pool.haze.value.set(far * 1.02, far * 2.1); ink.inkSize.value.set(width * ratio, height * ratio, ratio * Math.min(1.25, Math.max(.8, height / 850)));
  }
  function resize(){
    width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix(); dirty = 3;
  }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(), last = new THREE.Vector3(99, 0, 99);
  let drop = 0, held = null, dropped = 0;
  const ring = (x, z, strength) => pool.drops.value[drop++ % DROPS].set(x, z, clock.value, strength);
  const spin = (x, y) => { a += x; e = Math.min(.85, Math.max(-.12, e + y)); dirty = 3; };
  const down = event => { held = {x: event.clientX, y: event.clientY}; canvas.setPointerCapture(event.pointerId); };
  const up = () => { held = null; };
  const move = event => {
    pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = 1 - event.clientY / innerHeight * 2;
    if (event.pointerType === 'mouse') { const box = canvas.getBoundingClientRect(); lens.tx = event.clientX - box.left; lens.ty = height - (event.clientY - box.top); lens.on = event.target === canvas; if (lens.size < 2) { lens.x = lens.tx; lens.y = lens.ty; } }
    if (held) {
      const dx = event.clientX - held.x, dy = event.clientY - held.y; held = {x: event.clientX, y: event.clientY};
      va = -dx * .35; ve = dy * .23; spin(-dx * .0058, dy * .004); return;
    }
    if (!moving || event.pointerType !== 'mouse' || event.target !== canvas || performance.now() - dropped < 70) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera({x: (event.clientX - box.left) / width * 2 - 1, y: 1 - (event.clientY - box.top) / height * 2}, camera);
    if (ray.ray.intersectPlane(flat, spot) && spot.length() < 14 && spot.distanceTo(last) > .5) { last.copy(spot); dropped = performance.now(); ring(spot.x, spot.z, .7); }
  };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('pointermove', move, {passive: true});
  const lost = event => { event.preventDefault(); onFail(); }; canvas.addEventListener('webglcontextlost', lost);

  /* ---------- one model into the next ---------- */
  const made = new Map();
  // Builds a model once, inks it, and compiles its shaders for the view and for the reflection.
  const prepare = id => {
    if (!made.has(id)) made.set(id, (async () => {
      const thing = await THINGS[id].make({clock, detail: small ? 20 : 30, pointer}), stand = new THREE.Group(); if (gone) return null;
      Object.assign(thing, {id, stand, ...inkable(thing.group, ink, small ? 30000 : 80000, seeded(id.length * 31))});
      stand.add(thing.group); if (THINGS[id].reeds) stand.add(reeds(THINGS[id].reeds, 40, clock));
      const main = renderer.compileAsync(stand, camera, scene); renderer.setRenderTarget(lake.getRenderTarget());
      const mirrored = renderer.compileAsync(stand, camera, scene); renderer.setRenderTarget(null);
      await Promise.all([main, mirrored]).catch(() => {}); return gone ? null : thing;
    })());
    return made.get(id);
  };
  let loose = 0, waiting = null;
  function put(next){
    if (thing) scene.remove(thing.stand); thing = next; scene.add(thing.stand); apart = stride = 0;
    for (const part of ['apart', 'stride']) if (thing[part]) thing[part].value = 0;
    if (!moving) now.splice(0, 5, ...framing(thing.id)); a = e = va = ve = 0; dirty = 3;
    onReady({id: thing.id, apart: !!thing.apart, stride: !!thing.stride});
  }
  function change(next){
    if (next === want) return; want = next; waiting = null; dirty = 3;
    prepare(next).then(built => { if (!built || want !== next) return; if (built === thing) return; if (moving) waiting = built; else put(built); }).catch(error => { console.warn('Could not build ' + next, error); made.delete(next); want = thing.id; });
  }
  // `loose` runs 0 (solid) to 1 (all ink in the air). The stone sinks away under the ink and the next one rises.
  function flow(dt){
    const leaving = want !== thing.id; loose = Math.min(1, Math.max(0, loose + (leaving ? dt / 1.15 : -dt / 1.5)));
    if (leaving && loose === 1 && waiting) { put(waiting); waiting = null; }
    ink.inkFade.value = ease(Math.min(1, loose * 3.2)); ink.inkLoose.value = Math.min(1, Math.max(0, (loose - .16) / .84));
    thing.stand.position.y = -3 * ease(Math.min(1, Math.max(0, (loose - .35) / .6)));
    const goal = framing(want); for (let i = 0; i < 5; i++) now[i] = damp(now[i], goal[i], 2.6, dt);
    const show = lens.on && !loose ? Math.min(width, height) * .17 : 0; lens.size = damp(lens.size, show, 7, dt); lens.x = damp(lens.x, lens.tx, 11, dt); lens.y = damp(lens.y, lens.ty, 11, dt);
    ink.inkLens.value.set(lens.x * ratio, lens.y * ratio, lens.size < 1 ? 0 : lens.size * ratio, clock.value);
  }

  /* ---------- each frame ---------- */
  let then = 0, slow = 0, frames = 0, late = 0, pour = 0;
  function frame(ms){
    // The first frame's timestamp can be earlier than the moment the loop was started.
    const raw = Math.max(0, ms - then) / 1000, dt = Math.min(.05, raw); then = ms;
    if (!seen || !ready) return;
    if (moving) clock.value += dt; else if (!dirty) return;
    if (dirty) dirty--;
    if (!held && moving) { spin(va * dt, ve * dt); va *= Math.exp(-3.5 * dt); ve *= Math.exp(-3.5 * dt); }
    if (moving) flow(dt); else { loose = 0; ink.inkFade.value = ink.inkLoose.value = 0; ink.inkLens.value.z = 0; thing.stand.position.y = 0; }
    thing.other.forEach(o => { o.visible = true; });
    if (thing.apart) thing.apart.value = moving ? damp(thing.apart.value, apart, 5, dt) : apart;
    if (thing.stride) thing.stride.value = moving ? damp(thing.stride.value, stride, 5, dt) : stride;
    thing.tick?.();
    // Glass, fire and rings have no ink of their own, and ink that is not showing is not drawn.
    const whole = ink.inkFade.value < .02, shown = !whole || ink.inkLens.value.z > 1;
    if (!whole) thing.other.forEach(o => { o.visible = false; });
    thing.solid.forEach(o => { o.castShadow = ink.inkFade.value < .5; }); thing.points.forEach(p => { p.visible = shown; });
    if (moving && thing.spout && !apart && !loose && clock.value - pour > .55) { pour = clock.value; ring(...thing.spout, .8); }
    pool.time.value = clock.value; aim(); renderer.render(scene, camera);
    // Give up some sharpness when the machine cannot keep pace for two stretches in a row.
    if (raw > .2) { frames = slow = 0; return; }
    slow += raw; if (++frames < 60) return;
    late = slow / frames > .028 ? late + 1 : 0; frames = slow = 0;
    if (late > 1 && ratio > 1.25) { late = 0; ratio = Math.max(1.25, ratio * .82); resize(); }
  }

  const watch = new ResizeObserver(resize); resize(); watch.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; dirty = 3; }); sight.observe(canvas);
  (async () => {
    aim(); const first = await prepare(id); if (gone) return; put(first); await renderer.compileAsync(scene, camera).catch(() => {}); if (gone) return;
    ready = true; then = performance.now(); renderer.setAnimationLoop(frame);
  })().catch(error => { console.warn('Could not build ' + id, error); if (!gone) onFail(); });

  return {
    change, prepare: id => prepare(id).catch(() => made.delete(id)),
    apart(on){ apart = on ? 1 : 0; dirty = 3; }, stride(on){ stride = on ? 1 : 0; dirty = 3; }, turn: spin, motion(on){ moving = on; dirty = 3; },
    dispose(){
      gone = true; renderer.setAnimationLoop(null); watch.disconnect(); sight.disconnect(); removeEventListener('pointermove', move); canvas.removeEventListener('webglcontextlost', lost);
      for (const it of made.values()) it.then(built => built?.stand.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose?.()); })).catch(() => {});
      scene.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose?.()); }); lake.dispose(); scene.environment.dispose(); renderer.dispose();
    },
  };
}
