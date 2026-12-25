import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
for(const f of process.argv.slice(2)){const d=await io.read(f);const r=d.getRoot();console.log('==',f);
 for(const m of r.listMeshes()){console.log(m.getName(),m.listPrimitives().map(p=>p.getAttribute('POSITION').getCount()+'v '+(p.getIndices()?.getCount()/3)+'t '+p.getMaterial()?.getName()+' targets '+p.listTargets().length).join(' | '));const t=m.getExtras().targetNames;if(t)console.log(t.join(','))}
 console.log('mats',r.listMaterials().map(m=>m.getName()+':'+(m.getBaseColorTexture()?.getURI()||m.getBaseColorTexture()?.getName())));
 console.log('nodes',r.listNodes().length,r.listNodes().slice(0,70).map(n=>n.getName()).join(','));
 for(const a of r.listAnimations())console.log('anim',a.getName(),a.listChannels().length,Math.max(...a.listSamplers().map(s=>s.getInput().getMax([])[0])).toFixed(2));
 const root=r.listNodes().find(n=>n.getName()=='Bip01');console.log('bip',root?.getTranslation(),root?.getRotation(),root?.getScale())
}
