// On the first screen, ink shrimp dart in from the right on curving paths and the name gathers in
// their wake. Once past the middle they are free: they follow the cursor (or finger), and wander
// until there is one. Scroll down and they leave the page clear: three come back small to tag along while the
// mouse is moving.
import React, {useEffect, useRef} from 'react';
import {gsap} from 'gsap';
import {createShrimp, drawShrimp, loadShrimp, meander, steer, stir} from './shrimp.js';
import inkName from './inkName.js';

// How big each is, and which painted shrimp it is.
const CAST = [[1, 1], [.74, 0], [.88, 2], [.94, 3], [.6, 0]];
const any = (from, to) => from + Math.random() * (to - from);

export default function ShrimpSchool({off = false}){
  const canvas = useRef(null);
  const resting = useRef(off);
  resting.current = off;

  useEffect(() => {
    const el = canvas.current, c = el.getContext('2d');
    let width = 0, height = 0, big = 0, small = 0;
    const size = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      width = innerWidth; height = innerHeight;
      el.width = width * ratio; el.height = height * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      big = width < height ? width * .2 : Math.min(140, width * .095, height * .17);
      small = width < 760 ? 36 : 62;
    };
    size(); addEventListener('resize', size);

    const school = CAST.map(([scale, which]) =>
      // Opened further down the page, they wait off the left edge.
      createShrimp({x: scrollY < 40 ? width * 1.3 : -small * 4, y: height * any(.45, .75), size: big * scale, which}));

    // A different curve across the screen for each, every visit.
    const enter = (s, i) => {
      const from = any(.08, .92) * height, to = any(.08, .92) * height, swing = any(.25, .55) * height * (Math.random() < .5 ? -1 : 1);
      s.path = {points: [[width + s.size * any(1, 2), from], [width * any(.65, .9), from + swing], [width * any(.2, .5), to - swing], [width * .05, to]],
        time: -i * any(.1, .26), lasts: any(2.1, 3.1), leaves: width * any(.22, .45)};
      [s.x, s.y] = s.path.points[0];
    };
    // Follow that curve in surges, a little off the line, until well past the middle.
    const swim = (s, delta) => {
      const path = s.path;
      if (path.time < 0) { path.time += delta; return; }
      s.wait = Math.min(s.wait, .6); stir(s, delta);
      path.time += delta * (.7 + 1.1 * s.energy);
      const u = Math.min(1, path.time / path.lasts);
      const [a, b, d, e] = path.points, at = k => (1 - u) ** 3 * a[k] + 3 * (1 - u) ** 2 * u * b[k] + 3 * (1 - u) * u * u * d[k] + u ** 3 * e[k];
      const x = at(0), y = at(1) + meander(s) * s.size * .3 * Math.sin(Math.PI * u);
      const dx = x - s.x, dy = y - s.y, moved = Math.hypot(dx, dy);
      if (moved > .3) {
        const turn = Math.atan2(dy, dx) - s.heading;
        s.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 7);
      }
      s.speed = Math.min(moved / delta, width * .5);
      s.x = x; s.y = y;
      if (u === 1 || s.x < path.leaves) s.path = null;
    };

    // Arriving at the top, they swim in.
    const name = inkName(document.querySelector('.pond p'), scrollY < 40);
    if (scrollY < 40) school.forEach(enter);

    let pointer = null, moved = -1e9;
    const point = event => {
      pointer = {x: event.clientX, y: event.clientY};
      if (event.pointerType === 'mouse') moved = performance.now();
    };
    addEventListener('pointermove', point, {passive: true});
    addEventListener('pointerdown', point, {passive: true});

    // Free swimming: crowd loosely round the cursor, or explore while there is none.
    // Each picks a new spot at its own odd moments.
    const roam = (s, i, delta) => {
      s.again = (s.again ?? 0) - delta;
      if (s.again <= 0 || s.pointed !== Boolean(pointer)) {
        s.again = any(.6, 2.4); s.pointed = Boolean(pointer);
        // Each keeps to its own side of the cursor, so they surround it rather than pile up.
        const side = i * Math.PI * 2 / CAST.length + any(-.5, .5), out = any(.9, 1.9) * big;
        s.spot = pointer ? {x: Math.cos(side) * out, y: Math.sin(side) * out} : {x: any(.08, .92) * width, y: any(.15, .9) * height};
      }
      const target = pointer ? {x: pointer.x + s.spot.x, y: pointer.y + s.spot.y} : s.spot;
      const far = Math.hypot(target.x - s.x, target.y - s.y);
      steer(s, target, delta, pointer ? Math.max(30, Math.min(width * .35, far * 1.5)) : width * .08, pointer ? 2.8 : 1.5);
      // Give each other room.
      for (const other of school) {
        const dx = s.x - other.x, dy = s.y - other.y, apart = Math.hypot(dx, dy), room = (s.size + other.size) * .7;
        if (other !== s && apart > 0 && apart < room) {
          s.x += dx / apart * (room - apart) * delta * 1.8; s.y += dy / apart * (room - apart) * delta * 1.8;
        }
      }
    };

    const tick = (time, deltaTime) => {
      if (resting.current) return;
      const delta = Math.min(50, deltaTime) / 1000;
      const away = scrollY > height * .3;
      c.clearRect(0, 0, width, height);
      name.draw(c, delta);
      school.forEach((s, i) => {
        const [scale] = CAST[i], tag = i < 3;
        const goal = !away ? big * scale : tag ? small * (1 - i * .12) : big * scale * .6;
        s.size += (goal - s.size) * Math.min(1, delta * (away ? 3.2 : 1.2));
        if (away) s.path = null;
        if (!away) {
          if (s.path) swim(s, delta);
          else roam(s, i, delta);
        } else if (!tag) {
          if (s.x > -s.size * 2) steer(s, {x: -width, y: s.y}, delta, width * .8, 2);
        } else if (pointer && performance.now() - moved < 3500) {
          // Tag along, a little behind and below the cursor, one after another.
          const lead = i ? school[i - 1] : null;
          const target = lead
            ? {x: lead.x - Math.cos(lead.heading) * lead.size * .9, y: lead.y - Math.sin(lead.heading) * lead.size * .9}
            : {x: pointer.x + small * .8, y: pointer.y + small * .9};
          steer(s, target, delta, Math.max(90, Math.hypot(target.x - s.x, target.y - s.y) * 1.1), 2.6);
        } else if (s.x > -s.size * 3) {
          // Left alone, they swim off the left edge, so the page stays clear.
          steer(s, {x: -small * 8, y: s.y + small}, delta, Math.max(height * .5, s.x * 1.4), 3.4);
        }
        // Not drawn before its entrance begins, or once well off screen.
        if (s.x > -s.size * 2 && s.x < width + s.size * 2) drawShrimp(c, s, delta);
      });
    };
    let gone = false;
    loadShrimp().then(() => { if (!gone) gsap.ticker.add(tick); })
      .catch(error => { console.warn('Could not load the shrimp', error); document.querySelector('.pond p')?.classList.add('is-formed'); });
    return () => {
      gone = true;
      gsap.ticker.remove(tick);
      removeEventListener('resize', size);
      removeEventListener('pointermove', point); removeEventListener('pointerdown', point);
      name.stop();
    };
  }, []);

  return <canvas className="shrimp" ref={canvas} hidden={off} aria-hidden="true"/>;
}
