import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export default function RoverViewer(){
  const host=useRef(null);
  const [status,setStatus]=useState('Loading rover model…');
  useEffect(()=>{
    const el=host.current;
    let renderer,controls,frame,model,disposed=false;
    try {
      const scene=new THREE.Scene();
      const camera=new THREE.PerspectiveCamera(35,1,.01,1000);
      renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
      renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
      renderer.outputColorSpace=THREE.SRGBColorSpace;
      renderer.domElement.tabIndex=0; renderer.domElement.setAttribute('aria-label','Rover model: use arrow keys to rotate'); el.appendChild(renderer.domElement);
      scene.add(new THREE.HemisphereLight(0xffffff,0x66786d,2.4));
      const light=new THREE.DirectionalLight(0xffffff,3); light.position.set(4,8,5); scene.add(light);
      controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.enablePan=false; controls.listenToKeyEvents(renderer.domElement);
      const resize=()=>{const w=el.clientWidth,h=el.clientHeight;renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();};
      const observer=new ResizeObserver(resize);observer.observe(el);resize();
      new GLTFLoader().load('/models/hound-rover.glb',gltf=>{
        if(disposed)return;
        model=gltf.scene;const box=new THREE.Box3().setFromObject(model),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3());
        model.position.sub(center);scene.add(model);const extent=Math.max(size.x,size.y,size.z)||1;
        camera.position.set(extent*1.6,extent*1.15,extent*1.6);camera.near=extent/100;camera.far=extent*100;camera.updateProjectionMatrix();controls.target.set(0,0,0);controls.update();setStatus('Drag to rotate · scroll to zoom');
      },undefined,()=>setStatus('Model could not load. Download it below.'));
      const render=()=>{frame=requestAnimationFrame(render);controls.update();renderer.render(scene,camera);};render();
      return ()=>{disposed=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();scene.traverse(o=>{o.geometry?.dispose();if(o.material){(Array.isArray(o.material)?o.material:[o.material]).forEach(m=>m.dispose());}});renderer.dispose();renderer.domElement.remove();};
    } catch {setStatus('3D view unavailable. Download the model below.');}
  },[]);
  return <div className="rover-viewer"><div className="rover-canvas" ref={host} aria-label="Interactive 3D model of the HOUND rover" role="img"/><p>{status}</p></div>;
}
