import * as THREE from 'three';
import type { Engine } from '../core/engine';
import { tex, grime } from '../world/textures';
import type { Person } from './person';

/** Kathiawadi pagdi: overlapping cloth coils around the head, with a short tail. */
export function wearPagdi(p: Person, E: Engine, a = '#b01722', b = '#ffe9b0') {
  const cloth = (a: string, b: string) => E.mat({ map: tex(512, 64, (c, w, h) => { c.fillStyle = a; c.fillRect(0, 0, w, h); for (let i = 0; i < 64; i++) { c.fillStyle = b; c.globalAlpha = 0.9; c.fillRect(i * 8 + 1, 6 + (i % 2) * 26, 3, 3); c.fillRect(i * 8 + 4, 44, 2, 2); } c.globalAlpha = 0.25; for (let y = 0; y < h; y += 3) { c.fillStyle = '#000'; c.fillRect(0, y, w, 1); } c.globalAlpha = 1; grime(c, w, h, 0.25, [60, 20, 10]); }, { rx: 5, ry: 1 }), roughness: 0.9 });
  const red = cloth(a, b), g = new THREE.Group();
  const C = new THREE.Vector3(0, 0, 0);
  const coil = (y: number, rx: number, rz: number, thick: number, tilt: number, tiltZ: number, m: THREE.Material) => {
    const pts: THREE.Vector3[] = []; for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * rx * (1 + 0.025 * Math.sin(a * 5 + y * 90)), y + Math.sin(a) * tilt + Math.cos(a) * tiltZ + Math.sin(a * 3 + y * 40) * 0.003, Math.sin(a) * rz)); }
    const t = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 72, thick, 10, true), o = new THREE.Mesh(t, m), q = t.attributes.position!; const nn = t.attributes.normal!;
    for (let i = 0; i < q.count; i++) { const k = Math.sin(Math.atan2(q.getZ(i), q.getX(i)) * 23 + y * 300 + q.getY(i) * 260) * 0.0022; q.setXYZ(i, q.getX(i) + nn.getX(i) * k, q.getY(i) + nn.getY(i) * k, q.getZ(i) + nn.getZ(i) * k); } t.computeVertexNormals();
    o.castShadow = o.receiveShadow = true; g.add(o);
  };
  coil(0.0, 0.093, 0.112, 0.024, 0.012, 0.018, red); coil(0.024, 0.098, 0.115, 0.024, -0.010, -0.020, red); coil(0.046, 0.094, 0.108, 0.024, 0.010, 0.022, red); coil(0.064, 0.078, 0.09, 0.024, -0.012, -0.012, red); coil(0.078, 0.052, 0.062, 0.024, 0.006, 0.01, red);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.066, 20, 12, 0, 6.3, 0, 1.5), red); top.scale.set(1, 0.5, 1.12); top.position.y = 0.072; g.add(top);
  const head = p.bones['Bip01_Head']!; p.root.updateMatrixWorld(true); head.getWorldPosition(C); p.root.worldToLocal(C);
  g.position.set(C.x, C.y + 0.142, C.z + 0.022); g.rotation.x = -0.1; p.wear(g, 'Head'); return g;
}

