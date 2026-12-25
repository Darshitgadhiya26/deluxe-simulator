import * as THREE from 'three';
import type { Engine } from '../core/engine';
import { grime, rr, tex, text } from './textures';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), COLS = ['#e8231f', '#ffc423', '#1f9a3c', '#ff5c93', '#2a7de1', '#ffffff'];
/** Small paper pieces or petals that fall for as long as they are switched on. */
export class Confetti {
  im: THREE.InstancedMesh; private p: { x: number; y: number; z: number; v: number; s: number; a: number }[] = []; private o = new THREE.Object3D(); on = false;
  constructor(E: Engine, n: number, private box: { at: THREE.Vector3; w: number; d: number; top: number }, petals = false) {
    this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, petals ? 0.03 : 0.05), E.mat({ color: '#fff', roughness: 0.6, side: THREE.DoubleSide, emissive: '#fff', emissiveIntensity: 0.12, out: true }), n); this.im.frustumCulled = false; this.im.visible = false; const c = new THREE.Color();
    for (let i = 0; i < n; i++) { this.p.push({ x: rr(-1, 1), y: Math.random(), z: rr(-1, 1), v: rr(0.5, 1.1), s: rr(2, 7), a: rr(0, 6) }); this.im.setColorAt(i, c.set(petals ? ['#ff8a1c', '#ffc423', '#e8234f'][i % 3]! : COLS[i % 6]!)); }
  }
  /** Everything starts above the picture. */
  start() { this.on = this.im.visible = true; this.p.forEach(q => { q.y = 1 + Math.random() * 0.9; }); }
  stop() { this.on = this.im.visible = false; }
  update(dt: number, t: number) {
    if (!this.on) return; const { at, w, d, top } = this.box;
    this.p.forEach((q, i) => { q.y -= (dt * q.v) / top; if (q.y < 0) q.y = 1 + Math.random() * 0.25; this.o.position.set(at.x + (q.x * w) / 2 + Math.sin(t * 1.3 + q.a) * 0.12, at.y + q.y * top, at.z + (q.z * d) / 2); this.o.rotation.set(t * q.s, q.a, t * q.s * 0.7); this.o.scale.setScalar(q.y > 1 ? 0.0001 : 1); this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix); }); this.im.instanceMatrix.needsUpdate = true;
  }
}

