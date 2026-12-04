import React, {useEffect, useRef} from 'react';
import * as THREE from 'three';

const fragmentShader = `
uniform vec2 size, probe;
uniform float time, mode, level;
uniform vec3 accent;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void main(){
  vec2 uv=gl_FragCoord.xy/size;
  vec2 p=(uv-probe)*vec2(size.x/size.y,1.);
  float r=length(p), t=time*.28, detail=0.;
  vec2 grid=abs(fract(p*14.)-.5);
  if(mode<.5) detail=pow(.5+.5*cos(r*41.-t*8.),14.)*exp(-r*2.);
  else if(mode<1.5) detail=pow(.5+.5*cos(p.x*45.+sin(p.y*12.)*2.-t),16.)*.42;
  else if(mode<2.5) detail=step(.475,max(grid.x,grid.y))*.22+pow(.5+.5*cos(p.y*43.-t*3.),18.)*.35;
  else if(mode<3.5) detail=step(.465,min(grid.x,grid.y))*.48+pow(.5+.5*cos(p.x*17.+p.y*24.-t*6.),24.)*.25;
  else if(mode<4.5) detail=pow(.5+.5*cos((p.x+p.y)*33.+sin(p.y*8.)-t),18.)*.37;
  else if(mode<5.5){
    vec2 q=p*6.+vec2(t*.5,-t);
    float n=noise(q)*.56+noise(q*2.1)*.28+noise(q*4.2)*.12+noise(q*8.4)*.04;
    detail=smoothstep(.34,.81,n)*exp(-abs(p.x)*2.4)*(.5+.5*smoothstep(-.12,.3,p.y));
    detail+=step(.982,hash(floor(q*36.)))*.6*exp(-r*2.);
  } else if(mode<6.5) detail=exp(-abs(p.y-sin(p.x*16.-t*7.)*.13*cos(p.x*6.))*38.)*.61;
  else detail=step(.47,abs(fract(p.x*12.-t)-.5))*.25+step(.46,abs(fract(p.y*7.)-.5))*.33;
  float halo=exp(-r*3.);
  gl_FragColor=vec4(accent, min(.62,(detail*.72+halo*.18)*(.45+level)));
}`;

export default function ProjectEnvironment({mode, motion, accent, settings}) {
  const host = useRef(null);
  const clock = useRef(0);
  useEffect(() => {
    const el = host.current;
    let renderer;
    try { renderer = new THREE.WebGLRenderer({alpha:true, powerPreference:'low-power'}); }
    catch { return; }
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      transparent:true,
      uniforms:{
        size:{value:new THREE.Vector2(1,1)}, probe:{value:new THREE.Vector2()},
        time:{value:0}, mode:{value:mode}, level:{value:0},
        accent:{value:new THREE.Color(accent).convertLinearToSRGB()},
      },
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader,
    });
    scene.add(new THREE.Mesh(geometry, material));
    const camera = new THREE.Camera();
    let frame, visible = false, last;
    const render = (now) => {
      frame = undefined;
      if (motion && last !== undefined) clock.current += Math.min(.05,(now-last)/1000);
      last = now;
      const {x,y,intensity} = settings.current;
      material.uniforms.probe.value.set(x,y);
      material.uniforms.level.value = intensity;
      material.uniforms.time.value = clock.current;
      renderer.render(scene,camera);
      if (visible && motion) frame = requestAnimationFrame(render);
    };
    const schedule = () => { if (frame === undefined) frame = requestAnimationFrame(render); };
    settings.current.render = schedule;
    const resize = new ResizeObserver(() => {
      const width = el.clientWidth, height = el.clientHeight;
      if (!width || !height) return;
      const scale = Math.min(1,1500/width,1300/height);
      renderer.setSize(Math.round(width*scale),Math.round(height*scale),false);
      renderer.getDrawingBufferSize(material.uniforms.size.value);
      schedule();
    });
    resize.observe(el);
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      last = undefined;
      if (visible) schedule();
    });
    observer.observe(el);
    return () => {
      if(frame !== undefined) cancelAnimationFrame(frame);
      delete settings.current.render;
      resize.disconnect();
      observer.disconnect();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [mode,motion,accent,settings]);
  return <div className="exhibit-environment" ref={host} aria-hidden="true"/>;
}
