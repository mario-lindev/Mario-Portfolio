import React, {Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './site.css';
import './theme.css';
import {SceneBoundary, useMotion} from './ui.jsx';
import Home from './Home.jsx';
import Model from './Model.jsx';
import {Roll} from './fx.jsx';
import {LINKEDIN, projects} from './projects.js';

const RESUME = 'https://resume.mariolin.com/';
const StoryStage = lazy(() => import('./StoryStage.jsx'));
const Thumb = lazy(() => import('./Thumb.jsx'));
// What each grid likeness is made from: the project's first view.
const likeness = project => project.views[0];

const Out = ({href, children}) => <a className="link" href={href} target="_blank" rel="noreferrer">{children}</a>;

const Touch = ({label, live, children}) => <div className="touch" tabIndex={live ? 0 : undefined} role={live ? 'application' : undefined}
  aria-label={live ? label + '. Drag or use the arrow keys to orbit it.' : undefined}>{children}</div>;

// The address says which screen: the front page, the grid, or one project.
function screenFor(hash){
  if (hash === '#projects') return {name: 'grid'};
  const project = hash.startsWith('#project/') && projects.find(p => p.id === hash.slice(9));
  return project ? {name: 'project', project} : {name: 'home'};
}
function useScreen(){
  const [screen, setScreen] = useState(() => screenFor(location.hash));
  useEffect(() => {
    const change = () => setScreen(screenFor(location.hash));
    addEventListener('hashchange', change);
    return () => removeEventListener('hashchange', change);
  }, []);
  // A new screen starts at its top; coming back from the projects lands on the page they came from.
  const key = screen.name + (screen.project?.id ?? '');
  useLayoutEffect(() => {
    const target = screen.name === 'home' && location.hash.length > 1 && document.getElementById(location.hash.slice(1));
    scrollTo({top: target ? target.getBoundingClientRect().top + scrollY : 0, behavior: 'instant'});
  }, [key]);
  return screen;
}

// The room a solid model may fill: below the menu, and above the words at its foot where the picture is low.
function room(){
  const box = document.querySelector('.touch .model'), tall = box?.offsetHeight;
  if (!tall) return null;
  const top = box.getBoundingClientRect().top + scrollY, menu = document.querySelector('.nav nav').getBoundingClientRect().bottom + 16;
  return {from: Math.max(6, menu - top) / tall, to: box.querySelector('.model-tools').offsetTop / tall, tight: tall < 480};
}

function Chapter({project, views, live, motion, solid, setSolid}){
  const {id, name, line, text, links, files = []} = project;
  const [view, setView] = useState(views.current[id] ?? project.views[0].id);
  const at = projects.indexOf(project), next = projects[(at + 1) % projects.length];
  const [open, setOpen] = useState(false);
  const [original, setOriginal] = useState(false);
  const shown = project.views.find(v => v.id === view);
  const choose = next => { setSolid(false); setView(next); views.current[id] = next; };
  useEffect(() => () => setSolid(false), []);
  const image = shown.original ?? (!live && project.views.find(v => v.original)?.original);

  return <section id={'chapter-' + id} data-stop={solid ? undefined : id} className="panel chapter" aria-labelledby={id + '-title'}>
    <div className="copy">
      <a className="link back" href="#projects">← All projects</a>
      <h1 id={id + '-title'}>{name}</h1>
      <p>{line}</p>
      {live && <div className="choices" role="group" aria-label={name + ' views'}>
        {project.views.map(v => <button key={v.id} type="button" aria-pressed={!solid && view === v.id} onClick={() => choose(v.id)}>{v.label}</button>)}
        <button type="button" aria-pressed={solid} onClick={() => setSolid(true)}>Solid</button>
      </div>}
      {!solid && shown.note && <p className="note">{shown.note}</p>}
      <div className="actions">
        <button type="button" className="link" aria-expanded={open} aria-controls={id + '-more'} onClick={() => setOpen(o => !o)}>{open ? 'Less' : 'Read more'}</button>
        {live && !solid && shown.original && <button type="button" className="link" aria-pressed={original} onClick={() => setOriginal(o => !o)}>{original ? 'Back to particles' : 'Show original'}</button>}
      </div>
      <div id={id + '-more'} className="more" hidden={!open}>
        {text.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
        <div className="actions">
          {links.map(([href, label]) => <Out key={label} href={href}>{label}</Out>)}
          {files.map(([href, label]) => <a key={href} className="link" href={href} download>{label}</a>)}
        </div>
      </div>
      <a className="link next" href={'#project/' + next.id}>Next: {next.name} →</a>
    </div>
    {solid ? <div className="touch"><Model id={id} name={name} motion={motion} back={1.05} free={room} fallback={<SceneBoundary><Suspense fallback={null}><Thumb spec={shown} count={36000} spins={false}/></Suspense></SceneBoundary>}/></div>
    : <Touch live={live} label={name + ' drawn in particles, ' + shown.label}>
        {image && (original || !live) && <img src={image} alt={name + ', ' + shown.label} loading="lazy"/>}
      </Touch>}
  </section>;
}

// The floating black menu.
function Nav({home}){
  const [open, setOpen] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => {
    const scrolled = () => setDown(scrollY > 120), close = () => setOpen(false);
    scrolled();
    addEventListener('scroll', scrolled, {passive: true}); addEventListener('hashchange', close);
    return () => { removeEventListener('scroll', scrolled); removeEventListener('hashchange', close); };
  }, []);
  return <header className="nav">
    <div className={'nav-panel' + (home && !down ? '' : ' is-compact') + (open ? ' is-open' : '')}>
      <nav aria-label="Main navigation">
        <a className="button" href="#work"><Roll>Work</Roll></a>
        <a className="button" href={RESUME}><Roll>Résumé</Roll></a>
        <a className="button light" href={LINKEDIN} target="_blank" rel="noreferrer"><Roll>Connect</Roll></a>
        <button type="button" className="burger" aria-expanded={open} aria-controls="menu" aria-label="Menu" onClick={() => setOpen(o => !o)}><span/><span/></button>
      </nav>
      <div className="nav-menu" id="menu" inert={!open}><div>
        {[['#projects', 'All projects'], ['#about', 'About'], ['#contact', 'Contact']].map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}><Roll>{label}</Roll></a>)}
      </div></div>
      <p className="nav-about"><span>Ninth grader at Leland High School, building robots and software in San Jose.</span></p>
    </div>
    <a className="nav-tile" href="#"><span className="mark" aria-hidden="true"/>Mario Lin</a>
  </header>;
}