const place = (p: Person, g: THREE.Object3D, y: number, z: number) => { const c = new THREE.Vector3(), h = p.bones['Bip01_Head']!; p.root.updateMatrixWorld(true); h.getWorldPosition(c); p.root.worldToLocal(c); g.position.set(c.x, c.y + y, c.z + z); p.wear(g, 'Head'); };
/** White Gandhi topi. */
export function wearTopi(p: Person, E: Engine) {
  const m = E.mat({ color: '#f6f3ea', roughness: 0.95, side: THREE.DoubleSide }), g = new THREE.Group(), N = 40, P: number[] = [], I: number[] = [];
  for (let j = 0; j < 5; j++) for (let i = 0; i <= N; i++) { const a = (i / N) * Math.PI * 2, u = j / 4, k = 1 - u * 0.12, w = j === 4 ? 0.3 : 1 - u * u * 0.5; P.push(Math.cos(a) * 0.094 * k * w, u * 0.078 + 0.01 * u * Math.abs(Math.sin(a)), Math.sin(a) * 0.118 * k); }
  for (let j = 0; j < 4; j++) for (let i = 0; i < N; i++) { const a = j * (N + 1) + i; I.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setIndex(I); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); g.rotation.x = -0.12; place(p, g, 0.132, 0.01); return g;
}
/** Round reading glasses, or big dark ones. */
export function wearGlasses(p: Person, E: Engine, dark = false) {
  const m = E.mat({ color: '#1a1512', roughness: 0.3, metalness: 0.4 }), gl = dark ? E.mat({ color: '#0b0c12', roughness: 0.08, metalness: 0.6, env: 1.6, side: THREE.DoubleSide }) : E.glass({ opacity: 0.12 }), g = new THREE.Group(); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0235, 0.0021, 8, 30), m); r.position.set(s * 0.0325, 0, 0); r.scale.y = 0.9; g.add(r); const l = new THREE.Mesh(new THREE.CircleGeometry(0.0225, 24), gl); l.position.copy(r.position); g.add(l); const a = new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0017, 0.105, 6), m); a.rotation.x = Math.PI / 2; a.rotation.z = -s * 0.12; a.position.set(s * 0.0665, 0.004, -0.056); g.add(a); }
  const b = new THREE.Mesh(new THREE.TorusGeometry(0.0095, 0.0018, 6, 14, Math.PI), m); g.add(b); if (dark) g.scale.set(1.04, 1.2, 1); place(p, g, dark ? 0.099 : 0.1, dark ? 0.122 : 0.104); return g;
}

