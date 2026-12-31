import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {gsap} from 'gsap';
import build, {hurry} from './build.js';
import {projects} from './projects.js';
import {STARTS, whenSeen} from './ui.jsx';
import {flameGLSL, flameSheet} from './fire.js';
import {gaitGLSL} from './gait.js';

// One particle world. Whatever section is on screen decides what the points become;
// they can be turned.
const PAPER = 0xffffff;
const specOf = (id, viewId) => { const views = projects.find(p => p.id === id).views; return views.find(v => v.id === viewId) ?? views[0]; };

const vertex = `
attribute vec3 to; attribute float toneFrom, toneTo, seed;
uniform float morph, time, sizeFrom, sizeTo, scale, grain, act, burst;
varying vec4 vColor;
${flameGLSL}
${gaitGLSL}

// Where a point is and how it looks, whichever kind it is. Below zero burns.
void resolve(vec3 rest, float tone, out vec3 p, out vec4 colour){
  if (tone < -.5) { vec4 f = flame(seed, time); p = f.xyz; colour = flameColor(f.xyz, f.w, seed, time); }
  else if (tone > 1.5) { p = runner(rest, time); colour = vec4(vec3(tone - 2.), 1.); }
  else { p = rest; colour = vec4(vec3(tone), 1.); }
}
void main(){
  float e = clamp((morph - seed * .25) / .75, 0., 1.);
  e = e < .5 ? 4. * e * e * e : 1. - pow(2. - 2. * e, 3.) / 2.;
  vec3 a, b; vec4 colourA, colourB;
  resolve(position, toneFrom, a, colourA);
  resolve(to, toneTo, b, colourB);
  vec3 p = mix(a, b, e);
  float burning = mix(step(toneFrom, -.5), step(toneTo, -.5), e);

  // Life of its own: the film ripples and the pump's sound spreads.
  if (act > .5 && act < 1.5) p.y += sin(p.x * 2.2 - time * 3.2) * .15 * e;
  if (act > 1.5 && act < 2.5 && p.x < -1.5) { vec2 from = p.xy - vec2(-1.2, 0.); p.xy += normalize(from) * sin(time * 7. - length(from) * 8.) * .09 * e; }
  // Between shapes each point takes a shallow bow, no more.
  p.z += sin(e * 3.14159) * (seed - .5) * .6;
  // Coming and going, the points settle in from just outside, and fade.
  float away = burst * burst;
  p.xy *= 1. + away * (.06 + seed * .16);
  p.y -= away * seed * .3;
  vColor = mix(colourA, colourB, e);
  vColor.a *= 1. - smoothstep(seed * .4, seed * .4 + .6, burst);
  vec4 view = modelViewMatrix * vec4(p, 1.);
  gl_PointSize = max(1.2, mix(sizeFrom, sizeTo, e) * grain * scale * mix(1., 1.5, burning) / -view.z);
  gl_Position = projectionMatrix * view;
}`;
const fragment = `
varying vec4 vColor;
void main(){
  float d = length(gl_PointCoord - .5);
  if (d > .5 || vColor.a < .02) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * smoothstep(.5, .34, d));
}`;