export const WED = V(0, 0, 70);
export interface Wedding { group: THREE.Group; update(dt: number, t: number): void; plate: THREE.Group; petals: Confetti }
/** A wedding evening: cloth walls, strings of lights, marigolds and a table full of laddus. */
export function buildWedding(E: Engine): Wedding {
  const G = new THREE.Group(); G.position.copy(WED); const M = (o: Parameters<Engine['mat']>[0]) => E.mat({ out: true, ...o }), add = <O extends THREE.Object3D>(o: O, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); G.add(o); return o; };
  const ground = add(new THREE.Mesh(new THREE.PlaneGeometry(26, 20), M({ map: tex(512, 512, (c, w, h) => { c.fillStyle = '#8d6d4c'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.5); }), roughness: 0.98 })), 0, -0.01, 0); ground.rotation.x = -Math.PI / 2;
  const carpet = add(new THREE.Mesh(new THREE.PlaneGeometry(8.6, 6), M({ map: tex(1024, 720, (c, w, h) => { c.fillStyle = '#a3142a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 60; i++) { c.strokeStyle = i % 2 ? '#e8b44e' : '#7a0d1f'; c.lineWidth = 3; c.beginPath(); c.arc((i % 10) * 114, ((i / 10) | 0) * 144, 34, 0, 7); c.stroke(); } c.strokeStyle = '#e8b44e'; c.lineWidth = 20; c.strokeRect(20, 20, w - 40, h - 40); grime(c, w, h, 0.25); }), roughness: 0.95 })), 0, 0.002, -0.2); carpet.rotation.x = -Math.PI / 2;
  // cloth wall with folds
  const cloth = (a: string, b: string, banner = false) => tex(2048, 1024, (c, w, h) => { for (let i = 0; i < 32; i++) { const g = c.createLinearGradient((i * w) / 32, 0, ((i + 1) * w) / 32, 0), k = ((i / 4) | 0) % 2 ? a : b; g.addColorStop(0, k); g.addColorStop(0.5, '#ffffff'); g.addColorStop(1, k); c.fillStyle = k; c.fillRect((i * w) / 32, 0, w / 32 + 1, h); c.globalAlpha = 0.28; c.fillStyle = g; c.fillRect((i * w) / 32, 0, w / 32 + 1, h); c.globalAlpha = 1; }
    if (banner) { c.fillStyle = '#7a0d1f'; c.beginPath(); c.roundRect(w / 2 - 560, 150, 1120, 330, 44); c.fill(); c.strokeStyle = '#ffd05e'; c.lineWidth = 12; c.stroke(); text(c, 'શુભ વિવાહ', w / 2, 262, 170, '#ffe28a', { sign: true }); text(c, 'ચિ. મગન  ♥  ચિ. મણિ', w / 2, 412, 84, '#fff', { w: 700 }); } });
  const wall = (w: number, m: THREE.Material, x: number, z: number, ry: number) => { const g = new THREE.PlaneGeometry(w, 3.8, 90, 1), p = g.attributes.position!; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 14) * 0.05); g.computeVertexNormals(); add(new THREE.Mesh(g, m), x, 1.9, z).rotation.y = ry; };
  wall(9.4, M({ map: cloth('#e0457b', '#ffb52e', true), roughness: 0.75, side: THREE.DoubleSide }), 0, -3, 0); const sm = M({ map: cloth('#ffb52e', '#e0457b'), roughness: 0.75, side: THREE.DoubleSide }); wall(6, sm, -4.6, -0.2, Math.PI / 2 - 0.12); wall(6, sm, 4.6, -0.2, -Math.PI / 2 + 0.12);
  // two sets of small lamps that take turns
  const lamps = ['#ffd27a', '#fff1c9'].map(c => { const m = M({ color: '#fff', emissive: c, emissiveIntensity: 5 }); return m; }), lg = new THREE.SphereGeometry(0.022, 7, 5), o = new THREE.Object3D();
  lamps.forEach((m, k) => { const im = new THREE.InstancedMesh(lg, m, 230); let n = 0; for (let i = 0; i < 27; i++) for (let j = 0; j < 9; j++) if ((i + j) % 2 === k && n < 150 && !(j > 3 && j < 8 && Math.abs(i - 13) < 8)) { o.position.set(-4.4 + i * 0.34, 0.3 + j * 0.42, -2.9); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); }
    for (let s = 0; s < 4; s++) for (let i = 0; i < 40; i++) if (i % 2 === k && n < 230) { const u = i / 39, x = -4.4 + u * 8.8; o.position.set(x, 3.55 - Math.sin(u * Math.PI * 4) ** 2 * 0.45, -2.4 + s * 1.3); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); } im.count = n; G.add(im); });
  { const n = 260, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.052, 1), M({ roughness: 0.85 }), n), c = new THREE.Color(); for (let i = 0; i < n; i++) { const s = i % 13, k = (i / 13) | 0; if (k < 14) o.position.set(-4.2 + s * 0.7, 3.62 - k * 0.075, -2.78); else o.position.set(-4.4 + ((i - 182) / 78) * 8.8, 3.66 - Math.abs(Math.sin((i - 182) * 0.24)) * 0.2, -2.74); o.rotation.set(i, i * 2, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, c.set(k % 3 ? '#f7941d' : '#ffc423')); } G.add(im); }
  // food table
  const steel = M({ color: '#d4d8da', roughness: 0.22, metalness: 1, env: 1.3 }); add(new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.82, 0.75), M({ map: tex(512, 256, (c, w, h) => { c.fillStyle = '#fff6df'; c.fillRect(0, 0, w, h); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#e0457b' : '#ffb52e'; c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32 + 32, 0); c.lineTo(i * 32 + 16, 76); c.fill(); } }), roughness: 0.9 })), 2.0, 0.41, -1.5);
  for (let i = 0; i < 3; i++) { const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.18, 0.05], [0.19, 0.2], [0.205, 0.21], [0.185, 0.21], [0.17, 0.06], [0, 0.03]].map(([a, b]) => new THREE.Vector2(a, b)), 30), steel); add(pot, 1.5 + i * 0.44, 0.82, -1.58); const f = new THREE.Mesh(new THREE.CircleGeometry(0.175, 26), M({ color: ['#e2a01c', '#a8481a', '#f4ead0'][i], roughness: 0.6 })); f.rotation.x = -Math.PI / 2; add(f, 1.5 + i * 0.44, 0.98, -1.58); }
  { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.036, 14, 10), M({ color: '#f2a01e', roughness: 0.8 }), 30); let n = 0; for (let l = 0; l < 4; l++) for (let x = 0; x < 4 - l; x++) for (let z = 0; z < 4 - l; z++) { o.position.set(2.86 + (x - (3 - l) / 2) * 0.07, 0.87 + l * 0.055, -1.36 + (z - (3 - l) / 2) * 0.07); o.rotation.set(0, 0, 0); o.updateMatrix(); im.setMatrixAt(n++, o.matrix); } im.count = n; G.add(im); add(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.012, 30), steel), 2.86, 0.828, -1.36); }
  const plate = new THREE.Group(), pl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.1, 0], [0.12, 0.016], [0.124, 0.016], [0.103, -0.003], [0, -0.003]].map(([a, b]) => new THREE.Vector2(a, b)), 30), steel); plate.add(pl); [['#f2a01e', -0.04, 0.02], ['#f2a01e', 0.025, 0.04], ['#fff4d8', 0.04, -0.035], ['#a8481a', -0.03, -0.045]].forEach(([c, x, z]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), M({ color: c as string, roughness: 0.7 })); b.position.set(x as number, 0.017, z as number); plate.add(b); }); plate.visible = false; E.scene.add(plate);
  const petals = new Confetti(E, 90, { at: WED.clone().add(V(0, 0, -0.6)), w: 6.5, d: 3.6, top: 3.4 }, true); E.scene.add(petals.im); G.visible = false;
  return { group: G, plate, petals, update(dt, t) { if (!G.visible) return; lamps.forEach((m, i) => { m.emissiveIntensity = 3.4 + 3 * Math.sin(t * 3.2 + i * Math.PI); }); petals.update(dt, t); } };
}
