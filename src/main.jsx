import {AnimatePresence, LayoutGroup, LazyMotion, domMax, m} from 'motion/react';
import React, {Component, Suspense, lazy, useEffect, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import './style.css';
import './portfolio.css';
import SpringIndicator from './SpringIndicator.jsx';

const CityScene = lazy(() => import('./CityScene.jsx'));
const RoverViewer = lazy(() => import('./RoverViewer.jsx'));
const BipedViewer = lazy(() => import('./BipedViewer.jsx'));
const LINKEDIN = 'https://www.linkedin.com/in/mario-lin7/';
const SOURCE = 'https://github.com/mario-lindev/Mario-Portfolio';

function Icon({name='arrow', size=20, ...props}) {
  const paths = {
    resume: <><path d="M6 2h8l4 4v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2Z"/><path d="M8 11h6M8 15h6"/></>,
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/></>,
    music: <><path d="M9 18V5l11-2v13M9 8l11-2"/><ellipse cx="6" cy="18" rx="3" ry="2.5"/><ellipse cx="17" cy="16" rx="3" ry="2.5"/></>,
    moon: <path d="M20.4 14.2A8.8 8.8 0 0 1 9.8 3.6a8.8 8.8 0 1 0 10.6 10.6Z"/>,
    arrow: <path d="M5 12h14M13 6l6 6-6 6"/>,
    external: <path d="M7 17 17 7M7 7h10v10"/>,
    reset: <><path d="M4 10a8 8 0 1 1 1.5 7M4 4v6h6"/></>,
    down: <path d="M12 4v16M6 14l6 6 6-6"/>,
    plus: <path d="M12 5v14M5 12h14"/>,
    pause: <path d="M9 5v14M15 5v14"/>,
    play: <path d="m9 5 10 7-10 7Z"/>,
    award: <><circle cx="12" cy="9" r="5"/><path d="m8 13-1 8 5-3 5 3-1-8M10 9l1.5 1.5L14 8"/></>,
    layers: <path d="m3 8 9-5 9 5-9 5ZM3 12l9 5 9-5M3 16l9 5 9-5"/>,
    math: <path d="M19 4H5l7 8-7 8h14M19 4v3M19 17v3"/>,
    code: <path d="m8 6-6 6 6 6M16 6l6 6-6 6M14 3l-4 18"/>,
    robot: <><rect x="4" y="7" width="16" height="13" rx="3"/><path d="M12 3v4M8 12v2M16 12v2M9 17h6M1 12v4M23 12v4"/></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>{paths[name]}</svg>;
}
class SceneBoundary extends Component {
  state = {failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  render(){return this.state.failed ? this.props.fallback : this.props.children;}
}
function useMotion(){
  const [enabled,setEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = e => setEnabled(!e.matches);
    preference.addEventListener('change',update);
    return () => preference.removeEventListener('change',update);
  },[]);
  useEffect(() => {document.documentElement.dataset.motion = enabled ? 'on' : 'off';},[enabled]);
  return [enabled,setEnabled];
}
function Project({motion}){
  const [separated,setSeparated] = useState(false);
  const [details,setDetails] = useState(false);
  const [resetToken,setResetToken] = useState(0);
  const [topDown,setTopDown] = useState(false);
  const [loadScene,setLoadScene] = useState(false);
  const stage = useRef(null);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {if(entry.isIntersecting){setLoadScene(true);observer.disconnect();}}, {rootMargin:'250px'});
    observer.observe(stage.current);
    return () => observer.disconnect();
  },[]);
  const fallback = <div className="city-fallback"><Icon name="layers" size={64}/><span>Connected systems. One city.</span></div>;
  return <section id="work" className="work-section section-shell">
    <div className="section-intro"><h2>Auquara.</h2><p>A prototype city for the Future City Competition, focused on efficiency and connected systems.</p></div>
    <article className="project">
      <div className="project-visual" ref={stage}>
        <div className="stage-header"><span>Auquara</span><span>Future City Competition · 2024–2025</span></div>
        <div className="city-canvas">
          {loadScene && <SceneBoundary fallback={fallback}><Suspense fallback={fallback}><CityScene separated={separated} motion={motion} resetToken={resetToken} topDown={topDown} onViewChange={setTopDown}/></Suspense></SceneBoundary>}
        </div>
        <div className="stage-footer"><div className="segmented" role="group" aria-label="City visualization"><button aria-pressed={!separated} onClick={() => setSeparated(false)}>Together</button><button aria-pressed={separated} onClick={() => setSeparated(true)}>Exploded view</button><SpringIndicator second={separated} motion={motion}/></div><div className="view-tools"><span className="stage-hint">Drag to rotate. Arrow keys work, too.</span><button className="top-view" onClick={()=>setTopDown(v=>!v)} aria-pressed={topDown} aria-label={topDown?"Show landscape city view":"Show top-down city view"}>{topDown?"Landscape view":"Top view"}</button><button className="reset-view" onClick={()=>{setTopDown(false);setResetToken(v=>v+1);}} aria-label="Reset city view"><Icon name="reset" size={16}/></button></div></div>
      </div>
      <div className="project-summary"><div><h3>Auquara</h3><p>A city, considered as a system.</p></div><p className="project-description">A Future City Competition prototype focused on efficiency, productivity, and how a city’s systems work together.</p><button className="project-disclosure" aria-label={details?'Hide Auquara project details':'Explore Auquara project details'} aria-expanded={details} aria-controls="project-details" onClick={() => setDetails(v=>!v)}><span>{details?'Close details':'Project details'}</span><Icon name="plus" size={18} className={details?'rotated':''}/></button></div>
      <div className="project-details" id="project-details" hidden={!details}><div><h4>Thinking in systems.</h4><p>The project combined construction, project management, and leadership, and received the Excellence in Systems Integration award in the Future City Competition.</p></div><a className="inline-link" href={LINKEDIN+'details/projects/'} target="_blank" rel="noreferrer">Project on LinkedIn <Icon name="external" size={17}/></a></div>
    </article>
    <div className="recognition"><div className="award-medallion"><Icon name="award" size={30}/></div><div><h3>Excellence in Systems Integration</h3><a className="award-source" href={LINKEDIN+'details/projects/'} target="_blank" rel="noreferrer">View award on LinkedIn <Icon name="external" size={14}/></a></div><span>Future City Competition</span></div>
    <div className="model-downloads"><a href="/models/auquara.glb" download>Download 3D model (.glb)</a><a href="/models/auquara.scad" download>Download editable CAD (.scad)</a></div>
  </section>;
}
function ProjectMotif({type}){
  const content={capstan:['Motor near torso','Cable transmission','Joint movement'],ember:['Satellite observations','Historical fire records','Mapped forecasts'],signalguard:['Phone recording','Healthy baseline','Unusual sound flagged'],weave:['Editing','Visual effects','Quality assurance','Collaboration','Production']};
  if(!content[type]) return null;
  return <div className={'project-motif motif-'+type} aria-label="Project workflow"><span className="motif-caption">{type==='capstan'?'Design concept':'How it works'}</span><div className="motif-flow">{content[type].map((item,i)=><React.Fragment key={item}><span>{item}</span>{i<content[type].length-1&&<Icon name="arrow" size={16}/>}</React.Fragment>)}</div></div>;
}
function HoundGallery(){
 const [active,setActive]=useState('mission');
 const views=[['mission','Mission'],['sense','Wi-Fi sensing'],['fusion','Sensor fusion']];
 return <div className="hound-gallery"><div className="hound-gallery-head"><span>HOUND Command</span><a href="https://hound-command.vercel.app/" target="_blank" rel="noreferrer">Open live experience <Icon name="external" size={14}/></a></div><img key={active} src={'/images/projects/hound-'+active+'.jpg'} alt={'HOUND Command '+views.find(v=>v[0]===active)[1]+' view'} loading="lazy"/><div className="hound-gallery-tabs" role="group" aria-label="HOUND views">{views.map(([id,label])=><button key={id} aria-pressed={active===id} onClick={()=>setActive(id)}>{label}</button>)}</div></div>;
}
function RecentProjects({selected}){
  const [showRover,setShowRover]=useState(false);
  const projects=[
    {id:'hound',title:'HOUND',meta:'Search and rescue · 2026',lead:'A rover, a signal, and a clearer picture.',body:'Built with Rishith Chennupati and Junsu Park, HOUND explores how Wi-Fi sensing, a rover, a drone design, and a command console could support search and rescue. Results reported by the team are from simulation; a live wall test is planned.',url:'https://devpost.com/software/hound-hbuxap',label:'Explore HOUND on Devpost'},
    {id:'capstan',title:'Capstan-Biped Robot',meta:'Robotics · June–December 2026',lead:'Exploring a lightweight way to move.',body:'A biped design using cable transmissions to place motors closer to the torso. The project includes a single-joint control simulation; the complete robot and walking system have not yet been validated.',url:'https://github.com/mario-lindev/capstan-biped',label:'View the project'},
    {id:'proven',title:'Proven',meta:'AI diligence · November 2026',lead:'A clearer view of company claims.',body:'Built with Rishith and Aarav at SearchHack, Proven uses web intelligence to help investigate startups, vendors, and markets. I worked on product, interface, the browser extension, and demo. Our team placed in the top 10.',url:'https://github.com/mario-lindev/proven',label:'View the project'},
    {id:'switchyard',title:'Switchyard',meta:'Developer tools · 2026',lead:'Practice a rollout before it matters.',body:'A feature-flag rollout rehearsal workbench with simulated traffic, guardrails, and replayable scenarios.',url:'https://github.com/mario-lindev/switchyard',label:'View the project'}
  ];
  return <div className="recent-grid section-shell">{projects.filter(p=>p.id===selected).map(p=><section key={p.id} id={p.id} className="signalguard-section" aria-labelledby={p.id+'-title'}><div className="signalguard-heading"><h2 id={p.id+'-title'}>{p.title}<span>.</span></h2><p>{p.meta}</p><a className="inline-link" href={p.url} target="_blank" rel="noreferrer">{p.label} <Icon name="external" size={17}/></a></div><div className="signalguard-story"><p className="project-lead">{p.lead}</p><p>{p.body}</p>{['hound','proven','switchyard'].includes(p.id)&&<img className="project-image" src={'/images/projects/'+p.id+(p.id==='proven'?'.png':'.jpg')} alt={p.title+' project view'} loading="lazy"/>}{p.id==='capstan'&&<><Suspense fallback={<p>Loading 3D concept…</p>}><BipedViewer/></Suspense><ProjectMotif type="capstan"/></>}{p.id==='hound'&&<><HoundGallery/><button className="model-toggle" aria-expanded={showRover} aria-controls="hound-model" onClick={()=>setShowRover(v=>!v)}>{showRover?'Close 3D model':'Explore 3D model'} <Icon name="arrow" size={16}/></button><div id="hound-model" hidden={!showRover}>{showRover&&<Suspense fallback={<p>Loading rover model…</p>}><RoverViewer/></Suspense>}</div><p className="project-status">Rover prototype · Simulation results</p><a className="inline-link" href="/models/hound-rover.glb" download>Download rover 3D model (.glb) <Icon name="down" size={17}/></a></>}</div></section>)}</div>;
}
function Ember(){
  return <section id="ember" className="signalguard-section section-shell" aria-labelledby="ember-title">
    <div className="signalguard-heading"><h2 id="ember-title">Ember<span>.</span></h2><p>Python · Remote sensing · November 2026–present</p><a className="inline-link" href={LINKEDIN+'details/projects/'} target="_blank" rel="noreferrer">Project on LinkedIn <Icon name="external" size={17}/></a></div>
    <div className="signalguard-story">
      <p className="project-lead">Modeling wildfire discovery and spread.</p>
      <p>I built Ember to estimate where wildfires might be discovered over the next seven days and where an active fire might spread in the next 24 hours. The models combine satellite observations and fire records with factors such as wind, terrain, and vegetation.</p>
      <p>Ember exports forecasts as GeoJSON for mapping. I tested both workflows on synthetic data; real-world forecast accuracy hasn’t been measured yet.</p>
      <ProjectMotif type="ember"/><p className="project-status">Associated with Leland High School</p>
    </div>
  </section>;
}
function SignalGuard(){
  return <section id="signalguard" className="signalguard-section section-shell" aria-labelledby="signalguard-title">
    <div className="signalguard-heading"><h2 id="signalguard-title">SignalGuard<span>.</span></h2><p>Machine learning · October–November 2026</p><a className="inline-link" href={LINKEDIN+'details/projects/'} target="_blank" rel="noreferrer">Project on LinkedIn <Icon name="external" size={17}/></a></div>
    <div className="signalguard-story"><p className="project-lead">Listening for changes.<br/>Helping keep water flowing.</p><p>I’m exploring how sound recorded on a basic phone can help identify changes in water-pump performance. SignalGuard learns a pump’s healthy acoustic baseline and flags unusual sounds for inspection.</p><p>Built with rural communities in mind, the prototype brings together audio recording, anomaly scoring, and maintenance history. Field validation is planned to evaluate its real-world reliability.</p><ProjectMotif type="signalguard"/><p className="project-status">Prototype · Associated with Leland High School</p></div>
  </section>;
}
function Weave(){
  return <section id="weave" className="signalguard-section section-shell" aria-labelledby="weave-title">
    <div className="signalguard-heading"><h2 id="weave-title">Weave<span>.</span></h2><p>AI video editing · October–November 2026</p><a className="inline-link" href={LINKEDIN+'details/projects/'} target="_blank" rel="noreferrer">Project on LinkedIn <Icon name="external" size={17}/></a></div>
    <div className="signalguard-story"><p className="project-lead">Five agents.<br/>One video workflow.</p><p>Weave is an AI-powered video editing platform developed for the Flip the Switch Hackathon. It uses five specialized Claude Code agents to automate video production, from editing and visual effects to quality assurance and collaborative workflows.</p><p>Built with JavaScript, Node.js, Switch, and FFmpeg.</p><ProjectMotif type="weave"/><p className="project-status">Collaborator: Rishith · Associated with Leland High School</p></div>
  </section>;
}
function AlmadenHacks(){
  return <section id="almaden" className="almaden-section section-shell" aria-labelledby="almaden-title">
    <div className="almaden-title"><h2 id="almaden-title">Almaden Hacks<span>.</span></h2><p>Co-founder · September 2026–present</p><a className="inline-link" href="https://almadenhacks.com" target="_blank" rel="noreferrer">Visit the website <Icon name="external" size={17}/></a></div>
    <div className="almaden-story"><p className="project-lead">Building a place for students<br className="desktop-break"/> to build together.</p><p>I’m co-organizing a student-led hackathon in San Jose, planned for June 2027. I designed and built our website, and I lead outreach to companies and local businesses for sponsorship and resources.</p><p>Alongside my co-founders, I coordinate responsibilities and help make the decisions that bring the event together.</p><div className="almaden-links"><a className="story-source" href={LINKEDIN+'details/experience/'} target="_blank" rel="noreferrer">My role on LinkedIn <Icon name="external" size={14}/></a><a className="story-source" href="https://www.linkedin.com/company/144108080/" target="_blank" rel="noreferrer">Almaden Hacks on LinkedIn <Icon name="external" size={14}/></a></div></div>
  </section>;
}
function Interests(){
  const [active,setActive]=useState('robotics');
  const items={
    robotics:{name:'Robotics',icon:'robot',title:'FRC Robotics 604',description:'I’m learning how ideas become working hardware with FRC Robotics 604 at Leland High School.',facts:[['School','Leland High School'],['Focus','Engineering & hardware']],source:'details/education/',sourceLabel:'Education on LinkedIn'},
    learning:{name:'Machine learning',icon:'code',title:'Learning from sound',description:'Through SignalGuard, I’m exploring machine learning, digital signal processing, data analysis, and research.',facts:[['Project','SignalGuard'],['Focus','Audio analysis · Anomaly detection'],['Stage','Prototype · Field validation planned']],source:'details/projects/',sourceLabel:'Project on LinkedIn'},
  };
  const current=items[active];
  return <section className="interests section-shell" aria-labelledby="interests-title">
    <div className="section-intro"><h2 id="interests-title">What I’m exploring.</h2><p>Robotics and machine learning.<br className="desktop-break"/> From physical systems to patterns in sound.</p></div>
    <div className="interest-layout"><div className="interest-menu" role="group" aria-label="Explore interests">{Object.entries(items).map(([key,item])=><button key={key} onClick={()=>setActive(key)} aria-pressed={active===key} aria-controls="interest-panel"><Icon name={item.icon} size={22}/><span>{item.name}</span><Icon name="arrow" size={18}/></button>)}</div>
      <div className="interest-content" id="interest-panel" aria-live="polite"><div className="interest-text"><h3>{current.title}</h3><p>{current.description}</p><dl className="interest-facts">{current.facts.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl><a className="inline-link" href={LINKEDIN+current.source} target="_blank" rel="noreferrer">{current.sourceLabel}<Icon name="external" size={16}/></a></div></div>
    </div>
  </section>;
}
function MusicButton(){
  const audio=useRef(null);
  const request=useRef(0);
  const [playing,setPlaying]=useState(false);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState('');
  const toggle=async()=>{
    const player=audio.current;
    const id=++request.current;
    setError('');
    if(!player.paused||loading){player.pause();setLoading(false);return;}
    setLoading(true);
    try{await player.play();}
    catch(reason){if(id===request.current&&reason.name!=='AbortError')setError('Music could not play. Please try again.');}
    finally{if(id===request.current)setLoading(false);}
  };
  return <div className="music-control">
    <audio ref={audio} src="/audio/music.mp3" preload="none" onPlaying={()=>{setPlaying(true);setLoading(false);}} onPause={()=>setPlaying(false)} onEnded={()=>setPlaying(false)} onError={()=>{setPlaying(false);setLoading(false);setError('Music could not load. Please try again.');}}/>
    <button className="music-toggle" onClick={toggle} aria-label={loading?'Cancel music loading':playing?'Pause music':'Play music'} aria-pressed={playing} aria-busy={loading} title={playing?'Pause music':'Play music'}><Icon name={playing?'pause':'music'} size={17}/><span>{loading?'Loading…':playing?'Pause music':'Music'}</span></button>
    <span className="music-status" role="status">{error}</span>
  </div>;
}
function useAppearance(){
  const [theme,setTheme]=useState(()=>document.documentElement.dataset.theme||'light');
  useEffect(()=>{document.documentElement.dataset.theme=theme;document.querySelector('meta[name="theme-color"]')?.setAttribute('content',theme==='dark'?'#111216':'#ffffff');try{localStorage.setItem('mario-appearance-v2',theme);}catch{}},[theme]);
  return [theme,()=>setTheme(v=>v==='dark'?'light':'dark')];
}
const projectList = [
  ['hound', 'HOUND', 'Search & rescue'],
  ['capstan', 'Capstan-Biped', 'Robotics'],
  ['proven', 'Proven', 'AI diligence'],
  ['switchyard', 'Switchyard', 'Developer tools'],
  ['work', 'Auquara', 'Future City'],
  ['ember', 'Ember', 'Wildfire modeling'],
  ['signalguard', 'SignalGuard', 'Audio & ML'],
  ['weave', 'Weave', 'Video & AI'],
];

const covers = [
  {id: 'proven', title: 'Proven', subtitle: 'AI diligence', image: 'proven.png'},
  {id: 'hound', title: 'HOUND', subtitle: 'Search & rescue', image: 'hound.jpg'},
  {id: 'switchyard', title: 'Switchyard', subtitle: 'Developer tools', image: 'switchyard.jpg'},
];

const paperSpring = {type: 'spring', stiffness: 310, damping: 26};

function ProjectCovers({motion, onSelect}){
  return <div className="project-covers" aria-label="Featured projects">
    {covers.map(({id, title, subtitle, image}) => (
      <div className={'cover-slot cover-'+id} key={id}>
        <m.a className="project-cover" href="#projects" onClick={() => onSelect(id)}
          whileHover={motion ? {y: -16, rotate: 0, scale: 1.045} : undefined}
          whileTap={motion ? {scale: .97} : undefined} transition={paperSpring}>
          <span className="cover-media"><img src={'/images/projects/'+image} alt="" decoding="async"/></span>
          <span className="cover-name">{title}<Icon name="external" size={18}/></span>
          <span className="cover-type">{subtitle}</span>
        </m.a>
      </div>
    ))}
  </div>;
}

const exhibitThemes = {
  hound: ['#0b202c', '#68dafb', 'Move scan radius'],
  capstan: ['#25232a', '#e7b8f5', 'Adjust transmission traces'],
  proven: ['#282316', '#f3ce72', 'Adjust evidence grid'],
  switchyard: ['#182917', '#b8ee80', 'Adjust traffic pulses'],
  work: ['#10302c', '#75e6c5', 'Adjust map contours'],
  ember: ['#2c1713', '#ff7845', 'Adjust ember intensity'],
  signalguard: ['#112535', '#83dcff', 'Adjust waveform intensity'],
  weave: ['#271833', '#daabff', 'Adjust timeline intensity'],
};

const ProjectEnvironment = lazy(() => import('./ProjectEnvironment.jsx'));

function ProjectExhibit({id, motion, children}){
  const [background, accent, label] = exhibitThemes[id];
  const settings = useRef({x:.75,y:.62,intensity:.55});
  function moveProbe(event){
    if (event.target.closest('button,a,input,canvas')) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    settings.current.x = (event.clientX-bounds.left)/bounds.width;
    settings.current.y = 1-(event.clientY-bounds.top)/bounds.height;
    settings.current.render?.();
  }
  return <div className="project-exhibit" style={{'--exhibit-bg':background,'--exhibit-accent':accent}}
    onPointerMove={moveProbe} onPointerDown={moveProbe}>
    <SceneBoundary fallback={null}><Suspense fallback={null}>
      <ProjectEnvironment mode={Object.keys(exhibitThemes).indexOf(id)} accent={accent} motion={motion} settings={settings}/>
    </Suspense></SceneBoundary>
    <div className="exhibit-content">{children}</div>
    <label className="exhibit-control">
      <span>{label}<small>Interactive illustration · drag the slider or move across the pane</small></span>
      <input type="range" min="0" max="100" defaultValue="55" onChange={event=>{
        settings.current.intensity=Number(event.target.value)/100;
        settings.current.render?.();
      }}/>
    </label>
  </div>;
}

function ProjectExplorer({motion, selected, onSelect}){
  const transition = motion ? {duration: .23, ease: [.22, 1, .36, 1]} : {duration: 0};
  return <section id="projects" className="project-explorer section-shell" aria-labelledby="projects-title">
    <div className="explorer-intro">
      <h2 id="projects-title">Selected work</h2>
      <p>Robots, software, and experiments.</p>
    </div>
    <div className="explorer-layout">
      <LayoutGroup>
        <nav className="explorer-sidebar" aria-label="Choose a project">
          {projectList.map(([id, name, kind]) => (
            <button key={id} type="button" aria-pressed={selected === id} aria-controls="project-detail"
              onClick={() => onSelect(id)}>
              {selected === id && <m.span className="project-selection" aria-hidden="true"
                layoutId={motion ? 'project-selection' : undefined} transition={paperSpring}/>}
              <span>{name}<small>{kind}</small></span>
              <Icon name="arrow" size={16}/>
            </button>
          ))}
        </nav>
      </LayoutGroup>
      <div id="project-detail" aria-live="polite">
        <AnimatePresence mode="wait" initial={false}>
          <m.div key={selected} className={'explorer-panel project-'+selected}
            initial={motion ? {opacity: 0, y: 9} : false}
            animate={{opacity: 1, y: 0}} exit={{opacity: motion ? 0 : 1}} transition={transition}>
            <ProjectExhibit id={selected} motion={motion}>
            {['hound','capstan','proven','switchyard'].includes(selected) && <RecentProjects selected={selected}/>}
            {selected === 'work' && <Project motion={motion}/>}
            {selected === 'ember' && <Ember/>}
            {selected === 'signalguard' && <SignalGuard/>}
            {selected === 'weave' && <Weave/>}
            </ProjectExhibit>
          </m.div>
        </AnimatePresence>
      </div>
    </div>
  </section>;
}
function App(){
  const [motion,setMotion] = useMotion();
  const [theme,toggleTheme]=useAppearance();
  const [selected,setSelected] = useState('hound');
  return <LazyMotion features={domMax}><div className="portfolio"><a className="skip-link" href="#main">Skip to content</a>
    <header className="site-header"><div className="header-inner"><a href="#" className="wordmark" aria-label="Mario Lin home">Mario Lin<span className="wordmark-dot"/></a><nav aria-label="Main navigation"><a href="#projects">Projects</a><a href="#about">Community</a><a href="#journey">Background</a></nav><div className="header-actions"><button className="appearance-toggle" onClick={toggleTheme} aria-label={theme==='dark'?'Switch to light appearance':'Switch to dark appearance'} aria-pressed={theme==='dark'} title="Appearance"><Icon name={theme==='dark'?'moon':'sun'} size={17}/><span>{theme==='dark'?'Dark':'Light'}</span></button><MusicButton/><a className="resume-link" href="https://resume.mariolin.com/" aria-label="Résumé" title="Résumé"><Icon name="resume" size={17}/></a><a className="nav-connect" aria-label="Mario Lin on LinkedIn" href={LINKEDIN} target="_blank" rel="noreferrer">LinkedIn <Icon name="external" size={15}/></a></div></div></header>
    <main id="main">
      <section className="hero section-shell" aria-labelledby="intro-title">
        <div className="hero-main">
          <div className="hero-copy">
            <h1 id="intro-title">Mario Lin</h1>
            <p className="hero-statement">I build robots<br className="intro-break"/> and software.</p>
            <p>I’m a Leland High School student, co-founder of Almaden Hacks, and an intern working on search at Telem AI.</p>
            <div className="hero-actions">
              <a href="#projects" className="button-primary">Explore my work <Icon name="arrow" size={18}/></a>
              <a href="https://resume.mariolin.com/" className="text-button">Résumé <Icon name="external" size={15}/></a>
            </div>
          </div>
          <ProjectCovers motion={motion} onSelect={setSelected}/>
        </div>
      </section>
      <ProjectExplorer motion={motion} selected={selected} onSelect={setSelected}/>
      <section id="organizations" className="organizations section-shell" aria-labelledby="organizations-title"><div className="organizations-intro"><h2 id="organizations-title">Organizations<span>.</span></h2><p>Where I work with others.</p></div><div className="organizations-list"><article id="almaden"><div><h3>Almaden Hacks</h3><p className="organization-role">Co-founder · September 2026–present</p></div><div><p>Co-organizing a student-led hackathon in San Jose, planned for June 2027. I designed and built the website and help with sponsorship outreach and team coordination.</p><a className="inline-link" href="https://almadenhacks.com" target="_blank" rel="noreferrer">Visit Almaden Hacks <Icon name="external" size={16}/></a></div></article><article><div><h3>Telem AI</h3><p className="organization-role">Intern · November 2026–present</p></div><div><p>Working on search and web design as a remote intern.</p><a className="inline-link" href={LINKEDIN+'details/experience/'} target="_blank" rel="noreferrer">Experience on LinkedIn <Icon name="external" size={16}/></a></div></article></div></section>
      <Interests/>
      <section className="about-section" id="about"><div className="section-shell"><div className="about-heading"><h2>Beyond the build.</h2><p>A few other things I spend my time on.</p></div><div className="about-stories"><article><h3>ACDS Cougar Shootout</h3><p>Second place among more than 10 teams at Almaden Country Day School’s annual tournament in January 2026.</p><a className="story-source" href={LINKEDIN+'details/honors/'} target="_blank" rel="noreferrer">Tournament result <Icon name="external" size={14}/></a></article><article><h3>Helping others learn</h3><p>I volunteer as a tutor with Breakthrough Silicon Valley. My current term runs from October to December 2026.</p><a className="story-source" href={LINKEDIN+'details/volunteering-experiences/'} target="_blank" rel="noreferrer">Volunteer experience <Icon name="external" size={14}/></a></article></div></div></section>
      <section id="journey" className="journey-section section-shell"><div className="journey-heading"><h2>Where I’m learning.</h2><p>At school, on a team, and through the things I make.</p></div><div className="education-records"><ol className="timeline"><li><div className="timeline-date">Aug 2026—Present<span>Grade 9</span></div><div className="timeline-content"><h3>Leland High School <span className="current-label">Now</span></h3><p>FRC Robotics 604 · Leland Hackathon Club co-lead · Key Club</p><span>Exploring engineering and hardware.</span></div></li></ol><section className="language-summary" aria-labelledby="languages-title"><h3 id="languages-title">Languages</h3><dl className="interest-facts"><div><dt>Chinese & English</dt><dd>Native or bilingual proficiency</dd></div><div><dt>Spanish</dt><dd>Limited working proficiency</dd></div></dl><a className="inline-link" href={LINKEDIN+'details/languages/'} target="_blank" rel="noreferrer">Languages on LinkedIn <Icon name="external" size={16}/></a></section></div></section>
      <section className="contact-section"><div className="section-shell contact-inner"><div className="contact-monogram" aria-hidden="true">m<span>l.</span></div><h2>Let’s make something.</h2><p>Have a project in mind, or want to talk about<br className="desktop-break"/> Almaden Hacks? Find me on LinkedIn.</p><a className="linkedin-connect" href={LINKEDIN} target="_blank" rel="noopener noreferrer">Connect on LinkedIn <Icon name="external" size={18}/></a></div></section>
    </main><footer className="site-footer section-shell"><div className="footer-top"><a href="#" className="wordmark">Mario Lin<span className="wordmark-dot"/></a><span>Leland student · Almaden Hacks co-founder.</span><a href="#" className="back-top">Back to top <Icon name="down" size={14}/></a></div><div className="footer-bottom"><span>© {new Date().getFullYear()} Mario Lin</span><div><a href={SOURCE} target="_blank" rel="noreferrer">GitHub <Icon name="external" size={12}/></a><button onClick={()=>setMotion(v=>!v)} aria-pressed={motion}>Animations {motion?'on':'off'}</button></div></div></footer>
  </div></LazyMotion>;
}
createRoot(document.getElementById('root')).render(<App/>);