/** Bandhani cloth: small rings on a deep colour, with a bright border along both long edges. */
const bandhani = (bg: string, dot: string, edge: string, nx: number, step = 32) => { const t = tex(512, 512, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = dot; c.lineWidth = 3; for (let y = 0, r = 0; y < h; y += step, r++) for (let x = 0; x < w; x += step) { c.beginPath(); c.arc(x + (r % 2) * (step / 2) + 4, y + 8, step * 0.15, 0, 7); c.stroke(); } for (const y of [0, h - 46]) { c.fillStyle = edge; c.fillRect(0, y, w, 46); c.fillStyle = bg; for (let x = 8; x < w; x += 32) { c.beginPath(); c.moveTo(x, y + 38); c.lineTo(x + 10, y + 10); c.lineTo(x + 20, y + 38); c.fill(); } } grime(c, w, h, 0.12); }); t.wrapS = THREE.RepeatWrapping; t.repeat.set(nx, 1); return t; };
/** A sheet of cloth through rows of points. */
const sheet = (rows: THREE.Vector3[][], m: THREE.Material, flip = false) => { const P: number[] = [], U: number[] = [], I: number[] = [], R = rows.length, C = rows[0]!.length; rows.forEach((r, j) => r.forEach((q, i) => { P.push(q.x, q.y, q.z); U.push(...(flip ? [i / (C - 1), 1 - j / (R - 1)] : [j / (R - 1), i / (C - 1)])); })); for (let j = 0; j < R - 1; j++) for (let i = 0; i < C - 1; i++) { const a = j * C + i; I.push(a, a + C, a + 1, a + 1, a + C, a + C + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; return o; };
/** What the women of the village wear: a gathered chaniyo, and an odhni from the waist over the shoulder and loosely over the hair. */
export function wearChaniyo(p: Person, E: Engine, o: { skirt: string; veil: string; edge: string; dot: string; head?: boolean; out?: boolean; /** room for long steps */ walk?: boolean }) {
  const V3 = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), v = V3(0, 0, 0), B: number[] = []; p.play('idle', 0); p.mixer.update(0.01); p.root.updateMatrixWorld(true);
  p.root.traverse(q => { const s = q as THREE.SkinnedMesh; if (!s.isSkinnedMesh) return; s.skeleton.update(); for (let i = 0, n = s.geometry.attributes.position!.count; i < n; i++) { s.getVertexPosition(i, v); p.root.worldToLocal(v.applyMatrix4(s.matrixWorld)); B.push(v.x, v.y, v.z); } });
  const bone = (n: string) => p.root.worldToLocal(p.bones['Bip01_' + n]!.getWorldPosition(V3(0, 0, 0))), hip = bone('Pelvis'), hd = bone('Head');
  { // what the skirt hides is not drawn, so that no knee comes through it
    let at = 0; p.root.traverse(q => { const s = q as THREE.SkinnedMesh; if (!s.isSkinnedMesh) return; const G = s.geometry, n = G.attributes.position!.count, si = G.attributes.skinIndex!, sw = G.attributes.skinWeight!, ix = G.index!, gone = new Uint8Array(n), keep: number[] = [], low = s.skeleton.bones.map(b => (/Thigh|Pelvis/.test(b.name) ? hip.y - 0.03 : /Calf/.test(b.name) ? 9 : -9));
      for (let i = 0; i < n; i++) { let b = 0, m = -1; for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) > m) { m = sw.getComponent(i, j); b = si.getComponent(i, j); } const y = B[(at + i) * 3 + 1]!; gone[i] = low[b] === 9 ? +(y > 0.2) : +(y < low[b]!); } at += n;
      for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i), b = ix.getX(i + 1), c = ix.getX(i + 2); if (!(gone[a] && gone[b] && gone[c])) keep.push(a, b, c); } if (keep.length === ix.count) return; const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(G.attributes)) g.setAttribute(k, v); g.setIndex(keep); s.geometry = g; }); }
  const far = (x: number, y: number, k: 1 | -1, r = 0.036) => { let z = -9; for (let i = 0; i < B.length; i += 3) if (Math.abs(B[i]! - x) < r && Math.abs(B[i + 1]! - y) < r && B[i + 1]! < hd.y - 0.02 && B[i + 2]! * k > z) z = B[i + 2]! * k; return z > -9 ? z * k : NaN; };
  const cloth = (bg: string, nx: number, step = 32) => E.mat({ map: bandhani(bg, o.dot, o.edge, nx, step), roughness: 0.86, side: THREE.DoubleSide, ...(o.out ? { out: true } : {}) }), silk = cloth(o.veil, 2), sash = cloth(o.veil, 6);
  { // the skirt, gathered at the waist and wide at the feet
    const y0 = hip.y + 0.1, rows: THREE.Vector3[][] = []; for (let j = 0; j <= 14; j++) { const t = j / 14, r = 0.15 + 0.075 * Math.min(1, t * 5) + 0.16 * t, row: THREE.Vector3[] = []; for (let i = 0; i <= 72; i++) { const a = (i / 72) * Math.PI * 2, k = r * (1 + (0.02 + 0.05 * t) * Math.sin(a * 18) + 0.02 * t * Math.sin(a * 7 + 1)); row.push(V3(hip.x + Math.cos(a) * k, y0 - (y0 - 0.05) * t, hip.z + 0.012 + Math.sin(a) * k * (0.8 + (o.walk ? 0.55 : 0.12) * t))); } rows.push(row); } p.wear(sheet(rows, cloth(o.skirt, 3), true), 'Pelvis');
  }
  { // from the left of the waist, across the front, over the right shoulder and down the back
    const rows: THREE.Vector3[][] = [], N = 8, x1 = -0.085; let top = 0; for (let i = 0; i < B.length; i += 3) if (Math.abs(B[i]! - x1) < 0.03 && B[i + 1]! < hd.y - 0.02 && B[i + 1]! > top) top = B[i + 1]!;
    const y0 = hip.y + 0.08, y1 = top - 0.035, row = (cx: number, cy: number, w: number, dx: number, dy: number, k: 1 | -1) => { const r: THREE.Vector3[] = []; let z = NaN; for (let i = 0; i <= N; i++) { const u = (i / N - 0.5) * w, x = cx + dx * u, y = cy + dy * u, q = far(x, y, k); if (!Number.isNaN(q)) z = q; r.push(V3(x, y, (Number.isNaN(z) ? 0.1 * k : z) + k * (0.016 + 0.005 * Math.sin(i * 2.4)))); } return r; };
    for (let j = 0; j <= 12; j++) { const t = j / 12; rows.push(row(0.12 + (x1 - 0.12) * t, y0 + (y1 - y0) * t, 0.2 - 0.07 * t, 0.86 - 0.86 * 0 , 0.42 * (1 - t), 1)); }
    const f = rows.at(-1)!, b0 = row(x1, y1 - 0.02, 0.13, 0.86, 0, -1); for (const t of [0.25, 0.5, 0.75]) rows.push(f.map((a, i) => V3(a.x, a.y + 0.052 * Math.sin(t * Math.PI) + (b0[i]!.y - a.y) * t, a.z + (b0[i]!.z - a.z) * t))); rows.push(b0); for (let j = 1; j <= 7; j++) rows.push(row(x1 + 0.02 * j / 7, y1 - 0.02 - 0.055 * j, 0.13 + 0.012 * j, 0.86, 0, -1));
    for (let k = 0; k < 2; k++) for (let j = 1; j < rows.length - 1; j++) for (let i = 0; i <= N; i++) rows[j]![i]!.z = Math.abs(rows[j]![i]!.z) < 0.03 ? rows[j]![i]!.z : rows[j]![i]!.z * 0.5 + (rows[j - 1]![i]!.z + rows[j + 1]![i]!.z) * 0.25; p.wear(sheet(rows, sash), p.bones['Bip01_Spine2'] ? 'Spine2' : 'Spine1');
  }
  if (o.head !== false) { // loosely over the back of the head: the hair, ears and neck stay in view
    let rx = 0, ty = 0, bz = 0; for (let i = 0; i < B.length; i += 3) if (B[i + 1]! > hd.y + 0.06) { rx = Math.max(rx, Math.abs(B[i]! - hd.x)); ty = Math.max(ty, B[i + 1]!); bz = Math.min(bz, B[i + 2]! - hd.z); } const cy = hd.y + 0.075, rows: THREE.Vector3[][] = [];
    for (let j = 0; j <= 14; j++) { const s = j / 14, r: THREE.Vector3[] = []; for (let i = 0; i <= 30; i++) { const f = (i / 30 - 0.5) * 3.3, S = Math.sin(f), C = Math.cos(f), a = V3(hd.x + (rx + 0.016) * S, cy + (ty - cy + 0.012) * C, hd.z + 0.012 - 0.03 * (1 - C)), c = V3(hd.x + 0.185 * Math.sin(f * 0.92), hd.y - 0.2 - 0.09 * C, hd.z + bz - 0.05 + 0.13 * S * S), b = V3(a.x * 1.1, a.y + 0.004 - 0.02 * s, hd.z + bz * 1.35 - 0.035), q = 1 - s; r.push(V3(q * q * a.x + 2 * q * s * b.x + s * s * c.x, q * q * a.y + 2 * q * s * b.y + s * s * c.y, q * q * a.z + 2 * q * s * b.z + s * s * c.z + 0.007 * s * Math.sin(f * 11))); } rows.push(r); }
    p.wear(sheet(rows, silk, true), 'Head');
  }
}

