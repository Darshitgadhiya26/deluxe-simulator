import * as THREE from 'three';
import type { Engine } from '../core/engine';
import { isFull } from '../core/edition';
import { rr, tex, text } from './textures';
import { signs } from './signs';
import { signsAdult } from './signsAdult';

/** Shapes and surfaces of everything sold from the shelf. The shelves and the thing in your hand use the same ones. */
export class Goods {
  packG = new THREE.BoxGeometry(0.024, 0.088, 0.056);
  waferG: THREE.BufferGeometry; pouchG: THREE.BufferGeometry; bottleG: THREE.BufferGeometry; capG = new THREE.CylinderGeometry(0.0155, 0.0155, 0.018, 14); labelG = new THREE.CylinderGeometry(0.0336, 0.0336, 0.05, 20, 1, true); chocG = new THREE.BoxGeometry(0.036, 0.012, 0.018);
  packM: THREE.Material[][] = []; waferM: THREE.Material[]; drinkM: THREE.Material[]; labelM: THREE.Material[]; capM: THREE.Material; bundleM: THREE.Material[] = []; padikiM?: THREE.Material; chocM: THREE.Material;
  popG: THREE.BufferGeometry; popM: THREE.Material[]; kulfiG: THREE.BufferGeometry; stickG = new THREE.CylinderGeometry(0.0032, 0.0032, 0.05, 6); kulfiM: THREE.Material[]; stickM: THREE.Material; cupG = new THREE.CylinderGeometry(0.036, 0.028, 0.05, 22, 1, true); lidG = new THREE.CylinderGeometry(0.0385, 0.0385, 0.007, 22); cupM: THREE.Material[]; cupTopM: THREE.Material[][]; tubG = new THREE.CylinderGeometry(0.052, 0.046, 0.046, 24, 1, true); tubLidG = new THREE.CylinderGeometry(0.054, 0.054, 0.008, 24); tubM: THREE.Material[]; tubTopM: THREE.Material[][]; gathiG: THREE.BufferGeometry; gathiM: THREE.Material; chilliG: THREE.BufferGeometry; chilliM: THREE.Material; paperM: THREE.Material;
  constructor(E: Engine) {
    const M = E.mat.bind(E), side = M({ color: '#ece7da', roughness: 0.4 });
    this.waferG = new THREE.PlaneGeometry(0.17, 0.22, 10, 12); { const p = this.waferG.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.085, y = p.getY(i) / 0.11; p.setZ(i, 0.034 * Math.sqrt(Math.max(0, (1 - x * x) * (1 - y ** 6))) + Math.sin(y * 9 + x * 5) * 0.0018); } this.waferG.computeVertexNormals(); }
    this.pouchG = new THREE.PlaneGeometry(0.075, 0.1, 5, 6); { const p = this.pouchG.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 0.0375, y = p.getY(i) / 0.05; p.setZ(i, 0.007 * (1 - x * x) * (1 - y ** 4)); } this.pouchG.computeVertexNormals(); }
    this.bottleG = new THREE.LatheGeometry([[0, 0], [0.03, 0], [0.033, 0.01], [0.033, 0.11], [0.028, 0.14], [0.013, 0.185], [0.013, 0.215], [0, 0.215]].map(([a, b]) => new THREE.Vector2(a, b)), 20);
    this.waferM = [0, 1, 2, 3].map(v => M({ map: signs.wafer(v), roughness: 0.24, metalness: 0.3, env: 1.1, side: THREE.DoubleSide }));
    this.drinkM = ['#e2561c', '#2a1108', '#b9cf3a', '#e8f2f4'].map(c => M({ color: c, roughness: 0.1, env: 1.3 })); this.labelM = [0, 1, 2, 3].map(v => M({ map: signs.drink(v), roughness: 0.45 })); this.capM = M({ color: '#c9ccce', roughness: 0.3, metalness: 0.9 });
    this.chocM = M({ map: tex(128, 64, (c, w, h) => { c.fillStyle = '#6a2aa0'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe14a'; c.fillRect(0, 0, 14, h); c.fillRect(w - 14, 0, 14, h); text(c, 'મોજ', w / 2, h / 2 + 2, 40, '#fff'); }), roughness: 0.22, metalness: 0.35 });
    // cold things and gathiya
    this.popG = new THREE.CapsuleGeometry(0.0125, 0.125, 4, 12); { const p = this.popG.attributes.position!; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.abs(y) > 0.062 ? 0.45 : 1; p.setX(i, p.getX(i) * (Math.abs(y) > 0.066 ? 1.25 : 1)); p.setZ(i, p.getZ(i) * k); } this.popG.computeVertexNormals(); }
    this.popM = ['#ff8a1c', '#8fd13a', '#4a1f6b', '#ff5c93'].map(c => M({ color: c, roughness: 0.12, env: 1.6, emissive: c, emissiveIntensity: 0.08 }));
    this.kulfiG = new THREE.LatheGeometry([[0, 0], [0.012, 0.002], [0.016, 0.012], [0.0195, 0.075], [0.0205, 0.082], [0.012, 0.09], [0, 0.092]].map(([a, b]) => new THREE.Vector2(a, b)), 18); this.kulfiM = [M({ color: '#f3e2bd', roughness: 0.42 }), M({ color: '#f0c04e', roughness: 0.42 })]; this.stickM = M({ color: '#d9b27c', roughness: 0.85 });
    const top = (t: THREE.Texture, edge: string) => { const e = M({ color: edge, roughness: 0.4 }); return [e, M({ map: t, roughness: 0.35 }), e]; }; this.cupM = [0, 1, 2, 3].map(i => M({ map: signs.cup(i), roughness: 0.45, side: THREE.DoubleSide })); this.cupTopM = [0, 1, 2, 3].map(i => top(signs.cupTop(i), ['#ffffff', '#6b3a1f', '#dff0a8', '#ffc561'][i]!)); this.tubM = ['#f7a62a', '#46a86f'].map(c => M({ color: c, roughness: 0.4, side: THREE.DoubleSide })); this.tubTopM = [0, 1].map(i => top(signs.tub(i), '#fffbe8'));
    this.gathiG = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[-0.034, 0, 0], [-0.012, 0.004, 0.005], [0.012, 0.001, -0.004], [0.034, 0.003, 0.002]].map(([a, b, c]) => new THREE.Vector3(a, b, c))), 10, 0.0046, 6); this.gathiM = M({ color: '#f0bd3a', roughness: 0.78 }); this.chilliG = new THREE.ConeGeometry(0.0062, 0.062, 8); this.chilliM = M({ color: '#3f7d2a', roughness: 0.35 });
    this.paperM = M({ map: tex(256, 256, (c, w, h) => { c.fillStyle = '#e9e2cd'; c.fillRect(0, 0, w, h); for (let y = 12; y < h; y += 9) for (let x = 8; x < w; x += 64) { c.fillStyle = 'rgba(60,55,50,.55)'; c.fillRect(x, y, 40 + ((y * 7 + x) % 16), 3); } c.fillStyle = 'rgba(200,150,40,.18)'; for (let i = 0; i < 9; i++) { c.beginPath(); c.arc(rr(30, 226), rr(30, 226), rr(12, 40), 0, 7); c.fill(); } }), roughness: 0.9, side: THREE.DoubleSide });
    if (isFull) { this.packM = [0, 1, 2, 3].map(v => { const f = M({ map: signsAdult.pack(v), roughness: 0.3 }); return [f, side, side, side, side, side]; }); this.bundleM = [M({ map: signsAdult.bidi(), roughness: 0.6 }), M({ color: '#8a6236', roughness: 0.95 })]; this.padikiM = M({ map: signsAdult.pouch(), roughness: 0.28, metalness: 0.25, side: THREE.DoubleSide }); }
  }
  /** One item, standing on the origin. */
  make(id: string, v = 0): THREE.Group {
    const g = new THREE.Group(), add = (geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    if (id === 'cold') { add(this.bottleG, this.drinkM[v]!); add(this.labelG, this.labelM[v]!, 0, 0.066); add(this.capG, this.capM, 0, 0.218); }
    else if (id === 'wafer') { add(this.waferG, this.waferM[v]!, 0, 0.11); const b = add(this.waferG, this.waferM[v]!, 0, 0.11); b.rotation.y = Math.PI; }
    else if (id === 'chocolate') { const o = add(this.chocG, this.chocM, 0, 0.012); o.scale.setScalar(1.7); }
    else if (id === 'icepop') { const o = add(this.popG, this.popM[v]!, 0, 0.075); o.rotation.z = 0.12; }
    else if (id === 'kulfi') { add(this.kulfiG, this.kulfiM[v]!, 0, 0.034); add(this.stickG, this.stickM, 0, 0.014); }
    else if (id === 'icecream') { add(this.cupG, this.cupM[v]!, 0, 0.025); add(this.lidG, this.cupTopM[v]!, 0, 0.053); }
    else if (id === 'shrikhand') { add(this.tubG, this.tubM[v]!, 0, 0.023); add(this.tubLidG, this.tubTopM[v]!, 0, 0.05); }
    else if (id === 'gathiya') { const pg = new THREE.CircleGeometry(0.085, 26), p = pg.attributes.position!; for (let i = 0; i < p.count; i++) { const r = Math.hypot(p.getX(i), p.getY(i)) / 0.085, a = Math.atan2(p.getY(i), p.getX(i)); p.setZ(i, r * r * (0.026 + 0.01 * Math.sin(a * 5))); } pg.computeVertexNormals(); add(pg, this.paperM, 0, 0.003).rotation.x = -Math.PI / 2; this.heap(g, 34, 0.042, 0.012); for (let i = 0; i < 3; i++) { const c = add(this.chilliG, this.chilliM, 0.045 - i * 0.006, 0.022 + i * 0.004, 0.018 + i * 0.012); c.rotation.set(1.5, 0, 0.5 + i * 0.35); } }
    else if (isFull && id === 'cigarette') { const o = add(this.packG, this.packM[v]!, 0, 0.044); o.rotation.y = -Math.PI / 2; }
    else if (isFull && id === 'bidi') this.bundle(g);
    else if (isFull && id === 'padiki') { const o = add(this.pouchG, this.padikiM!, 0, 0.05); o.rotation.x = -0.08; }
    return g;
  }
  /** A pile of gathiya. */
  heap(g: THREE.Object3D, n: number, r: number, y: number) { const im = new THREE.InstancedMesh(this.gathiG, this.gathiM, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const u = i / n, q = r * Math.sqrt(1 - u * 0.85) * Math.sqrt((i * 0.618) % 1), a = i * 2.4; o.position.set(Math.cos(a) * q, y + u * r * 0.62, Math.sin(a) * q); o.rotation.set(rr(-0.35, 0.35), rr(0, 6.28), rr(-0.3, 0.3)); o.scale.setScalar(rr(0.8, 1.15)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(rr(0.105, 0.125), 0.75, rr(0.62, 0.85))); } im.castShadow = im.receiveShadow = true; g.add(im); return im; }
  private bundle(g: THREE.Group) {
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.013, 0.05, 18, 1, true), this.bundleM[0]!); wrap.position.y = 0.032; wrap.castShadow = true; (this.bundleM[0] as THREE.MeshStandardMaterial).side = THREE.DoubleSide; g.add(wrap);
    const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0034, 0.0021, 0.066, 6), this.bundleM[1]!, 19), o = new THREE.Object3D(); for (let i = 0; i < 19; i++) { const r = Math.sqrt(i) * 0.0037, a = i * 2.4; o.position.set(Math.cos(a) * r, 0.036 + rr(-0.001, 0.001), Math.sin(a) * r); o.rotation.set(Math.sin(a) * r * 5, 0, -Math.cos(a) * r * 5); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = true; g.add(im);
  }
}
