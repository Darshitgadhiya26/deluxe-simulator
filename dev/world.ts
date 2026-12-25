import * as THREE from 'three';
import { Engine } from '../src/core/engine'; import { buildShop } from '../src/world/shop'; import { buildStreet } from '../src/world/street';
import { loadClips } from '../src/people/clips'; import { Person, loadModel } from '../src/people/person';
import { wearPagdi } from '../src/people/wear';
(async()=>{await Promise.all([500,700,800].flatMap(w=>[document.fonts.load(w+' 40px Baloo','ગુ'),document.fonts.load(w+' 40px Baloo','a')]));
const E=new Engine(document.getElementById('c') as HTMLCanvasElement);const t0=performance.now();
const shop=buildShop(E);shop.setName('મોજ');E.scene.add(shop.group);const st=await buildStreet(E,'/');E.scene.add(st.group);
const clips=await loadClips('/models/anims.json');const m=await loadModel('/models/bhikhu.glb');E.adopt(m,false);const p=new Person(m,clips);wearPagdi(p,E);p.root.position.set(0,0,-1.6);p.play('idle',0);p.lookAt=new THREE.Vector3(0,1.5,.4);E.scene.add(p.root);E.probeHide.push(p.root);
(window as any).T={E,shop,st,p,THREE,shot(h:number,c:number[],a:number[],f=58){for(let i=0;i<20;i++)p.update(.05);st.update(.05);shop.update(.05,h);if((window as any).H!==h){E.setTime(h);E.capture();(window as any).H=h}E.camera.position.set(c[0]!,c[1]!,c[2]!);E.camera.lookAt(a[0]!,a[1]!,a[2]!);E.camera.fov=f;E.camera.updateProjectionMatrix();E.render();const i=E.renderer.info.render;return [i.calls,i.triangles,performance.now()-t0]}};(window as any).ready=1})();
