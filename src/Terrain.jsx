// A landscape drawn in contour lines, seen at a slant. It is a drawing, not a map.
import React, {useEffect, useRef} from 'react';

const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, y){
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const land = (u, v) => {
  const raw = noise(u * 5 + 3, v * 4 + 1) * .65 + noise(u * 11, v * 9) * .27 + noise(u * 23, v * 19) * .08;
  const edge = Math.max(0, 1 - ((u - .5) ** 2 * 3.2 + (v - .55) ** 2 * 3.6));
  return Math.max(0, raw - .28) * edge * 1.8;
};
// Where a point of the ground lands on the canvas.
export const place = (u, v, h = land(u, v)) => [.5 + (u - .5) * (.62 + .7 * v), .12 + .8 * v ** 1.25 - h * .11 * (.5 + v)];

export default function Terrain(){
  const canvas = useRef(null);
  useEffect(() => {
    const el = canvas.current, c = el.getContext('2d');
    const draw = () => {
      const width = el.clientWidth, height = el.clientHeight, ratio = Math.min(devicePixelRatio, 2);
      if (!width) return;
      el.width = width * ratio; el.height = height * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      c.lineWidth = .8; c.strokeStyle = '#ffffff55';
      const across = 200, deep = 130;
      const grid = Array.from({length: deep + 1}, (_, j) => Array.from({length: across + 1}, (_, i) => land(i / across, j / deep)));
      for (let level = .02; level < 1; level += .038) {
        c.beginPath();
        for (let j = 0; j < deep; j++) for (let i = 0; i < across; i++) {
          const corners = [[i, j, grid[j][i]], [i + 1, j, grid[j][i + 1]], [i + 1, j + 1, grid[j + 1][i + 1]], [i, j + 1, grid[j + 1][i]]];
          const cuts = [];
          for (let k = 0; k < 4; k++) {
            const [ax, ay, a] = corners[k], [bx, by, b] = corners[(k + 1) % 4];
            if ((a < level) === (b < level)) continue;
            const t = (level - a) / (b - a);
            const [x, y] = place((ax + (bx - ax) * t) / across, (ay + (by - ay) * t) / deep, level);
            cuts.push([x * width, y * height]);
          }
          for (let k = 0; k + 1 < cuts.length; k += 2) { c.moveTo(...cuts[k]); c.lineTo(...cuts[k + 1]); }
        }
        c.stroke();
      }
    };
    const resize = new ResizeObserver(draw); resize.observe(el); el.addEventListener('contextrestored', draw);
    return () => { resize.disconnect(); el.removeEventListener('contextrestored', draw); };
  }, []);
  return <canvas ref={canvas} aria-hidden="true"/>;
}
