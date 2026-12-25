// Converted Rocketbox GLB + adapted textures -> small game-ready GLB. Also packs all body animations into one file.
import {NodeIO} from '@gltf-transform/core'; import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,dedup,quantize,weld} from '@gltf-transform/functions'; import fs from 'fs';
const V=process.argv[2]; fs.mkdirSync('build/models',{recursive:true}); const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const jpg=f=>new Uint8Array(fs.readFileSync('build/tex/'+f+'.jpg'));
async function person(src,out,k){
  const d=await io.read(`${V}/${src}.glb`),r=d.getRoot(); r.listAnimations().forEach(a=>a.dispose());
  for(const m of r.listMeshes()){m.setExtras({});m.setWeights([]);for(const p of m.listPrimitives())for(const t of p.listTargets()){p.removeTarget(t);t.dispose()}}
  for(const n of r.listNodes())n.setWeights([]);
  for(const m of r.listMeshes())for(const p of m.listPrimitives())if(/opacity|equipment/.test(p.getMaterial()?.getName()??''))m.removePrimitive(p);
  for(const m of r.listMaterials()){if(/opacity|equipment/.test(m.getName())){m.dispose();continue}const part=/head/.test(m.getName())?'head':/opacity/.test(m.getName())?'head':'body';
    const c=d.createTexture(k+part).setImage(jpg(`${k}_${part}`)).setMimeType('image/jpeg'),n=d.createTexture(k+part+'n').setImage(jpg(`${k}_${part}_n`)).setMimeType('image/jpeg');
    m.setBaseColorTexture(c).setBaseColorFactor([1,1,1,1]).setNormalTexture(n).setRoughnessFactor(part=='head'?.62:.88).setMetallicFactor(0).setAlphaMode('OPAQUE').setDoubleSided(false).setName(part)}
  await d.transform(prune(),dedup(),weld(),quantize()); await io.write(`build/models/${out}.glb`,d); console.log(out,(fs.statSync(`build/models/${out}.glb`).size/1024|0)+'KB')}
