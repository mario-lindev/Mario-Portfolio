// A small particle likeness of a project, drawn on a flat canvas. In the grid it turns while the pointer or
// keyboard is on it.
import React, {useEffect, useRef} from 'react';
import build from './build.js';

// The same spread the flame points take, held still.
function flame(i){
  const v = (i * .6180339) % 1, b = (i * .7548776) % 1, curl = Math.sin(v * 8 + b * 80) * .55 * v;
  return [(b - .5) * 2.4 * (1 - .7 * v) + curl, v * 4.1 - 1.45, curl * .5, Math.round(v * 10)];
}
// The belt shows every picture twice, so its points are worked out once and shared. Points of one colour are kept
// together: a few steps of grey, then a few of flame.
const kept = new WeakMap(), FLAME = 20;
function points(count, spec){
  if (!kept.has(spec)) kept.set(spec, new Map());
  const mine = kept.get(spec);
  if (!mine.has(count)) mine.set(count, build(count, spec).then(({position: at, tone}) => {
    const groups = new Map(); let low = Infinity, high = -Infinity, reach = 0;
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      let step = Math.round(Math.min(1, Math.max(0, tone[i])) * 12);
      if (tone[i] < -.5) { const [x, y, z, warm] = flame(i); at[k] = x; at[k + 1] = y; at[k + 2] = z; step = FLAME + warm; }
      const group = groups.get(step); if (group) group.push(k); else groups.set(step, [k]);
      low = Math.min(low, at[k + 1]); high = Math.max(high, at[k + 1]); reach = Math.max(reach, Math.abs(at[k]));
    }
    return {at, groups: [...groups].map(([step, list]) => [step, Uint32Array.from(list)]), span: reach * 2 || 1, tall: high - low || 1, middle: (high + low) / 2, drawn: {}};
  }).catch(error => { mine.delete(count); throw error; }));
  return mine.get(count);
}
function colour(step, light){
  if (step >= FLAME) { const warm = (step - FLAME) / 10; return `rgb(${Math.round(255 - 46 * warm)},${Math.round(158 - 107 * warm)},10)`; }
  const ink = light ? 255 - Math.round(step * 19 * .55) : step * 19;
  return `rgb(${ink},${ink},${ink})`;
}
// Pictures take turns, so the page can move between them.
let last = Promise.resolve();
const inTurn = job => { last = last.then(() => new Promise(done => setTimeout(() => { try { job(); } finally { done(); } }))); };

export default function Thumb({spec, count = 16000, light = false, angle: turned = 0, fill = .92, spins = true}){
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current, c = el.getContext('2d');
    const cell = spins ? el.closest('a') : null;
    let shape = null, inks = null, frame = 0, angle = turned, turning = false, asked = false, near = false, gone = false;
    const draw = () => {
      const width = el.clientWidth, height = el.clientHeight, ratio = Math.min(devicePixelRatio, 2);
      if (gone || !shape || !near || !width) return;
      const w = Math.round(width * ratio), h = Math.round(height * ratio), same = [w, h, ratio, turned, fill].join();
      if (el.width !== w || el.height !== h) { el.width = w; el.height = h; }
      const twin = shape.drawn[light];
      if (!spins && twin?.same === same && twin.el !== el) { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.drawImage(twin.el, 0, 0); return; }
      c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, width, height);
      const {at, span, tall, middle} = shape, scale = Math.min(width / span, height / tall) * fill;
      const cos = Math.cos(angle) * scale, sin = Math.sin(angle) * scale, x = width / 2, y = height / 2 + middle * scale;
      for (const [ink, list] of inks) {
        c.fillStyle = ink;
        for (const k of list) c.fillRect(x + at[k] * cos + at[k + 2] * sin, y - at[k + 1] * scale, 1, 1);
      }
      if (!spins) shape.drawn[light] = {same, el};
    };
    const spin = () => { angle += .012; draw(); frame = turning ? requestAnimationFrame(spin) : 0; };
    const start = () => { if (document.documentElement.dataset.motion === 'off') return; turning = true; frame ||= requestAnimationFrame(spin); };
    const stop = () => { turning = false; };
    // Nothing is worked out for a page that is hidden, and nothing is drawn until its section is almost in view.
    const ask = () => {
      asked = true;
      points(count, spec).then(made => {
        shape = made; inks = made.groups.map(([step, list]) => [colour(step, light), list]).sort(([a], [b]) => b < a ? -1 : b > a ? 1 : 0);
        if (near) inTurn(draw);
      }).catch(error => { asked = false; console.warn('Could not draw a project preview', error); });
    };
    const resize = new ResizeObserver(() => { if (!asked && el.clientWidth) ask(); draw(); }); resize.observe(el);
    const sight = new IntersectionObserver(seen => {
      if (!seen.some(it => it.isIntersecting)) return;
      sight.disconnect(); near = true; if (!asked && el.clientWidth) ask(); inTurn(draw);
    }, {rootMargin: '70% 0px'});
    sight.observe(el.closest('section') ?? el);
    // Phones take the graphics from a page in the background. Given back, the picture is empty, and so is its twin.
    const again = () => { if (shape) shape.drawn = {}; inTurn(draw); }; el.addEventListener('contextrestored', again);
    cell?.addEventListener('pointerenter', start); cell?.addEventListener('pointerleave', stop);
    cell?.addEventListener('focus', start); cell?.addEventListener('blur', stop);
    return () => {
      gone = true; turning = false; cancelAnimationFrame(frame); resize.disconnect(); sight.disconnect(); el.removeEventListener('contextrestored', again);
      cell?.removeEventListener('pointerenter', start); cell?.removeEventListener('pointerleave', stop);
      cell?.removeEventListener('focus', start); cell?.removeEventListener('blur', stop);
    };
  }, [spec, count, light, turned, fill, spins]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
