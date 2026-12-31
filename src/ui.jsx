import React, {Component, useEffect, useLayoutEffect, useRef, useState} from 'react';

export function Icon({name='arrow', size=20, ...props}) {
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
// A connection can drop for a moment, so what did not arrive is asked for again after 1, 2, 4 and 8 seconds.
// `missed` hears about it each time.
export async function retry(ask, missed){
  for (let wait = 1000; ; wait *= 2) {
    try { return await ask(); }
    catch (error) { missed?.(); if (wait > 8000) throw error; await new Promise(done => setTimeout(done, wait)); }
  }
}
// A part of the page that does not arrive (a dropped connection, or a page left open while a new version is published)
// leaves only its own place empty.
export class SceneBoundary extends Component {
  state = {failed:false};
  static getDerivedStateFromError(){return {failed:true};}
  componentDidCatch(){this.props.onFail?.();}
  render(){return this.state.failed ? this.props.fallback ?? null : this.props.children;}
}
export function useMotion(){
  const [enabled,setEnabled] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = e => setEnabled(!e.matches);
    preference.addEventListener('change',update);
    return () => preference.removeEventListener('change',update);
  },[]);
  // Before anything is measured or scrolled to: some sections are shorter with animations on.
  useLayoutEffect(() => {document.documentElement.dataset.motion = enabled ? 'on' : 'off';},[enabled]);
  return [enabled,setEnabled];
}
// Phones take the graphics from a page left in the background. Runs `go` in a moment, or once the page is back in
// view, and returns a way to call it off. A picture may start `STARTS` times in a row, the first one counted, before
// it gives up.
export const STARTS = 4;
export function whenSeen(go){
  const stop = () => { clearTimeout(soon); document.removeEventListener('visibilitychange', look); };
  const look = () => { if (document.hidden) return; stop(); go(); };
  const soon = setTimeout(look, 200); document.addEventListener('visibilitychange', look);
  return stop;
}
export function MusicButton(){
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
