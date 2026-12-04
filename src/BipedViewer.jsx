import React, {useEffect, useRef, useState} from 'react';
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

export default function BipedViewer() {
  const container = useRef(null);
  const [status, setStatus] = useState('Loading model…');
  useEffect(() => {
    const host = container.current;
    let renderer;
    try {
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(34, 1, .1, 100);
      camera.position.set(4.4, 3.2, 6.8);
      renderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.domElement.tabIndex = 0;
      renderer.domElement.setAttribute('aria-label', 'Conceptual biped model, use arrow keys to rotate');
      host.appendChild(renderer.domElement);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.target.set(0, 1.55, 0);
      controls.enablePan = false;
      controls.enableDamping = true;
      controls.listenToKeyEvents(renderer.domElement);
      controls.update();
      scene.add(new THREE.HemisphereLight(0xeaf6ff, 0x304054, 2));
      const key = new THREE.DirectionalLight(0xffffff, 3.5);
      key.position.set(3, 7, 5);
      scene.add(key);
      const metal = new THREE.MeshStandardMaterial({color:0x9daeb7, metalness:.78, roughness:.3});
      const dark = new THREE.MeshStandardMaterial({color:0x18212a, metalness:.55, roughness:.35});
      const shell = new THREE.MeshStandardMaterial({color:0xe4e9e9, metalness:.4, roughness:.3});
      const cable = new THREE.MeshStandardMaterial({color:0x58a7bd, metalness:.55, roughness:.32});
      const model = new THREE.Group();
      scene.add(model);
      const box = (size, position, material, radius=.08) => {
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
        mesh.position.set(...position);
        model.add(mesh);
        return mesh;
      };
      const cylinder = (radius, depth, position, material) => {
        const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,depth,40),material);
        mesh.rotation.z=Math.PI/2;
        mesh.position.set(...position);
        model.add(mesh);
      };
      const wire = points => {
        const curve = new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
        model.add(new THREE.Mesh(new THREE.TubeGeometry(curve,64,.018,8,false),cable));
      };
      box([1.35,.58,.6],[0,2.77,0],dark);
      box([1.18,.4,.64],[0,2.8,0],shell);
      box([.85,.14,.72],[0,3.08,0],metal);
      box([.9,.28,.56],[0,2.42,0],dark);
      for (const side of [-1,1]) {
        const x=side*.48;
        cylinder(.24,.2,[side*.72,2.72,0],metal);
        cylinder(.16,.23,[side*.73,2.72,0],dark);
        cylinder(.24,.34,[x,2.3,0],metal);
        box([.17,.85,.2],[x,1.8,0],dark);
        box([.09,.75,.28],[x,1.82,.04],shell);
        cylinder(.21,.3,[x,1.31,0],metal);
        cylinder(.11,.34,[x,1.31,0],dark);
        box([.14,.82,.2],[x,.85,0],metal);
        box([.1,.68,.24],[x,.86,.02],dark);
        cylinder(.16,.25,[x,.4,0],metal);
        box([.42,.13,.82],[x,.24,.19],dark);
        box([.38,.06,.72],[x,.32,.18],shell);
        wire([[side*.65,2.72,.28],[x,2.3,.29],[x,1.8,.22],[x,1.31,.2]]);
        wire([[side*.65,2.72,-.25],[x,2.25,-.2],[x,1.3,-.2],[x,.43,-.12]]);
        for(let i=0;i<4;i++) cylinder(.025,.03,[side*.76,2.6+i*.07,.15],dark);
      }
      const grid = new THREE.GridHelper(12,24,0x8a9ba5,0xd2dadd);
      grid.position.y=.16;
      scene.add(grid);
      const resize=()=>{const width=host.clientWidth,height=host.clientHeight; renderer.setSize(width,height); camera.aspect=width/height; camera.updateProjectionMatrix();};
      const observer=new ResizeObserver(resize); observer.observe(host); resize();
      let frame; const render=()=>{controls.update();renderer.render(scene,camera);frame=requestAnimationFrame(render);};render();
      setStatus('Drag to rotate · scroll to zoom');
      return ()=>{cancelAnimationFrame(frame);observer.disconnect();controls.dispose();scene.traverse(object=>{object.geometry?.dispose();});[metal,dark,shell,cable].forEach(material=>material.dispose());renderer.dispose();renderer.domElement.remove();};
    } catch { renderer?.dispose(); setStatus('The 3D view could not load.'); }
  }, []);
  return <div className="biped-viewer"><div ref={container} className="biped-canvas"/><p>{status} · Concept visualization</p></div>;
}
