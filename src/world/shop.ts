import * as THREE from 'three';
import type { Engine } from '../core/engine';
import { isFull } from '../core/edition';
import { T, rr, rnd, tex, text } from './textures';
import { place, signs } from './signs';
import { batch } from './batch';
import { signsAdult } from './signsAdult';
import { Goods } from './goods';
import { EDITION } from '../core/edition';
import { priceOf, sold } from '../game/rules';

const { PI } = Math;
export const COUNTER_Y = 0.96;
export const SLAB = new THREE.Vector3(0, COUNTER_Y + 0.022, -0.56);

/** A place on the shelves that can be tapped. */
export interface Zone { id: string; variety: number; box: THREE.Box3; at: THREE.Vector3 }
export interface Shop { level: number; goods: Goods; zones: Zone[]; power: number; motes: THREE.Points; group: THREE.Group; setName(n: string, owner: string): void; cam: THREE.PerspectiveCamera; feed: THREE.WebGLRenderTarget; /** no camera in the little galla */ monitor: THREE.Mesh | null; lid: { open: number; g: THREE.Group }; update(dt: number, hour: number): void; radio: THREE.Object3D; /** the MojPay sound box: how long it still talks */ box: { talk: number; at: THREE.Vector3 }; door: { open: number; g: THREE.Group }; blockers: THREE.Object3D[] }

