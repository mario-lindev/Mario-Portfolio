// The front page, on one screen: a card to turn, the facts, the work on a moving belt, and how to reach me.
import React, {Suspense, lazy, useEffect, useRef, useState} from 'react';
import {gsap} from 'gsap';
import {CustomEase} from 'gsap/CustomEase';
import {Lenticular, Roll, useTilt} from './fx.jsx';
import {LINKEDIN, projects} from './projects.js';
import {languages, latestPost, organizations, school} from './profile.js';
import {MusicButton} from './ui.jsx';
import CursorShrimp from './CursorShrimp.jsx';

gsap.registerPlugin(CustomEase);
CustomEase.create('swift', '0.625,0.05,0,1');

const Thumb = lazy(() => import('./Thumb.jsx'));
const SOURCE = 'https://github.com/mario-lindev/Mario-Portfolio';
const RESUME = 'https://resume.mariolin.com/';
const PAINTING = '/images/qi-baishi-shrimp.webp';
const out = {target: '_blank', rel: 'noreferrer'};
const NUMBERS = {7: 'Seven', 8: 'Eight', 9: 'Nine', 10: 'Ten', 11: 'Eleven', 12: 'Twelve'};

const Likeness = props => <Suspense fallback={null}><Thumb count={36000} fill={.82} spins={false} {...props}/></Suspense>;

// The two pictures on each work card: as it is, then another way of seeing it.
const SECOND = {hound: 'rover', capstan: 'apart', work: 'above', signalguard: 'apart'};
function faces(project){
  const first = project.views[0], other = project.views.find(v => v.id === SECOND[project.id]) ?? first;
  const front = project.id === 'hound'
    ? <img src="/images/projects/hound.jpg" alt="The HOUND rover on a wooden floor" loading="lazy"/>
    : <Likeness spec={first}/>;
  return {front, back: <div className="night"><Likeness spec={other} light angle={other === first ? .7 : 0}/></div>};
}

const CARDS = [['中', '你好', 'Chinese'], ['En', 'Hello', 'English'], ['Es', 'Hola', 'Some Spanish']];

const LINKS = [['LinkedIn', LINKEDIN], ['GitHub', SOURCE], ['Résumé', RESUME], ['Almaden Hacks', 'https://almadenhacks.com']];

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

export default function Home({shown, motion, setMotion}){
  const root = useRef(null);
  const [loading, setLoading] = useState(() => shown && motion && !location.hash && !sessionStorage.getItem('seen'));
  const [entered, setEntered] = useState(!loading);
  const enter = React.useCallback(() => { sessionStorage.setItem('seen', '1'); setEntered(true); }, []);

  // The opening: headline, card and name rise into place, then the rest follows in.
  useEffect(() => {
    if (!shown || !motion || !entered) return;
    const ctx = gsap.context(() => {
      gsap.from('.hero h1 .row > span', {yPercent: 110, duration: 1.1, ease: 'swift', stagger: .08});
      gsap.from('.hero-card', {y: '50vh', rotate: 8, duration: 1.3, ease: 'swift'});
      gsap.from('.hero-name span', {yPercent: 100, duration: 1.2, ease: 'swift', delay: .1});
      gsap.from('[data-fade]', {y: 40, opacity: 0, duration: 1, ease: 'swift', stagger: .07, delay: .35});
    }, root);
    return () => ctx.revert();
  }, [shown, entered, motion]);

  return <div className="home" ref={root} hidden={!shown}>
    {loading && <Loader done={enter}/>}
    {shown && motion && <CursorShrimp/>}

    <section className="hero" aria-labelledby="hero-title">
      <h1 id="hero-title"><span className="row"><span>I build robots</span></span><span className="row"><span>and software</span></span></h1>

      <div className="facts" id="about" data-fade="">
        <dl>
          <div><dt>School</dt><dd><strong>{school.name}</strong> · {school.detail}</dd></div>
          <div><dt>Organizations</dt><dd>{organizations.map((o, i) => <React.Fragment key={o.name}>{i ? ' · ' : ''}<strong>{o.url ? <a className="draw" href={o.url} {...out}>{o.name}</a> : o.name}</strong>, {o.detail.toLowerCase()}</React.Fragment>)}</dd></div>
          <div><dt>Languages</dt><dd>
            <ul className="hello">{CARDS.map(([short, word, name]) => <li key={name}>
              <button type="button" className="flip" aria-label={word + ', ' + name}>
                <span className="flip-card" aria-hidden="true"><span>{short}</span><span>{word}</span></span>
              </button>
            </li>)}</ul>
            {languages}
          </dd></div>
        </dl>
      </div>

      <div className="hero-card">
        <Lenticular anywhere depth={34}
          front={<><img className="rover" src="/images/projects/hound.jpg" alt="The HOUND rover"/><b className="script">HOUND</b><i className="spaced">ROVER</i></>}
          back={<><img className="bob" src="/images/projects/bob.jpg" alt="Bob’s logo, an orange cloud in a yellow hard hat"/><b className="script">Bob</b><i className="spaced">BUILDER</i></>}/>
      </div>

      <aside className="reach" id="contact" data-fade="">
        {latestPost && <figure>
          <figcaption>Latest post</figcaption>
          <blockquote>“{latestPost.text}”</blockquote>
          <a className="draw" href={latestPost.url} {...out}>Read it on LinkedIn</a>
        </figure>}
        <ul className="links">{LINKS.map(([name, href]) => <li key={name}><a className="draw" href={href} {...(href === RESUME ? {} : out)}>{name}</a></li>)}</ul>
      </aside>

      <p className="hero-name"><span>Mario Lin</span></p>
    </section>

    <section className="work" id="work" aria-labelledby="work-title">
      <header data-fade="">
        <h2 id="work-title">{NUMBERS[projects.length] ?? projects.length} things I have been building</h2>
        <a className="draw" href="#projects">See them all →</a>
      </header>
      <div className="marquee belt" data-fade="">
        {[0, 1].map(copy => <ul key={copy} aria-hidden={copy ? 'true' : undefined}>
          {projects.map(project => { const {front, back} = faces(project); return <li key={project.id}>
            <a href={'#project/' + project.id} tabIndex={copy ? -1 : undefined}>
              <Lenticular front={front} back={back} depth={14} className="wide"/>
              <h3>{project.name}</h3>
            </a>
          </li>; })}
        </ul>)}
      </div>
    </section>

    <footer className="foot" data-fade="">
      <Tile/>
      <span>San Jose, California</span>
      <MusicButton/>
      <button type="button" onClick={() => setMotion(value => !value)} aria-pressed={motion}>Animations {motion ? 'on' : 'off'}</button>
      <span className="credit">© {new Date().getFullYear()} Mario Lin. Shrimp from a painting by Qi Baishi (1864–1957).</span>
    </footer>
  </div>;
}
