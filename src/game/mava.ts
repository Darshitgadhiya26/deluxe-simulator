import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { Audio } from '../core/audio';
import { isFull } from '../core/edition';
import cfg from '../data/config.json';
import type { Fill, Text2 } from '../data/types';
import type { Hand } from '../people/hands';
import { SLAB } from '../world/shop';
import { T, canvas, rr, rnd, tex } from '../world/textures';
import { signs } from '../world/signs';
import { Grains, Heap } from './grains';
import type { Item, MavaMade as Made } from './rules';

export type Gesture = 'tap' | 'drag' | 'up' | 'hold' | 'swipe' | 'circle';
export interface CraftUI {
  step(i: number, hint: Text2, g: Gesture, at: THREE.Vector3, dx?: number): void;
  ring(p: { at: THREE.Vector3; k: number } | null): void;
  gauge(o: { v: number; lo: number; hi: number; label: Text2; text: string } | null): void;
  /** a count with a button to go on */
  choose(o: { text: Text2; button: Text2; go: () => void } | null): void;
  bar(o: { p: number; text: Text2; ok: boolean } | null): void;
  labels(l: { text: Text2; at: THREE.Vector3 }[]): void;
  got(fill: Partial<Record<Fill, number>>): void;
  tie(p: number | null, at?: THREE.Vector3): void;
  pop(t: Text2, tone: 'good' | 'ok' | 'bad', at?: THREE.Vector3): void;
  touched(): void;
}
const PILE = new THREE.Vector3(-0.165, 0, 0.03), SHEET = new THREE.Vector3(0.05, 0, 0.03), TIN = new THREE.Vector3(0.245, 0, 0.0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const { PI } = Math, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const ZP = 1, ZS = 2;
/** good cuts for one mava */
const CUTS = 3;
export const pinches = (n: number, strong: boolean): Text2 => (isFull && strong ? [{ gu: 'તમાકુ વગર', en: 'No tobacco' }, { gu: 'ઓછી', en: 'Light' }, { gu: 'માપની', en: 'Medium' }, { gu: 'કડક', en: 'Strong' }] : [{ gu: 'મસાલા વગર', en: 'No masala' }, { gu: '1 ચપટી', en: '1 pinch' }, { gu: '2 ચપટી', en: '2 pinches' }, { gu: '3 ચપટી', en: '3 pinches' }])[n]!;

/** The six steps of rubbing a mava: cut, portion, chuno, tobacco, rub, tie. */
export class MavaCraft {
  root = new THREE.Group(); active = false; step = -1; cam = { pos: V(0, 1.62, -0.04), at: V(0.0, 0.99, -0.545), w: 0.35 };
  pouch = new THREE.Group(); tools = new THREE.Group();
  private tinM!: THREE.MeshStandardMaterial; private tinTop!: THREE.MeshStandardMaterial; private tinMaps!: THREE.Texture[];
  private heap = new Heap(); private supari: Grains; private spiceG: Grains;
  private sudi = new THREE.Group(); private sudiTop = new THREE.Group(); private nut: THREE.Mesh; private bottle = new THREE.Group();
  private sheet: THREE.Mesh; private sheet0: Float32Array; private paste: THREE.Mesh; private pasteN: number;
  private rimL!: THREE.Line;
  private rawM!: THREE.MeshStandardMaterial; private mixM!: THREE.MeshStandardMaterial; private ball = new THREE.Group(); private neck: THREE.Mesh; private bands: THREE.Mesh[] = [];
  private order!: Item; private done!: (m: Made) => void; private m: Made = this.blank();
  private t = 0; private total = 0; private cutN = 0; private cutHits = 0; private cutTry = 0; private ringT = 0; private close = 0; private gather = 0; private wait = 0;
  private down = false; private ptr = V(); private lastX = 0; private vel = 0; private rubP = 0; private rubGood = 0; private rubX = 0; private side = 0; private ang = 0; private turns = 0; private pinchT = -1; private carry = -1; private dropped = 0;

  constructor(private E: Engine, private snd: Audio, private L: Hand, private R: Hand, private ui: CraftUI) {
    const M = E.mat.bind(E); this.root.position.copy(SLAB); this.root.add(L.root, R.root, this.tools);
    const steel = M({ color: '#c9cdcf', roughness: 0.25, metalness: 1, env: 1.2 }), dark = M({ color: '#3a3d40', roughness: 0.42, metalness: 0.9 }), brass = M({ color: '#c9973f', roughness: 0.32, metalness: 1 });
    const cast = <O extends THREE.Object3D>(o: O) => { o.traverse(x => { if ((x as THREE.Mesh).isMesh) x.castShadow = x.receiveShadow = true; }); return o; };
    // supari pieces
    const cg = new THREE.IcosahedronGeometry(0.0047, 0); { const p = cg.attributes.position!; const seen = new Map<string, number>(); for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(4)).join(); if (!seen.has(k)) seen.set(k, rr(0.6, 1.25)); const q = seen.get(k)!; p.setXYZ(i, p.getX(i) * q * 1.2, p.getY(i) * q * 0.62, p.getZ(i) * q); } cg.computeVertexNormals(); }
    const veins = tex(64, 64, (c, w, h) => { c.fillStyle = '#e8cda4'; c.fillRect(0, 0, w, h); c.strokeStyle = '#7d3f22'; for (let i = 0; i < 14; i++) { c.lineWidth = rr(1, 4); c.beginPath(); c.moveTo(rnd() * w, rnd() * h); c.bezierCurveTo(rnd() * w, rnd() * h, rnd() * w, rnd() * h, rnd() * w, rnd() * h); c.stroke(); } });
    this.supari = new Grains(cg, M({ map: veins, roughness: 0.7, flatShading: true }), 150, 0.0021, this.heap, ['#ffffff', '#e2b98c', '#f3dcb8', '#c99a6b']);
    const sg = new THREE.BoxGeometry(0.0085, 0.0009, 0.0016); this.spiceG = new Grains(sg, M({ roughness: 0.85 }), 260, 0.0004, this.heap, isFull ? ['#4a2a12', '#6b3f1b', '#33200e', '#80522a'] : ['#c4151f', '#1f9a3c', '#f2a51d', '#fffdf5']);
    this.tools.add(this.supari.im, this.spiceG.im);
    // sudi, the brass and iron nutcracker
    { const arm = (up: boolean) => { const s = new THREE.Shape(); if (up) { s.moveTo(-0.055, -0.004); s.quadraticCurveTo(-0.028, -0.03, 0.004, -0.004); s.lineTo(0.004, 0.006); s.quadraticCurveTo(-0.03, 0.014, -0.055, 0.004); } else { s.moveTo(-0.055, -0.006); s.lineTo(0.004, -0.006); s.lineTo(0.004, 0.003); s.quadraticCurveTo(-0.026, -0.002, -0.055, 0.003); } const g = new THREE.ExtrudeGeometry(s, { depth: up ? 0.0035 : 0.009, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1 }); g.translate(0, 0, up ? -0.00175 : -0.0045); return new THREE.Mesh(g, up ? steel : dark); };
      const handle = (sgn: number) => { const pts = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(t * 0.115, sgn * (Math.sin(t * PI * 0.9) * 0.014), 0); }); const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 20, 0.0052, 10), brass); const k = new THREE.Mesh(new THREE.SphereGeometry(0.0078, 14, 10), brass); k.position.copy(pts[8]!); o.add(k); return o; };
      this.sudiTop.add(arm(true), handle(1)); this.sudiTop.position.x = 0.004; const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.016, 14), brass); pin.rotation.x = PI / 2; pin.position.x = -0.052; this.sudi.add(arm(false), handle(-1), pin, this.sudiTop); const g2 = this.sudiTop; g2.position.set(-0.052, 0, 0); g2.children.forEach(c => { c.position.x += 0.052; }); cast(this.sudi); this.tools.add(this.sudi); }
    const nutG = new THREE.SphereGeometry(0.0115, 18, 14); this.nut = new THREE.Mesh(nutG, M({ map: T.grain('#8a5a35', ['#a8734a', '#6f4425', '#c09468'], 9, 1.6, 260), roughness: 0.7 })); cast(this.nut); this.tools.add(this.nut);
    // chuno bottle
    { const w = M({ color: '#fbfaf4', roughness: 0.35 }), red = M({ color: '#c4151f', roughness: 0.4 }); const b = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.017, 0], [0.018, 0.004], [0.018, 0.058], [0.012, 0.068], [0.0065, 0.072]].map(([a, c]) => new THREE.Vector2(a, c)), 24), w), n = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.03, 16), red); n.position.y = 0.086; const l = new THREE.Mesh(new THREE.CylinderGeometry(0.0184, 0.0184, 0.028, 24, 1, true), M({ map: signs.tin(isFull ? 'ચૂનો' : 'ગુલકંદ', '#c4151f', '#ffffff'), roughness: 0.5 })); l.position.y = 0.032; this.bottle.add(b, n, l); cast(this.bottle); this.tools.add(this.bottle); }
    // tobacco (or masala) tin and rubber bands
    { const tin = new THREE.Group(), tm = (this.tinM = M({ map: signs.tin(isFull ? 'બાપુ છાપ' : 'મસાલો', isFull ? '#d49a1f' : '#0f7a3f', isFull ? '#4b1605' : '#ffe14a'), roughness: 0.42, metalness: 0.35 })); const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.05, 34, 1, true), tm); wall.position.y = 0.025; tm.side = THREE.DoubleSide; const rim = new THREE.Mesh(new THREE.TorusGeometry(0.047, 0.0018, 8, 36), brass); rim.rotation.x = PI / 2; rim.position.y = 0.05; const top = new THREE.Mesh(new THREE.CircleGeometry(0.0462, 30), (this.tinTop = M({ map: isFull ? T.grain('#2c180a', ['#5a3417', '#7a4b22', '#3d220f', '#8d5d30'], 13, 1.7, 1500) : T.grain('#7a1220', ['#e0212f', '#1f9a3c', '#f2a51d', '#fffdf5'], 6, 3, 1100), roughness: 0.9 }))); top.rotation.x = -PI / 2; top.position.y = 0.041; tin.add(wall, rim, top); tin.position.copy(TIN); cast(tin); this.tinMaps = [tm.map!, this.tinTop.map!, signs.tin('ડીલક્સ', '#0f7a3f', '#ffe14a'), T.grain('#7a1220', ['#e0212f', '#1f9a3c', '#f2a51d', '#fffdf5', '#93a63f'], 6, 3, 1100)]; this.tools.add(tin); }
    { const cup = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.002], [0.026, 0.002], [0.036, 0.02], [0.038, 0.02], [0.028, 0], [0, 0]].map(([a, c]) => new THREE.Vector2(a, c)), 28), steel); cup.position.set(0.245, 0, 0.13); cast(cup); this.tools.add(cup); const cols = ['#e8231f', '#f0c419', '#1f8f3f', '#2a62c9']; for (let i = 0; i < 16; i++) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.0085 * rr(0.8, 1.2), 0.0009, 6, 20), M({ color: cols[i % 4], roughness: 0.6 })); b.position.set(0.245 + rr(-0.016, 0.016), 0.006 + i * 0.0009, 0.13 + rr(-0.016, 0.016)); b.rotation.set(PI / 2 + rr(-0.4, 0.4), rr(-0.4, 0.4), 0); b.scale.x = rr(0.6, 1.1); this.tools.add(b); } }
    { const bowl = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.002], [0.03, 0.002], [0.045, 0.028], [0.047, 0.028], [0.032, 0], [0, 0]].map(([a, c]) => new THREE.Vector2(a, c)), 30), steel); bowl.position.set(-0.262, 0, -0.115); cast(bowl); this.tools.add(bowl); for (let i = 0; i < 17; i++) { const n = new THREE.Mesh(nutG, this.nut.material); const a = i * 2.4, r = Math.sqrt(i) * 0.0082; n.position.set(-0.262 + Math.cos(a) * r, 0.013 + (i < 7 ? 0.012 : 0.004), -0.115 + Math.sin(a) * r); n.rotation.set(i, i * 2, 0); n.castShadow = n.receiveShadow = true; this.tools.add(n); } }
    // plastic square
    const film = E.glass({ opacity: 0.3, roughness: 0.2, side: THREE.DoubleSide, color: '#eaf4ff', env: 2.4 }), pg = new THREE.PlaneGeometry(0.15, 0.15, 22, 22); pg.rotateX(-PI / 2); { const p = pg.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), e = Math.max(Math.abs(x), Math.abs(z)) / 0.075; p.setY(i, 0.0012 + Math.abs(Math.sin(x * 190 + z * 70) * Math.sin(z * 160 - x * 40)) * 0.0022 + e ** 6 * 0.006 * rnd()); } pg.computeVertexNormals(); }
    this.sheet = new THREE.Mesh(pg, film); this.sheet0 = (pg.attributes.position!.array as Float32Array).slice(); this.sheet.position.copy(SHEET); this.sheet.renderOrder = 5; this.sheet.receiveShadow = true; this.tools.add(this.sheet);
    { const h = 0.0752, e = new THREE.Line(new THREE.BufferGeometry().setFromPoints([V(-h, 0.004, -h), V(h, 0.003, -h), V(h, 0.004, h), V(-h, 0.003, h), V(-h, 0.004, -h)]), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 })); this.rimL = e; this.sheet.add(e); }
    // chuno line
    { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 26; i++) { const a = i * 0.72, r = 0.006 + 0.026 * (1 - i / 30); pts.push(V(Math.cos(a) * r, 0.013 + 0.006 * (1 - r / 0.032) + rr(0, 0.002), Math.sin(a) * r)); } const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.0022, 7); this.paste = new THREE.Mesh(g, M(isFull ? { color: '#ffffff', roughness: 0.22, env: 1.1 } : { color: '#7a1428', roughness: 0.2 })); this.pasteN = g.index!.count; this.paste.position.copy(SHEET); this.paste.castShadow = true; this.tools.add(this.paste); }
    // the pouch
    const lump = (r: number, seg = 30) => { const g = new THREE.SphereGeometry(r, seg, seg * 0.7 | 0), p = g.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r, k = 1 + 0.05 * Math.sin(x * 7 + z * 5) * Math.cos(y * 6 + x * 3) + 0.03 * Math.sin(z * 13 + y * 9); p.setXYZ(i, x * r * k, y * r * k * 0.88, z * r * k); } g.computeVertexNormals(); return g; };
    const raw = () => tex(256, 256, (c, w, h) => { c.fillStyle = '#4a2c18'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.fillStyle = ['#d9b083', '#b98556', '#8d5a36', '#efd9b4', '#5a3417'][i % 5]!; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(5, 13), rr(4, 8), rnd() * 3, 0, 7); c.fill(); } for (let i = 0; i < 24; i++) { c.strokeStyle = isFull ? '#ffffff' : '#7a1428'; c.lineWidth = rr(3, 8); const x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + rr(-30, 30), y + rr(-20, 20), x + rr(-50, 50), y + rr(-40, 40)); c.stroke(); } });
    this.rawM = M({ map: raw(), roughness: 0.6 }); this.mixM = M({ map: this.mixTex(1), roughness: 0.55, transparent: true, opacity: 0 });
    const a = new THREE.Mesh(lump(0.0262), this.rawM), b = new THREE.Mesh(lump(0.0265), this.mixM); a.castShadow = true; b.renderOrder = 2; const shell = new THREE.Mesh(lump(0.0282, 26), E.glass({ opacity: 0.26, roughness: 0.1, env: 2.2 })); shell.renderOrder = 6; this.ball.add(a, b, shell);
    const ng = new THREE.CylinderGeometry(0.026, 0.0055, 0.034, 40, 8, true); { const p = ng.attributes.position!; for (let i = 0; i < p.count; i++) { const an = Math.atan2(p.getZ(i), p.getX(i)), t = clamp(p.getY(i) / 0.034 + 0.5, 0, 1), r = lerp(0.0055, 0.024, t ** 1.6) * (1 + 0.32 * t * Math.sin(an * 7) + 0.1 * Math.sin(an * 13)); p.setX(i, Math.cos(an) * r); p.setZ(i, Math.sin(an) * r); p.setY(i, p.getY(i) + 0.004 * t * Math.sin(an * 5)); } ng.computeVertexNormals(); }
    this.neck = new THREE.Mesh(ng, E.glass({ opacity: 0.38, roughness: 0.14, side: THREE.DoubleSide, env: 2 })); this.neck.position.y = 0.04; this.neck.renderOrder = 6; const col = M({ color: '#e8231f', roughness: 0.55 }); for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(0.0066, 0.0013, 8, 24), col); o.rotation.x = PI / 2 + rr(-0.15, 0.15); o.position.y = 0.0245 + i * 0.0017; o.castShadow = true; this.bands.push(o); }
    this.pouch.add(this.ball, this.neck, ...this.bands); this.pouch.scale.setScalar(1.22); this.pouch.visible = false; this.root.add(this.pouch); this.rest();
  }
  private mixTex(dark: number, deluxe = false) { return tex(256, 256, (c, w, h) => { const base = [['#b98d5c', '#d0a878', '#9a7046', '#e3c79f'], ['#9a6c40', '#b98856', '#7a5230', '#d2ac7c'], ['#83562f', '#a07244', '#623e20', '#bf9566'], ['#6c4322', '#8a5d33', '#4a2c14', '#a67c4d']][dark]!; c.drawImage(canvas(256, 256, (q) => { q.fillStyle = base[0]!; q.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { q.globalAlpha = rr(0.4, 1); q.fillStyle = i % (deluxe ? 4 : 9) === 0 ? (deluxe ? ['#c4303a', '#5f8f34', '#e8a013'][i % 3]! : isFull ? '#4a2a12' : '#c4303a') : base[i % 4]!; q.beginPath(); q.ellipse(rnd() * w, rnd() * h, rr(1, 4.4), rr(0.8, 2.6), rnd() * 3, 0, 7); q.fill(); } }), 0, 0); }); }
  private blank(): Made { return { grams: 0, chuno: 0, spice: 0, rub: 0, cut: 0, seconds: 0 }; }
  /** Tools at rest on the slab. */
  private rest() { this.sudi.position.set(-0.16, 0.008, -0.12); this.sudi.rotation.set(PI / 2, 0, 0.25); this.sudiTop.rotation.z = 0.1; this.bottle.position.set(0.165, 0, -0.125); this.bottle.rotation.set(0, 0.4, 0); this.nut.visible = false; this.sheet.visible = false; this.paste.visible = false; }

  static steps(o: Item): Text2[] { return [{ gu: 'સોપારી', en: 'Cut' }, { gu: 'વજન', en: 'Weigh' }, isFull ? { gu: 'ચૂનો', en: 'Chuno' } : { gu: 'ગુલકંદ', en: 'Gulkand' }, isFull && !o.product.deluxe ? { gu: 'તમાકુ', en: 'Tobacco' } : { gu: 'મસાલો', en: 'Masala' }, { gu: 'ઘહવો', en: 'Rub' }, { gu: 'રબર', en: 'Tie' }]; }
  begin(order: Item): Promise<Made> {
    this.order = order; this.active = true; this.m = this.blank(); this.total = 0; this.heap.clear(); this.supari.hide(); this.spiceG.hide(); this.heap.clear(); this.pouch.visible = false; this.sheet.visible = true; this.setGather(0); this.paste.visible = false;
    this.mixM.map?.dispose(); const dx = !!order.product.deluxe; this.mixM.map = this.mixTex(dx ? 1 : clamp(order.spice, 0, 3), dx); this.mixM.needsUpdate = true;
    this.tinM.map = this.tinMaps[dx ? 2 : 0]!; this.tinTop.map = this.tinMaps[dx ? 3 : 1]!; this.spiceG.tint(dx || !isFull ? ['#c4151f', '#1f9a3c', '#f2a51d', '#fffdf5', '#93a63f'] : ['#4a2a12', '#6b3f1b', '#33200e', '#80522a']);
    return new Promise(r => { this.done = r; this.go(0); });
  }
  cancel() { this.active = false; this.step = -1; this.L.away(); this.R.away(); this.ui.ring(null); this.ui.gauge(null); this.ui.choose(null); this.ui.bar(null); this.ui.tie(null); this.snd.rubbing(0); this.supari.hide(); this.spiceG.hide(); this.heap.clear(); this.pouch.visible = false; this.rest(); }
  private w(v: THREE.Vector3, y = 0) { return v.clone().add(this.root.position).add(V(0, y, 0)); }

  private go(i: number) {
    this.step = i; this.t = 0; this.down = false; this.wait = 0; const u = this.ui; u.ring(null); u.gauge(null); u.choose(null); u.bar(null); u.tie(null);
    if (i === 0) { this.cutN = 0; this.cutHits = 0; this.cutTry = 0; this.ringT = 0; this.nut.visible = true; this.R.pose([0.35, 0.62, 0.68, 0.75, 0.8]); this.L.pose('pinch'); u.step(0, { gu: 'ગોળ ભેગા થાય તંયે ટેપ કરો, સોપારી કાપો', en: 'Tap when the rings meet to cut the supari' }, 'tap', this.w(PILE, 0.06)); }
    if (i === 1) { this.nut.visible = false; this.sudi.position.set(-0.16, 0.008, -0.12); this.sudi.rotation.set(PI / 2, 0, 0.25); this.sudiTop.rotation.z = 0.1; this.L.away(); this.R.pose('pinch'); this.carry = -1; this.dropped = 0; u.step(1, { gu: `ચપટી ભરીને પ્લાસ્ટિક ઉપર મૂકો: ${cfg.portion.grams} ગ્રામ`, en: `Drag pinches onto the plastic: ${cfg.portion.grams} grams`, hi: `चुटकी भरकर प्लास्टिक पर रखो: ${cfg.portion.grams} ग्राम` }, 'drag', this.w(PILE, 0.01)); }
    if (i === 2) { this.R.pose('grip'); this.paste.visible = true; this.paste.geometry.setDrawRange(0, 0); this.m.chuno = 0; const c = isFull ? { gu: 'ચૂનો', en: 'chuno', hi: 'चूना' } : { gu: 'ગુલકંદ', en: 'gulkand', hi: 'गुलकंद' }; const h = [{ gu: 'ઓછો', en: 'a little', hi: 'कम' }, { gu: 'માપનો', en: 'medium', hi: 'मध्यम' }, { gu: 'વધારે', en: 'extra', hi: 'ज़्यादा' }][this.order.chuno]!; u.step(2, { gu: `દબાવી રાખો, લીલી પટ્ટીમાં છોડો: ${c.gu} ${h.gu}`, en: `Hold, then let go in the green band: ${h.en} ${c.en}`, hi: `दबाकर रखो, हरी पट्टी में छोड़ो: ${c.hi} ${h.hi}` }, 'hold', this.w(SHEET, 0.03)); }
    if (i === 3) { this.R.pose('pinch'); this.m.spice = 0; this.pinchT = -1; u.step(3, isFull && !this.order.product.deluxe ? { gu: 'ડબ્બી ઉપર ટેપ કરો. ઓર્ડર જોઈને તમાકુ નાખો', en: 'Tap the tin to add tobacco. Check the order first' } : { gu: 'ડબ્બી ઉપર ટેપ કરો. ઓર્ડર જોઈને મસાલો નાખો', en: 'Tap the tin to add masala. Check the order first' }, 'tap', this.w(TIN, 0.05)); this.count(); }
    if (i === 4) { this.gather = 0; this.rubP = 0; this.rubGood = 0; this.rubX = 0; this.vel = 0; this.side = 0; this.snd.wrap(); this.L.pose('cup'); this.R.pose('press'); u.step(4, { gu: 'ડાબે-જમણે ઘહો! એકધારી ઝડપે', en: 'Swipe left and right to rub, at a steady speed' }, 'swipe', this.w(SHEET, 0.06)); }
    if (i === 5) { this.turns = 0; this.ang = NaN; this.R.pose('pinch'); this.L.pose('hold'); u.step(5, { gu: 'ગોળ ગોળ ફેરવો, રબર ચડાવો', en: 'Draw circles to wind on the rubber band' }, 'circle', this.w(SHEET, 0.08)); u.tie(0, this.w(SHEET, 0.08)); }
  }

  // ---------- input. n is the pointer in clip space, px in CSS pixels
  pointer(type: 'down' | 'move' | 'up', n: { x: number; y: number }, px: { x: number; y: number }) {
    if (!this.active || this.wait > 0) return;
    const ray = new THREE.Ray(this.E.camera.position.clone(), V(n.x, n.y, 0.5).unproject(this.E.camera).sub(this.E.camera.position).normalize()), hit = ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -(this.root.position.y + 0.02)), V()); if (hit) this.ptr.copy(hit).sub(this.root.position);
    if (type === 'down') { this.down = true; this.ui.touched(); this.lastX = px.x; }
    if (this.step === 0 && type === 'down') this.cut();
    if (this.step === 1 && type === 'down' && this.carry < 0 && this.near(PILE, 0.1)) this.grab();
    if (this.step === 1 && type === 'up') { if (this.supari.held()) this.carry = 0; else this.checkPortion(); }
    if (this.step === 2 && type === 'up' && this.m.chuno > 0.06) this.endChuno();
    if (this.step === 3 && type === 'down' && this.pinchT < 0) { if (this.ptr.distanceTo(TIN) < 0.1 && this.m.spice < 3) { this.pinchT = 0; this.snd.pinch(); } }
    if (this.step === 4 && type === 'move' && this.down) { const dx = px.x - this.lastX, u = Math.min(this.E.width, this.E.height, 480); this.vel += Math.abs(dx) / u; this.rubX = clamp(this.rubX + (dx / u) * 0.2, -0.042, 0.042); const s = Math.sign(dx); if (s && s !== this.side && Math.abs(dx) > 1) this.side = s; }
    if (this.step === 5 && type === 'move' && this.down) { const c = this.w(SHEET, 0.07).project(this.E.camera), cx = (c.x * 0.5 + 0.5) * this.E.width, cy = (-c.y * 0.5 + 0.5) * this.E.height, a = Math.atan2(px.y - cy, px.x - cx); if (!Number.isNaN(this.ang)) { let d = a - this.ang; d = Math.atan2(Math.sin(d), Math.cos(d)); this.turns += Math.min(0.6, Math.abs(d)) / (2 * PI); if (Math.random() < 0.12) this.snd.squeeze(); } this.ang = a; }
    if (type === 'up') { this.down = false; this.ang = NaN; }
    this.lastX = px.x;
  }
  private near(p: THREE.Vector3, r: number) { return Math.hypot(this.ptr.x - p.x, this.ptr.z - p.z) < r; }

  private cut() {
    if (this.close > 0.4) return; const k = (this.ringT % 1), off = Math.min(Math.abs(k - 0.78), 1), good = off < 0.13; this.close = 1; this.cutTry++; this.snd.cut(good); this.cutN += good ? 1 : 0.5; if (good) this.cutHits++;
    this.supari.spawn(this.nut.position.clone(), good ? 26 : 13, 0.34, 0.32, ZP, V(-0.03, 0, 0.02)); this.snd.drop(good ? 5 : 2); this.ringT = Math.floor(this.ringT) + (good ? 0.15 : 0);
    if (good) this.ui.pop([{ gu: 'કટ!', en: 'Cut!' }, { gu: 'એ હાચું!', en: 'That’s it!' }, { gu: 'બરોબર!', en: 'Spot on!' }][(this.cutHits - 1) % 3]!, 'good', this.w(this.nut.position, 0.06)); else this.ui.pop(k < 0.78 ? { gu: 'ઉતાવળ નો કર!', en: 'Too early!' } : { gu: 'મોડું થ્યું!', en: 'Too late!' }, 'ok', this.w(this.nut.position, 0.06));
    if (this.cutN >= CUTS - 0.1) { this.m.cut = this.cutHits / this.cutTry; this.wait = 0.24; }
  }
  private grab() { const n = this.supari.grab(ZP, 18 + ((Math.random() * 5) | 0)); if (!n) { this.supari.spawn(V(PILE.x, 0.05, PILE.z), 26, 0.1, 0, ZP); return; } this.snd.drop(3); }
  private letGo() { const n = this.supari.release(ZS, SHEET); this.dropped += n; this.m.grams = this.dropped * 0.3; this.snd.drop(6); }
  private checkPortion() { if (this.m.grams >= cfg.portion.grams - cfg.portion.slack) { const d = this.m.grams - cfg.portion.grams; this.ui.pop(Math.abs(d) <= cfg.portion.slack ? { gu: 'માપ બરોબર!', en: 'Perfect weight!' } : d > 0 ? { gu: 'વધારે પડી ગઈ!', en: 'A bit too much!' } : { gu: 'થોડીક ઓછી!', en: 'A little short!' }, Math.abs(d) <= cfg.portion.slack ? 'good' : 'ok', this.w(SHEET, 0.05)); this.wait = 0.26; } }
  private endChuno() { const [lo, hi] = cfg.chunoBands[this.order.chuno] as [number, number], v = this.m.chuno, ok = v >= lo && v <= hi; this.ui.pop(ok ? { gu: 'ફક્કડ!', en: 'Just right!' } : v < lo ? { gu: 'ઓછો રઈ ગ્યો!', en: 'Too little!' } : { gu: 'વધારે પડી ગ્યો!', en: 'Too much!' }, ok ? 'good' : 'ok', this.w(SHEET, 0.05)); this.wait = 0.24; }

  private setGather(g: number) { this.rimL.visible = g < 0.05; const p = this.sheet.geometry.attributes.position as THREE.BufferAttribute, a = this.sheet0; for (let i = 0; i < p.count; i++) { const x = a[i * 3]!, y = a[i * 3 + 1]!, z = a[i * 3 + 2]!, r = Math.hypot(x, z), an = Math.atan2(z, x), R = lerp(r, r < 0.03 ? r * 0.8 : 0.024 - (r - 0.03) * 0.22, g) * (1 + g * 0.12 * Math.sin(an * 9)), h = g * Math.max(0, r - 0.018) * 0.95; p.setXYZ(i, Math.cos(an) * R, y + h, Math.sin(an) * R); } p.needsUpdate = true; this.sheet.geometry.computeVertexNormals(); }

  update(dt: number) {
    const { L, R } = this; L.update(dt); R.update(dt);
    if (this.active) {
      this.t += dt; if (this.t > 0.4 || this.step > 0) this.total += dt;
      if (this.wait > 0) { this.wait -= dt; if (this.wait <= 0) this.go(this.step + 1); }
      switch (this.step) {
        case 0: this.uCut(dt); break; case 1: this.uPortion(dt); break; case 2: this.uChuno(dt); break; case 3: this.uSpice(dt); break; case 4: this.uRub(dt); break; case 5: this.uTie(dt); break;
      }
    }
    const tip = R.shown ? this.root.worldToLocal(R.tipWorld(V())) : undefined; this.supari.update(dt, tip); this.spiceG.update(dt, tip);
  }
  private uCut(dt: number) {
    this.close = Math.max(0, this.close - dt * 7); if (this.wait <= 0) this.ringT += dt / 0.8; const k = this.ringT % 1, open = lerp(0.42, 0.02, Math.min(1, this.close * 1.6)), c = V(-0.12, 0.062, 0.0);
    this.sudi.position.copy(c); this.sudi.rotation.set(-0.35, 0.12, 0.1); this.sudiTop.rotation.z = -open; this.nut.position.set(c.x - 0.022, c.y + 0.006 + open * 0.012, c.z + 0.004); const s = 1 - (this.cutN % 3) * 0.2; this.nut.scale.set(s, s, s); this.nut.visible = this.cutN < CUTS - 0.1 && this.close < 0.7;
    this.R.pose([0.45 + this.close * 0.12, 0.6 + this.close * 0.14, 0.66 + this.close * 0.14, 0.72 + this.close * 0.12, 0.76]); this.R.to(c.x + 0.118, c.y + 0.045, c.z + 0.075, -0.2, 0.75, 0.35); this.L.tipTo(this.nut.position.x - 0.012, this.nut.position.y + 0.006, this.nut.position.z + 0.012, -0.55, -0.75, -0.25);
    if (this.t > 0.2 && this.wait <= 0) this.ui.ring({ at: this.w(this.nut.position), k: 1 - k / 0.78 }); else this.ui.ring(null);
  }
  private uPortion(dt: number) {
    const g = this.m.grams; this.ui.gauge({ v: g / 20, lo: (cfg.portion.grams - cfg.portion.slack) / 20, hi: (cfg.portion.grams + cfg.portion.slack) / 20, label: { gu: 'વજન', en: 'Weight' }, text: g.toFixed(1) + ' g' });
    if (this.carry >= 0) { this.carry += dt * 5.5; const k = Math.min(1, this.carry), e = k * k * (3 - 2 * k); this.R.tipTo(lerp(PILE.x, SHEET.x, e), 0.03 + Math.sin(e * PI) * 0.05 + 0.02, lerp(PILE.z, SHEET.z, e), -0.45, 0.4, 0); if (k >= 1 && this.R.tipWorld(V()).sub(this.root.position).distanceTo(V(SHEET.x, 0.05, SHEET.z)) < 0.06) { this.letGo(); this.carry = -1; this.checkPortion(); } return; }
    if (this.down) { const held = this.supari.held(); this.R.tipTo(clamp(this.ptr.x, -0.27, 0.2), held ? 0.05 : 0.022, clamp(this.ptr.z, -0.14, 0.15), -0.45, 0.4, 0); if (!held && this.near(PILE, 0.075) && this.supari.count(ZP)) this.grab(); else if (held && Math.max(Math.abs(this.ptr.x - SHEET.x), Math.abs(this.ptr.z - SHEET.z)) < 0.055) this.letGo(); }
    else if (this.wait <= 0) this.R.tipTo(PILE.x + 0.02, 0.05 + Math.sin(this.t * 2) * 0.004, PILE.z + 0.01, -0.45, 0.4, 0);
    if (this.supari.count(ZP) < 10 && this.supari.held() === 0) this.supari.spawn(V(PILE.x, 0.05, PILE.z), 24, 0.12, 0, ZP);
  }
  private uChuno(dt: number) {
    const [lo, hi] = cfg.chunoBands[this.order.chuno] as [number, number]; if (this.down && this.wait <= 0) { this.m.chuno = Math.min(1, this.m.chuno + dt * 0.62); if (Math.random() < 0.3) this.snd.squeeze(); if (this.m.chuno >= 1) this.endChuno(); }
    const n = Math.floor((this.pasteN / 3) * this.m.chuno) * 3; this.paste.geometry.setDrawRange(0, n); const pi = Math.min(this.paste.geometry.attributes.position!.count - 1, Math.floor(this.m.chuno * 220) * 8), p = V().fromBufferAttribute(this.paste.geometry.attributes.position as THREE.BufferAttribute, pi).add(SHEET);
    const lift = this.down ? 0.004 : 0.03; this.bottle.rotation.set(0.35, 0, PI - 0.55, 'XYZ'); const nose = V(0, 0.1, 0).applyEuler(this.bottle.rotation); this.bottle.position.set(p.x - nose.x, p.y + lift - nose.y, p.z - nose.z);
    const g = V(0, 0.035, 0).applyEuler(this.bottle.rotation).add(this.bottle.position); this.R.pose(this.down ? [0.62, 0.72, 0.78, 0.82, 0.86] : [0.55, 0.62, 0.68, 0.72, 0.76]); this.R.to(g.x + 0.062, g.y + 0.012, g.z + 0.082, -0.05, 0.62, -0.9); this.ui.gauge({ v: this.m.chuno, lo, hi, label: isFull ? { gu: 'ચૂનો', en: 'Chuno' } : { gu: 'ગુલકંદ', en: 'Gulkand' }, text: '' });
  }
  private count() { this.ui.choose({ text: pinches(this.m.spice, isFull && !this.order.product.deluxe), button: { gu: 'બસ, હવે ઘહો', en: 'Done, start rubbing' }, go: () => this.go(4) }); }
  private uSpice(dt: number) {
    if (this.t < 0.05) this.bottle.rotation.set(0, 0.4, 0); this.bottle.position.set(0.165, 0, -0.125); this.bottle.rotation.set(0, 0.4, 0);
    if (this.pinchT >= 0) { this.pinchT += dt / 0.36; const k = this.pinchT, a = clamp(k / 0.35, 0, 1), b = clamp((k - 0.35) / 0.4, 0, 1); if (a < 1) this.R.tipTo(TIN.x, 0.075 - a * 0.03, TIN.z, -0.5, 0.25, 0); else this.R.tipTo(lerp(TIN.x, SHEET.x, b), 0.05 + Math.sin(b * PI) * 0.03 + 0.012, lerp(TIN.z, SHEET.z, b), -0.45, 0.35, 0);
      if (k >= 1) { this.pinchT = -1; this.m.spice++; this.spiceG.spawn(V(SHEET.x, 0.045, SHEET.z), 62, 0.3, 0.02, ZS); this.snd.pinch(); this.count(); } }
    else this.R.tipTo(TIN.x + 0.035, 0.08 + Math.sin(this.t * 2) * 0.004, TIN.z + 0.075, -0.45, 0.25, 0);
  }
  private uRub(dt: number) {
    this.gather = Math.min(1, this.gather + dt * 3.4); const g = this.gather, e = g * g * (3 - 2 * g);
    if (g < 1) { this.setGather(e); this.paste.scale.setScalar(1 - e * 0.4); this.L.to(SHEET.x - 0.055, 0.035, SHEET.z + 0.13, -0.05, -0.32, PI - 0.25); this.R.to(SHEET.x + 0.16, 0.11, SHEET.z + 0.07, -0.3, 1.15, 0); if (g > 0.86 && !this.pouch.visible) { this.pouch.visible = true; this.sheet.visible = this.paste.visible = false; this.supari.hide(ZS); this.spiceG.hide(ZS); this.neck.scale.set(1, 1, 1); this.bands.forEach(b => { b.visible = false; }); } }
    const v = this.vel / Math.max(dt, 1 / 120); this.vel = 0; const sp = (this.sp += (v - this.sp) * Math.min(1, dt * 9)); const zone = sp < 0.4 ? 0 : sp > 7 ? 2 : 1;
    if (g >= 1 && this.wait <= 0) { const add = Math.min(sp, 2) * dt * 32; this.rubP = Math.min(100, this.rubP + add); if (zone === 1) this.rubGood += add; this.snd.rubbing(sp / 3.2); this.ui.bar({ p: this.rubP / 100, ok: zone === 1, text: zone === 1 ? { gu: 'મોજ! આમ જ ઘહો', en: 'Lovely, keep going' } : zone ? { gu: 'ધીરે ધીરે, ફાટી જાહે!', en: 'Slow down, it’ll tear!' } : { gu: 'જરાક ઝડપ વધારો!', en: 'A bit faster!' } }); }
    const k = this.rubP / 100, sw = Math.min(1, sp / 3); this.mixM.opacity = clamp((k - 0.08) / 0.7, 0, 1); this.rubX *= 1 - Math.min(1, dt * (this.down ? 0 : 5));
    const py = 0.07; this.pouch.position.set(SHEET.x + this.rubX * 0.3, py, SHEET.z - 0.005); this.pouch.rotation.set(0.25, 0, -this.rubX * 9); this.ball.scale.set(1 + sw * 0.12, 0.9 - sw * 0.12, 1.02 + sw * 0.05);
    if (g >= 0.8) { this.L.to(SHEET.x - 0.045 - this.rubX * 0.35, 0.03, SHEET.z + 0.088, 0.05, -0.5, PI - 0.12); this.R.to(SHEET.x + 0.138 + this.rubX, py + 0.052, SHEET.z + 0.058, -0.2, 1.2, 0.1); }
    this.cam.w = 0.27;
    if (this.rubP >= 100 && this.wait <= 0) { this.m.rub = clamp(this.rubGood / 92, 0, 1); this.snd.rubbing(0); this.ui.bar(null); this.ui.pop(this.m.rub > 0.85 ? { gu: 'એક નંબર ઘહાણો!', en: 'Rubbed to perfection!' } : { gu: 'હાલે એવો ઘહાણો!', en: 'Rubbed well enough!' }, this.m.rub > 0.85 ? 'good' : 'ok', this.w(SHEET, 0.09)); this.wait = 0.24; }
  }
  private sp = 0;
  private uTie(_dt: number) {
    const k = clamp(this.turns / 1.4, 0, 1); this.ui.tie(k, this.w(SHEET, 0.08)); this.pouch.position.set(SHEET.x, 0.05, SHEET.z); this.pouch.rotation.set(0.1, this.turns * PI * 2, 0); this.ball.scale.set(1, 1, 1); this.neck.scale.set(lerp(1, 0.62, k), lerp(1, 1.12, k), lerp(1, 0.62, k)); this.bands.forEach((b, i) => { b.visible = k > 0.25 + i * 0.25; });
    this.L.to(SHEET.x - 0.058, 0.02, SHEET.z + 0.09, -0.02, -0.5, PI - 0.3); const a = this.turns * PI * 2; this.R.tipTo(SHEET.x + 0.012 + Math.cos(a) * 0.012, 0.086, SHEET.z + 0.004 + Math.sin(a) * 0.012, -0.55, 0.55, 0);
    if (k >= 1 && this.wait <= 0) { this.snd.snap(); this.bands.forEach(b => { b.visible = true; }); this.ui.pop({ gu: 'ટપ! તૈયાર', en: 'Snap! Ready' }, 'good', this.w(SHEET, 0.09)); this.finish(); }
  }
  private finish() { this.m.seconds = this.total; this.active = false; this.step = -1; this.ui.tie(null); this.L.away(); this.supari.hide(); this.spiceG.hide(); this.heap.clear(); this.pouch.position.set(SHEET.x, 0.022, SHEET.z); this.pouch.rotation.set(0, 0.6, 0); this.R.away(); this.cam.w = 0.35; this.rest(); this.done(this.m); }
}
