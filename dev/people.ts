import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { loadClips } from '../src/people/clips'; import { Person, loadModel } from '../src/people/person';
const r=new THREE.WebGLRenderer({canvas:document.getElementById('c') as HTMLCanvasElement,antialias:true,preserveDrawingBuffer:true});r.setSize(1600,900,false);r.toneMapping=THREE.ACESFilmicToneMapping;
const s=new THREE.Scene();s.background=new THREE.Color('#9ab');s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment()).texture;s.environmentIntensity=.6;const d=new THREE.DirectionalLight('#fff',2);d.position.set(2,4,4);s.add(d);
const cam=new THREE.PerspectiveCamera(30,16/9,.05,50);
(async()=>{const clips=await loadClips('/models/anims.json');const P:Person[]=[];let i=0;for(const k of ['bhikhu','ramesh','bholo','jigo']){const p=new Person(await loadModel(`/models/${k}.glb`),clips);p.root.position.x=(i++-1.5)*1.0;s.add(p.root);P.push(p)}
(window as any).T={P,THREE,cam,s,r,shot(o:any){cam.position.set(...(o.cam as [number,number,number]));cam.lookAt(...(o.at as [number,number,number]));cam.fov=o.fov||30;cam.updateProjectionMatrix();r.render(s,cam)}};
(window as any).ready=1})();