/** The same place at four stages: 1 tin galla, 2 proper shop, 3 deluxe paan centre, 4 AC deluxe with a glass front. */
export function buildShop(E: Engine, level = 3): Shop {
  const paki = level > 1, dx = level > 2, ac = level > 3; E.tubeK = [0, 1.15, 0.95, 1, 1.25][level]!; E.tube.color.set(paki ? (ac ? '#fff1dc' : '#eaf3ff') : '#ffcf94');
  const G = new THREE.Group();
  const add = <M extends THREE.Object3D>(m: M, x = 0, y = 0, z = 0, p: THREE.Object3D = G) => { m.position.set(x, y, z); p.add(m); return m; };
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast = true, recv = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
  const box = (w: number, h: number, d: number, m: THREE.Material | THREE.Material[], cast = true) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.castShadow = cast; o.receiveShadow = true; return o; };
  const cyl = (r0: number, r1: number, h: number, m: THREE.Material | THREE.Material[], s = 28, open = false) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, s, 1, open), m); o.castShadow = true; o.receiveShadow = true; return o; };
  const plane = (w: number, h: number, m: THREE.Material) => mesh(new THREE.PlaneGeometry(w, h), m, false);
  const M = E.mat.bind(E);

  const steelMap = T.steel(), steelR = T.steelRough();
  const steel = M({ map: steelMap, roughnessMap: steelR, roughness: 0.85, metalness: 0.85, env: 1.35 });
  const steelPlain = M({ color: '#c3c8ca', roughness: 0.28, metalness: 1, env: 1.1 });
  const brass = M({ color: '#c9973f', roughness: 0.3, metalness: 1, env: 1.1 });
  const copper = M({ color: '#b3633a', roughness: 0.34, metalness: 1, env: 1.1 });
  const wood = M({ map: T.wood(), roughness: 0.6 });
  const darkWood = M({ map: T.wood('#3f2513'), roughness: 0.55 });
  const black = M({ color: '#17181a', roughness: 0.5 });
  const gold = M({ color: '#d8a845', roughness: 0.22, metalness: 1, env: 1.3 });
  const wall = level === 1 ? M({ map: T.tin(), color: '#8fae9f', roughness: 0.62, metalness: 0.25 }) : ac ? M({ map: signs.panel(), roughness: 0.4, env: 1.1 }) : M({ map: dx ? T.wall('#f0d9a2', '#8c1c2c') : T.wall('#d9cba6', '#2f7f7b'), roughness: 0.92 });
  const glass = E.glass(), goods = new Goods(E), zones: Zone[] = [];
  const zone = (id: string, variety: number, x: number, y: number, z: number, w: number, h: number, d: number) => { const at = new THREE.Vector3(x, y, z); zones.push({ id, variety, at, box: new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(w, h, d)) }); };

  // ---------- room
  const W = 1.8, D = 1.25, H = 2.62;
  add(plane(W * 2, D + 1.1, level === 1 ? M({ map: T.plaster('#8b7a66'), roughness: 0.95 }) : ac ? M({ map: T.marble(), roughness: 0.14, env: 1.2 }) : M({ map: T.floor(), roughness: 0.55 })), 0, 0, 0.12).rotation.x = -PI / 2;
  const back = add(plane(W * 2, H, wall), 0, H / 2, D); back.rotation.y = PI;
  const lw = add(plane(D + 1, H, wall), -W, H / 2, (D - 1) / 2); lw.rotation.y = PI / 2;
  const rw = add(plane(D + 1, H, wall), W, H / 2, (D - 1) / 2); rw.rotation.y = -PI / 2;
  const ceil = add(plane(W * 2, D + 1, level === 1 ? M({ map: T.tin(), color: '#9a8f80', roughness: 0.7, metalness: 0.3, side: THREE.DoubleSide }) : M({ map: T.plaster(ac ? '#f6f1e6' : '#cfc8b8'), roughness: 0.95 })), 0, H, (D - 1) / 2); ceil.rotation.x = PI / 2;
  // solid shell so that the sun does not leak in
  const shell = level === 1 ? M({ map: T.tin(), color: '#7fa39a', roughness: 0.6, metalness: 0.35, out: true }) : M({ map: T.plaster(ac ? '#efe6d2' : dx ? '#c98f5a' : '#d8b98a'), roughness: 0.95, out: true });
  add(box(0.2, 3.2, 2.4, shell), -W - 0.11, 1.6, 0.12); add(box(0.2, 3.2, 2.4, shell), W + 0.11, 1.6, 0.12); add(box(4.2, 0.2, 2.4, shell), 0, H + 0.12, 0.12); add(box(4.2, 3.2, 0.2, shell), 0, 1.6, D + 0.12);

  // ---------- counter
  const top = level === 1 ? M({ map: T.wood('#8a5c36'), roughness: 0.78 }) : ac ? M({ map: signs.granite(), roughness: 0.12, env: 1.25 }) : steel, trim = level === 1 ? wood : dx ? gold : steelPlain;
  add(box(3.0, 0.035, 0.7, top), -0.3, COUNTER_Y - 0.0175, -0.65);
  add(box(3.0, 0.05, 0.02, trim), -0.3, COUNTER_Y - 0.03, -0.302);
  const front = M({ map: signs.front(level), roughness: ac ? 0.2 : 0.55, out: true, ...(ac ? { emissive: '#fff', emissiveMap: signs.front(4), emissiveIntensity: 0.3 } : {}) }); if (ac) E.glow.push({ m: front, day: 0.12, night: 0.7 });
  add(box(3.0, COUNTER_Y - 0.04, 0.03, [darkWood, darkWood, darkWood, darkWood, darkWood, front]), -0.3, (COUNTER_Y - 0.04) / 2, -0.985);
  add(box(0.03, COUNTER_Y - 0.04, 0.66, wood), 1.185, (COUNTER_Y - 0.04) / 2, -0.65);
  add(box(0.03, COUNTER_Y - 0.04, 0.66, wood), -1.785, (COUNTER_Y - 0.04) / 2, -0.65);
  add(box(2.94, 0.02, 0.6, wood), -0.3, 0.5, -0.65);
  // cash drawer under the counter
  const drawer = add(box(0.46, 0.13, 0.4, wood), 0.78, COUNTER_Y - 0.11, -0.5); add(cyl(0.012, 0.012, 0.1, brass, 10), 0, 0, 0.215, drawer).rotation.z = PI / 2;

  // soft contact shadows, painted
  const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; const g = x.createRadialGradient(64, 64, 6, 64, 64, 64); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(0.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, fog: false }); })();
  const shade = (x: number, z: number, w: number, d = w, y = COUNTER_Y + 0.0012) => { const o = add(new THREE.Mesh(new THREE.PlaneGeometry(w, d), soft), x, y, z); o.rotation.x = -PI / 2; o.renderOrder = 1; return o; };

  // black Kadappa stone work slab
  const edge = M({ color: '#3b4042', roughness: 0.6 }); add(box(0.64, 0.022, 0.37, [edge, edge, M({ map: T.kadappa(), roughness: 0.36, env: 0.75 }), edge, edge, edge]), 0, COUNTER_Y + 0.011, -0.56); shade(0, -0.56, 0.86, 0.58);

  // ---------- jars
  const jarPts = [[0.0, 0], [0.062, 0], [0.068, 0.006], [0.068, 0.15], [0.06, 0.168], [0.05, 0.174], [0.05, 0.19]].map(([x, y]) => new THREE.Vector2(x, y));
  const jarG = new THREE.LatheGeometry(jarPts, 32), fillG = new THREE.CylinderGeometry(0.0635, 0.0615, 1, 28, 1), lidG = new THREE.CylinderGeometry(0.056, 0.056, 0.026, 28);
  const lids = ['#b3131d', '#1c5fa8', '#0f7a3f', '#d9a11e'].map(c => M({ color: c, roughness: 0.4 }));
  const jar = (x: number, y: number, z: number, m: THREE.Material, label: string, i: number, s = 1, fill = 0.13) => {
    const g = new THREE.Group(); g.scale.setScalar(s); add(g, x, y, z);
    const f = mesh(fillG, m); f.scale.y = fill; f.position.y = fill / 2 + 0.005; g.add(f);
    const j = mesh(jarG, glass, false, false); j.renderOrder = 3; g.add(j); add(mesh(lidG, lids[i % 4]!), 0, 0.2, 0, g);
    const l = mesh(new THREE.CylinderGeometry(0.0688, 0.0688, 0.044, 20, 1, true, -0.62, 1.24), M({ map: signs.label(label), roughness: 0.7 }), false); l.position.y = 0.075; l.rotation.y = rr(-0.25, 0.25); g.add(l);
    if (y < COUNTER_Y + 0.01) shade(x, z, 0.2 * s);
  };
  const g = {
    supari: M({ map: T.grain('#6d4427', ['#a8734a', '#8d5a36', '#c49a6c', '#7a4a2a', '#d8b58a'], 7, 4.5, 900), roughness: 0.75 }),
    saunf: M({ map: T.grain('#5f6f2c', ['#93a63f', '#b3c25a', '#7d9034', '#cbd27a'], 7, 2.1, 1700), roughness: 0.8 }),
    dhana: M({ map: T.grain('#b98a2f', ['#e8bd4c', '#d9a63a', '#f3d27c'], 3.4, 2.4, 2400), roughness: 0.8 }),
    topru: M({ map: T.grain('#d9d2c0', ['#fffdf5', '#f1ead8', '#ded5bf'], 8, 1.4, 1700), roughness: 0.9 }),
    tutti: M({ map: T.grain('#7a1220', ['#e0212f', '#1f9a3c', '#f2a51d', '#e0212f'], 5, 4.4, 1100), roughness: 0.35 }),
    gulkand: M({ map: T.grain('#3f0a14', ['#6e1322', '#8d1d2f', '#560d18'], 9, 5, 700), roughness: 0.22 }),
    goli: M({ map: T.grain('#c9c2b4', ['#ff5a79', '#ffffff', '#ffd43c', '#6fd0f0'], 4.4, 4.4, 1100), roughness: 0.3 }),
    laving: M({ map: T.grain('#1d110a', ['#4a2b18', '#331c0f', '#61391f'], 8, 2.2, 1400), roughness: 0.8 }),
  };
  // stepped stand on the left of the counter, facing the shopkeeper
  add(box(0.98, 0.09, 0.17, wood), -1.22, COUNTER_Y + 0.045, -0.86);
  if (paki) jar(-1.61, COUNTER_Y + 0.09, -0.86, g.saunf, 'વરિયાળી', 0); jar(-1.45, COUNTER_Y + 0.09, -0.86, g.dhana, 'ધાણાદાળ', 1); jar(-1.29, COUNTER_Y + 0.09, -0.86, g.topru, 'ટોપરું', 2); jar(-1.13, COUNTER_Y + 0.09, -0.86, g.tutti, 'ટુટી ફ્રુટી', 3); if (paki) jar(-0.97, COUNTER_Y + 0.09, -0.86, g.goli, 'ગોળી', 0); if (paki) jar(-0.81, COUNTER_Y + 0.09, -0.86, g.laving, 'લવિંગ', 1);
  jar(-1.52, COUNTER_Y, -0.66, g.gulkand, 'ગુલકંદ', 0, 1.12, 0.115); jar(-1.33, COUNTER_Y, -0.65, g.supari, 'સોપારી', 1, 1.12, 0.14);

  // ---------- betel leaves on a wet red cloth
  const cloth = M({ map: T.redCloth(), roughness: 0.42, env: 0.8, side: THREE.DoubleSide });
  { const cg = new THREE.PlaneGeometry(0.46, 0.34, 40, 30), p = cg.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), e = Math.max(Math.abs(x) / 0.23, Math.abs(y) / 0.17); p.setZ(i, 0.03 * Math.max(0, 1 - e * e) + 0.006 + Math.sin(x * 60 + y * 25) * 0.0028 * (1 - e * 0.4) + Math.sin(y * 85) * 0.002); } cg.computeVertexNormals(); const c = add(mesh(cg, cloth), -0.86, COUNTER_Y, -0.58); c.rotation.x = -PI / 2; shade(-0.86, -0.58, 0.6, 0.46); }
  { const s = new THREE.Shape(); s.moveTo(0, 0.07); s.bezierCurveTo(-0.028, 0.045, -0.052, 0.012, -0.046, -0.018); s.bezierCurveTo(-0.042, -0.044, -0.014, -0.046, 0, -0.03); s.bezierCurveTo(0.014, -0.046, 0.042, -0.044, 0.046, -0.018); s.bezierCurveTo(0.052, 0.012, 0.028, 0.045, 0, 0.07);
    const lg = new THREE.ShapeGeometry(s, 10), p = lg.attributes.position!, uv = lg.attributes.uv!; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); uv.setXY(i, x / 0.104 + 0.5, (y + 0.046) / 0.116); p.setZ(i, -x * x * 5 + 0.006 * Math.cos(y * 30)); } lg.computeVertexNormals();
    const lm = M({ map: T.leaf(), roughness: 0.34, env: 1.1, side: THREE.DoubleSide }), n = 46, im = new THREE.InstancedMesh(lg, lm, n), o = new THREE.Object3D(); im.castShadow = im.receiveShadow = true;
    for (let i = 0; i < n; i++) { const ring = i % 2, a = (i / n) * PI * 2 * 3; o.position.set(Math.cos(a) * (0.05 + ring * 0.05) * 1.35, 0.036 + i * 0.0011, Math.sin(a) * (0.05 + ring * 0.045)); o.rotation.set(-PI / 2 + rr(-0.16, 0.16), rr(-0.12, 0.12), -a + PI / 2 + rr(-0.3, 0.3), 'XYZ'); o.scale.setScalar(rr(0.88, 1.12)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color().setHSL(rr(0.27, 0.33), 0.35, rr(0.72, 1))); } add(im, -0.86, COUNTER_Y, -0.58); }

  // ---------- katho pot, brass water pot, spoon stand, on the left of the slab
  const dabbo = (x: number, z: number, r: number, h: number, m: THREE.Material, content?: THREE.Material) => { const pts = [[0, 0], [r * 0.94, 0], [r, h * 0.08], [r, h * 0.94], [r * 1.06, h * 0.97], [r * 1.06, h], [r * 0.93, h], [r * 0.93, h * 0.72], [0, h * 0.72]].map(([a, b]) => new THREE.Vector2(a, b)); add(mesh(new THREE.LatheGeometry(pts, 30), m), x, COUNTER_Y, z); if (content) { const c = add(mesh(new THREE.CircleGeometry(r * 0.94, 26), content), x, COUNTER_Y + h * 0.74, z); c.rotation.x = -PI / 2; } shade(x, z, r * 3.1); };
  dabbo(-0.5, -0.5, 0.045, 0.075, copper, M({ color: '#6a1f10', roughness: 0.18, env: 1.2 }));
  dabbo(-0.5, -0.66, 0.042, 0.07, steelPlain, M({ color: '#f5f1e6', roughness: 0.3 }));
  const spoon = add(cyl(0.0035, 0.0035, 0.15, steelPlain, 8), -0.5, COUNTER_Y + 0.1, -0.515); spoon.rotation.set(0.35, 0, 0.42);
  { const pts = [[0, 0], [0.035, 0], [0.062, 0.02], [0.072, 0.055], [0.058, 0.09], [0.034, 0.105], [0.034, 0.118], [0.046, 0.126], [0.042, 0.128], [0.03, 0.118]].map(([a, b]) => new THREE.Vector2(a, b)); add(mesh(new THREE.LatheGeometry(pts, 34), brass), -0.6, COUNTER_Y, -0.86); shade(-0.6, -0.86, 0.22); }

  // ---------- right side of the counter: UPI stand, sound box, chocolates
  { const s = add(new THREE.Group(), 0.58, COUNTER_Y, -0.86); s.rotation.y = 0.35; const f = add(box(0.15, 0.212, 0.008, M({ color: '#ddd', roughness: 0.3 })), 0, 0.118, 0, s); f.rotation.x = -0.16; const q = add(plane(0.143, 0.202, M({ map: signs.upi(), roughness: 0.25 })), 0, 0, 0.0045, f); q.castShadow = false; const q2 = add(plane(0.143, 0.202, q.material as THREE.Material), 0, 0, -0.0045, f); q2.rotation.y = PI; add(box(0.16, 0.012, 0.09, black), 0, 0.006, 0, s); shade(0.58, -0.86, 0.26, 0.18); }
  const pay = { talk: 0, at: new THREE.Vector3(0.79, COUNTER_Y + 0.12, -0.9) }; let payGlow = (_: number) => {};
  { const b = add(box(0.1, 0.1, 0.07, black), 0.79, COUNTER_Y + 0.05, -0.9); b.rotation.y = 0.2; const f = add(plane(0.096, 0.096, M({ map: signs.soundbox(), roughness: 0.4 })), 0, 0, 0.0355, b); f.castShadow = false; shade(0.79, -0.9, 0.2, 0.16); const lm = M({ color: '#0f0', emissive: '#3cff6a', emissiveIntensity: 3 }) as THREE.MeshStandardMaterial, led = add(mesh(new THREE.SphereGeometry(0.004, 8, 6), lm, false), 0.038, 0.036, 0.036, b); led.castShadow = false; b.userData.dyn = true;
    const ringM = new THREE.MeshBasicMaterial({ color: '#b68cff', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), ring = add(new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.003, 8, 40), ringM), 0, 0, 0.037, b); payGlow = t => { const on = pay.talk > 0, w = on ? 0.5 + 0.5 * Math.sin(t * 17) : 0; ringM.opacity = on ? 0.45 + 0.5 * w : 0; ring.visible = on; ring.scale.setScalar(1 + 0.22 * w); lm.emissiveIntensity = on ? 4 + 5 * w : 3; b.scale.setScalar(on ? 1 + 0.035 * w : 1); }; }
  { // chocolate box
    const t = add(new THREE.Group(), 1.04, COUNTER_Y, -0.62); add(box(0.2, 0.006, 0.15, wood), 0, 0.003, 0, t); for (const [x, z, w, d] of [[0, 0.075, 0.2, 0.006], [0, -0.075, 0.2, 0.006], [0.1, 0, 0.006, 0.15], [-0.1, 0, 0.006, 0.15]] as const) add(box(w, 0.045, d, wood), x, 0.022, z, t);
    const im = new THREE.InstancedMesh(goods.chocG, goods.chocM, 60), o = new THREE.Object3D(); for (let i = 0; i < 60; i++) { o.position.set(rr(-0.08, 0.08), 0.012 + (i / 60) * 0.028, rr(-0.055, 0.055)); o.rotation.set(rr(-0.5, 0.5), rr(0, 3.1), rr(-0.5, 0.5)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(['#ffffff', '#ffd0d0', '#d0e4ff', '#d8ffd0'][i % 4])); } im.castShadow = im.receiveShadow = true; t.add(im); zone('chocolate', 0, 1.04, COUNTER_Y + 0.04, -0.62, 0.24, 0.12, 0.2); shade(1.04, -0.62, 0.32, 0.26); }

  // ---------- pouches and wafers hanging in front
  const railM = M({ color: '#8b8f91', roughness: 0.35, metalness: 0.9 });
  const rail = add(cyl(0.009, 0.009, 3.5, railM, 10), 0, 2.36, -0.93); rail.rotation.z = PI / 2;
  const pg = goods.pouchG;
  const strips: { x: number; n: number; k: number; z: number }[] = []; let k = 0;
  for (let x = -1.72; x <= 1.72; x += 0.088) { const c = Math.abs(x); strips.push({ x, n: Math.max(level === 1 ? 0 : 1, Math.round((c < 0.5 ? 1 : c < 0.72 ? 3 : c < 1.1 ? 5 : 6) * (level === 1 ? 0.45 : 1))), k: (k++ / 3) | 0, z: -0.93 + rr(-0.008, 0.008) }); }
  const swing: THREE.InstancedMesh[] = [];
  for (let v = 0; v < 5; v++) {
    const list = strips.filter(s => s.k % 5 === v), n = list.reduce((a, s) => a + s.n, 0), im = new THREE.InstancedMesh(pg, M({ map: signs.pouch(v), roughness: 0.26, metalness: 0.25, env: 1.1, side: THREE.DoubleSide }), n), o = new THREE.Object3D(); let q = 0;
    for (const s of list) for (let i = 0; i < s.n; i++) { o.position.set(s.x + rr(-0.003, 0.003), 2.3 - i * 0.1, s.z); o.rotation.set(rr(-0.05, 0.05), rr(-0.18, 0.18), rr(-0.025, 0.025)); o.updateMatrix(); im.setMatrixAt(q++, o.matrix); }
    im.castShadow = true; im.receiveShadow = true; G.add(im); swing.push(im);
  }
  { // wafer packets, right and left corners
    for (let v = 0; v < 4; v++) { const m = goods.waferM[v]!, side = v < 2 ? 1 : -1, x = side * (1.3 + (v % 2) * 0.2); for (let i = 0; i < 4; i++) for (const q of [1, -1]) { const w = add(mesh(goods.waferG, m), x, 1.24 + (3 - i) * 0.23, -0.99); w.rotation.y = q > 0 ? 0 : PI; w.rotation.z = rr(-0.04, 0.04); } zone('wafer', v, x, 1.59, -0.98, 0.19, 0.96, 0.16); }
  }

  // ---------- left wall: shelves, shrine, clock, signs
  const onLeft = (o: THREE.Object3D, y: number, z: number, d = 0.02) => { add(o, -W + d, y, z); o.rotation.y = PI / 2; return o; };
  for (const y of [1.3, 1.6]) add(box(0.17, 0.018, 1.05, darkWood), -W + 0.085, y, 0.0);
  if (isFull) { // fictional packs with full health warnings; one brand to each half shelf
    for (let v = 0; v < 4; v++) { const im = new THREE.InstancedMesh(goods.packG, goods.packM[v]!, 30), o = new THREE.Object3D(), row = v < 2 ? 1.309 : 1.609, half = v % 2; for (let i = 0; i < 30; i++) { const col = i % 5, lay = (i / 10) | 0, up = ((i / 5) | 0) % 2; o.position.set(-W + 0.045 + lay * 0.028, row + 0.044 + up * 0.0885, -0.46 + half * 0.5 + col * 0.061 + rr(-0.002, 0.002)); o.rotation.set(0, rr(-0.05, 0.05), 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; G.add(im); zone('cigarette', v, -W + 0.09, row + 0.09, -0.335 + half * 0.5, 0.2, 0.2, 0.36); }
    add(box(0.17, 0.018, 0.74, darkWood), -W + 0.085, 1.03, 0.17);
    for (let i = 0; i < 12; i++) { const b = goods.make('bidi'); add(b, -W + 0.055 + ((i / 6) | 0) * 0.055, 1.039, -0.15 + (i % 6) * 0.05); } zone('bidi', 0, -W + 0.09, 1.09, -0.02, 0.2, 0.14, 0.34);
    for (let i = 0; i < 14; i++) { const b = goods.make('padiki'); add(b, -W + 0.04 + (i % 7) * 0.016, 1.039, 0.3 + ((i / 7) | 0) * 0.13); b.rotation.y = PI / 2 + rr(-0.06, 0.06); } zone('padiki', 0, -W + 0.09, 1.1, 0.365, 0.2, 0.16, 0.3);
  }
  { const f = onLeft(box(0.37, 0.48, 0.025, brass), 2.12, -0.24, 0.02); const p = add(plane(0.32, 0.43, M({ map: signs.photo(), roughness: 0.2 })), 0, 0, 0.0135, f); p.castShadow = false;
    // marigold garland
    const n = 46, im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.017, 1), M({ roughness: 0.9 }), n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { const t = (i / (n - 1)) * 2 - 1; o.position.set(-W + 0.05 + rr(-0.004, 0.004), 2.4 - (1 - t * t) * 0.36, -0.24 + t * 0.2); o.scale.setScalar(rr(0.8, 1.15)); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); im.setColorAt(i, new THREE.Color(i % 3 ? '#f7941d' : '#ffc423')); } im.castShadow = true; G.add(im);
    add(box(0.13, 0.014, 0.34, darkWood), -W + 0.065, 1.83, -0.24); }
  const flameM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.9, 0.5) }), flame = add(new THREE.Mesh(new THREE.SphereGeometry(0.008, 10, 10), flameM), -W + 0.075, 1.868, -0.19); flame.scale.y = 2.1;
  add(mesh(new THREE.LatheGeometry([[0, 0], [0.016, 0], [0.02, 0.006], [0.028, 0.016], [0.024, 0.016], [0, 0.009]].map(([a, b]) => new THREE.Vector2(a, b)), 22), brass), -W + 0.075, 1.838, -0.19);
  const stick = add(cyl(0.0012, 0.0012, 0.16, M({ color: '#6b4a2a' }), 5), -W + 0.08, 1.91, -0.32); stick.rotation.x = 0.22; const tip = add(new THREE.Mesh(new THREE.SphereGeometry(0.0022, 6, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 1.2, 0.2) })), -W + 0.08, 1.988, -0.302);
  const smokeT = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!, q = x.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const smoke = Array.from({ length: 12 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0.12, color: '#dfe3e8' })); G.add(s); return { s, t: i / 12 }; });
  const clock = onLeft(cyl(0.13, 0.13, 0.03, black, 36), 2.2, 0.32, 0.03) as THREE.Mesh; clock.rotation.set(0, 0, -PI / 2);
  const face = onLeft(mesh(new THREE.CircleGeometry(0.118, 36), M({ map: signs.clock(), roughness: 0.4 }), false), 2.2, 0.32, 0.047);
  const hand = (len: number, w: number) => { const h = new THREE.Group(), b = box(w, len, 0.002, black, false); b.position.y = len / 2 - 0.012; h.add(b); add(h, 0, 0, 0.004, face); return h; }; const hh = hand(0.066, 0.007), mh = hand(0.098, 0.0045);
  if (!paki) for (const o of [clock, face]) o.removeFromParent();
  const calM = M({ map: signs.calendar(), roughness: 0.75 }); calM.userData.v = place.v; onLeft(plane(0.24, 0.35, calM), 1.98, 0.66, 0.008).castShadow = false;
  onLeft(plane(0.36, 0.45, M({ map: signs.menu(sold(EDITION, level).filter(p => p.kind !== 'shelf').map(p => [p.name.gu.replace('સ્પેશિયલ ', ''), priceOf(p, level)])), roughness: 0.6 })), 1.42, 0.82, 0.008).castShadow = false;

  // ---------- right wall: fridge, rokda board, radio
  const door = new THREE.Group();
  if (!paki) { // an ice box on a wooden table, bottles standing in the ice
    const f = add(new THREE.Group(), 1.4, 0, -0.02), blue = M({ color: '#2f6fb5', roughness: 0.5 }), white = M({ color: '#f1f5f7', roughness: 0.55 }), ice = M({ color: '#e6f4fb', roughness: 0.18, env: 1.6, transparent: true, opacity: 0.9 });
    add(box(0.56, 0.03, 0.96, wood), 0, 0.42, 0, f); for (const x of [-0.24, 0.24]) for (const z of [-0.43, 0.43]) add(box(0.045, 0.42, 0.045, wood), x, 0.21, z, f); add(box(0.5, 0.05, 0.9, blue), 0, 0.46, 0, f); for (const z of [-0.43, 0.43]) add(box(0.5, 0.36, 0.04, blue), 0, 0.62, z, f); for (const x of [-0.23, 0.23]) add(box(0.04, 0.36, 0.9, blue), x, 0.62, 0, f); add(box(0.43, 0.02, 0.82, white), 0, 0.71, 0, f); for (const x of [-0.23, 0.23]) add(box(0.05, 0.02, 0.92, white), x, 0.806, 0, f);
    const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.024, 0), ice, 120), o = new THREE.Object3D(); for (let i = 0; i < 120; i++) { o.position.set(rr(-0.19, 0.19), rr(0.715, 0.745), rr(-0.39, 0.39)); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.scale.setScalar(rr(0.6, 1.25)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; f.add(im);
    for (let v = 0; v < 4; v++) { for (let i = 0; i < 6; i++) { const b = goods.make('cold', v); add(b, -0.11 + (i % 3) * 0.11 + rr(-0.008, 0.008), 0.69, -0.3 + v * 0.2 + (i > 2 ? 0.05 : -0.05), f); b.rotation.set(rr(-0.1, 0.1), rr(0, 6), rr(-0.1, 0.1)); } zone('cold', v, 1.38, 0.82, -0.32 + v * 0.2, 0.36, 0.3, 0.19); } }
  else { const f = add(new THREE.Group(), 1.5, 0, -0.02), body = M({ color: '#c91722', roughness: 0.35 }), inner = M({ color: '#e9f3f6', roughness: 0.5, emissive: '#bfe4ff', emissiveIntensity: 0.55 });
    add(box(0.52, 1.86, 0.03, body), 0.02, 0.94, -0.3, f); add(box(0.52, 1.86, 0.03, body), 0.02, 0.94, 0.3, f); add(box(0.03, 1.86, 0.6, body), 0.27, 0.94, 0, f); add(box(0.52, 0.16, 0.6, body), 0.02, 0.09, 0, f); add(box(0.52, 0.14, 0.6, body), 0.02, 1.8, 0, f); add(box(0.01, 1.6, 0.56, inner, false), 0.25, 0.95, 0, f);
    for (let r = 0; r < 5; r++) { const v = r % 4; add(box(0.46, 0.008, 0.55, steelPlain, false), 0.0, 0.2 + r * 0.31, 0, f); const parts = [[goods.bottleG, goods.drinkM[v]!, 0], [goods.labelG, goods.labelM[v]!, 0.066], [goods.capG, goods.capM, 0.218]] as const, o = new THREE.Object3D(); for (const [g, m, dy] of parts) { const im = new THREE.InstancedMesh(g, m, 14); for (let i = 0; i < 14; i++) { o.position.set(-0.15 + ((i / 7) | 0) * 0.09, 0.204 + r * 0.31 + dy, -0.24 + (i % 7) * 0.079); o.rotation.y = -PI / 2 + rr(-0.5, 0.5); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } f.add(im); } zone('cold', v, 1.35, 0.32 + r * 0.31, -0.02, 0.34, 0.27, 0.6); }
    add(door, -0.235, 0.95, -0.29, f); door.userData.dyn = true; const d = add(box(0.012, 1.58, 0.57, glass, false), 0, 0, 0.29, door); d.renderOrder = 4; for (const z of [0, 0.58]) add(box(0.024, 1.62, 0.028, steelPlain), 0, 0, z, door); for (const y of [-0.8, 0.8]) add(box(0.024, 0.028, 0.58, steelPlain), 0, y, 0.29, door); add(cyl(0.008, 0.008, 0.4, steelPlain, 8), -0.027, 0.05, 0.54, door); E.glow.push({ m: inner, day: 0.55, night: 0.95 });
  }
  const rok = add(plane(0.52, 0.3, M({ map: signs.rokda(), roughness: 0.7 })), W - 0.008, 2.2, -0.02); rok.rotation.y = -PI / 2;
  if (isFull) { const a = add(plane(0.4, 0.266, M({ map: signsAdult.age(), roughness: 0.7 })), W - 0.008, 1.62, 0.78); a.rotation.y = -PI / 2; }
  add(box(0.2, 0.018, 0.6, darkWood), W - 0.1, 1.2, 0.78);
  const radio = add(new THREE.Group(), W - 0.11, 1.21, 0.7); radio.rotation.y = -PI / 2 - 0.25; add(box(0.26, 0.15, 0.08, M({ color: '#4a2413', roughness: 0.4 })), 0, 0.075, 0, radio); add(box(0.14, 0.11, 0.004, M({ color: '#caa86a', roughness: 0.8 })), -0.045, 0.078, 0.041, radio); for (const y of [0.105, 0.048]) { const q = add(cyl(0.017, 0.017, 0.014, brass, 18), 0.085, y, 0.045, radio); q.rotation.x = PI / 2; } const ant = add(cyl(0.0018, 0.0025, 0.3, steelPlain, 6), 0.1, 0.28, -0.02, radio); ant.rotation.z = -0.4;

  // ---------- chest freezer with a sliding glass lid: ice pops, kulfi, ice cream, shrikhand
  const lid = new THREE.Group();
  if (paki) { const f = add(new THREE.Group(), 1.42, 0, 0.8), wh = M({ color: '#eef3f6', roughness: 0.35 }), ins = M({ color: '#dfeef5', roughness: 0.5, emissive: '#cfeaff', emissiveIntensity: 0.35 }), H0 = 0.84; E.glow.push({ m: ins, day: 0.35, night: 0.7 });
    add(box(0.66, 0.5, 0.8, wh), 0, 0.27, 0, f); for (const z of [-0.375, 0.375]) add(box(0.66, 0.36, 0.05, wh), 0, H0 - 0.16, z, f); for (const x of [-0.305, 0.305]) add(box(0.05, 0.36, 0.8, wh), x, H0 - 0.16, 0, f); const ad = add(plane(0.78, 0.39, M({ map: signs.freezer(), roughness: 0.4 })), -0.333, 0.62, 0, f); ad.rotation.y = -PI / 2; add(box(0.67, 0.05, 0.82, black), 0, 0.02, 0, f); add(box(0.55, 0.012, 0.69, ins, false), 0, 0.53, 0, f);
    for (let i = 1; i < 4; i++) add(box(0.55, 0.2, 0.008, steelPlain), 0, 0.63, -0.345 + i * 0.1725, f); for (const x of [-0.092, 0.092]) add(box(0.008, 0.16, 0.69, steelPlain), x, 0.61, 0, f);
    // four compartments along z, three across: [z][x]
    const G2 = [['icepop', 0], ['icepop', 1], ['icepop', 2], ['icepop', 3], ['kulfi', 0], ['kulfi', 1], ['icecream', 0], ['icecream', 1], ['shrikhand', 0], ['shrikhand', 1], ['icecream', 2], ['icecream', 3]] as const;
    G2.forEach(([id, v], k) => { const cz = -0.259 + ((k / 3) | 0) * 0.1725, cx = -0.184 + (k % 3) * 0.184; const n = id === 'icepop' ? 10 : id === 'kulfi' ? 8 : id === 'icecream' ? 8 : 3; for (let i = 0; i < n; i++) { const o = goods.make(id, v); if (id === 'icepop') { o.position.set(cx - 0.066 + (i % 5) * 0.033, 0.555 + ((i / 5) | 0) * 0.026, cz + 0.07); o.rotation.x = -PI / 2; } else if (id === 'kulfi') { o.position.set(cx - 0.06 + (i % 4) * 0.04, 0.56 + ((i / 4) | 0) * 0.038, cz + 0.066); o.rotation.x = -PI / 2; } else if (id === 'icecream') o.position.set(cx + (i % 2 ? 0.04 : -0.04), 0.54 + ((i / 4) | 0) * 0.058, cz + ((i >> 1) % 2 ? 0.04 : -0.04)); else o.position.set(cx, 0.54 + i * 0.055, cz); add(o, o.position.x, o.position.y, o.position.z, f); } zone(id, v, 1.42 + cx, 0.64, 0.8 + cz, 0.17, 0.22, 0.16); });
    const frost = M({ color: '#ffffff', roughness: 0.9, transparent: true, opacity: 0.5 }); for (const z of [-0.345, 0.345]) add(box(0.55, 0.16, 0.006, frost, false), 0, 0.72, z, f);
    add(lid, 0, 0, 0, f); lid.userData.dyn = true; for (const [x, y] of [[-0.145, 0], [0.145, 0.012]] as const) { const p = add(box(0.3, 0.008, 0.74, glass, false), x, H0 + 0.03 + y, 0, lid); p.renderOrder = 4; add(box(0.3, 0.012, 0.018, steelPlain), x, H0 + 0.03 + y, 0.365, lid); add(box(0.3, 0.012, 0.018, steelPlain), x, H0 + 0.03 + y, -0.365, lid); add(box(0.014, 0.014, 0.74, steelPlain), x - 0.143, H0 + 0.031 + y, 0, lid); } }

  // ---------- loose gathiya in an open tray on the counter, fresh from the pan
  { const g = add(new THREE.Group(), 0.98, COUNTER_Y, -0.86); add(mesh(new THREE.LatheGeometry([[0, 0.004], [0.14, 0.004], [0.156, 0.03], [0.16, 0.03], [0.144, 0], [0, 0]].map(([a, b]) => new THREE.Vector2(a, b)), 40), steelPlain), 0, 0, 0, g); const hp = new THREE.Group(); add(hp, 0, 0, 0, g); goods.heap(hp, 300, 0.128, 0.014); for (let i = 0; i < 7; i++) { const c = add(mesh(goods.chilliG, goods.chilliM), 0.1 + rr(-0.01, 0.02), 0.05 + rr(0, 0.012), -0.05 + i * 0.017, g); c.rotation.set(1.5, 0, rr(0.2, 1)); } shade(0.98, -0.86, 0.4, 0.36); const tg = add(plane(0.17, 0.062, M({ map: signs.label('તાજા ગાંઠિયા'), roughness: 0.6 })), 0, 0.03, 0.172, g); tg.rotation.x = -0.3; }

  // ---------- CCTV: a camera in the corner and a small screen that really shows its picture
  let monitor: THREE.Mesh | null = null; const cam = new THREE.PerspectiveCamera(74, 16 / 9, 0.1, 40), feed = new THREE.WebGLRenderTarget(320, 180); cam.layers.enable(1); cam.position.set(1.62, 2.3, 1.08); cam.lookAt(-0.25, 0.95, -1.25); cam.updateMatrixWorld();
  if (paki) { const c = add(new THREE.Group(), -1.66, 2.36, 1.1), wh = M({ color: '#eceef0', roughness: 0.35 }); c.lookAt(0.3, 1.1, -1.2); add(cyl(0.012, 0.012, 0.1, wh, 8), 0, 0.05, -0.07, c); const b = add(cyl(0.034, 0.034, 0.16, wh, 20), 0, 0, 0, c); b.rotation.x = PI / 2; add(box(0.09, 0.008, 0.2, wh), 0, 0.037, 0.02, c); const l = add(cyl(0.027, 0.027, 0.012, black, 20), 0, 0, 0.082, c); l.rotation.x = PI / 2; add(mesh(new THREE.SphereGeometry(0.004, 8, 6), M({ color: '#f00', emissive: '#ff2020', emissiveIntensity: 5 }), false), 0.016, 0.018, 0.09, c); }
  if (paki) { const c = add(new THREE.Group(), -1.64, 2.34, -0.86), wh = M({ color: '#eceef0', roughness: 0.35 }); c.lookAt(0.5, 1.0, 0.4); const b = add(cyl(0.034, 0.034, 0.16, wh, 20), 0, 0, 0, c); b.rotation.x = PI / 2; add(box(0.09, 0.008, 0.2, wh), 0, 0.037, 0.02, c); const l = add(cyl(0.027, 0.027, 0.012, black, 20), 0, 0, 0.082, c); l.rotation.x = PI / 2; add(mesh(new THREE.SphereGeometry(0.004, 8, 6), M({ color: '#f00', emissive: '#ff2020', emissiveIntensity: 5 }), false), 0.016, 0.018, 0.09, c); add(cyl(0.012, 0.012, 0.12, wh, 8), 0, 0.06, -0.06, c); }
  if (paki) { const scr = new THREE.MeshBasicMaterial({ map: feed.texture, color: '#d8e6e0' }); monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.259), scr); const g = add(new THREE.Group(), W - 0.05, 1.96, 0.74); g.rotation.y = -PI / 2; g.rotation.x = 0; add(box(0.5, 0.3, 0.03, black), 0, 0, 0, g); add(monitor, 0, 0, 0.017, g); monitor.userData.dyn = true; monitor.castShadow = false; const t = add(plane(0.46, 0.259, new THREE.MeshBasicMaterial({ transparent: true, map: tex(512, 288, (c, w, h) => { c.clearRect(0, 0, w, h); text(c, 'કેમેરો 1', 78, 28, 30, '#fff', { stroke: '#000', sw: 5 }); text(c, 'REC', w - 54, 28, 28, '#fff', { stroke: '#000', sw: 5 }); c.fillStyle = '#ff2a2a'; c.beginPath(); c.arc(w - 104, 26, 9, 0, 7); c.fill(); c.fillStyle = 'rgba(0,0,0,.12)'; for (let y = 0; y < h; y += 4) c.fillRect(0, y, w, 1); }) })), 0, 0, 0.0185, g); t.castShadow = false; t.renderOrder = 3; }
  if (paki) onLeft(plane(0.2, 0.133, M({ map: signs.cctv(), roughness: 0.5 })), 1.96, 0.96, 0.008).castShadow = false;

  // ---------- ceiling: fan, tube light, LED strip
  for (const d of [hh, mh, flame, radio]) d.userData.dyn = true;
  const fan = add(new THREE.Group(), 0, 2.36, 0.28), fm = M({ color: '#6b4a2e', roughness: 0.45, metalness: 0.2 }); if (!paki || ac) fan.removeFromParent(); add(cyl(0.012, 0.012, 0.26, fm, 8), 0, 0.13, 0, fan); const blades = add(new THREE.Group(), 0, 0, 0, fan); add(cyl(0.085, 0.07, 0.07, fm, 22), 0, 0, 0, blades); for (let i = 0; i < 3; i++) { const a = new THREE.Group(); a.rotation.y = (i * PI * 2) / 3; blades.add(a); const b = add(box(0.46, 0.005, 0.11, fm), 0.33, 0, 0, a); b.rotation.x = 0.16; }
  if (!paki) { // one bare bulb on a wire
    const bm = M({ color: '#fff', emissive: '#ffb25a', emissiveIntensity: 2 }); E.glow.push({ m: bm, day: 2.4, night: 7 }); add(cyl(0.002, 0.002, 0.42, black, 5), 0.1, 2.41, -0.62); add(cyl(0.013, 0.016, 0.04, black, 12), 0.1, 2.19, -0.62); const b = add(mesh(new THREE.SphereGeometry(0.031, 18, 14), bm, false, false), 0.1, 2.145, -0.62); b.scale.y = 1.2; }
  else if (ac) { // false ceiling: warm cove light and small round lamps
    const cm = M({ color: '#fff', emissive: '#ffd9a0', emissiveIntensity: 1.5 }), dm = M({ color: '#fff', emissive: '#fff3dc', emissiveIntensity: 2 }); E.glow.push({ m: cm, day: 1.4, night: 3.6 }, { m: dm, day: 2, night: 6 }); add(box(3.1, 0.08, 1.5, M({ color: '#fbf7ee', roughness: 0.9 })), 0, H - 0.08, 0.2); for (const [w, d, x, z] of [[3.16, 0.03, 0, -0.56], [3.16, 0.03, 0, 0.96], [0.03, 1.55, -1.57, 0.2], [0.03, 1.55, 1.57, 0.2]] as const) add(box(w, 0.02, d, cm, false), x, H - 0.05, z).castShadow = false; for (let i = 0; i < 8; i++) { const l = add(cyl(0.05, 0.05, 0.012, dm, 20), -1.2 + (i % 4) * 0.8, H - 0.126, i < 4 ? -0.3 : 0.6); l.castShadow = false; } }
  else {
  const tubeM = M({ color: '#fff', emissive: '#eef6ff', emissiveIntensity: 2 }); const tube = add(cyl(0.014, 0.014, 1.15, tubeM, 12), 0, 2.555, -0.5); tube.rotation.z = PI / 2; tube.castShadow = false; add(box(1.22, 0.04, 0.05, M({ color: '#ddd', roughness: 0.5 }), false), 0, 2.59, -0.5); E.glow.push({ m: tubeM, day: 2.2, night: 5 }); }
  if (dx) {
  const ledM = M({ color: '#111', emissive: ac ? '#ffc46a' : '#ff3b6b', emissiveIntensity: 2 }); add(box(3.56, 0.012, 0.012, ledM, false), 0, 2.45, -0.985).castShadow = false; E.glow.push({ m: ledM, day: 0.9, night: 5 });
  const led2 = M({ color: '#111', emissive: ac ? '#ffdf9e' : '#49ffd0', emissiveIntensity: 2 }); add(box(2.96, 0.01, 0.01, led2, false), -0.3, COUNTER_Y - 0.05, -1.006).castShadow = false; E.glow.push({ m: led2, day: 0.5, night: 4 }); }

  // ---------- back wall, seen from the street: mirror and shelves
  { if (dx) { const mir = add(plane(1.25, 0.8, M({ color: '#dfe8ea', roughness: 0.05, metalness: 1, env: 1.2 })), 0.1, 1.72, D - 0.012); mir.rotation.y = PI; for (const [w, h, x, y] of [[1.33, 0.045, 0.1, 2.14], [1.33, 0.045, 0.1, 1.3], [0.045, 0.88, -0.545, 1.72], [0.045, 0.88, 0.745, 1.72]] as const) add(box(w, h, 0.03, ac ? gold : brass), x, y, D - 0.02); }
    const cg = new THREE.BoxGeometry(1, 1, 1), cc = ['#c4151f', '#e8a013', '#0f7a3f', '#1c62b8', '#efe6cf', '#7a1f7d', '#d9641c'], im = new THREE.InstancedMesh(cg, M({ roughness: 0.55 }), 96), o = new THREE.Object3D(); let n = 0; if (ac) { const sm = M({ color: '#fff', emissive: '#ffe2b0', emissiveIntensity: 1 }); E.glow.push({ m: sm, day: 0.8, night: 2.2 }); for (const s of [-1.22, 1.3]) for (let r = 0; r < 4; r++) add(box(0.84, 0.008, 0.012, sm, false), s, 1.038 + r * 0.33, D - 0.225).castShadow = false; } for (const s of level === 1 ? [0.1] : [-1.22, 1.3]) for (let r = 0; r < (level === 1 ? 2 : 4); r++) { add(box(0.86, 0.018, 0.22, darkWood), s, 1.05 + r * 0.33, D - 0.11); let x = s - 0.4; while (x < s + 0.36 && n < 96) { const w = rr(0.06, 0.13), h = rr(0.1, 0.25); o.position.set(x + w / 2, 1.059 + r * 0.33 + h / 2, D - 0.11 + rr(-0.02, 0.02)); o.scale.set(w * 0.94, h, 0.13); o.updateMatrix(); im.setMatrixAt(n, o.matrix); im.setColorAt(n++, new THREE.Color(cc[(rnd() * 7) | 0])); x += w; } } im.count = n; im.castShadow = im.receiveShadow = true; G.add(im); }

  // ---------- outside: name board, tin awning, lemon and chillies
  const boardM = M({ color: '#fff', roughness: ac ? 0.12 : 0.35, out: true, emissive: '#fff', emissiveIntensity: 0.3 }); const setName = (n: string, owner: string) => { if (calM.userData.v !== place.v) { calM.userData.v = place.v; calM.map?.dispose(); calM.map = signs.calendar(); calM.needsUpdate = true; } boardM.map?.dispose(); boardM.map = boardM.emissiveMap = signs.board(n, owner, level); boardM.needsUpdate = true; }; if (paki) E.glow.push({ m: boardM, day: ac ? 0.5 : 0.14, night: ac ? 1.5 : dx ? 0.95 : 0.6 }); else { boardM.emissiveIntensity = 0; E.glow.push({ m: boardM, day: 0, night: 0.16 }); }
  const side = M({ color: ac ? '#15131a' : level === 1 ? '#6a4a2c' : '#7b0a14', roughness: 0.5, out: true }), BW = level === 1 ? 2.9 : 4.3, BH = level === 1 ? 0.62 : 0.92, BY = level === 1 ? 2.98 : 3.24; const brd = add(box(BW, BH, 0.12, [side, side, side, side, side, boardM]), 0, BY, -1.18); if (level === 1) brd.rotation.z = -0.012;
  const chase: { m: THREE.MeshStandardMaterial; q: (typeof E.glow)[number] }[] = [];
  if (dx) { const cols = ac ? ['#ffe2a8', '#ffc24d', '#fff3d6'] : ['#ff5a3c', '#ffd45e', '#5dff8a']; for (const c of cols) { const m = M({ color: '#fff', emissive: c }), q = { m, day: ac ? 1.6 : 1, night: 6 }; E.glow.push(q); chase.push({ m, q }); } const bgm = new THREE.SphereGeometry(0.018, 10, 8); for (let i = 0; i < 27; i++) for (const y of [2.81, 3.68]) add(mesh(bgm, chase[i % 3]!.m, false, false), -2.08 + i * 0.16, y, -1.25); for (let i = 1; i < 6; i++) for (const x of [-2.08, 2.08]) add(mesh(bgm, chase[i % 3]!.m, false, false), x, 2.81 + i * 0.145, -1.25); }
  else if (paki) { const tm = M({ color: '#fff', emissive: '#f2f7ff', emissiveIntensity: 1 }); E.glow.push({ m: tm, day: 0.6, night: 5 }); for (const x of [-1.1, 1.1]) { const l = add(cyl(0.016, 0.016, 1.1, tm, 10), x, 3.76, -1.4); l.rotation.z = PI / 2; l.castShadow = false; for (const d of [-0.4, 0.4]) add(box(0.02, 0.09, 0.24, black), x + d, 3.735, -1.29); } }
  const tin = M({ map: T.tin(), roughness: 0.5, metalness: 0.6, out: true, side: THREE.DoubleSide });
  if (level === 1) { // blue tarpaulin on bamboo
    const ag = new THREE.PlaneGeometry(3.7, 1.5, 48, 16), p = ag.attributes.position!; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / 1.85, y = p.getY(i) / 0.75; p.setZ(i, -0.13 * (1 - x * x) * (1 - y * y) + 0.012 * Math.sin(x * 21) + 0.01 * Math.sin(y * 17 + x * 6)); } ag.computeVertexNormals(); const a = add(mesh(ag, M({ map: signs.tarp(), roughness: 0.55, out: true, side: THREE.DoubleSide })), 0, 2.5, -1.72); a.rotation.x = -PI / 2 - 0.2; const bam = M({ map: T.wood('#c9a25c'), roughness: 0.7, out: true });
    for (const x of [-1.8, 1.8]) { const q = add(cyl(0.028, 0.034, 2.45, bam, 9), x, 1.2, -2.38); q.rotation.z = x * 0.012; } const c = add(cyl(0.022, 0.022, 3.8, bam, 8), 0, 2.36, -2.4); c.rotation.z = PI / 2;
    // tin sheets make the opening narrow
    const sh = M({ map: T.tin(), color: '#7fa39a', roughness: 0.6, metalness: 0.35, out: true, side: THREE.DoubleSide }); for (const x of [-1.68, 1.68]) add(box(0.66, 2.66, 0.02, sh), x, 1.33, -1.03); for (const x of [-1.34, 1.34]) add(box(0.05, 2.66, 0.06, darkWood), x, 1.33, -1.02); add(box(3.9, 0.07, 0.07, darkWood), 0, 2.6, -1.04); }
  else if (ac) { // glass canopy, glass side panels, planters and a red carpet
    const gl = E.glass({ opacity: 0.2, side: THREE.DoubleSide }), cp = add(box(4.3, 0.018, 1.35, gl, false), 0, 2.64, -1.7); cp.rotation.x = -0.07; for (const x of [-2.12, -0.71, 0.71, 2.12]) { const b = add(box(0.035, 0.05, 1.36, gold), x, 2.62, -1.7); b.rotation.x = -0.07; } add(box(4.3, 0.06, 0.05, gold), 0, 2.69, -2.37); for (const x of [-2.05, 2.05]) add(cyl(0.032, 0.032, 2.66, gold, 16), x, 1.33, -2.3);
    for (const s of [-1, 1]) { const pn = add(box(0.7, 2.56, 0.012, gl, false), s * 1.66, 1.28, -1.05); pn.renderOrder = 4; for (const x of [1.3, 2.02]) add(box(0.035, 2.6, 0.04, gold), s * x, 1.3, -1.05); add(box(0.72, 0.035, 0.04, gold), s * 1.66, 2.58, -1.05); add(box(0.72, 0.035, 0.04, gold), s * 1.66, 0.02, -1.05); const st = add(plane(0.4, 0.2, new THREE.MeshBasicMaterial({ map: signs.acSticker(), transparent: true, side: THREE.DoubleSide, toneMapped: false, opacity: 0.92 })), s * 1.66, 0.7, -1.062); st.rotation.y = PI; st.castShadow = false; }
    const car = add(plane(1.5, 2.3, M({ map: signs.carpet(), roughness: 0.95, out: true })), 0, 0.012, -2.2); car.rotation.x = -PI / 2;
    for (const s of [-1, 1]) { const x = s * 1.72, z = -2.25; add(cyl(0.17, 0.13, 0.36, gold, 20), x, 0.18, z); const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 7, 5), M({ color: '#2f7d34', roughness: 0.75, out: true }), 60), o = new THREE.Object3D(); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = 0.21 * Math.sqrt(1 - ((i / 60) * 2 - 1) ** 2); o.position.set(x + Math.cos(a) * r, 0.58 + ((i / 60) * 2 - 1) * 0.22, z + Math.sin(a) * r); o.scale.set(rr(0.8, 1.3), rr(0.5, 0.9), rr(0.8, 1.3)); o.rotation.set(rnd() * 3, rnd() * 3, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); } im.castShadow = im.receiveShadow = true; G.add(im); }
    // the AC itself, on the back wall, and the sign that it is on
    const wh = M({ color: '#fbfcfd', roughness: 0.3 }), au = add(new THREE.Group(), 0.1, 2.32, D - 0.12); add(box(0.98, 0.3, 0.2, wh), 0, 0, 0, au); add(box(0.86, 0.02, 0.05, M({ color: '#c9d0d6', roughness: 0.4 })), 0, -0.13, -0.09, au); const dg = M({ color: '#0a1016', emissive: '#fff', emissiveMap: signs.degrees(), emissiveIntensity: 2 }); add(box(0.2, 0.07, 0.004, dg, false), 0.32, 0.03, -0.102, au).rotation.y = PI; E.glow.push({ m: dg, day: 1.6, night: 2.2 });
    const sgn = M({ color: '#0b1220', roughness: 0.3, emissive: '#fff', emissiveMap: signs.acOn(), emissiveIntensity: 1 }); add(box(0.46, 0.095, 0.014, sgn, false), 0, 2.0, -0.985); for (const x of [-0.2, 0.2]) add(cyl(0.002, 0.002, 0.6, steelPlain, 5), x, 2.33, -0.985); E.glow.push({ m: sgn, day: 1.1, night: 2 }); }
  else { const ag = new THREE.PlaneGeometry(4.3, 1.35, 128, 1), p = ag.attributes.position!; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 46) * 0.014); ag.computeVertexNormals(); const a = add(mesh(ag, tin), 0, 2.6, -1.66); a.rotation.x = -PI / 2 - 0.2; }
  if (level === 2 || level === 3) for (const x of [-2.05, 2.05]) add(cyl(0.025, 0.025, 2.5, dx ? gold : railM, 10), x, 1.24, -2.24);
  { const nm = add(new THREE.Group(), 0.34, 2.33, -1.04); add(cyl(0.001, 0.001, 0.2, black, 4), 0, 0, 0, nm); add(mesh(new THREE.SphereGeometry(0.019, 14, 12), M({ color: '#e9cf2c', roughness: 0.45 })), 0, -0.05, 0, nm).scale.y = 1.2; for (let i = 0; i < 6; i++) { const c = add(mesh(new THREE.ConeGeometry(0.0055, 0.06, 7), M({ color: '#2f8a2c', roughness: 0.35 })), rr(-0.007, 0.007), -0.085 - i * 0.013, rr(-0.004, 0.004), nm); c.rotation.set(PI + rr(-0.3, 0.3), 0, (i % 2 ? 1 : -1) * 0.75); } }
  const nb = (x: number, w: number, col: string) => { add(box(w, 3.7, 2.2, M({ map: T.plaster(col), roughness: 0.95, out: true })), x, 1.85, 0.12); }; nb(-3.6, 2.9, '#c9d3b4'); nb(3.6, 2.9, '#e0b7a0');
  const shutter = (x: number, col: string) => { const s = add(box(2.1, 2.2, 0.06, M({ map: T.tin(), color: col, roughness: 0.6, metalness: 0.4, out: true })), x, 1.12, -0.99); s.rotation.z = 0; }; shutter(-3.6, '#6e94a8'); shutter(3.6, '#8fa37c');

  blades.userData.dyn = true; batch(G);
  // cold air rolling down from the AC
  const mist = ac ? Array.from({ length: 10 }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, transparent: true, depthWrite: false, opacity: 0, color: '#e8f4ff' })); G.add(s); return { s, t: i / 10, x: rr(-1.1, 1.1) }; }) : [];
  // dust floating in the light
  const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 90 }, () => [rr(-1.6, 1.6), rr(0.9, 2.2), rr(-1.5, 0.1)]).flat()), 3)), new THREE.PointsMaterial({ color: '#fff3d8', size: 0.0055, transparent: true, opacity: 0.5, depthWrite: false, map: smokeT })); G.add(motes);
  let t = 0, spin = 9;
  return {
    level, group: G, goods, zones, power: 1, motes, setName, radio, box: pay, cam, feed, monitor, lid: { open: 0, g: lid }, door: { open: 0, g: door }, blockers: [],
    update(dt, hour) {
      lid.position.x += (this.lid.open * 0.3 - lid.position.x) * Math.min(1, dt * 8);
      door.rotation.y += (-this.door.open * 1.75 - door.rotation.y) * Math.min(1, dt * 7);
      t += dt; if (pay.talk > 0) pay.talk -= dt; payGlow(t); spin += ((this.power ? 9 : 0) - spin) * Math.min(1, dt * (this.power ? 0.8 : 0.35)); blades.rotation.y += dt * spin;
      { const p = motes.geometry.attributes.position as THREE.BufferAttribute; for (let i = 0; i < p.count; i++) { let y = p.getY(i) + dt * (0.006 + (i % 5) * 0.003) * (i % 3 ? 1 : -1); if (y > 2.2) y = 0.9; if (y < 0.9) y = 2.2; p.setXYZ(i, p.getX(i) + Math.sin(t * 0.4 + i) * dt * 0.012, y, p.getZ(i) + Math.cos(t * 0.3 + i * 2) * dt * 0.01); } p.needsUpdate = true; }
      const f = 1 + 0.12 * Math.sin(t * 17) + 0.1 * Math.sin(t * 29.7); flame.scale.set(0.95, 2.1 * f, 0.95); flame.position.z = -0.19 + Math.sin(t * 7) * 0.0009; flameM.color.setRGB(4 * f, 1.9 * f, 0.5);
      chase.forEach((c, i) => { const v = c.q.v ?? 1, on = ((t * 2.6) | 0) % 3 === i; c.m.emissiveIntensity = v * (on ? 1.5 : 0.45); });
      for (const p of mist) { p.t = (p.t + dt * 0.11) % 1; const u = p.t; p.s.position.set(p.x + Math.sin(u * 5 + p.x * 9) * 0.12, 2.42 - u * 0.95, -0.72 + u * 0.1); const s = 0.25 + u * 0.5; p.s.scale.set(s * 1.6, s, 1); p.s.material.opacity = 0.075 * Math.sin(u * PI) * (this.power ? 1 : 0); }
      hh.rotation.z = -((hour % 12) / 12) * PI * 2; mh.rotation.z = -(hour % 1) * PI * 2;
      for (const p of smoke) { p.t = (p.t + dt * 0.16) % 1; const u = p.t; p.s.position.set(tip.position.x + Math.sin(u * 9 + t * 0.7) * 0.02 * u + u * 0.05, tip.position.y + u * 0.5, tip.position.z + Math.sin(u * 7 + t) * 0.022 * u); const s = 0.008 + u * 0.075; p.s.scale.set(s, s * 1.5, 1); p.s.material.opacity = 0.2 * Math.sin(Math.min(1, u * 5) * 1.57) * (1 - u); }
    },
  };
}
