import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { Clips } from './clips';
import { Person, loadModel } from './person';
import { reach } from './ik';
import { wearChaniyo, wearPagdi, wearTopi } from './wear';
import { BUS_X, type Street, type Seat } from '../world/street';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** Village life in the background: the tea seller, people on the bench, walkers, and riders on the vehicles. */
export class Crowd {
  /** the vegetable seller */ kalo: Person | null = null;
  private all: { p: Person; tick: (dt: number, t: number) => void; far: boolean; late: number }[] = []; private t = 0; private skip = 0;
  static async load(E: Engine, base: string, clips: Clips, S: Street): Promise<Crowd> {
    const C = new Crowd(), rich = E.quality === 'high', [chai, ben, babu, kanu, dada, kaka] = await Promise.all(['chai', 'ben', 'babu', 'kanu', 'keshu', 'bhikhu'].map(k => loadModel(`${base}models/${k}.json`)));
    for (const m of [chai, ben, babu, kanu, dada, kaka]) E.adopt(m!, true, 0.9);
    const put = (m: THREE.Group, parent: THREE.Object3D, x: number, y: number, z: number, yaw: number, clip: string, o: { /** has a helmet */ bare?: boolean; far?: boolean; tint?: string; tick?: (p: Person) => (dt: number, t: number) => void } = {}) => {
      const p = new Person(m, clips); p.root.position.set(x, y, z); p.root.rotation.y = yaw; p.play(clip, 0); p.mixer.update(Math.random() * 5); parent.add(p.root);
      p.root.traverse(q => { const s = q as THREE.SkinnedMesh; if (!s.isMesh) return; if (o.far) s.castShadow = rich; if (o.tint) { const src = s.material as THREE.MeshStandardMaterial, k = src.clone(); k.envMapIntensity = src.envMapIntensity; k.color.set(o.tint); s.material = k; E.adopt(s, true, 0.9); } });
      if (m === babu && !o.bare) wearPagdi(p, E, ['#e8dfc8', '#d9731a', '#b01722', '#f3efe4'][C.all.length % 4]!, '#fff3c4'); C.all.push({ p, far: !!o.far, late: 0, tick: o.tick?.(p) ?? (() => {}) }); return p;
    };
    const wave = (a: string[], every: number) => (p: Person) => { let n = every * Math.random(); return (dt: number) => { n -= dt; if (n < 0) { n = every * (0.7 + Math.random()); p.play(a[(Math.random() * a.length) | 0]!, 0.6); } }; };
    // tea seller behind his cart, and a customer with a glass
    put(chai!, S.cart, -0.3, 0, -0.82, 0.1, 'work', { tick: wave(['work', 'talk', 'idle2'], 7) }).lookAt = null;
    const drinker = put(kanu!, S.cart, 1.25, 0, 0.75, -2.3, 'drink', { tint: '#cfe2ff', tick: wave(['drink', 'talkSoft'], 9) }); { const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.027, 0.022, 0.08, 12), E.mat({ color: '#a8673a', roughness: 0.15, out: true })); const h = drinker.bones['Bip01_R_Hand']; if (h) { h.updateWorldMatrix(true, false); const f = drinker.bones['Bip01_R_Finger1'] ?? h; const w = f.getWorldPosition(V()); S.group.add(gl); gl.position.copy(w); gl.updateMatrixWorld(); f.attach(gl); } }
    // the man who fries the gathiya
    put(babu!, S.stove, -0.3, 0, 0.62, Math.PI, 'work', { tint: '#fff2d8', tick: wave(['work', 'work', 'look'], 9) });
    // the bench outside the shop
    put(babu!, S.bench, 0.32, 0.0, 0.02, 0.5, 'sitTalk', { tick: wave(['sitTalk', 'sit', 'sitLook'], 8) }); if (rich) put(kanu!, S.bench, -0.38, 0.0, 0.02, 0.75, 'sit', { tick: wave(['sit', 'sitLook', 'sitTalk'], 9) });
    // walkers along the road
    const stroll = (z: number, dir: number, v: number, x0: number, wait: number, rest = 14) => (p: Person) => { let w = wait; p.root.position.set(x0, -0.12, z); p.root.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2; return (dt: number) => { if (w > 0) { w -= dt; p.root.visible = false; return; } p.root.visible = true; const q = p.root.position, me = S.walker, side = me && Math.abs(me.x - q.x) < 1.7 && Math.abs(me.z - z) < 0.7 ? me.z + (z < -8 ? 0.8 : -0.8) : z; q.z += (side - q.z) * Math.min(1, dt * 2.6); q.x += dir * v * dt; if (p.root.position.x * dir > 19) { p.root.position.x = -dir * 19; w = rest * (0.3 + Math.random()); } }; };
    const lady = (p: Person, skirt: string, veil: string, head = true) => { wearChaniyo(p, E, { skirt, veil, edge: '#e0a92a', dot: '#ffe9b0', head, out: true, walk: true }); p.play('walkF', 0); };
    lady(put(ben!, S.group, 0, 0, 0, 0, 'walkF', { tick: stroll(-5.75, -1, 1.12, 9, 3) }), '#a3151f', '#1b6b3a'); put(chai!, S.group, 0, 0, 0, 0, 'walk', { far: true, tint: '#a9c4ff', tick: stroll(-10.95, 1, 1.3, -12, 0) }); if (rich) lady(put(ben!, S.group, 0, 0, 0, 0, 'walkF', { far: true, tick: stroll(-11.3, -1, 1.05, 15, 9) }), '#5a1f7a', '#c4541a');
    // more of the village on its way: near side, far side, alone and in twos
    const go = (m: THREE.Group, clip: string, z: number, dir: number, v: number, x0: number, wait: number, tint?: string) => put(m, S.group, 0, 0, 0, 0, clip, { far: z < -9, ...(tint ? { tint } : {}), tick: stroll(z, dir, v, x0, wait, 6) });
    go(kanu!, 'walk', -5.6, 1, 1.32, -9, 0, '#ffe2b8'); go(babu!, 'walkSlow', -10.75, -1, 0.8, 7, 0); lady(go(ben!, 'walkF', -11.1, 1, 1.08, -6, 0), '#0f6b66', '#b3134f');
    go(dada!, 'walkSlow', -5.95, -1, 0.82, 4, 0); go(chai!, 'walkCool', -10.45, -1, 1.25, 12, 2, '#ffd0c0'); if (rich) { go(kanu!, 'walk', -11.35, 1, 1.22, -15, 5, '#d5e4ff'); go(chai!, 'walk', -11.0, 1, 1.24, -16, 5, '#d9ffd6'); lady(go(ben!, 'walkF', -5.65, 1, 1.1, -17, 8), '#1c4f9c', '#d9a400', false); go(babu!, 'walkSlow', -5.8, 1, 0.84, -2, 16, '#f3ead6'); }
    // old men in white on the two benches before the banner
    const old = (m: THREE.Group, b: number, x: number, yaw: number, first: string, hat: (p: Person) => void) => hat(put(m, S.benches[b]!, x, 0.0, 0.04, yaw, first, { far: true, tick: wave(['sitTalk', 'sit', 'sitLook'], 8) }));
    old(dada!, 0, -0.34, 0.3, 'sitTalk', p => wearPagdi(p, E, '#f4efe2', '#d8452a')); old(kaka!, 1, 0.34, -0.3, 'sitTalk', p => wearPagdi(p, E, '#f7f3e8', '#e8a013')); old(dada!, 1, -0.32, 0.25, 'sit', p => wearTopi(p, E)); if (rich) old(kaka!, 0, 0.36, -0.35, 'sitLook', p => wearPagdi(p, E, '#fbf8ef', '#1f7a3c'));
    // Kalo Bakali behind his vegetables
    C.kalo = put(kanu!, S.lari, 0.1, 0, -0.86, 0.05, 'idle2', { tint: '#ffcf9a', tick: wave(['idle2', 'work', 'look', 'talk'], 8) }); wearPagdi(C.kalo, E, '#b3131d', '#ffffff');
    if (rich) put(babu!, S.group, BUS_X - 0.65, -0.1, -12.02, 0, 'sitLook', { far: true, tint: '#e8f0ff' });
    // riders
    const models = [kanu!, babu!, chai!, kanu!], tints = ['#ffffff', '#ffe9c8', '#d8ffe0', '#ffd8d0']; const helmet = E.mat({ color: '#15171b', roughness: 0.18, out: true }), visor = E.mat({ color: '#2b3b48', roughness: 0.05, metalness: 0.6, out: true });
    S.seats.forEach((s: Seat, i) => {
      const p = put(models[i % 4]!, s.g, s.x, s.y, 0, Math.PI / 2, 'sit', { far: true, bare: s.kind === 'bike', tint: tints[i % 4]!, tick: q => { const a = V(), b = V(), hint = V(0, -1, 0); return () => { const B = q.bones; a.copy(s.hands[0]).applyMatrix4(s.g.matrixWorld); b.copy(s.hands[1]).applyMatrix4(s.g.matrixWorld); reach(B['Bip01_R_UpperArm']!, B['Bip01_R_Forearm']!, B['Bip01_R_Hand']!, a, hint, 1); reach(B['Bip01_L_UpperArm']!, B['Bip01_L_Forearm']!, B['Bip01_L_Hand']!, b, hint, 1); }; } });
      if (s.kind === 'bike') { const h = new THREE.Group(), sh = new THREE.Mesh(new THREE.SphereGeometry(0.142, 24, 18, 0, 6.3, 0, 2.15), helmet), vi = new THREE.Mesh(new THREE.SphereGeometry(0.146, 20, 10, 0.55, 2.05, 1.25, 0.5), visor); h.add(sh, vi); sh.castShadow = true; h.scale.set(0.92, 1.05, 1.08); const head = p.bones['Bip01_Head']!; s.g.updateMatrixWorld(true); const w = head.getWorldPosition(V()); S.group.add(h); h.position.copy(w).add(V(0, 0.085, 0)); h.rotation.y = Math.PI / 2; h.updateMatrixWorld(); head.attach(h); }
    });
    return C;
  }
  /** People across the road move at half the picture rate; nobody can see the difference. */
  update(dt: number) { this.t += dt; this.skip ^= 1; this.all.forEach((c, i) => { if (c.far && ((i ^ this.skip) & 1)) c.late += dt; else { if (c.p.root.visible) c.p.update(dt + c.late); c.late = 0; } c.tick(dt, this.t); }); }
}