// `onLate` says whether the drawing someone is looking at keeps them waiting.
export default function StoryStage({story, views, motion, onLate, onFail}){
  const host = useRef(null);
  const moving = useRef(motion);
  moving.current = motion;
  const starts = useRef(1), [start, setStart] = useState(1);
  useEffect(() => {
    const el = host.current, root = story.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({antialias: false, powerPreference: 'high-performance'}); }
    catch { onFail(); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setClearColor(PAPER);
    el.appendChild(renderer.domElement);

    const count = innerWidth < 760 ? 50000 : 120000;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, .1, 60);
    camera.position.z = 10;
    const geometry = new THREE.BufferGeometry();
    const attribute = (name, size) => {
      const a = new THREE.BufferAttribute(new Float32Array(count * size), size);
      a.setUsage(THREE.DynamicDrawUsage); geometry.setAttribute(name, a); return a;
    };
    const position = attribute('position', 3), to = attribute('to', 3);
    const toneFrom = attribute('toneFrom', 1), toneTo = attribute('toneTo', 1);
    const seeds = Float32Array.from({length: count}, Math.random);
    geometry.setAttribute('seed', new THREE.BufferAttribute(seeds, 1));
    const material = new THREE.ShaderMaterial({transparent: true, vertexShader: vertex, fragmentShader: fragment, uniforms: {
      morph: {value: 1}, burst: {value: 1}, grain: {value: 1.15}, time: {value: 0}, sizeFrom: {value: .01}, sizeTo: {value: .01}, scale: {value: 1000}, act: {value: 0},
      rigHip: {value: new THREE.Vector2()}, rigKnee: {value: new THREE.Vector2()}, rigAnkle: {value: new THREE.Vector2()},
      rigScale: {value: 1}, stride: {value: 1}, rigTurn: {value: new THREE.Matrix3()}}});
    const u = material.uniforms;
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    const group = new THREE.Group();
    const blaze = flameSheet();
    group.add(points, blaze); scene.add(group);
    // Ready the shaders now, not at the first scroll.
    renderer.compile(scene, camera);

    // Shapes are built in the shape worker, ahead of being needed.
    // `sought` is the one being looked at. When a whole round of asking for it failed, it has a `rest` until the next.
    const shapes = new Map(), asked = new Set();
    let disposed = false, sought = '', rest = 0;
    const want = (id, viewId, first) => {
      const spec = specOf(id, viewId), key = id + ':' + spec.id;
      if (first && asked.has(key) && !shapes.has(key)) hurry(count, spec);
      if (!asked.has(key) && !(first && performance.now() < rest)) {
        asked.add(key);
        build(count, spec, first ? 0 : 2).then(shape => {
          if (disposed) return;
          shape.act = {reel: 1, pump: 2}[spec.type] ?? 0;
          shape.tilt = spec.tilt ?? 0;
          if (shape.rig) {
            u.rigHip.value.set(...shape.rig.hip); u.rigKnee.value.set(...shape.rig.knee); u.rigAnkle.value.set(...shape.rig.ankle);
            u.rigScale.value = shape.rig.scale; u.rigTurn.value.fromArray(shape.rig.turn);
          }
          shapes.set(key, shape);
        }).catch(error => {
          // Asked for again when someone looks at it, and half a minute later while someone does. With nothing drawn
          // at all, the pictures take over.
          console.warn('Could not draw ' + key, error); asked.delete(key); if (key === sought) rest = performance.now() + 30000;
          if (!disposed && !shapes.size) onFail();
        });
      }
      return key;
    };
    // The one being looked at comes first; the rest are built ahead, so opening them never waits.
    const open = root.querySelector('[data-stop]')?.dataset.stop;
    if (open) want(open, views.current[open], true);
    projects.forEach(({id}) => want(id));
    want('capstan', 'run');

    // Morph from wherever the points are now to a new shape.
    let current = '', previous = '', goal = {size: .016};
    // Out of sight, the points can simply take up the new shape.
    const place = key => {
      const next = shapes.get(key);
      position.array.set(next.position); to.array.set(next.position);
      toneFrom.array.set(next.tone); toneTo.array.set(next.tone);
      position.needsUpdate = to.needsUpdate = toneFrom.needsUpdate = toneTo.needsUpdate = true;
      u.sizeFrom.value = u.sizeTo.value = next.size;
      goal = next; previous = ''; current = key; u.morph.value = 1; u.act.value = next.act;
    };
    const morphTo = key => {
      const next = shapes.get(key), m = u.morph.value;
      for (let i = 0; i < count; i++) {
        let e = Math.min(1, Math.max(0, (m - seeds[i] * .35) / .65));
        e = e * e * (3 - 2 * e);
        // Points the shader moves (fire, runner, ground) keep their own coordinates; blending
        // those with ordinary ones means nothing, so they hand over whole.
        let tone = toneFrom.array[i];
        const goalTone = toneTo.array[i], moved = t => t < -.5 || t > 1.5;
        if (moved(tone) || moved(goalTone)) {
          if (e >= .5) { position.array.set(to.array.subarray(i * 3, i * 3 + 3), i * 3); toneFrom.array[i] = goalTone; }
          continue;
        }
        for (let k = i * 3; k < i * 3 + 3; k++) position.array[k] += (to.array[k] - position.array[k]) * e;
        toneFrom.array[i] = tone + (goalTone - tone) * e;
      }
      to.array.set(next.position); toneTo.array.set(next.tone);
      position.needsUpdate = to.needsUpdate = toneFrom.needsUpdate = toneTo.needsUpdate = true;
      u.sizeFrom.value = goal.size; u.sizeTo.value = next.size;
      goal = next; previous = current; current = key; u.morph.value = 0; u.act.value = next.act;
    };

    // A new size empties the canvas, so it is only set right before drawing: until then the picture is `stale`.
    let stale = true;
    const refit = () => {
      const width = el.clientWidth, height = el.clientHeight;
      if (!width || !height) return;
      stale = empty = false; renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
      u.scale.value = height * renderer.getPixelRatio() / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));
    };
    const resize = new ResizeObserver(() => { stale = true; });
    resize.observe(el);

    // Orbiting: drag any way round and it stays where you leave it, until you move on.
    // (A finger swiping up and down still scrolls the page.)
    const turn = {yaw: 0, pitch: 0, vx: 0, vy: 0, held: false, home: false};
    const tip = value => THREE.MathUtils.clamp(value, -1.3, 1.3);
    // It sways by itself (`swing`, as wide as `sway` lets it). Taken hold of, it stays at the angle it had right then.
    let swing = 0, wide = 0, drag = null;
    const halt = () => { drag = null; turn.vx = turn.vy = 0; };
    const take = () => { turn.yaw += swing; swing = wide = 0; turn.held = true; turn.home = false; turn.vx = turn.vy = 0; };
    // The first finger turns it; a second one is a pinch, which is the page's.
    const down = event => {
      if (!event.target.matches('.touch') || event.button > 0) return;
      take(); drag = null; if (!event.isPrimary) return;
      drag = {id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp};
      event.target.setPointerCapture(event.pointerId);
    };
    const move = event => {
      if (!drag || event.pointerId !== drag.id) return;
      // A menu that opens on the press can swallow the release.
      if (!event.buttons) { halt(); return; }
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      drag.x = event.clientX; drag.y = event.clientY; drag.at = event.timeStamp;
      turn.vx = dx * .008; turn.vy = event.pointerType === 'mouse' ? dy * .006 : 0;
      turn.yaw += turn.vx; turn.pitch = tip(turn.pitch + turn.vy);
    };
    const up = event => {
      if (!drag || event.pointerId !== drag.id) return;
      // Held still before letting go, taken over by a scroll, or animations are off: stay put, with no throw.
      if (event.type === 'pointercancel' || event.timeStamp - drag.at > 80 || !moving.current) halt();
      drag = null;
    };
    const key = event => {
      // With Alt, Ctrl or Cmd an arrow is the browser's: back, forward, or an end of the page.
      if (!event.target.matches('.touch') || event.altKey || event.ctrlKey || event.metaKey) return;
      const step = {ArrowLeft: [-.25, 0], ArrowRight: [.25, 0], ArrowUp: [0, -.15], ArrowDown: [0, .15]}[event.key];
      if (step) { event.preventDefault(); take(); turn.yaw += step[0]; turn.pitch = tip(turn.pitch + step[1]); }
    };
    // A mouse drag should not leave a focus box behind; the keyboard still reaches it with Tab.
    const press = event => { if (event.target.matches('.touch')) event.preventDefault(); };
    root.addEventListener('mousedown', press);
    root.addEventListener('pointerdown', down);
    root.addEventListener('keydown', key);
    addEventListener('pointermove', move, {passive: true});
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);

    let section = null, lean = 0, dropped = 0, empty = false, since = 0, late = null;
    const around = new THREE.Quaternion(), step = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0);

    const render = (time, deltaTime) => {
      const delta = Math.min(50, deltaTime) / 1000, live = moving.current;
      if (stale) refit();
      // The section across the middle of the screen is the one being shown.
      // (An iPhone counts `innerHeight` smaller while the page is pinched open.)
      const sections = [...root.querySelectorAll('[data-stop]')].filter(s => s.getClientRects().length), tall = document.documentElement.clientHeight, middle = tall * .5;
      const here = sections.find(s => { const r = s.getBoundingClientRect(); return r.top <= middle && r.bottom > middle; }) ?? sections[0];
      const id = here?.dataset.stop;
      const target = here ? want(id, views.current[id], true) : '';
      const area = here?.querySelector('.touch').getBoundingClientRect();
      const seen = Boolean(area) && Math.min(area.bottom, tall) - Math.max(area.top, 0) > area.height * .3;
      if (seen && target !== current && shapes.has(target)) {
        if (!current || u.burst.value > .95 || !live) place(target);
        else if (u.morph.value > .35) morphTo(target);
      }
      // Not here after two seconds: the page shows a photo meanwhile, where there is one, and until it is here. Where
      // another drawing of the project still stands, that one may stay for ten. The next project starts afresh.
      if (target !== sought) { if (late && !sought.startsWith(id + ':')) onLate(late = false); sought = target; rest = 0; since = time; }
      const there = !here || shapes.has(target), most = current.startsWith(id + ':') ? 10 : 2;
      if (there ? late !== false : !late && time - since > most) onLate(late = !there);
      // What it drew last stays until this project's own is ready, but not when it was another project's.
      const show = seen && (shapes.has(target) || current.startsWith(id + ':'));
      u.burst.value = live ? THREE.MathUtils.clamp(u.burst.value + (show ? -delta / .9 : delta / .4), 0, 1) : show ? 0 : 1;
      // Nothing on screen: draw one blank frame, then rest.
      if (!show && u.burst.value === 1) {
        if (!empty) { points.visible = blaze.visible = false; renderer.render(scene, camera); empty = true; }
        return;
      }
      empty = false;
      if (!here) {
        // Leaving for the grid: fade out where it was.
        section = null; blaze.visible = false; u.time.value = live ? time : 0;
        renderer.render(scene, camera);
        return;
      }
      if (here !== section) { section = here; turn.yaw = Math.atan2(Math.sin(turn.yaw), Math.cos(turn.yaw)); turn.vx = turn.vy = 0; turn.held = false; turn.home = true; drag = null; }
      points.visible = true;
      u.morph.value = live ? Math.min(1, u.morph.value + delta / .9) : 1;

      // Draw the object inside the section's touch area, wherever the layout puts it.
      const frame = el.getBoundingClientRect();
      const viewHeight = 2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
      const perPixel = viewHeight / frame.height;
      const x = (area.left + area.width / 2 - frame.left - frame.width / 2) * perPixel;
      // The object travels with its own space, so it never sits behind the words.
      const centre = area.top + area.height / 2 - frame.top;
      const y = -(centre - frame.height / 2) * perPixel;
      const fit = Math.min(1.2, area.width * perPixel / 5.6, area.height * perPixel / 4.5);
      // The runner sits a little low, leaving room to jump.
      const runs = current.endsWith(':run'), drop = runs ? .3 : 0;
      // Exactly where its space is, so it never trails behind the scroll.
      dropped += (drop - dropped) * Math.min(1, delta * 6);
      group.position.set(x, y - dropped * fit, 0);
      group.scale.setScalar(fit);

      if (!drag) {
        turn.yaw += turn.vx; turn.pitch = tip(turn.pitch + turn.vy); turn.vx *= .93 ** (delta * 60); turn.vy *= .93 ** (delta * 60);
        if (turn.home) { turn.yaw *= .88 ** (delta * 60); turn.pitch *= .88 ** (delta * 60); }
      }
      // The runner holds its angle; flat things barely sway; nothing sways once you have hold of it.
      const sway = turn.held || runs ? 0 : /^ember:|:(photo|mission|sense|fusion)$/.test(current) ? .12 : .42;
      wide = live ? wide + (sway - wide) * Math.min(1, delta * 3) : 0; swing = Math.sin(time * .3) * wide;
      // Orbit about the object's own upright, whatever tilt it was drawn with.
      lean += ((shapes.get(current)?.tilt ?? 0) - lean) * .1;
      // The fire stands on its ground, so it can only be tipped a little.
      if (current.startsWith('ember:')) turn.pitch = THREE.MathUtils.clamp(turn.pitch, -.12, .3);
      group.quaternion.setFromAxisAngle(X, lean + turn.pitch)
        .multiply(around.setFromAxisAngle(Y, turn.yaw + swing))
        .multiply(step.setFromAxisAngle(X, -lean));
      // The flame catches as the sparks arrive, and always faces you.
      const blazing = current.startsWith('ember:') ? u.morph.value : previous.startsWith('ember:') ? 1 - u.morph.value : 0;
      blaze.visible = blazing > .01;
      blaze.material.uniforms.amount.value = blazing * blazing * (3 - 2 * blazing) * (1 - u.burst.value);
      blaze.material.uniforms.time.value = live ? time : 0;
      blaze.quaternion.copy(group.quaternion).invert();
      u.stride.value = live ? 1 : 0;

      u.time.value = live ? time : 0;
      renderer.render(scene, camera);
    };
    gsap.ticker.add(render);
    let back;
    const steady = setTimeout(() => { starts.current = 1; }, 20000);
    const lost = event => {
      event.preventDefault(); gsap.ticker.remove(render); clearTimeout(steady);
      back = whenSeen(() => { if (++starts.current <= STARTS) setStart(n => n + 1); else onFail(); });
    };
    renderer.domElement.addEventListener('webglcontextlost', lost);

    return () => {
      disposed = true; back?.(); clearTimeout(steady);
      gsap.ticker.remove(render);
      root.removeEventListener('pointerdown', down); root.removeEventListener('mousedown', press); root.removeEventListener('keydown', key);
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      resize.disconnect();
      geometry.dispose(); material.dispose(); blaze.geometry.dispose(); blaze.material.dispose();
      renderer.domElement.removeEventListener('webglcontextlost', lost);
      renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    };
  }, [story, views, onLate, onFail, start]);
  return <div className="story-canvas" ref={host} aria-hidden="true"/>;
}
