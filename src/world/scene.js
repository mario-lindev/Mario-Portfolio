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

const rest = () => new Promise(done => setTimeout(done, 30));

// `lift` moves the model up the picture, as a share of its height, and in an upright picture it stands a little
// lower than that. `back` stands the camera further away.
// `free` says what room there is, in shares of the picture: `from` and `to` are rows, `side` is how far it may reach
// left and right. It is `tight` where words sit right above the model; elsewhere only a model that is taken apart
// or running steps back, and its stone stays where it was.
// `onLost` is for graphics the browser took back, `onMissing` for a design that could not be loaded, and `onFail`
// for a machine that can hardly draw at all.
export function createModel(canvas, {id, motion, lift = 0, back = 1, free = () => ({from: .04}), onReady, onLost, onMissing, onFail}){
  const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true});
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

  let thing = null, want = id, gone = false, seen = true, covered = false, ready = false, moving = motion, dirty = 3, stale = false, apart = 0, stride = 0;
  let width = 1, height = 1, a = 0, e = 0, va = 0, ve = 0, rows = null;
  // Where the camera stands now, easing towards the current model's own best view.
  const tops = new Map();
  const framing = id => {
    const {view: [turn, tilt, near, middle], size} = THINGS[id], high = tops.get(id), pose = thing?.id !== id ? 'still' : apart ? 'apart' : stride ? 'run' : 'still';
    const usual = width < height ? lift - .1 : lift;
    let far = near * back * Math.max(1, .92 * height / width), raise = usual;
    if (rows && (rows.tight || pose !== 'still')) {
      // How much of the picture the model fills above and below the point the camera looks at. It steps back until that fits.
      const share = 1 / (2 * far * Math.tan(camera.fov * Math.PI / 360)), over = (high?.[pose] ?? middle * 2) - middle;
      // Seen from a little above, the top leans towards the camera and looks taller.
      const above = over * Math.cos(tilt) * share / (1 - over * Math.sin(tilt) / far), below = (middle * Math.cos(tilt) + size * .8 * Math.sin(tilt)) * share;
      const {from, side = .5, tight} = rows, to = tight ? rows.to : .5 - usual + below, {min, max} = high?.wide ?? {}, c = Math.cos(turn), s = Math.sin(turn);
      const across = pose === 'apart' ? 1.1 * share * height / width * Math.max(...[[min.x, min.z], [min.x, max.z], [max.x, min.z], [max.x, max.z]].map(([x, z]) => Math.abs(x * c - z * s))) : 0;
      const fit = Math.max(1, (above + below) / (to - from), across / side);
      far *= fit; raise = tight ? .5 - (from + to + (above - below) / fit) / 2 : .5 + below / fit - to;
    }
    return [turn, tilt, far, middle, id === 'work' ? .1 : size * .88, raise];
  };
  const now = framing(id), to = new THREE.Vector3(), settle = () => now.splice(0, now.length, ...framing(moving || !thing ? want : thing.id));
  function aim(){
    const [turnBy, tilt, far, middle, shore, raise] = now, up = tilt + e; to.y = middle; pool.isles.value[0].z = shore;
    camera.position.set(Math.sin(turnBy + a) * Math.cos(up), Math.sin(up), Math.cos(turnBy + a) * Math.cos(up)).multiplyScalar(far).add(to);
    camera.position.y = Math.max(.35, camera.position.y);
    camera.setViewOffset(width, height, 0, raise * height, width, height); camera.lookAt(to); camera.updateMatrixWorld();
    pool.haze.value.set(far * 1.02, far * 2.1); ink.inkSize.value.set(width * ratio, height * ratio, ratio * Math.min(1.25, Math.max(.8, height / 850)));
  }
  // A new size empties the canvas, so it is only set right before drawing: until then the picture is `stale`.
  function resize(){
    const w = Math.max(1, canvas.clientWidth), h = Math.max(1, canvas.clientHeight), same = w === width && h === height; width = w; height = h;
    stale = false; dirty = 3; renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); if (same) return;
    camera.aspect = width / height; camera.updateProjectionMatrix(); fit(); settle();
  }
  // The words can grow or shrink while the picture stays the same size.
  function fit(){ rows = free(); if (!moving) settle(); dirty = 3; }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(), last = new THREE.Vector3(99, 0, 99);
  let drop = 0, held = null, dropped = 0;
  const ring = (x, z, strength) => pool.drops.value[drop++ % DROPS].set(x, z, clock.value, strength);
  const spin = (x, y) => { a += x; e = Math.min(.85, Math.max(-.12, e + y)); dirty = 3; };
  const halt = () => { held = null; va = ve = 0; };
  // A press stops it. The first finger turns it; a second one is a pinch, which is the page's.
  const down = event => {
    if (event.button > 0) return;
    halt(); if (!event.isPrimary) return;
    held = {id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp}; canvas.setPointerCapture(event.pointerId);
  };
  // Held still before letting go, or taken over by a scroll: it stays put, with no throw.
  const up = event => { if (event.pointerId === held?.id) { if (event.type === 'pointercancel' || event.timeStamp - held.at > 80) halt(); held = null; } };
  const move = event => {
    if (!event.isPrimary) return;
    // A menu that opens on the press can swallow the release.
    if (held && !event.buttons) halt();
    pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = 1 - event.clientY / innerHeight * 2;
    if (event.pointerType === 'mouse') { const box = canvas.getBoundingClientRect(); lens.tx = event.clientX - box.left; lens.ty = height - (event.clientY - box.top); lens.on = event.target === canvas; if (lens.size < 2) { lens.x = lens.tx; lens.y = lens.ty; } }
    if (held) {
      // A finger going up or down scrolls the page, so only a mouse tilts the model.
      const dx = event.clientX - held.x, dy = event.pointerType === 'mouse' ? event.clientY - held.y : 0;
      held.x = event.clientX; held.y = event.clientY; held.at = event.timeStamp;
      va = -dx * .35; ve = dy * .23; spin(-dx * .0058, dy * .004); return;
    }
    if (!moving || event.pointerType !== 'mouse' || event.target !== canvas || performance.now() - dropped < 70) return;
    const box = canvas.getBoundingClientRect();
    ray.setFromCamera({x: (event.clientX - box.left) / width * 2 - 1, y: 1 - (event.clientY - box.top) / height * 2}, camera);
    if (ray.ray.intersectPlane(flat, spot) && spot.length() < 14 && spot.distanceTo(last) > .5) { last.copy(spot); dropped = performance.now(); ring(spot.x, spot.z, .7); }
  };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  addEventListener('pointermove', move, {passive: true});
  // Out of the window the mouse says nothing more, so the lens closes.
  const away = () => { lens.on = false; }, page = document.documentElement; page.addEventListener('pointerleave', away);
  const lost = event => { event.preventDefault(); onLost(); }; canvas.addEventListener('webglcontextlost', lost);

  /* ---------- one model into the next ---------- */
  const made = new Map(), compiling = new Set();
  const compile = (...what) => { const job = renderer.compileAsync(...what); compiling.add(job); return job.finally(() => compiling.delete(job)); };
  // Builds a model once, inks it, and compiles its shaders for the view and for the reflection. It stops for a
  // moment between the heavy steps, so the page can answer.
  const prepare = id => {
    if (!made.has(id)) made.set(id, (async () => {
      const next = await THINGS[id].make({clock, detail: small ? 20 : 30, pointer}), stand = new THREE.Group(); next.tick?.(); await rest(); if (gone) return null;
      Object.assign(next, {id, stand, ...inkable(next.group, ink, small ? 30000 : 80000, seeded(id.length * 31))}); tops.set(id, next.top);
      stand.add(next.group); if (THINGS[id].reeds) stand.add(reeds(THINGS[id].reeds, 40, clock)); await rest(); if (gone) return null;
      // Shaders depend on how many lights there are, so the lamp of the model standing there now (Ember's fire) is left out.
      const standing = thing?.stand; if (standing) standing.visible = false;
      const main = compile(stand, camera, scene); renderer.setRenderTarget(lake.getRenderTarget());
      const mirrored = compile(stand, camera, scene); renderer.setRenderTarget(null); if (standing) standing.visible = true;
      await Promise.all([main, mirrored]).catch(() => {}); return gone ? null : next;
    })());
    return made.get(id);
  };
  let loose = 0, waiting = null;
  function put(next){
    if (thing) scene.remove(thing.stand); thing = next; scene.add(thing.stand); apart = stride = 0;
    for (const part of ['apart', 'stride']) if (thing[part]) thing[part].value = 0;
    if (!moving) settle(); a = e = va = ve = 0; dirty = 3; if (ready) tell();
  }
  const tell = () => onReady({id: thing.id, apart: !!thing.apart, stride: !!thing.stride});
  // Without its file a design cannot be built. The one standing there stays, and asking again tries again.
  let missed = null;
  const missing = (id, error) => { console.warn('Could not build ' + id, error); made.delete(id); if (want !== id || gone) return; missed = id; if (thing) want = thing.id; onMissing(id); };
  function change(next){
    if (next === want && next !== missed) { if (ready && thing.id === next) tell(); return; }
    want = next; missed = waiting = null; apart = stride = 0; dirty = 3; if (!thing) return begin(next);
    prepare(next).then(built => { if (!built || want !== next) return; if (built === thing) tell(); else if (moving) waiting = built; else put(built); }).catch(error => missing(next, error));
  }
  // The picture opens with whichever design was asked for last, so nobody waits for one they skipped.
  function begin(id){
    aim();
    prepare(id).then(async built => {
      if (!built || want !== id || thing) return; put(built); settle(); await compile(scene, camera).catch(() => {}); if (gone) return;
      ready = true; then = performance.now(); renderer.setAnimationLoop(frame); tell();
    }).catch(error => missing(id, error));
  }
  // `loose` runs 0 (solid) to 1 (all ink in the air). The stone sinks away under the ink and the next one rises.
  function flow(dt){
    const leaving = want !== thing.id; loose = Math.min(1, Math.max(0, loose + (leaving ? dt / 1.15 : -dt / 1.5)));
    if (leaving && loose === 1 && waiting) { const next = waiting; waiting = null; put(next); }
    ink.inkFade.value = ease(Math.min(1, loose * 3.2)); ink.inkLoose.value = Math.min(1, Math.max(0, (loose - .16) / .84));
    thing.stand.position.y = -3 * ease(Math.min(1, Math.max(0, (loose - .35) / .6)));
    const goal = framing(want); for (let i = 0; i < now.length; i++) now[i] = damp(now[i], goal[i], 2.6, dt);
    const show = lens.on && !loose ? Math.min(width, height) * .17 : 0; lens.size = damp(lens.size, show, 7, dt); lens.x = damp(lens.x, lens.tx, 11, dt); lens.y = damp(lens.y, lens.ty, 11, dt);
    ink.inkLens.value.set(lens.x * ratio, lens.y * ratio, lens.size < 1 ? 0 : lens.size * ratio, clock.value);
  }

  /* ---------- each frame ---------- */
  let then = 0, slow = 0, frames = 0, late = 0, pour = 0, before = null, steady = false, stuck = 0;
  const least = Math.min(1.25, devicePixelRatio * .75);
  function frame(ms){
    // The first frame's timestamp can be earlier than the moment the loop was started.
    const raw = Math.max(0, ms - then) / 1000, dt = Math.min(.05, raw); then = ms;
    if (!seen || covered || !ready) return;
    if (moving) clock.value += dt; else if (!dirty) return;
    if (stale) resize();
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
    // Give up some sharpness when the machine cannot keep pace for two stretches in a row. If that makes no
    // difference (a phone saving power draws half as often, whatever the size), it comes back and stays.
    if (raw > .2) { frames = slow = 0; if (document.hasFocus() && ++stuck > 6) onFail(); return; }
    stuck = 0; if (steady) return;
    slow += raw; if (++frames < 60) return;
    const pace = slow / frames; frames = slow = 0;
    if (before) { if (pace > before.pace * .9) { ratio = before.ratio; steady = stale = true; } before = null; return; }
    late = pace > .028 ? late + 1 : 0;
    if (late > 1 && ratio > least) { late = 0; before = {pace, ratio}; ratio = Math.max(least, ratio * .82); stale = true; }
  }

  const watch = new ResizeObserver(() => { stale = true; dirty = 3; }); resize(); watch.observe(canvas);
  const sight = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; dirty = 3; }); sight.observe(canvas);
  begin(id);

  return {
    change, fit, prepare: id => prepare(id).catch(() => made.delete(id)),
    apart(on){ apart = on ? 1 : 0; fit(); }, stride(on){ stride = on ? 1 : 0; fit(); }, turn: spin,
    // With animations off there is no change to watch, so a design that is on its way simply takes its place.
    motion(on){ moving = on; if (!on && waiting) { const next = waiting; waiting = null; put(next); } dirty = 3; },
    // Nothing is drawn while the page has slid over the model.
    cover(on){ covered = on; dirty = 3; },
    dispose(){
      gone = true; renderer.setAnimationLoop(null); watch.disconnect(); sight.disconnect(); removeEventListener('pointermove', move); page.removeEventListener('pointerleave', away); canvas.removeEventListener('webglcontextlost', lost);
      const clear = root => root.traverse(o => { o.geometry?.dispose(); [o.material].flat().forEach(m => m?.dispose?.()); });
      // Shaders that are still compiling keep asking about their materials, so those stay until it is done. Then the
      // graphics are handed back at once: a browser only allows a few, and would take the oldest from another picture.
      Promise.race([Promise.allSettled([...compiling]), new Promise(done => setTimeout(done, 5000))]).then(() => {
        for (const it of made.values()) it.then(built => built && clear(built.stand)).catch(() => {});
        clear(scene); lake.dispose(); scene.environment.dispose(); renderer.dispose(); renderer.forceContextLoss();
      });
    },
  };
}
