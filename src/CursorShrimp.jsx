// A few small ink shrimp that follow the mouse, one behind another. When the mouse stops they
// settle around it. Only on devices with a mouse, and only while animations are on.
import React, {useEffect, useRef} from 'react';
import {gsap} from 'gsap';
import {createShrimp, drawShrimp, loadShrimp, steer} from './shrimp.js';

// How big each is (relative to the lead), and which painted shrimp it is.
const CAST = [[1, 1], [.86, 0], [.76, 2], [.66, 3]];

export default function CursorShrimp(){
  const canvas = useRef(null);

  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    const el = canvas.current, c = el.getContext('2d');
    let width = 0, height = 0, base = 0;
    const size = () => {
      const ratio = Math.min(devicePixelRatio, 2);
      width = innerWidth; height = innerHeight;
      el.width = width * ratio; el.height = height * ratio;
      c.setTransform(ratio, 0, 0, ratio, 0, 0);
      base = width < 760 ? 34 : 46;
    };
    size(); addEventListener('resize', size);
    // The browser took the graphics and gave them back empty.
    const again = () => { size(); loadShrimp(true).catch(() => {}); };
    el.addEventListener('contextrestored', again);

    // They start off the left edge and swim in once the mouse moves.
    const school = CAST.map(([scale, which], i) => createShrimp({x: -base * (3 + i * 2), y: height * .6, size: base * scale, heading: 0, which}));
    let pointer = null;
    const point = event => { if (event.pointerType === 'mouse') pointer = {x: event.clientX, y: event.clientY}; };
    const leave = () => { pointer = null; };
    addEventListener('pointermove', point, {passive: true});
    document.documentElement.addEventListener('mouseleave', leave);

    const tick = (time, deltaTime) => {
      const delta = Math.min(50, deltaTime) / 1000;
      c.clearRect(0, 0, width, height);
      school.forEach((s, i) => {
        if (pointer) {
          // The lead keeps a little behind and below the cursor; each other follows the one ahead.
          const lead = i ? school[i - 1] : null;
          const target = lead
            ? {x: lead.x - Math.cos(lead.heading) * lead.size * .95, y: lead.y - Math.sin(lead.heading) * lead.size * .95}
            : {x: pointer.x + base * .9, y: pointer.y + base * 1.1};
          steer(s, target, delta, Math.max(80, Math.hypot(target.x - s.x, target.y - s.y) * 1.2), 2.8, lead ? undefined : Math.PI);
        } else if (s.x > -s.size * 3) {
          // The mouse has left the window: they swim off the left edge.
          steer(s, {x: -base * 8, y: s.y}, delta, width * .5, 3);
        }
        if (s.x > -s.size * 2 && s.x < width + s.size * 2) drawShrimp(c, s, delta);
      });
    };
    let gone = false;
    loadShrimp().then(() => { if (!gone) gsap.ticker.add(tick); }).catch(error => console.warn('Could not load the shrimp', error));
    return () => {
      gone = true;
      gsap.ticker.remove(tick);
      removeEventListener('resize', size); el.removeEventListener('contextrestored', again);
      removeEventListener('pointermove', point);
      document.documentElement.removeEventListener('mouseleave', leave);
    };
  }, []);

  return <canvas className="cursor-shrimp" ref={canvas} aria-hidden="true"/>;
}
