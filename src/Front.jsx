// The front page: one screen, no scrolling. Every project stands on its own stone in the water;
// choosing one flies the camera there and sets its words beside it.
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {LINKEDIN, projects} from './projects.js';
import {languages, latestPost, organizations, school} from './profile.js';
import {MusicButton} from './ui.jsx';
import CursorShrimp from './CursorShrimp.jsx';

const SOURCE = 'https://github.com/mario-lindev/Mario-Portfolio';
const out = {target: '_blank', rel: 'noreferrer'};
// Models that can be opened up, and the one that can run.
const OPENS = new Set(['hound', 'capstan', 'signalguard', 'work']);
const Out = ({href, children}) => <a className="link" href={href} {...out}>{children}</a>;

function Project({project, world}){
  const {id, name, line, text, links, files = []} = project;
  const [open, setOpen] = useState(false), [apart, setApart] = useState(false), [run, setRun] = useState(false);
  const next = projects[(projects.indexOf(project) + 1) % projects.length];
  const take = () => { const on = !apart; setApart(on); setRun(false); world.current?.stride(id, false); world.current?.apart(id, on); };
  const go = () => { const on = !run; setRun(on); setApart(false); world.current?.apart(id, false); world.current?.stride(id, on); };
  return <div className="words project" key={id}>
    <a className="link back" href="#">← All projects</a>
    <h1>{name}</h1>
    <p className="line">{line}</p>
    <div className="actions">
      {world.current && OPENS.has(id) && <button type="button" className="pill" aria-pressed={apart} onClick={take}>{apart ? 'Put it back' : 'Take it apart'}</button>}
      {world.current && id === 'capstan' && <button type="button" className="pill" aria-pressed={run} onClick={go}>{run ? 'Stand still' : 'Make it run'}</button>}
      <button type="button" className="link" aria-expanded={open} aria-controls="project-more" onClick={() => setOpen(o => !o)}>{open ? 'Less' : 'Read more'}</button>
      <a className="link" href={'#project/' + next.id}>Next: {next.name} →</a>
    </div>
    {run && <p className="note">An animation of the concept. Walking has not been validated.</p>}
    <div id="project-more" className="more" hidden={!open}>
      {text.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
      <div className="actions">
        {links.map(([href, label]) => <Out key={label} href={href}>{label}</Out>)}
        {files.map(([href, label]) => <a key={href} className="link" href={href} download>{label}</a>)}
        <a className="link" href={'#particles/' + id}>See it in particles</a>
      </div>
    </div>
  </div>;
}

const About = () => <div className="words about">
  <a className="link back" href="#">← Back to the water</a>
  <h1>Ninth grade. Robots, software and a hackathon.</h1>
  <dl>
    <div><dt>School</dt><dd><strong>{school.name}</strong><span>{school.detail}</span></dd></div>
    <div><dt>Organizations</dt><dd>{organizations.map(o => <span key={o.name}>{o.url ? <a className="link" href={o.url} {...out}>{o.name}</a> : <strong>{o.name}</strong>}, {o.detail.toLowerCase()}</span>)}</dd></div>
    <div><dt>Languages</dt><dd><strong>{languages}</strong></dd></div>
    {latestPost && <div><dt>Latest post</dt><dd><span>“{latestPost.text}”</span><Out href={latestPost.url}>Read it on LinkedIn</Out></dd></div>}
  </dl>
  <div className="actions"><Out href={LINKEDIN}>LinkedIn</Out><Out href={SOURCE}>GitHub</Out><a className="link" href="https://resume.mariolin.com/">Résumé</a></div>
  <p className="note">San Jose, California. Shrimp from a painting by Qi Baishi (1864–1957).</p>
</div>;

export default function Front({shown, place, motion, setMotion}){
  const canvas = useRef(null), world = useRef(null), tag = useRef(null), first = useRef(place);
  const [ready, setReady] = useState(false), [failed, setFailed] = useState(false), [hover, setHover] = useState(null);
  const project = projects.find(p => p.id === place), home = shown && !place;
  const start = useRef({motion, shown});
  // The scene is built the first time this page is on screen, then kept.
  const [wanted, setWanted] = useState(shown);
  useEffect(() => { if (shown) setWanted(true); }, [shown]);

  useEffect(() => {
    if (!wanted) return;
    let gone = false, made;
    import('./world/scene.js').then(({createWorld}) => {
      if (gone) return;
      made = createWorld(canvas.current, {motion: start.current.motion, onReady: () => { world.current = made; setReady(true); }, onPick: id => { location.hash = '#project/' + id; }, onHover: setHover, onFail: () => { world.current = null; setFailed(true); }});
      made.go(first.current, true); made.show(start.current.shown);
    }).catch(error => { console.warn('The 3D view could not start', error); if (!gone) setFailed(true); });
    return () => { gone = true; world.current = null; made?.dispose(); };
  }, [wanted]);
  first.current = place; start.current = {motion, shown};
  useEffect(() => { if (!ready) return; setHover(null); world.current?.go(place); }, [place, ready]);
  useEffect(() => { world.current?.show(shown); }, [shown, ready]);
  useEffect(() => { world.current?.motion(motion); }, [motion, ready]);

  // The name of the stone under the pointer hangs above it.
  const named = hover && projects.find(p => p.id === hover);
  useEffect(() => {
    if (!hover || !world.current) return;
    let id; const follow = () => { const at = world.current?.above(hover); if (at && tag.current) tag.current.style.transform = `translate(${at[0]}px, ${at[1]}px) translate(-50%, -100%)`; id = requestAnimationFrame(follow); };
    follow(); return () => cancelAnimationFrame(id);
  }, [hover]);

  // Left and right step through the projects; Escape goes back.
  useEffect(() => {
    if (!shown) return;
    const key = event => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.target.closest?.('input, textarea')) return;
      if (event.key === 'Escape' && place) location.hash = '';
      const step = {ArrowRight: 1, ArrowLeft: -1}[event.key]; if (!step) return;
      const at = projects.findIndex(p => p.id === place), to = at < 0 ? (step > 0 ? 0 : projects.length - 1) : (at + step + projects.length) % projects.length;
      event.preventDefault(); location.hash = '#project/' + projects[to].id;
    };
    addEventListener('keydown', key); return () => removeEventListener('keydown', key);
  }, [shown, place]);

  const point = useCallback(id => { setHover(id); world.current?.hint(id); }, []);
  return <section className={'world' + (ready ? ' is-ready' : '') + (place ? ' is-near' : '') + (failed ? ' is-flat' : '')} hidden={!shown} aria-label="Mario Lin’s projects">
    <img className="world-still" src="/images/world.jpg" alt="Nine stone islands on still water under ink-wash mountains, each holding one of Mario’s projects"/>
    {!failed && <canvas ref={canvas} aria-hidden="true"/>}
    {shown && motion && <CursorShrimp/>}
    {!place && <div className="words intro">
      <h1>Mario Lin</h1>
      <p className="line">I build robots and software.</p>
      <p>Ninth grader at Leland High School in San Jose. Pick an island to visit it.</p>
    </div>}
    {project && <Project key={project.id} project={project} world={world}/>}
    {place === 'about' && <About/>}
    {named && !place && <span className="tag" ref={tag} aria-hidden="true">{named.name}</span>}
    <footer className="dock">
      <nav aria-label="Projects"><ul>
        {projects.map(p => <li key={p.id}><a href={'#project/' + p.id} aria-current={p.id === place ? 'page' : undefined} className={p.id === hover ? 'is-hover' : undefined}
          onPointerEnter={() => home && point(p.id)} onPointerLeave={() => home && point(null)} onFocus={() => home && point(p.id)} onBlur={() => home && point(null)}>{p.name}</a></li>)}
      </ul></nav>
      <div className="dock-more"><MusicButton/><button type="button" onClick={() => setMotion(value => !value)} aria-pressed={motion}>Motion {motion ? 'on' : 'off'}</button></div>
    </footer>
  </section>;
}
