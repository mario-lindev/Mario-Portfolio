// Time and travel. One line runs through the whole site: the cover, nine places from before dawn into the night, and the unpainted end.
// A visitor never scrolls: they move the sun. u = place on that line (-1 cover, 0..8 places, 9 end); E.day is u kept within 0..8.
import * as THREE from 'three';
import {at, VE} from './engine.js';
import {PLACES, COVER, END, VIEWS} from './places.js';
import {loadGround, ground, gunzip, MAP} from '../sf/geo.js';
const STOPS = [COVER, ...PLACES, END], LAST = STOPS.length - 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, smooth = t => t * t * t * (t * (t * 6 - 15) + 10), near = (a, b) => a + Math.round((b - a) / (Math.PI * 2)) * Math.PI * 2; // near: the angle a, turned until it lies next to b
const SVG = 'http://www.w3.org/2000/svg', el = (tag, attrs = {}, parent) => { const e = document.createElementNS(SVG, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent?.append(e); return e; };
const CSS = `.jr{position:absolute;inset:0;pointer-events:none;overflow:hidden}
.jr svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0;transition:opacity .5s ease;color:var(--jr-ink,#1b1a1c)}
.jr.near svg{opacity:.55}.jr.drag svg{opacity:1}
.jr path{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-dasharray:.1 9;opacity:.75}
.jr circle{fill:currentColor;opacity:.75}.jr circle.on{fill:#d23a22;opacity:1}
.jr button{position:absolute;left:0;top:0;padding:0;border:0;border-radius:50%;background:none;pointer-events:auto;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;will-change:transform}
.on-toy .jr button{cursor:pointer}.jr.drag button{cursor:grabbing}.jr button:focus-visible{outline:2px solid currentColor;outline-offset:3px;color:var(--jr-ink,#1b1a1c)}
.jr i{position:absolute;inset:0;opacity:0;background:var(--jr-paper,#f3ece0);transition:opacity .22s linear}`;

export async function create(E){
  await loadGround();
  const tall = () => innerWidth / innerHeight < .8, U = E.uniforms, cam = E.camera;

  // ---- What must not be flown through: hills, houses, towers, the bridge. Tops in metres on a 20 m grid.
  const S = 20, GW = Math.ceil((MAP.east - MAP.west) / S), GH = Math.ceil((MAP.north - MAP.south) / S), roof = new Uint16Array(GW * GH);
  const mark = (x, z, r, top) => { const a = Math.max(0, Math.floor((x - r - MAP.west) / S)), b = Math.min(GW - 1, Math.floor((x + r - MAP.west) / S)), c = Math.max(0, Math.floor((MAP.north + z - r) / S)), d = Math.min(GH - 1, Math.floor((MAP.north + z + r) / S)); for (let j = c; j <= d; j++) for (let i = a; i <= b; i++) if (roof[j * GW + i] < top) roof[j * GW + i] = top; };
  { const f = new Float32Array(await gunzip('/ink/boxes.f32.gz')); for (let i = 0; i < f.length; i += 7) mark(f[i], -f[i + 1], Math.max(f[i + 2], f[i + 3]) * .5, ground(f[i], -f[i + 1]) + f[i + 5]); }
  for (const [x, z, r, h] of [[6639, 2741, 45, 270], [7158, 3341, 45, 336], [7290, 3352, 40, 262], [6375, 1942, 30, 160], [2240, 7175, 60, 560], [4840, -755, 200, 80]]) mark(x, z, r, h);
  for (let s = -1; s <= 1; s += .01) mark(-19 + s * 138, 8 + s * 1277.5, 34, Math.abs(s) < .56 ? 236 : 160); // the Golden Gate, from anchor to anchor
  for (let s = 0; s <= 1; s += .005) mark(mix(8008, 9804, s), mix(3475, 1300, s), 30, 168); // the Bay Bridge
  const top = (x, z) => { const i = Math.floor((x - MAP.west) / S), j = Math.floor((MAP.north + z) / S); return Math.max(ground(x, z), i < 0 || j < 0 || i >= GW || j >= GH ? 0 : roof[j * GW + i], 0); };

  // ---- Every stop as a pose the camera can hold, and as colours.
  const mood = []; // all colours and numbers of the palette at each stop
  const names = Object.keys(U).filter(k => k !== 'uTime' && (U[k].value?.isColor || typeof U[k].value === 'number')), read = s => { E.setPalette(...s.hour); const o = {}; for (const k of names) { const v = U[k].value; o[k] = v.isColor ? v.clone() : v; } o.uFogAmt = s.fog; return o; };
  const tint = (a, b, t) => { for (const k of names) { const v = U[k].value; if (v.isColor) v.copy(a[k]).lerp(b[k], t); else U[k].value = mix(a[k], b[k], t); } };
  for (const s of STOPS) mood.push(read(s)); const other = new Map(Object.values(VIEWS).map(v => [v, v.hour ? read(v) : null]));
  const pose = s => { const v = tall() && s.tall ? {...s, ...s.tall} : s, [x, n, y] = v.eye, [a, b, c] = v.look, dx = (a - x) / 100, dz = -(b - n) / 100, dy = (c - y) / 100 * VE; let yaw = Math.atan2(-dx, -dz), fov = v.fov, lens = v.lens ?? 0, side = v.side ?? 0; // yaw as in three.js: 0 looks north, left is positive
    return {x, z: -n, y, yaw, pitch: Math.atan2(dy, Math.hypot(dx, dz)), fov, lens, side, far: s.stage ? Math.hypot(s.stage.x - x, s.stage.z + n) / 100 : 5}; };
  let poses = STOPS.map(pose);

  // ---- Flights: rise, glide, sink. The hump is raised until the whole way is clear.
  function flight(a, b){
    const dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz), head = Math.atan2(-dx, -dz), bow = Math.min(900, L * .14), nx = L ? -dz / L : 0, nz = L ? dx / L : 0, side = Math.sin(near(head, a.yaw) - a.yaw) > 0 ? 1 : -1;
    const f = {a, b, L, time: clamp(2.7 + L / 4200, 3, 4.6), hump: clamp(L * .085, 0, 620)}, h1 = near(head, a.yaw), y1 = near(b.yaw, a.yaw), turnA = Math.abs(h1 - a.yaw), turnB = Math.abs(near(b.yaw, h1) - h1), use = L > 900 && turnA + turnB < 3.6 ? .55 : 0;
    f.yaw1 = use ? near(b.yaw, h1) : y1; f.yawM = mix((a.yaw + f.yaw1) / 2, h1, use);
    f.go = (s, o) => { // s is already eased; going up comes first, going down comes last
      const k = s * s * (3 - 2 * s), m = L > 250 ? mix(s, k, .75) : s, w = 4 * m * (1 - m), up = 1 - Math.pow(Math.abs(2 * s - 1), 2.6), r = 1 - s;
      o.x = mix(a.x, b.x, m) + nx * bow * w * side; o.z = mix(a.z, b.z, m) + nz * bow * w * side; o.y = mix(a.y, b.y, smooth(s)) + f.hump * up;
      o.yaw = r * r * a.yaw + 2 * s * r * f.yawM + s * s * f.yaw1; o.pitch = mix(a.pitch, b.pitch, s) - .16 * w * clamp(L / 3000); o.fov = mix(a.fov, b.fov, s) + 5 * w * clamp(L / 3000); o.lens = mix(a.lens, b.lens, s); o.side = mix(a.side, b.side, s); o.far = mix(a.far, b.far, s); return o; };
    const o = {}, probe = () => { let need = 0; for (let i = 1; i < 120; i++) { const s = i / 120; f.go(s, o); const da = Math.hypot(o.x - a.x, o.z - a.z), db = Math.hypot(o.x - b.x, o.z - b.z), e = Math.min(da, db); if (e < 26) continue; const up = 1 - Math.pow(Math.abs(2 * s - 1), 2.6), t = top(o.x, o.z) + Math.min(45, e * .12); if (o.y < t && up > .02) need = Math.max(need, (t - o.y) / up); } return need; };
    for (let n = 0; n < 4; n++) { const k = probe(); if (k < .5) break; f.hump += Math.min(k * 1.02, 1500); } return f;
  }
  const ways = new Map(), way = i => { let f = ways.get(i); if (!f) ways.set(i, f = flight(poses[i], poses[i + 1])); return f; }; // way(i): from stop i to stop i + 1

  // ---- The sun's path over the paper: up through the morning, down into the sea at 5:50 PM, and up again as the moon.
  const dot = i => { const d = STOPS[i].disc, k = tall(); return k && STOPS[i].tall?.disc ? STOPS[i].tall.disc : k ? [.14 + (d[0] - .34) / .6 * .72, .66 + (d[1] - .5) * .62, d[2] * .8, d[3]] : d; };
  let dots, line; const plot = () => { dots = STOPS.map((_, i) => dot(i)); line = new THREE.CatmullRomCurve3(dots.map(d => new THREE.Vector3(d[0], d[1], 0)), false, 'centripetal'); }; plot();
  const P = new THREE.Vector3(), onLine = (u, o = P) => line.getPoint(clamp((u + 1) / (STOPS.length - 1)), o), disc = {x: 0, y: 0, r: 0};

  // ---- Close views. Every place has two pictures: the wide one the day line runs through, and the scene's own, a few steps closer.
  // On wide screens the close picture is drawn a little smaller and moved right (the lit window much further), because the words need the left third.
  // The scenes name theirs in views[i] = {eye, look, fov, tall?}; after arriving the camera walks up to it, and it steps back as soon as the sun moves.
  const close = new Map(), closer = i => { const v = i >= 0 && i < LAST ? (E.parts?.scenesA?.views?.[i] ?? E.parts?.scenesB?.views?.[i]) : null; if (!v?.eye || !v.fov) return null; const key = v.eye.join() + v.look.join() + tall(); let c = close.get(i); if (c?.key === key) return c; const a = poses[i + 1], b = pose({...v, stage: PLACES[i].stage}), L = Math.hypot(b.x - a.x, b.z - a.z), f = L < 420 ? null : flight(a, b); b.yaw = near(b.yaw, a.yaw); if (!tall() && v.side === undefined) { b.side = i === 8 ? -.36 : -.075; b.fov = Math.atan(Math.tan(b.fov * Math.PI / 360) * 1.16) * 360 / Math.PI; } c = {key, a, b, L, f, v, time: clamp(1.9 + L / 420, 2, 3.6)}; close.set(i, c); return c; };
  const step = (c, s, o) => { if (c.f) return c.f.go(s, o); for (const k of ['x', 'y', 'z', 'yaw', 'pitch', 'fov', 'lens', 'side', 'far']) o[k] = mix(c.a[k], c.b[k], s); return o; };

  // ---- State.
  const now = {}, want = {}, near2 = {}, J = {dragging: false, enabled: true, flying: false}; let u = -1, goal = -1, fly = null, view = null, aside = null, asideT = 0, before = null, lastPlace = -2, px = 0, py = 0, sx = 0, sy = 0, hover = false, slow = 0, off = false, zoom = 0, zoomAt = -1, wait = 0; J.wide = false; J.zoom = 0; // off: the camera is on a free flight, not on the line
  const wrap = p => Object.assign({}, p), held = (f, o) => { const s = clamp((f - .07) / .86); return o.go(smooth(s), want); }; // near a whole number the picture holds still
  const at0 = v => { const i = clamp(Math.floor(v + 1), 0, STOPS.length - 2); return held(v + 1 - i, way(i)); };
  Object.assign(now, poses[0]); Object.assign(want, poses[0]);
  const tell = (i, arrived) => { if (arrived) { if (i === -1) E.emit('home'); else if (i > LAST - 1) E.emit('end'); else E.emit('place', i, true); } else E.emit('travel', i); }; // 'travel' when setting off, 'place' only on arrival, so that a scene wakes once
  let opened = false; E.on('opening:done', () => { opened = true; }); const ready = () => J.enabled && (opened || !E.parts?.opening);
  const leave = () => { if (lastPlace > -2) { E.emit('leave', lastPlace); lastPlace = -2; } };
  const arrive = i => { wait = .55; off = false; fly = null; J.flying = false; if (i !== lastPlace) { lastPlace = i; tell(i, true); } };

  let blink = 0;
  function go(i, {time} = {}){ // travel to stop i (-1 cover .. 9 end)
    i = clamp(Math.round(i), -1, LAST); if (!fly && !aside && Math.abs(u - i) < .001 && goal === i) { if (lastPlace !== i) { u = i; arrive(i); } /* the sun was let go where it was taken up */ return Promise.resolve(); } if (fly && !fly.still && J.flying && goal === i) return Promise.resolve();
    leave(); goal = i; tell(i, false); fly?.done?.(); J.flying = true; // the colours of a view beside the line fade on the way (asideT)
    if (E.reduced) { veil.style.opacity = 1; clearTimeout(blink); blink = setTimeout(() => { u = i; Object.assign(want, poses[i + 1]); Object.assign(now, want); fly = view = aside = null; asideT = 0; veil.style.opacity = 0; arrive(i); }, 230); return Promise.resolve(); }
    const whole = Math.abs(u - Math.round(u)) < .001, along = !off && zoom < .02 && Math.abs(i - u) <= 1.001 && !view;
    return new Promise(done => { const f = along ? null : flight(wrap(now), poses[i + 1]), t = along ? Math.max(.7, way(clamp(Math.floor(Math.min(u, i) + 1.0001), 0, STOPS.length - 2)).time * Math.pow(Math.abs(i - u), .6)) : f.time; off = !along; view = null; fly = {u0: u, u1: i, t: 0, T: time ?? t, f, ease: whole || !along, done}; });
  }
  function visit(v){ if (!v) return Promise.resolve(); before = aside && asideT > .001 ? Object.fromEntries(names.map(k => [k, U[k].value.isColor ? U[k].value.clone() : U[k].value])) : null; /* from one such view to the other: start at the colours on the screen */ leave(); fly?.done?.(); J.flying = off = true; view = v; return new Promise(done => { const f = flight(wrap(now), pose(v)); fly = {u0: u, u1: u, t: 0, T: E.reduced ? .01 : f.time, f, ease: true, done, still: true}; }); }
  J.go = (i, o) => typeof i === 'object' ? open(i) : go(i, o); J.step = d => go((J.flying ? goal : Math.round(u)) + d); J.cover = () => go(-1); J.end = () => go(LAST);
  J.jump = i => { zoom = asideT = 0; aside = null; off = false; i = i === 'cover' ? -1 : i === 'end' ? LAST : i; fly?.done?.(); fly = null; view = null; u = goal = clamp(i, -1, LAST); if (Number.isInteger(u)) Object.assign(want, poses[u + 1]); else at0(u); Object.assign(now, want); const n = Math.round(u); paint(0); if (Number.isInteger(u)) { lastPlace = -2; arrive(n); } };
  J.setDay = v => { zoom = asideT = 0; aside = null; leave(); fly?.done?.(); fly = null; view = null; v = clamp(v, -1, LAST); const far = Math.abs(v - u) > .5; goal = u = v; if (far && !J.dragging) { Number.isInteger(u) ? Object.assign(want, poses[u + 1]) : at0(u); Object.assign(now, want); } if (Number.isInteger(u)) { lastPlace = u; wait = .3; } }; J.settle = () => go(Math.round(u));
  J.view = i => STOPS[i === 'cover' ? 0 : i === 'end' ? STOPS.length - 1 : i + 1]; J.pose = i => poses[i + 1]; J.top = top; J.flight = flight; J.stops = STOPS;
  Object.defineProperties(J, {day: {get: () => clamp(u, 0, LAST - 1)}, at: {get: () => u}, goal: {get: () => goal}, sun: {get: () => disc}}); J.shot = {position: new THREE.Vector3(), target: new THREE.Vector3(), fov: 30};
  const open = d => d?.view === 'cover' ? go(-1) : d?.view === 'end' ? go(LAST) : d?.view ? visit(VIEWS[d.view]) : Number.isFinite(d?.place) ? go(d.place) : null; E.on('go', open);

  // ---- The sun as something to hold: a round button that lies on the painted disc, and the dotted path it runs on.
  const style = document.createElement('style'); style.textContent = CSS; document.head.append(style);
  const box = document.createElement('div'), svg = el('svg', {'aria-hidden': 'true'}), path = el('path', {}, svg), beads = PLACES.map(() => el('circle', {r: 3}, svg)), sun = document.createElement('button'), veil = document.createElement('i'); box.className = 'jr'; box.append(veil, svg, sun); (E.ui ?? document.body).append(box);
  sun.type = 'button'; sun.setAttribute('role', 'slider'); sun.setAttribute('aria-label', 'Time of day. Drag the sun to travel.'); sun.setAttribute('aria-valuemin', 0); sun.setAttribute('aria-valuemax', LAST - 1);
  const draw = () => { const w = innerWidth, h = innerHeight; let d = ''; for (let i = 0; i <= 120; i++) { onLine(mix(0, LAST - 1, i / 120)); d += (i ? 'L' : 'M') + (P.x * w).toFixed(1) + ' ' + ((1 - P.y) * h).toFixed(1); } path.setAttribute('d', d); beads.forEach((b, i) => { onLine(i); b.setAttribute('cx', P.x * w); b.setAttribute('cy', (1 - P.y) * h); }); }; draw();
  J.resize = () => { const d = u; J.dirty = true; close.clear(); poses = STOPS.map(pose); ways.clear(); plot(); draw(); if (!fly && !view && Number.isInteger(d)) { Object.assign(want, poses[d + 1]); Object.assign(now, want); } }; addEventListener('resize', J.resize);
  const closest = (x, y) => { let best = 1e9, v = u; const w = innerWidth, h = innerHeight; for (let i = -60; i <= 60; i++) { const c = clamp(u + i / 40, 0, LAST - 1); onLine(c); const q = Math.hypot((P.x - x) * w, (P.y - y) * h) + Math.abs(i) * .25; if (q < best) { best = q; v = c; } } return v; };
  let grab = null; sun.addEventListener('pointerenter', () => { hover = true; }); sun.addEventListener('pointerleave', () => { hover = false; });
  sun.addEventListener('pointerdown', e => { if (!ready() || e.button) return; e.preventDefault(); e.stopPropagation(); sun.setPointerCapture(e.pointerId); grab = {x: e.clientX / innerWidth - disc.x, y: 1 - e.clientY / innerHeight - disc.y, sx: e.clientX, sy: e.clientY, moved: false}; });
  sun.addEventListener('pointermove', e => { if (!grab) return; if (!grab.moved) { if (Math.hypot(e.clientX - grab.sx, e.clientY - grab.sy) < 5) return; grab.moved = true; leave(); fly?.done?.(); fly = null; view = null; J.dragging = J.flying = true; if (u < 0) u = 0; E.emit('drag', true); } grab.want = closest(e.clientX / innerWidth - grab.x, 1 - e.clientY / innerHeight - grab.y); });
  const drop = () => { if (!grab) return; const g = grab; grab = null; if (g.moved) { J.dragging = false; E.emit('drag', false); go(clamp(Math.round(g.want ?? u), 0, LAST - 1)); } else if (!J.flying && E.press?.(g.sx, g.sy)) return; else go(u >= LAST - .01 ? -1 : (J.flying ? goal : Math.round(u)) + 1); };
  sun.addEventListener('pointerup', drop); sun.addEventListener('pointercancel', drop); sun.addEventListener('click', e => { e.preventDefault(); if (e.detail === 0 && ready()) J.step(1); });

  // ---- Wheel, keys, swipe: one gesture, one place. Scenes can set E.grab = true while the visitor drags something in them.
  let quiet = 0, sum = 0, spent = false, peak = 0; const free = e => ready() && !E.grab && !e.defaultPrevented && !e.target?.closest?.('[data-scroll], dialog, input, textarea, select, [contenteditable]');
  addEventListener('wheel', e => { if (!free(e) || e.ctrlKey) return; e.preventDefault(); const t = performance.now(), d = (Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * (e.deltaMode ? 30 : 1), m = Math.abs(d); if (t - quiet > 170) { sum = 0; spent = false; peak = 0; } quiet = t; if (spent) { if (t - slow > 900 && m > peak * 1.6 + 12) { spent = false; sum = 0; } peak = Math.max(peak * .94, m); if (spent) return; } sum += d; if (Math.abs(sum) > 24) { spent = true; peak = m; slow = t; J.step(Math.sign(sum)); } }, {passive: false});
  addEventListener('keydown', e => { if (!free(e) || e.metaKey || e.ctrlKey || e.altKey) return; const d = {ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1}[e.key]; if (d) { e.preventDefault(); J.step(d); } else if (e.key === 'Home') { e.preventDefault(); go(-1); } else if (e.key === 'End') { e.preventDefault(); go(LAST); } });
  let swipe = null; const canvas = E.renderer.domElement; canvas.addEventListener('pointerdown', e => { swipe = e.pointerType !== 'mouse' && free(e) ? {x: e.clientX, y: e.clientY, t: performance.now()} : null; }); addEventListener('pointerup', e => { if (!swipe) return; const x = e.clientX - swipe.x, y = e.clientY - swipe.y, m = Math.abs(x) > Math.abs(y) ? x : y, ok = Math.abs(m) > 46 && performance.now() - swipe.t < 700 && !E.grab; swipe = null; if (ok) J.step(m < 0 ? 1 : -1); }); addEventListener('pointercancel', () => { swipe = null; });
  addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth * 2 - 1; py = e.clientY / innerHeight * 2 - 1; } }, {passive: true}); document.documentElement.addEventListener('pointerleave', () => { px = py = 0; });

  // ---- Colours, light and the disc for the present moment.
  let sunU = -9, bead = -1, inkCss = '';
  function paint(){
    const i = clamp(Math.floor(u + 1), 0, STOPS.length - 2), f = clamp(u + 1 - i), t = smooth(clamp((f - .07) / .86)), A = STOPS[i], B = STOPS[i + 1]; tint(mood[i], mood[i + 1], t);
    if ((asideT > .001 || before && view) && aside && other.get(aside)) { const o = other.get(aside); for (const k of names) { if (before && view) U[k].value.isColor ? U[k].value.copy(before[k]) : U[k].value = before[k]; const v = U[k].value; if (v.isColor) v.lerp(o[k], asideT); else U[k].value = mix(v, o[k], asideT); } }
    let az = B.sun[0] - A.sun[0]; az -= Math.round(az / 360) * 360; E.setSun(A.sun[0] + az * t, mix(A.sun[1], B.sun[1], t));
    onLine(u); const a = dots[i], b = dots[i + 1]; disc.x = P.x; disc.y = P.y; disc.r = mix(a[2], b[2], t); E.sunAt.set(P.x, P.y, disc.r, mix(a[3], b[3], t)); E.day = clamp(u, 0, LAST - 1);
    if (Math.abs(sunU - u) > 1e-5 || J.dirty) { sunU = u; J.dirty = false; const R = Math.max(disc.r * innerHeight, 30); sun.style.width = sun.style.height = (R * 2).toFixed(0) + 'px'; sun.style.transform = `translate(${(disc.x * innerWidth - R).toFixed(1)}px,${((1 - disc.y) * innerHeight - R).toFixed(1)}px)`;
      const n = clamp(Math.round(u), 0, LAST - 1); if (n !== bead) { beads[bead]?.classList.remove('on'); beads[n].classList.add('on'); bead = n; sun.setAttribute('aria-valuenow', n); sun.setAttribute('aria-valuetext', PLACES[n].clock + ', ' + PLACES[n].place); }
      const css = '#' + U.uInk.value.getHexString(); if (css !== inkCss) { inkCss = css; box.style.setProperty('--jr-ink', css); box.style.setProperty('--jr-paper', '#' + U.uPaper.value.getHexString()); } }
  }
  const dir = new THREE.Vector3(), E3 = new THREE.Euler(0, 0, 0, 'YXZ');
  J.update = (dt, t) => {
    dt = Math.min(dt, .05);
    if (fly) { fly.t += dt; const k = clamp(fly.t / fly.T), e = fly.ease ? smooth(k) * .35 + (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2) * .65 : 1 - Math.pow(1 - k, 3);
      if (fly.still) { fly.f.go(e, want); asideT = e; aside = view; } else if (fly.f) { u = mix(fly.u0, fly.u1, e); fly.f.go(e, want); asideT *= 1 - e; } else { // along the line: undo the still stretches at whole numbers, so that travel starts at once
        u = mix(fly.u0, fly.u1, fly.ease ? mix(.07, .93, k) : e); if (fly.ease) { const lo = Math.min(fly.u0, fly.u1), s = fly.u1 > fly.u0 ? e : 1 - e; u = lo + inv(s) * .86 + .07; if (k <= 0) u = fly.u0; if (k >= 1) u = fly.u1; } at0(u); }
      if (k >= 1) { const f = fly; if (!f.still) { u = f.u1; Object.assign(want, poses[u + 1]); asideT = 0; aside = null; arrive(u); } else { fly = null; J.flying = false; E.emit('view', view); } f.done?.(); } }
    else if (grab?.moved && grab.want != null) { u += (grab.want - u) * (1 - Math.exp(-dt * 9)); at0(u); }
    else if (!view) { if (Number.isInteger(u)) Object.assign(want, poses[u + 1]); else at0(u); }
    if (!fly && !view && aside && (asideT = Math.max(0, asideT - dt * 1.8)) === 0) aside = null; // the sun was taken in hand there
    if (fly) zoom = 0; else if (!view) { // walk up to the scene, or step back from it
      const c = Number.isInteger(u) ? closer(u) : closer(zoomAt), to = c && Number.isInteger(u) && !J.wide && !J.dragging && (wait -= dt) <= 0 ? 1 : 0; if (Number.isInteger(u)) zoomAt = u; const was = zoom; if (c) { zoom = clamp(zoom + Math.sign(to - zoom) * dt / (E.reduced ? .01 : to ? c.time : c.time * .5), 0, 1); if (zoom > 0) { if (J.dragging || !Number.isInteger(u)) { const e = smooth(zoom); step(c, 1, near2); for (const k of ['x', 'y', 'z', 'pitch', 'fov', 'lens', 'side', 'far']) want[k] = mix(want[k], near2[k], e); want.yaw = mix(want.yaw, near(near2.yaw, want.yaw), e); } else step(c, smooth(zoom), want); } } else zoom = 0; if ((was < 1) !== (zoom < 1)) E.emit('closer', {place: zoomAt, near: zoom === 1}); }
    J.zoom = zoom;
    const s = 1 - Math.exp(-dt * (fly ? 11 : 9)); if (Math.abs(near(want.yaw, now.yaw) - want.yaw) > 1) now.yaw = near(now.yaw, want.yaw); for (const k of ['x', 'y', 'z', 'pitch', 'fov', 'lens', 'side', 'far']) now[k] += (want[k] - now[k]) * s; now.yaw += (near(want.yaw, now.yaw) - now.yaw) * s; J.speed = Math.hypot(want.x - now.x, want.z - now.z);
    paint();
    // Pointer parallax and slow breath: the eye shifts a little sideways, always facing the same thing.
    const q = 1 - Math.exp(-dt * 2.4); sx += (px - sx) * q; sy += (py - sy) * q; const calm = E.reduced ? 0 : fly ? .4 : 1, reach = Math.min(now.far, 14) * .011 * calm, ax = sx * reach + Math.sin(t * .21) * reach * .25, ay = -sy * reach * .55 + Math.sin(t * .17 + 1) * reach * .2, c = Math.cos(now.yaw), n = Math.sin(now.yaw), D = Math.min(now.far, 14);
    cam.position.set(now.x / 100 + c * ax, now.y / 100 * VE + ay, now.z / 100 - n * ax); E3.set(now.pitch - Math.atan2(ay, D), now.yaw + Math.atan2(ax, D), 0); cam.quaternion.setFromEuler(E3); cam.fov = now.fov; cam.aspect = innerWidth / innerHeight;
    cam.setViewOffset(innerWidth, innerHeight, now.side * innerWidth, now.lens * innerHeight, innerWidth, innerHeight); cam.updateMatrixWorld();
    J.shot.position.copy(cam.position); cam.getWorldDirection(dir); J.shot.target.copy(cam.position).addScaledVector(dir, now.far); J.shot.fov = now.fov;
    box.classList.toggle('near', hover && !J.dragging); box.classList.toggle('drag', J.dragging); const g = ready() ? 'auto' : 'none'; if (sun.style.pointerEvents !== g) sun.style.pointerEvents = g;
  };
  function inv(y){ let a = 0, b = 1; for (let i = 0; i < 22; i++) { const m = (a + b) / 2; smooth(m) < y ? a = m : b = m; } return (a + b) / 2; }
  J.jump(-1); lastPlace = -1; return J;
}
