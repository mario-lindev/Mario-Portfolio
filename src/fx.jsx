// The things that answer the cursor: cards that tilt and change picture with the angle,
// and link words that roll over.
import React, {useEffect, useRef} from 'react';
import {gsap} from 'gsap';

const still = () => document.documentElement.dataset.motion === 'off';
const clamp = gsap.utils.clamp(0, 1);
const ramp = v => { const t = clamp((v - .35) / .3); return t * t * (3 - 2 * t); };

// Sets --rx, --ry (tilt) and --mix (which picture) on an element.
// `anywhere` follows the pointer across the window; otherwise only while it is over the element.
export function useTilt({anywhere = false, depth = 18} = {}){
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    const hovers = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const goal = {x: 0, y: 0, mix: 0}, now = {x: 0, y: 0, mix: 0};
    let seen = true;
    const point = event => {
      const box = el.getBoundingClientRect();
      const x = anywhere ? event.clientX / innerWidth : (event.clientX - box.left) / box.width;
      const y = anywhere ? event.clientY / innerHeight : (event.clientY - box.top) / box.height;
      goal.x = clamp(x) - .5; goal.y = clamp(y) - .5; goal.mix = ramp(x);
    };
    const leave = () => { goal.x = goal.y = goal.mix = 0; };
    const from = anywhere ? window : el;
    if (hovers) { from.addEventListener('pointermove', point, {passive: true}); if (!anywhere) el.addEventListener('pointerleave', leave); }
    const watch = new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; });
    watch.observe(el);
    const show = () => {
      el.style.setProperty('--ry', (now.x * depth).toFixed(2) + 'deg');
      el.style.setProperty('--rx', (-now.y * depth * .7).toFixed(2) + 'deg');
      el.style.setProperty('--mix', now.mix.toFixed(3));
    };
    const tick = (time, delta) => {
      // Without animations a card lies flat and shows its first picture, not one caught half way.
      if (still()) { if (now.x || now.y || now.mix) { leave(); Object.assign(now, goal); show(); } return; }
      if (!seen) return;
      // With no mouse, the card turns by itself.
      if (!hovers) { const swing = Math.sin(time * 1.1); goal.x = swing * .35; goal.mix = ramp(.5 + swing * .3); }
      const k = 1 - Math.exp(-delta / 1000 * 9);
      let moved = 0;
      for (const key of ['x', 'y', 'mix']) { const step = (goal[key] - now[key]) * k; now[key] += step; moved += Math.abs(step); }
      if (moved < .0004) return;
      show();
    };
    gsap.ticker.add(tick);
    return () => { gsap.ticker.remove(tick); watch.disconnect(); from.removeEventListener('pointermove', point); el.removeEventListener('pointerleave', leave); };
  }, [anywhere, depth]);
  return ref;
}

// Two pictures cut into fine ribs, like a lenticular print.
export function Lenticular({front, back, anywhere, depth, className = ''}){
  const ref = useTilt({anywhere, depth});
  return <div className={'lent ' + className} ref={ref}>
    <div className="lent-card">
      <div className="lent-face">{front}</div>
      <div className="lent-face lent-back" aria-hidden="true">{back}</div>
      <div className="lent-gloss" aria-hidden="true"/>
    </div>
  </div>;
}

// Each letter slides up and its twin follows it in.
export function Roll({children}){
  return <span className="roll"><span className="unseen">{children}</span>
    <span aria-hidden="true">{[...children].map((c, i) => <span key={i} className="roll-char" style={{'--i': i}} data-char={c === ' ' ? ' ' : c}>{c === ' ' ? ' ' : c}</span>)}</span></span>;
}