function App(){
  const [motion, setMotion] = useMotion();
  const [failed, setFailed] = useState(false);
  // The solid view has a scene of its own, so the particles rest while it is open.
  // Kept as that project's id, so the next project never starts by building one.
  const [solid, setSolid] = useState(null);
  const screen = useScreen();
  const stage = useRef(null);
  const views = useRef({});
  const live = !failed;
  const fail = useCallback(() => setFailed(true), []);
  const home = screen.name === 'home';
  // The particle drawings get ready in the background once the front page has settled, then stay, so a project
  // opens with its drawing in place.
  const [staged, setStaged] = useState(!home);
  useEffect(() => {
    if (!home) { setStaged(true); return; }
    const id = setTimeout(() => setStaged(true), 5000);
    return () => clearTimeout(id);
  }, [home]);

  return <div className={'portfolio' + (live ? '' : ' is-static')}>
    <a className="skip-link" href="#main" onClick={event => { event.preventDefault(); stage.current.focus(); }}>Skip to content</a>
    <Nav home={home}/>

    <main id="main" ref={stage} tabIndex={-1}>
      {live && staged && <div className="stage">
        <SceneBoundary onFail={fail}><Suspense fallback={null}><StoryStage story={stage} views={views} motion={motion} onFail={fail}/></Suspense></SceneBoundary>
      </div>}

      {/* The front page stays in place while the projects are open, so the music carries on. */}
      <Home shown={home} motion={motion} setMotion={setMotion}/>

      {screen.name === 'grid' && <section className="gallery" aria-labelledby="gallery-title">
        <h1 id="gallery-title" className="unseen">All projects</h1>
        <ul>
          {projects.map((project, i) => <li key={project.id} style={{'--i': i}}>
            <a href={'#project/' + project.id}>
              <SceneBoundary fallback={<canvas aria-hidden="true"/>}><Suspense fallback={<canvas aria-hidden="true"/>}><Thumb spec={likeness(project)}/></Suspense></SceneBoundary>
              <span>{project.name}</span>
            </a>
          </li>)}
          <li style={{'--i': projects.length}}><a className="gallery-back" href="#work">← Back</a></li>
        </ul>
      </section>}

      {screen.name === 'project' && <Chapter key={screen.project.id} project={screen.project} views={views} live={live} motion={motion} solid={solid === screen.project.id} setSolid={on => setSolid(on ? screen.project.id : null)}/>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
