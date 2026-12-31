import React, {Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './site.css';
import './theme.css';
import {SceneBoundary, retry, useMotion} from './ui.jsx';
import Home from './Home.jsx';
import Model from './Model.jsx';
import {Roll} from './fx.jsx';
import {LINKEDIN, projects} from './projects.js';

const RESUME = 'https://resume.mariolin.com/';
const Thumb = lazy(() => retry(() => import('./Thumb.jsx')));
// What each grid likeness is made from: the project's first view.
const likeness = project => project.views[0];

const Out = ({href, children}) => <a className="link" href={href} target="_blank" rel="noreferrer">{children}</a>;

const Touch = ({label, live, children}) => <div className="touch" tabIndex={live ? 0 : undefined} role={live ? 'application' : undefined}
  aria-label={live ? label + '. Drag or use the arrow keys to orbit it.' : undefined}>{children}</div>;

// The address says which screen: the front page, the grid, or one project.
function screenFor(hash){
  if (hash === '#projects') return {name: 'grid', title: 'All projects'};
  const project = hash.startsWith('#project/') && projects.find(p => p.id === hash.slice(9));
  return project ? {name: 'project', project, title: project.name} : {name: 'home'};
}
const keyOf = screen => screen.name + (screen.project?.id ?? ''), TITLE = document.title;
// Every step in the browser's history carries a mark, and how far down it was left is kept with it, through a reload
// too. (Some browsers refuse to store anything. There a reload starts at the top.)
const note = more => { try { history.replaceState({...history.state, ...more}, ''); } catch {} };
const mark = () => { const at = history.state?.at ?? Date.now(); if (!history.state?.at) note({at}); return at; };
const places = () => { try { return new Map(JSON.parse(sessionStorage.getItem('places')).filter(([, place]) => Array.isArray(place))); } catch { return new Map(); } };
// The page gets longer or shorter when a phone is turned, a window resized or the animations switched. A place left
// before that is found again as the same part of the front page, equally far down that part.
function measure(){
  const {clientWidth, clientHeight, scrollHeight, dataset} = document.documentElement;
  const parts = [...document.querySelectorAll('.home:not([hidden]) > :is(section:not(.hero), footer)')];
  return {size: [clientWidth, clientHeight, dataset.motion].join(), edges: [0, ...parts.map(it => it.getBoundingClientRect().top + scrollY), scrollHeight]};
}
const find = ([top, was, n, share]) => { const {size, edges} = measure(); return !was || was === size ? top : edges[n] + share * (edges[n + 1] - edges[n]); };
// Where the part of the page that the address asks for begins.
const asked = () => { const it = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); return it ? it.getBoundingClientRect().top + scrollY : 0; };
function useScreen(){
  const [screen, setScreen] = useState(() => screenFor(location.hash)), key = keyOf(screen) + (screen.visit ?? '');
  // `step` is where the page stands. On the way to another one the browser scrolls too soon, and that is not where
  // anyone left it.
  const left = useRef(null), step = useRef(0), shown = useRef(''), address = useRef('');
  left.current ??= places();
  const stand = at => { step.current = at; left.current.set(at, [scrollY]); };
  const leave = () => {
    const place = left.current.get(step.current); if (place?.length !== 1) return;
    const {size, edges} = measure(), n = edges.filter(edge => edge <= place[0]).length - 1;
    place.push(size, n, (place[0] - edges[n]) / (edges[n + 1] - edges[n]));
  };
  // Where this step was left, or else where the address points. Once more in the next frame, because a glide that is
  // stopped on its way still moves the page a little. A late frame leaves the page alone: someone may be scrolling by then.
  const land = at => {
    const place = left.current.get(at), top = place ? find(place) : asked();
    const from = performance.now(), go = () => { scrollTo({top, behavior: 'instant'}); stand(at); }; go();
    requestAnimationFrame(() => { if (history.state?.at === at && performance.now() - from < 100) go(); });
  };
  useEffect(() => {
    const keep = () => { if (history.state?.at === step.current) stand(step.current); };
    // (Other visits in the same tab keep theirs.)
    const save = () => { leave(); try { sessionStorage.setItem('places', JSON.stringify([...new Map([...places(), ...left.current])])); } catch {} };
    const change = () => {
      leave(); address.current = location.hash;
      const known = history.state?.at, at = mark(), next = screenFor(location.hash), here = keyOf(next) === shown.current;
      // The same project at another step opens anew, so its text is open or closed as it was then.
      if (here && next.project && known && known !== step.current) next.visit = at;
      setScreen(was => keyOf(was) === keyOf(next) && !next.visit ? was : next);
      // Another part of the front page: a link glides there by itself, Back and Forward land at once.
      if (here && !next.visit) known ? land(at) : stand(at);
    };
    // Someone can go back several steps at once and end at the same address. Only this tells of it then.
    const jump = () => { const at = history.state?.at; if (at && at !== step.current && location.hash === address.current) change(); };
    addEventListener('scroll', keep, {passive: true}); addEventListener('resize', keep); addEventListener('hashchange', change); addEventListener('popstate', jump);
    addEventListener('pagehide', save); document.addEventListener('visibilitychange', save);
    return () => {
      removeEventListener('scroll', keep); removeEventListener('resize', keep); removeEventListener('hashchange', change); removeEventListener('popstate', jump);
      removeEventListener('pagehide', save); document.removeEventListener('visibilitychange', save);
    };
  }, []);
  // A new screen starts at its top, or at the part of the front page it was asked for. The browser's own Back lands
  // where that screen was left, so nobody scrolls down to the projects twice.
  useLayoutEffect(() => {
    const at = mark(); shown.current = keyOf(screen); address.current = location.hash;
    document.title = screen.title ? screen.title + ' — Mario Lin' : TITLE;
    // Unless someone pressed again, and the next screen is already on its way.
    if (keyOf(screenFor(location.hash)) === keyOf(screen)) land(at);
  }, [key]);
  return screen;
}