const only=process.argv[3]?.split(',');
for(const [s,k] of [['Medical_Male_01','nirav'],['Male_Adult_11','ashwin'],['Business_Male_04','mukesh'],['Male_Adult_15','bhikhu'],['Male_Adult_14','ramesh'],['Wood_Male_01','bholo'],['Male_Adult_17','jigo'],['Male_Adult_08','chai'],['Female_Adult_02','ben'],['Male_Adult_15','babu'],['Male_Adult_14','kanu'],['Male_Adult_03','kana'],['Male_Adult_06','chhotu'],['Male_Adult_07','viki'],['Male_Adult_13','mansukh'],['Male_Child_01','tino'],['Female_Adult_02','gauri'],['Female_Adult_07','hansa'],['Gardener_Male_01','keshu'],['Security_Male_01','jadav'],['Male_Adult_02','paresh'],['Business_Male_06','owner1'],['Male_Adult_08','owner2'],['Male_Adult_14','owner3'],['Male_Adult_05','owner4'],['Male_Adult_10','owner5'],['Business_Male_06','manager']])if(!only||only.includes(k))await person(s,k,k);
if(!only){const d=await io.read(`${V}/cow.glb`),r=d.getRoot();r.listAnimations().forEach(a=>a.dispose());for(const m of r.listMaterials())m.setBaseColorTexture(d.createTexture('cow').setImage(jpg('cow')).setMimeType('image/jpeg')).setNormalTexture(null).setBaseColorFactor([1,1,1,1]).setRoughnessFactor(.9).setMetallicFactor(0);await d.transform(prune(),weld(),quantize());await io.write('build/models/cow.glb',d)}
if(!only)for(const h of['left','right']){const d=await io.read(`${V}/../npm/webxr/package/dist/profiles/generic-hand/${h}.glb`);d.getRoot().listAnimations().forEach(a=>a.dispose());await d.transform(prune(),weld(),quantize());await io.write(`build/models/hand_${h}.glb`,d)}
if(!only){
// --- animations: body bones only, 15 fps, int16 quaternions
const CL={walk:['m_walk_neutral_01'],walkSlow:['m_walk_slow_01'],walkCool:['m_walk_cool_01'],idle:['m_idle_breathe_01'],idle2:['m_idle_neutral_03',0,9],wait:['m_idle_waiting_01',0,12],look:['m_idle_look_around_01'],angryIdle:['m_idle_angry_01',0,8],talk:['m_gestic_talk_neutral_02',1,8],talkSoft:['m_gestic_talk_relaxed_01',1,8],talkHot:['m_gestic_talk_angry_01',1,7],talkFun:['m_gestic_talk_excited_01',1,7],laugh:['m_gestic_laugh_loud',0.5,5.5],nod:['m_gestic_listen_accept_01'],deny:['m_gestic_listen_deny_01'],shrug:['m_gestic_shrug_01'],phone:['m_cell_phone_talk_01',0,8],wave:['m_wave_01'],take:['m_documents_take'],sit:['m_sit_chair_idle_neutral_01',0,8],sitTalk:['m_sit_chair_gestic_thoughtful',0,7],sitLook:['m_sit_chair_idle_look_around',0,8],drink:['m_drink_drinking',0,9],work:['m_work_mid',0,8],walkF:['f_walk_neutral_01']};
const FACE=/(Eye|Jaw|Lip|Tongue|Mouth|Masseter|Caninus|Cheek|eyebrow|Nose|Nub|Footsteps)/i, out={},bufs=[];let off=0;
for(const [k,[f,t0=0,t1=99]] of Object.entries(CL)){const p=`${V}/an_${f}.glb`; if(!fs.existsSync(p)){console.log('missing',f);continue}
  const d=await io.read(p),a=d.getRoot().listAnimations()[0],tr=[];let dur=0;for(const s of a.listSamplers())dur=Math.max(dur,s.getInput().getMax([])[0]);
  const T0=Math.min(t0,dur),T1=Math.min(t1,dur),n=Math.max(2,Math.round((T1-T0)*15)+1);
  for(const c of a.listChannels()){const nm=c.getTargetNode().getName(),pa=c.getTargetPath(); if(FACE.test(nm)||!/^Bip01/.test(nm))continue; if(pa=='scale'||(pa=='translation'&&nm!='Bip01'))continue;
    const I=c.getSampler().getInput().getArray(),O=c.getSampler().getOutput(),sz=pa=='rotation'?4:3,A=new Int16Array(n*sz),q=[],q2=[];let pv=null;
    for(let i=0;i<n;i++){const t=T0+(T1-T0)*i/(n-1);let j=0;while(j<I.length-2&&I[j+1]<t)j++;const u=Math.min(1,Math.max(0,(t-I[j])/((I[j+1]??I[j])-I[j]||1)));O.getElement(j,q);O.getElement(Math.min(j+1,I.length-1),q2);
      let dt=0;if(sz==4)for(let e=0;e<4;e++)dt+=q[e]*q2[e];const v=q.map((x,e)=>x*(1-u)+(sz==4&&dt<0?-1:1)*q2[e]*u);if(sz==4){let l=Math.hypot(...v);for(let e=0;e<4;e++)v[e]/=l;if(pv&&v.reduce((s,x,e)=>s+x*pv[e],0)<0)for(let e=0;e<4;e++)v[e]*=-1;pv=[...v]}
      for(let e=0;e<sz;e++)A[i*sz+e]=Math.round(v[e]*(sz==4?32767:8000))}
    let still=sz==4;for(let i=1;i<n&&still;i++)for(let e=0;e<sz;e++)if(Math.abs(A[i*sz+e]-A[e])>40){still=false;break}
    const B=still?A.slice(0,sz):A;tr.push([nm.replace('Bip01','').trim(),sz,still?1:n,off]);off+=B.length;bufs.push(B)}
  out[k]={dur:+(T1-T0).toFixed(3),n,tr}; console.log(k,out[k].dur,tr.length)}
const all=new Int16Array(off);let o=0;for(const b of bufs){all.set(b,o);o+=b.length}
fs.writeFileSync('public/models/anims.json',JSON.stringify({clips:out,data:Buffer.from(all.buffer).toString('base64')}));console.log('anims',(fs.statSync('public/models/anims.json').size/1024|0)+'KB');
}
// Each model is stored as text (base64 in JSON), because some hosts refuse to serve .glb to visitors.
for(const f of fs.readdirSync('build/models'))if(f.endsWith('.glb')&&(!only||only.includes(f.replace('.glb',''))))fs.writeFileSync('public/models/'+f.replace('.glb','.json'),JSON.stringify({glb:fs.readFileSync('build/models/'+f).toString('base64'),...(/^owner/.test(f)?{mask:'data:image/jpeg;base64,'+fs.readFileSync('build/tex/'+f.replace('.glb','_mask.jpg')).toString('base64')}:{})}));