/** A stethoscope round the neck, resting on the chest. */
export function wearStethoscope(p: Person, E: Engine) {
  p.root.updateMatrixWorld(true); const n = p.root.worldToLocal(p.bones['Bip01_Neck']!.getWorldPosition(new THREE.Vector3())), at = (x: number, y: number, z: number) => new THREE.Vector3(n.x + x, n.y + y, n.z + z), g = new THREE.Group(), tube = E.mat({ color: '#1d2b3a', roughness: 0.4 }), st = E.mat({ color: '#d4d8da', roughness: 0.2, metalness: 1 });
  const line = (pts: THREE.Vector3[], r: number, m: THREE.Material, closed = false) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), 60, r, 8, closed), m); o.castShadow = true; g.add(o); };
  line([at(0, 0.02, -0.085), at(-0.085, 0.02, -0.03), at(-0.1, -0.015, 0.06), at(-0.086, -0.12, 0.145), at(-0.052, -0.24, 0.17), at(0, -0.285, 0.176), at(0.052, -0.24, 0.17), at(0.086, -0.12, 0.145), at(0.1, -0.015, 0.06), at(0.085, 0.02, -0.03)], 0.0045, tube, true); line([at(0, -0.285, 0.176), at(0.012, -0.33, 0.178), at(0.03, -0.37, 0.18)], 0.0045, tube);
  const d = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.011, 24), st); d.position.copy(at(0.034, -0.39, 0.182)); d.rotation.x = Math.PI / 2; d.castShadow = true; g.add(d); p.root.add(g); p.root.updateMatrixWorld(true); (p.bones['Bip01_Spine2'] ?? p.bones['Bip01_Neck'])!.attach(g); return g;
}