// A photo is shown once it is here, so nothing empty ever covers a drawing. One that does not arrive is asked for again.
function Photo({src, alt}){
  const [here, setHere] = useState('');
  useEffect(() => {
    let gone = false;
    retry(() => gone || new Promise((done, miss) => { const image = new Image(); image.onload = done; image.onerror = miss; image.src = src; }))
      .then(() => { if (!gone) setHere(src); }, () => {});
    return () => { gone = true; };
  }, [src]);
  return here && <img src={here} alt={alt}/>;
}

// The room a solid model may fill: below the menu, and above the words at its foot where the picture is low.
function room(){
  const box = document.querySelector('.touch .model'), tall = box?.offsetHeight;
  if (!tall) return null;
  // Beside the words the picture stays at the top of the window; above them it moves with the page.
  const stays = getComputedStyle(box.parentElement).position === 'sticky', top = stays ? 0 : box.getBoundingClientRect().top + scrollY;
  const menu = document.querySelector('.nav nav').getBoundingClientRect().bottom + 16;
  return {from: Math.max(6, menu - top) / tall, to: box.querySelector('.model-tools').offsetTop / tall, tight: tall < 480};
}

function Chapter({project, views, live, late, motion, solid, setSolid}){
  const {id, name, line, text, links, files = []} = project;
  const [view, setView] = useState(views.current[id] ?? project.views[0].id);
  const at = projects.indexOf(project), next = projects[(at + 1) % projects.length];
  // Kept with this step in the history, so Back finds the page as tall as it was left.
  const [open, setOpen] = useState(() => Boolean(history.state?.open));
  const read = () => { note({open: !open}); setOpen(!open); };
  const [original, setOriginal] = useState(false);
  const shown = project.views.find(v => v.id === view);
  const choose = next => {
    setSolid(false); setView(next); views.current[id] = next;
    // On a low screen the note that comes with a view would stand below the edge.
    requestAnimationFrame(() => document.querySelector('.copy .note')?.scrollIntoView({block: 'nearest'}));
  };
  useEffect(() => () => setSolid(false), []);
  // Without its drawing, or while that is late, a project shows its photo. One that has none shows its flat likeness.
  const bare = !live || late, image = shown.original ?? (bare && project.views.find(v => v.original)?.original);
  // (Only the stage can make the biped run. Its likeness stands still.)
  const flat = <SceneBoundary><Suspense fallback={null}><Thumb spec={shown.run ? project.views[0] : shown} count={36000} spins={false}/></Suspense></SceneBoundary>;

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
        <button type="button" className="link" aria-expanded={open} aria-controls={id + '-more'} onClick={read}>{open ? 'Less' : 'Read more'}</button>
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
    {solid ? <div className="touch"><Model id={id} name={name} motion={motion} back={1.05} free={room} fallback={flat}/></div>
    : <Touch live={live} label={name + ' drawn in particles, ' + shown.label}>
        {image && (original || bare) && <Photo src={image} alt={name + ', ' + shown.label}/>}
        {!image && !live && flat}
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
  const [failed, setFailed] = useState(false), [late, setLate] = useState(false), [Stage, setStage] = useState(null);
  // The solid view has a scene of its own, so the particles rest while it is open.
  // Kept as that project's id, so the next project never starts by building one.
  const [solid, setSolid] = useState(null);
  const screen = useScreen();
  const stage = useRef(null), asking = useRef(false);
  const views = useRef({});
  const live = !failed;
  // What stands in for a drawing stays until that one is here, so it counts as late too.
  const fail = useCallback(() => { setFailed(true); setLate(true); }, []);
  const home = screen.name === 'home';
  // The particle drawings get ready in the background once the front page has settled, then stay, so a project
  // opens with its drawing in place.
  const [staged, setStaged] = useState(!home);
  useEffect(() => {
    if (!home) { setStaged(true); return; }
    const id = setTimeout(() => setStaged(true), 5000);
    return () => clearTimeout(id);
  }, [home]);
  // While their file is missing the pictures stand in. If it never comes they stay, and the next screen asks again.
  useEffect(() => {
    if (!staged || Stage || asking.current) return;
    asking.current = true;
    retry(() => import('./StoryStage.jsx'), fail)
      .then(file => { setStage(() => file.default); setFailed(false); }, error => console.warn('The drawings could not start', error))
      .finally(() => { asking.current = false; });
  }, [staged, screen]);
  // That file can keep someone waiting as well. Once it is here, the stage says when its drawing is.
  useEffect(() => {
    if (home || Stage) return;
    const id = setTimeout(() => setLate(true), 2000);
    return () => clearTimeout(id);
  }, [home, Stage]);
  // Only this link may put the focus on the page as a whole. Otherwise every click on an empty spot would, and the
  // next Tab would start from the top.
  const skip = event => {
    event.preventDefault(); const main = stage.current;
    main.tabIndex = -1; main.focus(); main.addEventListener('blur', () => main.removeAttribute('tabindex'), {once: true});
  };

  return <div className={'portfolio' + (live ? '' : ' is-static')}>
    <a className="skip-link" href="#main" onClick={skip}>Skip to content</a>
    <Nav home={home}/>
    {/* Says which screen came, to someone who listens to the page. */}
    <p className="unseen" role="status">{screen.title ?? 'Front page'}</p>

    <main id="main" ref={stage}>
      {live && Stage && <div className="stage">
        <SceneBoundary onFail={fail}><Stage story={stage} views={views} motion={motion} onLate={setLate} onFail={fail}/></SceneBoundary>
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

      {screen.name === 'project' && <Chapter key={screen.project.id + (screen.visit ?? '')} project={screen.project} views={views} live={live} late={late} motion={motion} solid={solid === screen.project.id} setSolid={on => setSolid(on ? screen.project.id : null)}/>}
    </main>
  </div>;
}
createRoot(document.getElementById('root')).render(<App/>);
