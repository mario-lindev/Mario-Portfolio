// How Qi Baishi's shrimp behave. They do not follow the pointer. They graze; a quick hand makes them shoot off backwards, as real shrimp do, and the fright spreads;
// a still hand is worth a look, for one of them at a time; and a crumb dropped on the water starts a race.
import {createShrimp, steer, stir, drawShrimp} from '../shrimp.js';

const TAU = Math.PI * 2, rand = (a, b) => a + Math.random() * (b - a), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), near = a => Math.atan2(Math.sin(a), Math.cos(a));

// `way(s, x, y, brave)`: is it open water from the shrimp to there? A brave one goes closer to the edge. `spots`: places on the screen where there is water. `onEat`, `onDrop`: for the sound.
export function createShoal({way, spots, onDrop = () => {}, onEat = () => {}, onFlee = () => {}}){
  const list = [], rings = [], clouds = [], crumbs = [], hand = {x: 0, y: 0, on: false, speed: 0, still: 0, touch: false}; let nerve = 2.5; // seconds until one of them dares to come and look
  const ring = (x, y, r, a = .5, wait = 0) => rings.push({x, y, r, a, t: -wait, seed: Math.random() * TAU}), cloud = (x, y, r) => { for (let i = 0; i < 4; i++) clouds.push({x: x + rand(-.3, .3) * r, y: y + rand(-.2, .2) * r, r: r * rand(.3, .6), t: 0, vx: rand(-.2, .2) * r, vy: rand(-.12, .12) * r}); };

  function fill(places, size, share = [1, .86, .76, .66]){ list.length = rings.length = clouds.length = crumbs.length = 0; nerve = 2.5; places.forEach(([x, y], i) => list.push(Object.assign(createShrimp({x, y, size: size * share[i], heading: Math.random() * TAU, which: [1, 2, 3, 0][i]}), {mood: 'graze', goal: null, left: rand(.2, 2), wary: 0, dart: null, late: 0}))); }

  // Tail first and fast, looking back at what frightened it. Straight away from it if there is water, else the nearest way that is open.
  function flee(s, from, far = 2.4, told = false){
    if (s.dart || s.wary > 2.4) return false; const away = gap(s, from) > 4 ? Math.atan2(s.y - from.y, s.x - from.x) : s.heading + Math.PI; let to = null;
    for (const k of [1, .65, .38]) { for (const a of [0, .45, -.45, .95, -.95, 1.5, -1.5]) { const b = away + a + rand(-.12, .12), x = s.x + Math.cos(b) * s.size * far * k, y = s.y + Math.sin(b) * s.size * far * k * .75; if (way(s, x, y) && !list.some(o => o !== s && gap(o.dart?.to ?? o, {x, y}) < (s.size + o.size) * .5)) { to = {x, y}; break; } } if (to) break; }
    s.kick = 1; s.energy = 1.5; s.wary = rand(2.6, 4.2); s.mood = 'graze'; s.goal = null; s.left = rand(.7, 1.6); s.speed = 0; if (!to) return false;
    s.dart = {x: s.x, y: s.y, to, t: 0, face: Math.atan2(s.y - to.y, s.x - to.x)}; ring(s.x, s.y, s.size * .62, .5); cloud(s.x, s.y, s.size * .34); if (!told) { onFlee(s); for (const o of list) if (o !== s && !o.dart && gap(o, s) < s.size * 2.1) { o.late = rand(.07, .2); o.scare = {x: s.x, y: s.y}; } } return true;
  }
  function roam(s, dt){
    if (s.goal && gap(s, s.goal) < s.size * .4) { s.goal = null; s.left = rand(.5, 2.4); } // arrived: graze a while
    if (!s.goal) { stir(s, dt); s.speed *= Math.exp(-dt * 3); s.x += Math.cos(s.heading) * s.speed * dt; s.y += Math.sin(s.heading) * s.speed * dt; if ((s.left -= dt) > 0) return; s.left = .4; for (let q = 0; q < 8 && spots.length; q++) { const [x, y] = spots[Math.random() * spots.length | 0]; if (way(s, x, y) && !list.some(o => o !== s && gap(o.goal ?? o, {x, y}) < s.size * 1.25)) { s.goal = {x, y}; s.left = rand(6, 11); break; } } return; }
    if ((s.left -= dt) < 0) { s.goal = null; s.left = rand(.3, 1); return; } steer(s, s.goal, dt, s.size * .85);
  }
  // One of them comes in little runs, stops with its feelers on the pointer, thinks about it, and loses its nerve.
  function look(s, dt){
    const a = Math.atan2(hand.y - s.y, hand.x - s.x), d = gap(s, hand); if (!hand.on || hand.still < .25 || !s.brave) { s.mood = 'graze'; s.goal = null; s.left = .8; nerve = rand(3, 6); return; }
    s.run -= dt; if (s.run < -rand(.25, .7)) s.run = rand(.35, .7); if (d > s.size * .86) { if ((s.look = (s.look ?? 0) - dt) < 0) { s.look = .25; if (!way(s, s.x + Math.cos(a) * s.size * .4, s.y + Math.sin(a) * s.size * .4, true)) { s.brave = false; return; } } steer(s, hand, dt, s.size * (s.run > 0 ? .95 : .12), 3); return; }
    s.heading += near(a - s.heading) * Math.min(1, dt * 4); s.speed = 0; stir(s, dt); if ((s.dare -= dt) < 0) { nerve = rand(4, 8); flee(s, hand, 1.7, true); }
  }
  function race(s, dt){
    const c = s.crumb; if (!c || c.gone) { s.mood = 'graze'; s.crumb = null; s.goal = null; s.left = rand(.5, 1.4); if (Math.random() < .5) s.kick = .8; return; } if ((s.late2 -= dt) > 0) { stir(s, dt); return; }
    const mouth = {x: s.x + Math.cos(s.heading) * s.size * .36, y: s.y + Math.sin(s.heading) * s.size * .36}; if (Math.min(gap(mouth, c), gap(s, c)) < s.size * .2) { c.gone = true; ring(c.x, c.y, s.size * .4, .5); cloud(c.x, c.y, s.size * .16); onEat(s); s.mood = 'graze'; s.crumb = null; flee(s, list.filter(o => o !== s).sort((a, b) => gap(a, s) - gap(b, s))[0] ?? c, 1.8, true); return; } // it takes its prize away from the others
    s.kick = Math.max(s.kick, .7); steer(s, c, dt, s.size * s.keen, 6);
  }
  function drop(x, y){ if (crumbs.length > 4) crumbs[0].gone = true; const c = {x, y, t: 0, gone: false}; crumbs.push(c); ring(x, y, 26, .7); ring(x, y, 46, .45, .16); onDrop(x, y); let any = false; for (const s of [...list].sort((a, b) => gap(a, c) - gap(b, c))) { if (s.crumb && !s.crumb.gone || !way(s, x, y, true)) continue; any = true; s.crumb = c; s.mood = 'race'; s.goal = null; s.late2 = rand(.12, .5); s.keen = rand(2.3, 3.4); } return any; }

  function step(dt, pointer){
    const mx = pointer.x - hand.x, my = pointer.y - hand.y, v = hand.on && pointer.on ? Math.hypot(mx, my) / Math.max(dt, .008) : 0; hand.speed += (v - hand.speed) * Math.min(1, dt * 14); hand.x = pointer.x; hand.y = pointer.y; hand.on = pointer.on; hand.touch = pointer.touch; hand.still = pointer.on && Math.hypot(mx, my) < 2.5 ? hand.still + dt : 0;
    nerve -= dt; if (nerve < 0 && hand.on && !hand.touch && hand.still > 1.1 && !list.some(s => s.mood === 'look')) { const s = list.filter(o => !o.dart && o.wary <= 0 && o.mood === 'graze' && gap(o, hand) < o.size * 7).sort((a, b) => gap(a, hand) - gap(b, hand))[0]; if (s && way(s, hand.x, hand.y, true)) Object.assign(s, {mood: 'look', brave: true, dare: rand(1.6, 3.6), run: .5, goal: null}); else nerve = 1; }
    for (const s of list) {
      s.wary -= dt; if (s.scare && (s.late -= dt) < 0) { const f = s.scare; s.scare = null; flee(s, f, 1.6, true); }
      if (s.dart) { const d = s.dart; d.t += dt / .5; const k = 1 - (1 - Math.min(1, d.t)) ** 3; s.x = d.x + (d.to.x - d.x) * k; s.y = d.y + (d.to.y - d.y) * k; s.heading += near(d.face - s.heading) * Math.min(1, dt * 13); s.energy = 1.5 * (1 - Math.min(1, d.t)) + .2; s.phase += dt * (22 - 16 * Math.min(1, d.t)); if (d.t >= 1) { s.dart = null; s.speed = 0; ring(s.x, s.y, s.size * .4, .3); } continue; }
      const d = gap(s, hand); if (hand.on && s.mood !== 'race' && (d < s.size * .95 && hand.speed > 240 || d < s.size * .42 && hand.speed > 40) && flee(s, hand)) { nerve = Math.max(nerve, 2); continue; }
      s.mood === 'look' ? look(s, dt) : s.mood === 'race' ? race(s, dt) : roam(s, dt);
      for (const o of list) if (o !== s && !o.dart && s.mood !== 'race') { const g = gap(s, o), m = (s.size + o.size) * .52; if (g < m && g > 1) { const p = (m - g) * dt * 1.5; if (way(s, s.x + (s.x - o.x) / g * p, s.y + (s.y - o.y) / g * p)) { s.x += (s.x - o.x) / g * p; s.y += (s.y - o.y) / g * p; } } }
    }
    for (const c of crumbs) { c.t += dt; if (c.t > 12) c.gone = true; } for (const a of [rings, clouds, crumbs]) for (let i = a.length; i--;) { const o = a[i]; if (a !== crumbs) o.t += dt; if (a === crumbs ? o.gone : o.t > (a === rings ? 1.5 : 1.9)) a.splice(i, 1); }
  }
  // Water is bare paper, so a ripple is a dry brush going once around, and a fright is a little ink left in the water.
  function draw(c, dt){
    for (const p of clouds) { const k = p.t / 1.9, r = p.r * (.5 + 1.5 * Math.sqrt(k)), x = p.x + p.vx * k, y = p.y + p.vy * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(20,20,18,${.26 * (1 - k) ** 1.6})`); g.addColorStop(.6, `rgba(20,20,18,${.13 * (1 - k) ** 1.6})`); g.addColorStop(1, 'rgba(20,20,18,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.lineCap = 'round'; for (const o of rings) { if (o.t < 0) continue; const k = o.t / 1.5, r = o.r * (.25 + 1.1 * (1 - (1 - k) ** 2)), n = 44; for (let i = 0; i < n; i++) { const a = i / n * TAU + o.seed, dry = Math.sin(a * 3 + o.seed * 7) * .5 + Math.sin(a * 7.3 + o.seed * 3) * .3; if (dry < -.42 - .2 * (1 - k) + .5 * k) continue; const b = a + TAU / n * 1.1, w = 1 + .025 * Math.sin(a * 5 + o.seed); c.beginPath(); c.moveTo(o.x + Math.cos(a) * r * w, o.y + Math.sin(a) * r * .4 * w); c.lineTo(o.x + Math.cos(b) * r * w, o.y + Math.sin(b) * r * .4 * w); c.lineWidth = Math.max(.5, (1.5 + dry * 1.1) * (1 - k * .6)); c.strokeStyle = `rgba(20,20,18,${o.a * (1 - k) ** 1.3})`; c.stroke(); } }
    for (const s of list) { c.globalAlpha = .92; drawShrimp(c, s, dt); } c.globalAlpha = 1;
  }
  const drawCrumbs = (c, colour) => { c.fillStyle = colour; for (const o of crumbs) { const f = Math.min(1, o.t / .14), r = 4.4 * (1.7 - .7 * f) * Math.min(1, (12 - o.t) / 2); c.beginPath(); c.ellipse(o.x + Math.sin(o.t * 1.7) * 1.2, o.y - (1 - f) * 16, r, r * .86, .3, 0, TAU); c.fill(); } };
  return {list, crumbs, hand, fill, step, draw, drawCrumbs, drop, flee};
}
