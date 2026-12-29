// A solid model to turn, take apart and look through: under the cursor it is ink. A new `id` turns one model
// into the next. Used in the hero and as one more view on each project page.
import React, {useEffect, useRef, useState} from 'react';

const KEYS = {ArrowLeft: [-.18, 0], ArrowRight: [.18, 0], ArrowUp: [0, .1], ArrowDown: [0, -.1]};

export default function Model({id, name, motion, lift, back, after, fallback = null, children}){
  const canvas = useRef(null), model = useRef(null), start = useRef(motion);
  const [can, setCan] = useState(null), [failed, setFailed] = useState(false), [apart, setApart] = useState(false), [run, setRun] = useState(false);
  start.current = motion;
  const first = useRef(id);
  useEffect(() => {
    let gone = false, made;
    import('./world/scene.js').then(({createModel}) => {
      if (gone) return;
      made = createModel(canvas.current, {id: first.current, motion: start.current, lift, back, onReady: parts => { model.current = made; made.motion(start.current); setCan(parts); setApart(false); setRun(false); if (after) made.prepare(after); }, onFail: () => { model.current = null; setFailed(true); }});
    }).catch(error => { console.warn('The model could not start', error); if (!gone) setFailed(true); });
    return () => { gone = true; model.current = null; made?.dispose(); };
  }, []);
  useEffect(() => { if (!model.current) return; model.current.change(id); setCan(parts => parts?.id === id ? parts : {}); }, [id, !!can]);
  useEffect(() => { model.current?.motion(motion); }, [motion]);

  const set = (open, going) => { setApart(open); setRun(going); model.current?.apart(open); model.current?.stride(going); };
  const key = event => { const by = KEYS[event.key]; if (by && model.current) { event.preventDefault(); model.current.turn(...by); } };
  if (failed) return <div className="model">{fallback}<div className="model-tools">{children}</div></div>;
  return <div className={'model' + (can ? ' is-ready' : '')}>
    <canvas ref={canvas} tabIndex={0} role="application" aria-label={name + ' as a solid model. Drag or use the arrow keys to turn it.'} onKeyDown={key}/>
    <div className="model-tools">
      {children}
      {can?.apart && <button type="button" className="link" aria-pressed={apart} onClick={() => set(!apart, false)}>{apart ? 'Put it back' : 'Take it apart'}</button>}
      {can?.stride && <button type="button" className="link" aria-pressed={run} onClick={() => set(false, !run)}>{run ? 'Stand still' : 'Make it run'}</button>}
      {run && <p className="note">An animation of the concept. Walking has not been validated.</p>}
    </div>
  </div>;
}
