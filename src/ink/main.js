// Joins the painting: engine, opening, journey with the sun, words, scenes and art, in the order in which a visitor needs them; passes the pointer on.
import * as THREE from 'three';
import {engine, uniforms} from './engine.js';
import {PLACES} from './places.js';
const load = {journey: () => import('./journey.js'), words: () => import('./words.js'), opening: () => import('./opening.js'), art: () => import('./art.js'), scenesA: () => import('./scenes-a.js'), scenesB: () => import('./scenes-b.js')};
export async function start(root){
  const q = new URLSearchParams(location.search), canvas = document.createElement('canvas'), ui = document.createElement('div'), tip = document.createElement('div'); canvas.className = 'ink-view'; canvas.style.visibility = 'hidden'; canvas.setAttribute('aria-hidden', 'true'); ui.className = 'ink-ui'; tip.className = 'ink-tip'; tip.hidden = true; tip.setAttribute('aria-hidden', 'true'); root.append(canvas, ui, tip);
  const heard = {}, on = (n, f) => (heard[n] ??= []).push(f), emit = (n, ...d) => (heard[n] ?? []).forEach(f => { try { f(...d); } catch (e) { console.error('event ' + n, e); } }), reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, phone = Math.min(innerWidth, innerHeight) < 600;
  let sound = null, woke = false; for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => { woke = true; }, {capture: true, passive: true});
  const E = await engine(canvas, {dpr: Math.min(devicePixelRatio, phone ? 1.6 : 1.5), reduced, on, emit, early: true});
  Object.assign(E, {on, emit, ui, root, canvas, reduced, phone, day: 0, parts: {painting: E}, audio: () => { if (!woke) return null; sound ??= new AudioContext(); if (sound.state === 'suspended') sound.resume(); return sound; }});
  const fit = () => { E.resize(innerWidth, innerHeight); if (!E.parts.journey) E.cover(); }; addEventListener('resize', fit); if (phone) E.quality?.('phone'); fit();
  // The graphics card can take the picture away (sleep, a driver restart). Paper shows until it is back; if it does not come back, the plain page takes over.
  let lost = 0, times = 0; const gone = () => dispatchEvent(new Event('ink-gone')); canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); canvas.style.visibility = 'hidden'; clearTimeout(lost); if (++times > 3) gone(); else lost = setTimeout(gone, 9000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lost); if (times > 1) E.quality(E.level - 1); else E.quality(E.level); canvas.style.visibility = ''; });
  addEventListener('ink-gone', () => { E.over = true; E.renderer.setAnimationLoop(null); if (E.parts.journey) E.parts.journey.enabled = false; sound?.close?.(); }, {once: true}); // journey off: the plain page has to scroll
  document.addEventListener('visibilitychange', () => { if (!sound || sound.state === 'closed') return; document.hidden ? sound.suspend() : sound.resume(); });
  try { await run(); } catch (e) { E.renderer.setAnimationLoop(null); removeEventListener('resize', fit); E.over = true; E.renderer.dispose(); throw e; } // main.js then shows the plain page
  return;

  async function run(){
  // A part that fails is left out; the painting still opens. Only the city and the journey must be there.
  const only = q.get('only')?.split(','), make = async n => { if (only && !only.includes(n)) return; try { E.parts[n] = await (await load[n]().catch(() => new Promise(r => setTimeout(r, 900)).then(load[n]))).create(E); } catch (e) { console.error('part ' + n, e); if (n === 'journey') throw e; } };
  const wanted = PLACES.findIndex(x => x.id === location.hash.slice(1)), about = ['about', 'contact', 'end'].includes(location.hash.slice(1)), still = q.has('still'), cover = wanted < 0 && !about;
  let seen = false, J = null; try { seen = sessionStorage.getItem('ink-opened') === '1'; } catch {}
  // Scenes wake when the visitor arrives and rest when they leave.
  const scene = i => i < 5 ? E.parts.scenesA : E.parts.scenesB; let here = -1; const sleep = () => { if (here >= 0) scene(here)?.rest?.(here); here = -1; };
  on('place', i => { sleep(); here = i; scene(i)?.activate?.(i); }); for (const n of ['leave', 'home', 'end']) on(n, sleep); on('sound', v => E.parts.art?.setSound?.(v));
  let stop = null; for (const n of ['place', 'home', 'end', 'leave']) on(n, i => { stop = n === 'leave' ? null : [n, i]; }); // where the visitor stands, for parts that come late
  const ray = new THREE.Raycaster(), p = new THREE.Vector2(); let hover = null, moved = false, down = null, playing = true;
  const find = () => { ray.setFromCamera(p, E.camera); let best = null; for (const h of E.hits) { let o = h.object, seen = !!o; for (; o; o = o.parent) if (!o.visible) { seen = false; break; } if (!seen) continue; const r = ray.intersectObject(h.object, true)[0]; if (r && (!best || r.distance < best.r.distance)) best = {h, r}; } return best; };
  const place = e => p.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), leave = () => { hover?.onLeave?.(); hover = null; tip.hidden = true; canvas.style.cursor = ''; ui.classList.remove('on-toy'); };
  const over = e => { place(e); moved = e.pointerType !== 'touch'; tip.style.transform = `translate(${Math.min(e.clientX + 16, innerWidth - 240)}px, ${Math.min(e.clientY + 20, innerHeight - 60)}px)`; }; canvas.addEventListener('pointermove', over); canvas.addEventListener('pointerleave', leave); on('leave', leave);
  // The button on the sun lies over the picture. What stands in front of the sun can still be seen under the pointer and pressed; a drag always moves the sun.
  const onSun = e => !!e.target.closest?.('.jr button'); ui.addEventListener('pointermove', e => { if (onSun(e)) over(e); }); ui.addEventListener('pointerout', e => { if (onSun(e)) leave(); });
  E.press = (x, y) => { if (playing) return false; place({clientX: x, clientY: y}); const f = find(); f?.h.onClick?.(f.r); return !!f; };
  canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, !!J?.dragging]; });
  canvas.addEventListener('click', e => { if (playing || !down || down[2] || J?.dragging || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return; place(e); const f = find(); if (f) f.h.onClick?.(f.r); else E.water?.(e.clientX, e.clientY); });
  // Blank paper first, then the leaf, then the city. While the city is still on its way the leaf settles more and more slowly and lies on the paper until it can go on.
  const LAND = 3.05; let ready = false, rate = 1, wantSkip = false; const late = () => { if (!ready && !E.over) gone(); }; setTimeout(late, 90000); /* the city never came, or not soon after a visitor asked to go on: the plain page has the same words */ const held = e => { const o = E.parts.opening; if (ready || !o?.playing || (e.type === 'keydown' && (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Shift' || e.key === 'Tab'))) return; const b = e.target?.closest?.('.ink-skip'); if (e.type === 'keydown' && b && (e.key === 'Enter' || e.key === ' ')) return; if (e.type === 'pointerdown' && e.target !== canvas) return; if (e.type === 'click' && !b) return; e.stopImmediatePropagation(); if (!wantSkip) setTimeout(late, 12000); wantSkip = true; };
  for (const k of ['pointerdown', 'keydown', 'click']) addEventListener(k, held, true);
  const pace = dt => { const o = E.parts.opening; if (!o?.playing || !o.timeline || ready) return rate = Math.min(1, rate + dt * 2); return rate = Math.min(1, Math.max(0, (LAND - o.timeline.time()) / .6)); };
  let last = performance.now(), n = 0; const broken = new Set(), watch = pacer(E, still);
  E.renderer.setAnimationLoop(now => { const gap = now - last, dt = Math.min(.05, gap / 1000), t = now / 1000; last = now; if (!E.parts.journey) E.cover();
    for (const k of ['journey', 'opening', 'words', 'scenesA', 'scenesB', 'art']) if (!broken.has(k)) try { E.parts[k]?.update?.(k === 'opening' ? dt * pace(dt) : dt, t); } catch (e) { broken.add(k); console.error('update ' + k, e); }
    if (moved && !playing && n % 3 === 0) { moved = false; const f = J?.dragging ? null : find()?.h ?? null; if (f !== hover) { leave(); hover = f; f?.onEnter?.(); canvas.style.cursor = f ? 'pointer' : ''; ui.classList.toggle('on-toy', !!f); tip.hidden = !f?.label; if (f?.label) tip.textContent = f.label; } }
    E.render(dt, t); if (!n++) canvas.style.visibility = ''; if (window.__ink.ready) watch(gap); });
  window.__ink = {E, get frames(){ return n; }, PLACES, uniforms};
  E.setReveal(0);
  const pictures = Promise.allSettled(['leaf', 'leaf-data', 'leaf-n', 'leaf-name'].map(f => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = `/ink/${f}.webp`; return i.decode(); })); // opening.js asks for the same four
  const early = ['journey', 'scenesA', 'scenesB', 'art']; pictures.then(() => early.forEach(n => load[n]().catch(() => {}))); // their code comes along with the city
  const city = pictures.then(() => E.build()).then(() => make('journey')).then(() => { J = E.parts.journey; stop = null; E.empty(); return make('words'); }); city.catch(() => {});
  await make('opening'); const opening = E.parts.opening, film = !!opening?.play && cover && !still; let shown = null;
  if (film && !reduced && !seen) shown = opening.play(); // the whole opening starts at once; the short ones wait for the city
  await city; ready = true; if (E.over) return; for (const k of ['pointerdown', 'keydown', 'click']) removeEventListener(k, held, true);
  const rest = Promise.resolve(E.green).then(() => Promise.all(['scenesA', 'scenesB', 'art'].map(make))).then(() => E.parts.art?.attach?.());
  if (film) { shown ??= opening.play(); if (wantSkip) opening.skip(); await shown; } else { E.setReveal?.(1); E.blank?.(0); opening?.title?.show?.(1); if (wanted >= 0) J?.setDay?.(wanted); else if (about) J?.jump?.('end'); else J?.cover?.(); }
  playing = false; emit('opening:done', true); if (!stop || cover) emit(...(wanted >= 0 ? ['place', wanted] : [about ? 'end' : 'home', true])); await rest; if (stop) emit(...stop); window.__ink.ready = true; E.warm();
  }
}
// Steps the quality down when the picture stays slow. A few long frames never count: most frames of two spans of three seconds have to be slow. If a step does not help, the screen itself is slow and the step is taken back.
function pacer(E, off){
  let gaps = [], sum = 0, slow = 0, before = 0, done = off; const mid = a => [...a].sort((x, y) => x - y)[a.length >> 1];
  document.addEventListener('visibilitychange', () => { gaps = []; sum = slow = 0; });
  return gap => { if (done || document.hidden || gap > 400) return; gaps.push(gap); if ((sum += gap) < 3000) return; const m = mid(gaps), late = gaps.filter(g => g > 28).length / gaps.length; gaps = []; sum = 0;
    if (before) { if (m > before * .9) { E.quality(E.level + 1); done = true; } before = 0; slow = 0; return; }
    slow = late > .6 ? slow + 1 : 0; if (slow < 2) return; if (E.level <= 0) { done = true; return; } before = m; slow = 0; E.quality(E.level - 1); };
}
