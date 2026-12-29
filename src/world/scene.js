// The world: one camera over the water, flown from stone to stone. Nothing here scrolls.
import * as THREE from 'three';
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js';
import {DROPS, MIST, mountains, pebbles, reeds, seeded, stone, water} from './nature.js';
import {THINGS} from './things.js';

const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
const damp = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

export function createWorld(canvas, {motion, onReady, onPick, onHover, onFail}){
  const small = matchMedia('(max-width: 760px), (pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio, 2);

  const scene = new THREE.Scene(); scene.background = MIST; scene.fog = new THREE.Fog(MIST, 24, 78);
  const baker = new THREE.PMREMGenerator(renderer), room = new RoomEnvironment();
  scene.environment = baker.fromScene(room, .03).texture; scene.environmentIntensity = .5; room.dispose(); baker.dispose();
  const camera = new THREE.PerspectiveCamera(36, 1, .3, 220);

  const sun = new THREE.DirectionalLight(0xfff3e2, 3.1), aim = new THREE.Vector3(-9, 15, 9);
  sun.castShadow = true; sun.shadow.mapSize.setScalar(small ? 2048 : 4096); sun.shadow.bias = -.0004; sun.shadow.normalBias = .025; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xffffff, 0x9aa4a6, .55));

  const clock = {value: 0}, pointer = {x: 0, y: 0}, look = {x: 0, y: 0};
  const lake = water(small ? 640 : 1024), pool = lake.material.uniforms;
  scene.add(lake, mountains(renderer, small ? 4096 : Math.min(8192, renderer.capabilities.maxTextureSize)));
  const detail = small ? 20 : 30, isles = {}, ids = Object.keys(THINGS), targets = [];
  let tall = false, gone = false, shown = true, moving = motion, dirty = 3, ready = false;

  /* ---------- the stones ---------- */
  ids.forEach((id, i) => {
    const {size, reach} = THINGS[id], isle = new THREE.Group(); isle.visible = false; scene.add(isle);
    const hit = new THREE.Mesh(new THREE.CylinderGeometry(size * .85, size, reach + .6, 12).translate(0, reach / 2 + .3, 0), new THREE.MeshBasicMaterial()); hit.visible = false; hit.userData.id = id;
    isle.add(hit); targets.push(hit); isles[id] = {isle, index: i, lift: 0, thing: null, apart: 0, stride: 0};
  });
  const extras = [];
  const dressing = {hound: [[-2.6, 1, 34, 1.1], [2.75, .7, 22, .8]], capstan: [[1.6, .5, 26, 1.2]], bob: [[-2.1, .3, 30, 1]], signalguard: [[2.35, -.3, 34, 1.3]], proven: [[-1.6, .2, 24, 1.1]], switchyard: [[-3.2, .7, 26, .9]], weave: [[2.7, .5, 34, 1.2]], ember: [[-2.9, .6, 40, 1.3]], work: []};
  ids.forEach((id, i) => { if (dressing[id].length) isles[id].isle.add(reeds(dressing[id], i + 40, clock)); });
  // Small bare stones between the islands.
  const random = seeded(77), skerries = [[-3.4, 3.1, .3], [-2.8, 3.6, .16], [3, 3.4, .22], [8.6, 1.9, .4], [9.2, 2.5, .18], [-8.4, 1.6, .3], [-5.8, -5.6, .5], [-5.1, -5.1, .2], [6.6, -3.2, .3], [15, -6, .7], [-15.5, -7, .8], [4, -15, .9], [-3, -17, 1.2], [17, -17, 1.4]];
  const loose = pebbles(skerries.map(([x, z, r]) => [x, .02, z, r]), 12); scene.add(loose);

  function arrange(){
    ids.forEach((id, i) => { const [x, z] = tall ? THINGS[id].tall : THINGS[id].at; isles[id].isle.position.set(x, 0, z); pool.isles.value[i].set(x, z, id === 'work' ? .1 : THINGS[id].size * .88); });
    loose.visible = !tall;
    // The tall view stands further back, so its mist starts further out.
    scene.fog.near = tall ? 44 : 24; scene.fog.far = tall ? 112 : 78; pool.haze.value.set(tall ? 46 : 26, tall ? 108 : 74);
  }

  /* ---------- the camera ---------- */
  const pose = () => ({at: new THREE.Vector3(), to: new THREE.Vector3(), shift: new THREE.Vector2(), reach: 1});
  const now = pose(), from = pose(); let goal = pose(), travel = 1, long = 1, place = null, turn = {a: 0, e: 0, va: 0, ve: 0};
  function poseFor(where){
    const p = pose(), aspect = width / height;
    if (THINGS[where]) {
      const [wa, we, d, y] = THINGS[where].view, [a, e, back = 1] = tall && THINGS[where].tallTurn || [wa, we], o = isles[where].isle.position, far = d * back * (tall ? Math.max(1.12, .82 / aspect * .92) : Math.max(1, 1.45 / aspect));
      p.to.set(o.x, y, o.z); p.shift.set(tall ? 0 : .17, tall ? -.2 : .03); p.reach = 5.2;
      p.at.set(Math.sin(a + turn.a) * Math.cos(e + turn.e), Math.sin(e + turn.e), Math.cos(a + turn.a) * Math.cos(e + turn.e)).multiplyScalar(far).add(p.to); p.at.y = Math.max(.35, p.at.y);
    } else if (where === 'about') { p.at.set(tall ? 2 : 1, 4.2, -15.5); p.to.set(tall ? 2 : -3, 8, -60); p.reach = 14; }
    else {
      const far = tall ? Math.max(33, 22.5 / aspect) : Math.max(25.5, 41 / aspect), e = tall ? .56 : .235, a = turn.a * .5;
      p.to.set(0, tall ? 1.5 : 1.7, tall ? -3.4 : -2);
      p.at.set(Math.sin(a) * Math.cos(e), Math.sin(e + turn.e * .4), Math.cos(a) * Math.cos(e)).multiplyScalar(far).add(p.to); p.shift.y = tall ? -.022 : .05; p.reach = 19;
    }
    return p;
  }
  function apply(){
    camera.position.copy(now.at);
    camera.position.x += look.x * (place ? .25 : .9); camera.position.y += look.y * (place ? .12 : .35);
    camera.setViewOffset(width, height, -now.shift.x * width, -now.shift.y * height, width, height);
    camera.lookAt(now.to); camera.updateMatrixWorld();
    const c = sun.shadow.camera, r = now.reach;
    if (Math.abs(c.right - r) > .01) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 60; c.updateProjectionMatrix(); }
    sun.target.position.set(now.to.x, 0, Math.max(now.to.z, -20)); sun.position.copy(sun.target.position).add(aim); if (r > 8) sun.position.add(aim);
  }
  function go(where, jump){
    if (where === place && !jump) return;
    place = where; turn = {a: 0, e: 0, va: 0, ve: 0};
    for (const id of ids) if (id !== where) { isles[id].apart = 0; isles[id].stride = 0; }
    goal = poseFor(where);
    if (jump || !moving) { travel = 1; now.at.copy(goal.at); now.to.copy(goal.to); now.shift.copy(goal.shift); now.reach = goal.reach; }
    else { from.at.copy(now.at); from.to.copy(now.to); from.shift.copy(now.shift); from.reach = now.reach; travel = 0; long = 1.15 + Math.min(.75, now.at.distanceTo(goal.at) * .03); }
    dirty = 3;
  }

  /* ---------- size ---------- */
  let width = 1, height = 1;
  function resize(){
    width = Math.max(1, canvas.clientWidth); height = Math.max(1, canvas.clientHeight);
    const was = tall; tall = width / height < .95; if (was !== tall || !ready) arrange();
    renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); camera.aspect = width / height; camera.updateProjectionMatrix();
    go(place, true);
  }

  /* ---------- pointer ---------- */
  const ray = new THREE.Raycaster(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), spot = new THREE.Vector3(), lastDrop = new THREE.Vector3(99, 0, 99);
  let drop = 0, hover = null, held = null, dragged = 0, dropped = 0;
  const ring = (x, z, strength) => { pool.drops.value[drop++ % DROPS].set(x, z, clock.value, strength); };
  const cast = event => { const box = canvas.getBoundingClientRect(); ray.setFromCamera({x: (event.clientX - box.left) / width * 2 - 1, y: 1 - (event.clientY - box.top) / height * 2}, camera); return ray.intersectObjects(targets, false)[0]?.object.userData.id ?? null; };
  // Hidden meshes are still ray targets, which keeps the hit shapes out of the picture.
  const setHover = id => { if (id === hover) return; hover = id; canvas.style.cursor = id ? 'pointer' : 'grab'; dirty = 2; onHover(id); };
  const move = event => {
    pointer.x = event.clientX / innerWidth * 2 - 1; pointer.y = 1 - event.clientY / innerHeight * 2;
    if (held) {
      const dx = event.clientX - held.x, dy = event.clientY - held.y; held.x = event.clientX; held.y = event.clientY; dragged += Math.abs(dx) + Math.abs(dy);
      const k = place ? .0058 : .0016; turn.va = -dx * k * 60; turn.ve = dy * k * 40; spin(-dx * k, dy * k * .7); dirty = 2; return;
    }
    if (event.pointerType !== 'mouse' || event.target !== canvas) return;
    const id = cast(event); setHover(id && id !== place ? id : null);
    if (moving && ray.ray.intersectPlane(flat, spot) && spot.distanceTo(camera.position) < 60 && spot.distanceTo(lastDrop) > .7 && performance.now() - dropped > 70) { lastDrop.copy(spot); dropped = performance.now(); ring(spot.x, spot.z, .7); }
  };
  function spin(a, e){ turn.a += a; turn.e = Math.min(place ? .85 : .25, Math.max(place ? -.12 : -.1, turn.e + e)); if (!place) turn.a = Math.min(.7, Math.max(-.7, turn.a)); }
  const down = event => { if (place === 'about') return; held = {x: event.clientX, y: event.clientY}; dragged = 0; canvas.setPointerCapture(event.pointerId); };
  const up = event => {
    if (!held) return; held = null;
    if (dragged < 8) { turn.va = turn.ve = 0; const id = cast(event); if (id && id !== place) onPick(id); else if (moving && ray.ray.intersectPlane(flat, spot)) ring(spot.x, spot.z, 1.3); }
  };
  const leave = () => { held = null; setHover(null); };
  canvas.addEventListener('pointerdown', down); addEventListener('pointermove', move, {passive: true}); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', leave); canvas.addEventListener('pointerleave', () => !held && setHover(null));
  const lost = event => { event.preventDefault(); onFail(); }; canvas.addEventListener('webglcontextlost', lost);

  /* ---------- each frame ---------- */
  const view = new THREE.Frustum(), sight = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 5.5); let beat = false; renderer.shadowMap.autoUpdate = false;
  let last = 0, slow = 0, frames = 0, late = 0, pour = 0;
  function frame(ms){
    // The first frame's timestamp can be earlier than the moment the loop was started.
    const raw = Math.max(0, ms - last) / 1000, dt = Math.min(.05, raw); last = ms;
    if (!shown || !ready || document.hidden) return;
    if (moving) clock.value += dt; else if (!dirty) return;
    if (dirty) dirty--;
    look.x = moving ? damp(look.x, held ? 0 : pointer.x, 2.4, dt) : 0; look.y = moving ? damp(look.y, held ? 0 : pointer.y, 2.4, dt) : 0;
    if (!held && moving) { spin(turn.va * dt, turn.ve * dt); turn.va *= Math.exp(-3.5 * dt); turn.ve *= Math.exp(-3.5 * dt); }
    goal = poseFor(place);
    if (travel < 1) {
      travel = Math.min(1, travel + dt / long); const t = ease(travel), arc = Math.sin(Math.PI * t) * Math.min(3, from.at.distanceTo(goal.at) * .09);
      now.at.lerpVectors(from.at, goal.at, t); now.at.y += arc; now.to.lerpVectors(from.to, goal.to, t); now.shift.lerpVectors(from.shift, goal.shift, t); now.reach = from.reach + (goal.reach - from.reach) * t;
    } else { now.at.copy(goal.at); now.to.copy(goal.to); now.shift.copy(goal.shift); now.reach = goal.reach; }
    let busy = false;
    for (const id of ids) {
      const it = isles[id]; if (!it.thing) continue;
      it.lift = moving ? damp(it.lift, hover === id ? 1 : 0, 9, dt) : hover === id ? 1 : 0; it.isle.scale.setScalar(1 + it.lift * .045);
      for (const name of ['apart', 'stride']) { const u = it.thing[name]; if (u) { u.value = moving ? damp(u.value, it[name], 5, dt) : it[name]; busy ||= Math.abs(u.value - it[name]) > .001; } }
      it.thing.tick?.();
    }
    const spout = isles.signalguard; if (moving && spout.thing && clock.value - pour > .55 && spout.apart === 0) { pour = clock.value; const [x, z] = spout.thing.spout; ring(spout.isle.position.x + x, spout.isle.position.z + z, .8); }
    pool.time.value = clock.value;
    apply();
    // Stones out of sight are not drawn, and shadows are redrawn every other frame.
    view.setFromProjectionMatrix(sight.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const id of ids) { ball.center.copy(isles[id].isle.position); isles[id].isle.visible = view.intersectsSphere(ball); }
    renderer.shadowMap.needsUpdate = travel < 1 || !moving || (beat = !beat);
    renderer.render(scene, camera);
    // Give up some sharpness when the machine cannot keep pace.
    // It takes two slow stretches in a row, so a passing hiccup costs nothing.
    if (raw > .2) { frames = slow = 0; return; }
    slow += raw;
    if (++frames < 60) return;
    late = slow / frames > .028 ? late + 1 : 0; frames = slow = 0;
    if (late > 1 && ratio > 1.25) { late = 0; ratio = Math.max(1.25, ratio * .82); renderer.setPixelRatio(ratio); renderer.setSize(width, height, false); }
  }

  /* ---------- start ---------- */
  const kit = {clock, detail, pointer};
  const watch = new ResizeObserver(resize); resize(); watch.observe(canvas);
  const pause = () => new Promise(r => setTimeout(r));
  (async () => {
    for (const id of ids) {
      try { const thing = await THINGS[id].make(kit); if (gone) return; isles[id].thing = thing; isles[id].isle.add(thing.group); }
      catch (error) { console.warn('Could not build ' + id, error); if (gone) return; isles[id].isle.add(stone({radius: 1.5, top: .5, seed: 2, detail: 20})); }
      isles[id].isle.visible = true; await pause();
    }
    // The reflection has its own versions of every shader; prepare both before the first frame.
    apply(); const main = renderer.compileAsync(scene, camera); renderer.setRenderTarget(lake.getRenderTarget()); const mirrored = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
    await Promise.all([main, mirrored]).catch(() => {}); if (gone) return;
    ready = true; last = performance.now(); renderer.setAnimationLoop(frame); requestAnimationFrame(() => requestAnimationFrame(() => { if (!gone) onReady(); }));
    if (moving && !place) { now.at.set(tall ? 0 : -9, 3, tall ? 40 : 34); from.at.copy(now.at); from.to.copy(now.to); from.shift.copy(now.shift); from.reach = now.reach; travel = 0; long = 2.4; }
  })().catch(onFail);

  return {
    go, apart(id, on){ isles[id].apart = on ? 1 : 0; dirty = 3; }, stride(id, on){ isles[id].stride = on ? 1 : 0; dirty = 3; },
    hint(id){ hover = id; dirty = 3; }, turn(a, e){ spin(a, e); dirty = 3; },
    show(on){ shown = on; dirty = 3; if (on) last = performance.now(); }, motion(on){ moving = on; dirty = 3; },
    // Where to hang a name over a stone, in pixels.
    above(id){ spot.copy(isles[id].isle.position); spot.y = THINGS[id].reach + .75; spot.project(camera); return [(spot.x + 1) / 2 * width, (1 - spot.y) / 2 * height]; },
    dispose(){
      gone = true; renderer.setAnimationLoop(null); watch.disconnect(); removeEventListener('pointermove', move); canvas.removeEventListener('webglcontextlost', lost);
      scene.traverse(o => { o.geometry?.dispose(); o.userData.canvas?.dispose(); [o.material].flat().forEach(m => m?.dispose?.()); }); lake.dispose(); scene.environment.dispose(); renderer.dispose();
    },
  };
}
