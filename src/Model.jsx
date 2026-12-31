// A solid model to turn, take apart and look through: under the cursor it is ink. A new `id` turns one model
// into the next. Used in the hero and as one more view on each project page.
import React, {useEffect, useRef, useState} from 'react';
import {STARTS, retry, whenSeen} from './ui.jsx';

const KEYS = {ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1]};

// `after` is the design that comes next, built ahead of time. `onShown` is called once there is something to see.
export default function Model({id, name, motion, lift, back, free, after, covered = false, onShown, fallback = null, children}){
  const canvas = useRef(null), words = useRef(null), model = useRef(null), now = useRef(null), starts = useRef(1);
  const [can, setCan] = useState(null), [apart, setApart] = useState(false), [run, setRun] = useState(false);
  const [start, setStart] = useState(1), [failed, setFailed] = useState(false), [missing, setMissing] = useState(null);
  now.current = {id, motion, after, covered, onShown};
  useEffect(() => {
    let gone = false, made, soon, steady, callOff;
    const fail = () => { if (gone) return; model.current = null; clearTimeout(soon); made?.dispose(); made = null; setFailed(true); now.current.onShown?.(); };
    const again = () => { if (++starts.current <= STARTS) setStart(n => n + 1); else fail(); };
    // Built while the current one stands still and is being looked at, not while the ink is in the air or the page moves.
    const ahead = () => { if (scrollY > innerHeight * .4) soon = setTimeout(ahead, 800); else if (now.current.after) made.prepare(now.current.after); };
    // While the file is missing every design is drawn in particles.
    retry(() => import('./world/scene.js'), () => { if (!gone) { setMissing(true); now.current.onShown?.(); } }).then(({createModel}) => {
      if (gone) return;
      const {id, motion, covered} = now.current;
      made = model.current = createModel(canvas.current, {id, motion, lift, back, free,
        onReady: parts => {
          setCan(parts); setApart(false); setRun(false); setMissing(null); now.current.onShown?.();
          clearTimeout(soon); soon = setTimeout(ahead, 2400); steady ??= setTimeout(() => { starts.current = 1; }, 20000);
        },
        onLost: () => { model.current = null; clearTimeout(soon); clearTimeout(steady); setCan(null); callOff = whenSeen(again); },
        onMissing: id => { setMissing(id); now.current.onShown?.(); }, onFail: fail});
      made.cover(covered);
    }).catch(error => { console.warn('The model could not start', error); fail(); });
    return () => { gone = true; clearTimeout(soon); clearTimeout(steady); callOff?.(); model.current = null; made?.dispose(); };
  }, [start]);
  // The state is cleared first: `change` answers at once for a model that is already standing there.
  useEffect(() => { if (!model.current) return; setCan(parts => parts && (parts.id === id ? parts : {})); setApart(false); setRun(false); model.current.change(id); }, [id]);
  useEffect(() => { model.current?.motion(motion); }, [motion]);
  useEffect(() => { model.current?.cover(covered); }, [covered]);
  // Its room changes with the words, and in a low window with the height alone, because the name moves up.
  useEffect(() => {
    const fit = () => model.current?.fit(), watch = new ResizeObserver(fit);
    watch.observe(words.current); addEventListener('resize', fit);
    return () => { watch.disconnect(); removeEventListener('resize', fit); };
  }, []);

  const set = (open, going) => { setApart(open); setRun(going); model.current?.apart(open); model.current?.stride(going); };
  // With Alt, Ctrl or Cmd an arrow is the browser's: back, forward, or an end of the page.
  const key = event => { const by = !event.altKey && !event.ctrlKey && !event.metaKey && KEYS[event.key]; if (by && model.current) { event.preventDefault(); model.current.turn(...by); } };
  // Without its solid model a project is still drawn, in particles.
  const drawn = failed || missing === true || missing === id;
  return <div className={'model' + (can && !drawn ? ' is-ready' : '')}>
    {!failed && <canvas key={start} ref={canvas} tabIndex={drawn ? -1 : 0} role="application" aria-label={name + ' as a solid model. Drag or use the arrow keys to turn it.'} onKeyDown={key}
      // A mouse drag should not leave the arrow keys with the model instead of the page.
      onMouseDown={event => event.preventDefault()}/>}
    {drawn && <div className="model-drawn">{fallback}</div>}
    <div className="model-tools" ref={words}>
      {children}
      {!drawn && can?.apart && <button type="button" className="link" aria-pressed={apart} onClick={() => set(!apart, false)}>{apart ? 'Put it back' : 'Take it apart'}</button>}
      {!drawn && can?.stride && <button type="button" className="link" aria-pressed={run} onClick={() => set(false, !run)}>{run ? 'Stand still' : 'Make it run'}</button>}
      {run && <p className="note">An animation of the concept. Walking has not been validated.</p>}
    </div>
  </div>;
}
