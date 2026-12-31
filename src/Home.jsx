// The front page: a model to turn, where I spend my time, the work, and how to reach me.
import React, {Suspense, lazy, useEffect, useRef, useState} from 'react';
import {gsap} from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {SplitText} from 'gsap/SplitText';
import {CustomEase} from 'gsap/CustomEase';
import {Lenticular, Roll, useTilt} from './fx.jsx';
import Terrain, {place} from './Terrain.jsx';
import {LINKEDIN, projects} from './projects.js';
import {languages, latestPost, organizations, school} from './profile.js';
import {MusicButton, SceneBoundary, retry} from './ui.jsx';
import CursorShrimp from './CursorShrimp.jsx';
import Model from './Model.jsx';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
CustomEase.create('swift', '0.625,0.05,0,1');

const Thumb = lazy(() => retry(() => import('./Thumb.jsx')));
const SOURCE = 'https://github.com/mario-lindev/Mario-Portfolio';
const RESUME = 'https://resume.mariolin.com/';
const PAINTING = '/images/qi-baishi-shrimp.webp';
const out = {target: '_blank', rel: 'noreferrer'};
const NUMBERS = {7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve'};

const Likeness = props => <SceneBoundary><Suspense fallback={null}><Thumb count={36000} fill={.82} spins={false} {...props}/></Suspense></SceneBoundary>;

// The two pictures on each work card: as it is, then another way of seeing it.
const SECOND = {hound: 'rover', capstan: 'apart', work: 'above', signalguard: 'apart'};
// The view on the front of the card, where it is not the first.
const FIRST = {hound: 'photo'};
function faces(project){
  const first = project.views.find(v => v.id === FIRST[project.id]) ?? project.views[0];
  const other = project.views.find(v => v.id === SECOND[project.id]) ?? first;
  const front = <Likeness spec={first}/>;
  return {front, back: <div className="night"><Likeness spec={other} light angle={other === first ? .7 : 0}/></div>};
}

// Where I spend my time, pinned to the drawing.
const SPOTS = [['Leland High School', .47, .5, true], ['FRC 604', .36, .62], ['Hackathon Club', .62, .42], ['Key Club', .31, .4],
  ['Almaden Hacks', .66, .66, true], ['Stealth AI Startup', .5, .76]];

const CARDS = [['中', '你好', 'Chinese'], ['En', 'Hello', 'English'], ['Es', 'Hola', 'Some Spanish']];

const found = [
  ['LinkedIn', 'Profile', LINKEDIN], ['GitHub', 'Source of this site', SOURCE], ['Résumé', 'One page', RESUME],
  ['Almaden Hacks', 'Hackathon I co-founded', 'https://almadenhacks.com'],
  ...projects.flatMap(p => p.links.filter(([href]) => !href.startsWith(LINKEDIN)).map(([href, label]) => [p.name, label, href]))
];

// Some browsers refuse to store anything. Then there is no opening, and the page is simply there.
const opened = () => { try { return sessionStorage.getItem('seen'); } catch { return true; } };
const remember = () => { try { sessionStorage.setItem('seen', '1'); } catch {} };

function Loader({done}){
  const box = useRef(null), count = useRef(null);
  useEffect(() => {
    const painting = new Image(); painting.src = PAINTING;
    const seen = {value: 0};
    const show = () => { count.current.textContent = String(Math.round(seen.value)).padStart(2, '0'); };
    let tween = gsap.to(seen, {value: 90, duration: 1.1, ease: 'power2.out', onUpdate: show});
    let gone = false;
    const ready = Promise.all([document.fonts.ready, painting.decode().catch(() => {}), new Promise(r => setTimeout(r, 900))]);
    Promise.race([ready, new Promise(r => setTimeout(r, 4000))]).then(() => {
      if (gone) return;
      tween.kill();
      tween = gsap.timeline()
        .to(seen, {value: 100, duration: .3, onUpdate: show})
        .to(box.current, {yPercent: -100, duration: .8, ease: 'swift', onStart: done, onComplete: () => { box.current.hidden = true; }});
    });
    return () => { gone = true; tween.kill(); };
  }, [done]);
  return <div className="loader" ref={box} role="status" aria-label="Loading">
    <p>Loading (<span ref={count}>00</span>) Mario Lin’s work</p>
  </div>;
}

function Tile(){
  const ref = useTilt({depth: 26});
  return <a className="tile" ref={ref} href="#"><span className="mark" aria-hidden="true"/>Mario Lin</a>;
}

// All nine designs in one place: the model on the water dissolves into ink and gathers as the next.
// It moves on by itself until someone takes over.
function Designs({shown, motion}){
  const [at, setAt] = useState(0), [touched, setTouched] = useState(false), box = useRef(null);
  const project = projects[at], next = projects[(at + 1) % projects.length];
  // It only moves on once there is something to see.
  const [up, setUp] = useState(false);
  // Someone who arrives on a project page does not wait for a model they cannot see.
  const [wanted, setWanted] = useState(shown);
  useEffect(() => { if (shown) setWanted(true); }, [shown]);
  // The hero stays put while the page slides over it, so it is told when nobody can see it. The keyboard skips it then.
  const [covered, setCovered] = useState(false);
  useEffect(() => {
    let {clientWidth: wide} = document.documentElement, top = scrollY;
    const look = () => {
      const {clientWidth} = document.documentElement, tall = box.current.offsetHeight;
      // A turned phone stays where it was. On its side the hero is higher than the window, and the browser would
      // keep the same share of it, which is further down in an upright one.
      if (clientWidth !== wide) { wide = clientWidth; if (top < tall && top !== scrollY) scrollTo({top, behavior: 'instant'}); }
      top = scrollY; setCovered(top >= tall && tall > 0);
    };
    look(); addEventListener('scroll', look, {passive: true}); addEventListener('resize', look);
    return () => { removeEventListener('scroll', look); removeEventListener('resize', look); };
  }, [shown]);
  // The room the model may fill. Narrow windows have the words above it, so it gets what is left between them and the
  // name. In wide ones it only has to stay clear of the list, and below the menu where that reaches the middle.
  const free = () => {
    const picture = box.current?.querySelector('canvas'), words = box.current?.querySelector('.model-tools'), name = box.current?.nextElementSibling, tall = picture?.offsetHeight;
    if (!tall) return null;
    // (An iPhone counts `innerWidth` and `innerHeight` smaller while the page is pinched open.)
    const {clientWidth: wide, clientHeight: high} = document.documentElement;
    if (!matchMedia('(max-width: 900px), (max-height: 480px)').matches) return {from: (wide < 1360 ? 136 : 36) / tall, side: .5 - (high > wide * 1.2 ? 20 : 150) / wide};
    const beside = words.offsetLeft + words.offsetWidth <= picture.offsetLeft + 1;
    return {tight: true, from: beside ? 68 / tall : (words.offsetTop + words.offsetHeight + 6) / tall, to: Math.min(name.offsetTop + name.offsetHeight * .22, high - 6) / tall};
  };
  useEffect(() => {
    if (!shown || !motion || touched || !up) return;
    const id = setInterval(() => { if (scrollY < innerHeight * .4 && !document.hidden) setAt(n => (n + 1) % projects.length); }, 9000);
    return () => clearInterval(id);
  }, [shown, motion, touched, up]);
  const pick = n => { setTouched(true); setAt(n % projects.length); };
  return <div className="designs" ref={box} inert={covered} onPointerDown={() => setTouched(true)} onKeyDown={() => setTouched(true)}>
    <div className="hero-model">
      {wanted && <Model id={project.id} name={project.name} motion={motion} lift={.05} back={1.16} free={free} covered={covered} after={next.id} onShown={() => setUp(true)} fallback={<Likeness spec={project.views[0]}/>}>
        <a className="design-open" href={'#project/' + project.id}><strong>{project.name}</strong><span>{project.line}</span></a>
        <button type="button" className="link design-next" onClick={() => pick(at + 1)}>Next: {next.name}</button>
      </Model>}
    </div>
    <ul className="design-list" aria-label="Show a design">
      {projects.map((p, n) => <li key={p.id}><button type="button" aria-pressed={n === at} onClick={() => pick(n)}>{p.name}</button></li>)}
    </ul>
  </div>;
}

export default function Home({shown, motion, setMotion}){
  const root = useRef(null);
  const [loading, setLoading] = useState(() => shown && motion && !location.hash && !opened());
  const [entered, setEntered] = useState(!loading);
  const enter = React.useCallback(() => { remember(); setEntered(true); }, []);

  // The opening: headline, model and name rise into place.
  useEffect(() => {
    if (!shown || !motion || !entered || scrollY > 40) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero h1 .row > span', {yPercent: 110, duration: 1.1, ease: 'swift', stagger: .08});
      gsap.from('.design-list li', {x: -24, opacity: 0, duration: .8, ease: 'swift', stagger: .05, delay: .5});
      gsap.from('.hero-model', {y: '30vh', opacity: 0, duration: 1.3, ease: 'swift'});
      gsap.from('.hero-name span', {yPercent: 100, duration: 1.2, ease: 'swift', delay: .1});
    }, root);
    return () => ctx.revert();
  }, [entered, motion]);

  // Everything tied to scrolling. Rebuilt whenever the page is shown again, so it measures true.
  useEffect(() => {
    if (!shown || !motion) return;
    // Both rows run from their own beginning, wherever someone had moved them.
    root.current.querySelectorAll('.marquee').forEach(row => { row.scrollLeft = 0; row.removeAttribute('data-held'); });
    let ctx, gone = false;
    document.fonts.ready.then(() => {
      if (gone) return;
      ctx = gsap.context(() => {
        gsap.to('.hero-dim', {opacity: .55, ease: 'none', scrollTrigger: {trigger: '.places', start: 'top bottom', end: 'top top', scrub: true}});

        // Headlines rise a line at a time.
        gsap.utils.toArray('[data-rise]').forEach(el => {
          const split = new SplitText(el, {type: 'lines', mask: 'lines', linesClass: 'line'});
          gsap.from(split.lines, {yPercent: 110, duration: 1.1, ease: 'swift', stagger: .09, scrollTrigger: {trigger: el, start: 'top 85%'}});
        });
        gsap.utils.toArray('[data-fade]').forEach(el => gsap.from(el, {y: 60, opacity: 0, duration: 1, ease: 'swift', scrollTrigger: {trigger: el, start: 'top 90%'}}));

        gsap.matchMedia().add('(min-width: 861px) and (min-height: 600px)', () => {
          // Plays by itself once the section arrives, so it takes no extra scrolling.
          gsap.timeline({scrollTrigger: {trigger: '.places', start: 'top 55%'}})
            .fromTo('.ground', {yPercent: 40, scale: 1.2}, {yPercent: 0, scale: 1, ease: 'swift', duration: 1.5}, 0)
            .fromTo('.spot', {opacity: 0}, {opacity: 1, stagger: .07, duration: .3}, .9)
            .fromTo('.panel-list', {y: 120, opacity: 0}, {y: 0, opacity: 1, stagger: .15, ease: 'swift', duration: 1}, .7);
        });

        // The loose card turns as the page goes by.
        gsap.fromTo('.spinner-card', {rotateY: -30, rotateZ: -8}, {rotateY: 690, rotateZ: 10, ease: 'none',
          scrollTrigger: {trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: .6}});
        gsap.from('.stand', {y: 90, opacity: 0, stagger: .12, duration: 1, ease: 'swift', scrollTrigger: {trigger: '.shelf-row', start: 'top 85%'}});
      }, root);
      ScrollTrigger.refresh();
    });
    return () => { gone = true; ctx?.revert(); };
  }, [shown, motion]);

  // Some sections are taller without animations, so the page moves along and the switch stays under the pointer.
  const change = event => {
    const it = event.currentTarget, was = it.getBoundingClientRect().top; setMotion(value => !value);
    requestAnimationFrame(() => scrollBy({top: it.getBoundingClientRect().top - was, behavior: 'instant'}));
  };

  // The belt stands still while the keyboard is on a card, with that card in the middle. A mouse leaves it running.
  const hold = event => {
    const belt = event.currentTarget, card = event.target, keys = card.matches(':focus-visible');
    belt.toggleAttribute('data-held', keys); if (!keys) return;
    const box = card.getBoundingClientRect(); belt.scrollLeft += box.left + box.width / 2 - belt.clientWidth / 2;
  };
  // Afterwards it starts from its own beginning. When only the window was left, the card keeps its place.
  const release = event => {
    const belt = event.currentTarget;
    if (belt.contains(event.relatedTarget) || document.activeElement === event.target) return;
    belt.removeAttribute('data-held'); if (motion) belt.scrollLeft = 0;
  };

  return <div className="home" ref={root} hidden={!shown}>
    {loading && <Loader done={enter}/>}
    {shown && motion && <CursorShrimp/>}

    <section className="hero" aria-labelledby="hero-title">
      <h1 id="hero-title"><span className="row"><span>I build robots</span></span><span className="row"><span>and software</span></span></h1>
      <Designs shown={shown} motion={motion}/>
      <p className="hero-name"><span>Mario Lin</span></p>
      <div className="hero-dim" aria-hidden="true"/>
    </section>

    <section className="places" id="places" aria-labelledby="places-title">
      <div className="places-pin">
        <h2 className="places-title" id="places-title" data-rise="">Where I put my hours</h2>
        <div className="ground">
          <Terrain/>
          {SPOTS.map(([name, u, v, big]) => { const [x, y] = place(u, v); return <span key={name} className={'spot' + (big ? ' is-big' : '')} style={{left: x * 100 + '%', top: y * 100 + '%'}} aria-hidden="true">{name}</span>; })}
        </div>
        <div className="panel-list left">
          <h3>School &amp; clubs</h3>
          <ul><li>{school.name}</li><li>Ninth grade</li><li>FRC 604</li><li>Hackathon Club, co-lead</li><li>Key Club</li></ul>
        </div>
        <div className="panel-list right">
          <h3>Organizations</h3>
          <ul>{organizations.map(o => <li key={o.name}>{o.url ? <a className="draw" href={o.url} {...out}>{o.name}</a> : o.name}, {o.detail.toLowerCase()}</li>)}</ul>
        </div>
      </div>
    </section>

    <section className="work" id="work" aria-labelledby="work-title">
      <header>
        <h2 id="work-title" data-rise="">{NUMBERS[projects.length] ?? projects.length} things I have been building</h2>
        <p data-fade="">Rovers, robots and software. Hover to stop the belt, move across a card to see its other side, then open it to turn it around in particles.</p>
      </header>
      <div className="marquee belt" data-fade="" onFocus={hold} onBlur={release}>
        {[0, 1].map(copy => <ul key={copy} aria-hidden={copy ? 'true' : undefined}>
          {projects.map(project => { const {front, back} = faces(project); return <li key={project.id}>
            <a href={'#project/' + project.id} tabIndex={copy ? -1 : undefined}>
              <Lenticular front={front} back={back} depth={14} className="wide"/>
              <h3>{project.name}</h3>
              <p>{project.line}</p>
            </a>
          </li>; })}
        </ul>)}
      </div>
      <a className="button dark big" href="#projects"><Roll>Explore all projects</Roll><span className="turn" aria-hidden="true">↳</span></a>
    </section>

    <section className="about" id="about" aria-labelledby="about-title">
      <div className="spinner" aria-hidden="true"><div className="spinner-card">
        <div className="face-ink"><img src={PAINTING} alt=""/></div>
        <div className="spinner-back">ML</div>
      </div></div>
      <h2 id="about-title" data-rise="">Ninth grade. Robots, software and a hackathon.</h2>
      <dl>
        <div data-fade=""><dt>School</dt><dd><strong>{school.name}</strong><span>{school.detail}</span></dd></div>
        <div data-fade=""><dt>Organizations</dt><dd>{organizations.map(o => <span key={o.name}><strong>{o.name}</strong>, {o.detail.toLowerCase()}</span>)}</dd></div>
        <div data-fade=""><dt>Languages</dt><dd><strong>{languages}</strong></dd></div>
      </dl>
      {latestPost && <figure data-fade="">
        <figcaption>Latest post</figcaption>
        <blockquote>“{latestPost.text}”</blockquote>
        <a className="draw" href={latestPost.url} {...out}>Read it on LinkedIn</a>
      </figure>}
    </section>

    <section className="strip" aria-labelledby="strip-title">
      <h2 id="strip-title" data-rise="">HOUND, up close</h2>
      <p data-fade="">The rover, and the command console running a simulation. A live wall test is planned.</p>
      {/* Three times over, so it fills windows up to 3600 pixels wide. */}
      <div className="marquee">
        {[0, 1, 2].map(copy => <ul key={copy} aria-hidden={copy ? 'true' : undefined}>
          {[['hound', 'The rover'], ['hound-mission', 'A simulated search'], ['hound-sense', 'Wi-Fi sensing'], ['hound-fusion', 'Sensor fusion']].map(([file, alt]) =>
            <li key={file}><img src={'/images/projects/' + file + '.jpg'} alt={copy ? '' : alt} loading="lazy"/></li>)}
        </ul>)}
      </div>
    </section>

    <section className="shelf" aria-labelledby="shelf-title">
      <h2 id="shelf-title" data-rise="">Say hello</h2>
      <p data-fade="">{languages}. Hover or tap a card to turn it.</p>
      <ul className="shelf-row">
        {/* The focus turns a card, and Safari only gives it to a button that has a tabindex. */}
        {CARDS.map(([short, word, name]) => <li className="stand" key={name}>
          <button type="button" tabIndex={0} className="flip" aria-label={word + ', ' + name}>
            <span className="flip-card" aria-hidden="true"><span>{short}</span><span>{word}</span></span>
          </button>
          <span className="plaque">{name}</span>
        </li>)}
      </ul>
      <div className="counter" aria-hidden="true"/>
    </section>

    <section className="elsewhere" aria-labelledby="elsewhere-title">
      <h2 id="elsewhere-title" data-rise="">Where to find the work <sup>({found.length})</sup></h2>
      <ul>{found.map(([name, kind, href]) => <li key={href} data-fade=""><a href={href} {...out}><h3>{name}</h3><span className="draw">{kind}</span></a></li>)}</ul>
    </section>

    <footer className="contact" id="contact">
      <h2 data-rise="">Let’s build something that works</h2>
      <p data-fade="">Robotics, software or a hackathon: say hello.</p>
      <a className="button dark big" href={LINKEDIN} {...out}><Roll>Connect on LinkedIn</Roll><span className="turn" aria-hidden="true">↳</span></a>
      <div className="foot">
        <Tile/>
        <div><span>Follow</span><a className="draw" href={LINKEDIN} {...out}>LinkedIn</a><a className="draw" href={SOURCE} {...out}>GitHub</a></div>
        <div><span>More</span><a className="draw" href={RESUME}>Résumé</a><a className="draw" href="https://almadenhacks.com" {...out}>Almaden Hacks</a></div>
        <div><span>Location</span><strong>San Jose, California</strong></div>
        <div className="controls"><span>This page</span><MusicButton/>
          <button type="button" onClick={change} aria-pressed={motion}>Animations {motion ? 'on' : 'off'}</button>
          <a className="draw" href="#">Back to top</a></div>
      </div>
      <p className="credit">© {new Date().getFullYear()} Mario Lin. Shrimp from a painting by Qi Baishi (1864–1957).</p>
    </footer>
  </div>;
}
