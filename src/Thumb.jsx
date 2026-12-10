// A small particle likeness of a project for the grid, drawn on a flat canvas. It turns while
// the pointer or keyboard is on it.
import React, {useEffect, useRef} from 'react';
import build from './build.js';

export default function Thumb({spec, count = 16000, light = false, angle: turned = 0, fill = .92, spins = true}){
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current, c = el.getContext('2d');
    const cell = spins ? el.closest('a') : null;
    let shape = null, frame = 0, angle = turned, turning = false, gone = false;
    const fire = i => {
      // The same spread the flame points take, held still.
      const a = (i * .6180339) % 1, b = (i * .7548776) % 1, v = a, u = b - .5, curl = Math.sin(v * 8 + b * 80) * .55 * v;
      const warm = Math.round(v * 10) / 10;
      return {x: u * 2.4 * (1 - .7 * v) + curl, y: v * 4.1 - 1.45, z: curl * .5, colour: `rgb(${Math.round(255 - 46 * warm)},${Math.round(158 - 107 * warm)},10)`};
    };
    const draw = () => {
      if (!shape) return;
      const width = el.clientWidth, height = el.clientHeight, ratio = Math.min(devicePixelRatio, 2);
      if (el.width !== Math.round(width * ratio)) { el.width = Math.round(width * ratio); el.height = Math.round(height * ratio); }
      c.setTransform(ratio, 0, 0, ratio, 0, 0); c.clearRect(0, 0, width, height);
      const {points, span, tall, middle} = shape, scale = Math.min(width / span, height / tall) * fill;
      const cos = Math.cos(angle), sin = Math.sin(angle);
      let colour = '';
      for (const p of points) {
        if (p.colour !== colour) c.fillStyle = colour = p.colour;
        c.fillRect(width / 2 + (p.x * cos + p.z * sin) * scale, height / 2 - (p.y - middle) * scale, 1, 1);
      }
    };
    const spin = () => { angle += .012; draw(); frame = turning ? requestAnimationFrame(spin) : 0; };
    const start = () => { if (document.documentElement.dataset.motion === 'off') return; turning = true; frame ||= requestAnimationFrame(spin); };
    const stop = () => { turning = false; };
    build(count, spec).then(made => {
      if (gone) return;
      const points = Array.from({length: count}, (_, i) => {
        if (made.tone[i] < -.5) return fire(i);
        // A few steps of grey: points of one colour are drawn together.
        const grey = Math.round(Math.min(1, Math.max(0, made.tone[i])) * 12) * 19;
        const ink = light ? 255 - Math.round(grey * .55) : grey;
        return {x: made.position[i * 3], y: made.position[i * 3 + 1], z: made.position[i * 3 + 2], colour: `rgb(${ink},${ink},${ink})`};
      });
      points.sort((a, b) => b.colour < a.colour ? -1 : b.colour > a.colour ? 1 : 0);
      let low = Infinity, high = -Infinity, reach = 0;
      for (const p of points) { low = Math.min(low, p.y); high = Math.max(high, p.y); reach = Math.max(reach, Math.abs(p.x)); }
      shape = {points, span: reach * 2 || 1, tall: high - low || 1, middle: (high + low) / 2};
      draw();
    }).catch(error => console.warn('Could not draw a project preview', error));
    const resize = new ResizeObserver(draw); resize.observe(el);
    cell?.addEventListener('pointerenter', start); cell?.addEventListener('pointerleave', stop);
    cell?.addEventListener('focus', start); cell?.addEventListener('blur', stop);
    return () => {
      gone = true; turning = false; cancelAnimationFrame(frame); resize.disconnect();
      cell?.removeEventListener('pointerenter', start); cell?.removeEventListener('pointerleave', stop);
      cell?.removeEventListener('focus', start); cell?.removeEventListener('blur', stop);
    };
  }, [spec, count, light, turned, fill, spins]);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
