import * as THREE from 'three';

/** Height field of the work slab, so loose pieces pile up instead of overlapping. */
export class Heap {
  static C = 0.0075; static W = 88; static H = 52; a = new Float32Array(Heap.W * Heap.H);
  private ix(x: number, z: number) { const i = THREE.MathUtils.clamp(Math.round(x / Heap.C + Heap.W / 2), 1, Heap.W - 2), j = THREE.MathUtils.clamp(Math.round(z / Heap.C + Heap.H / 2), 1, Heap.H - 2); return j * Heap.W + i; }
  at(x: number, z: number) { return this.a[this.ix(x, z)]!; }
  /** Adds volume; it rolls downhill first. Returns where it came to rest. */
  drop(x: number, z: number, v: number) { let k = this.ix(x, z); for (let s = 0; s < 14; s++) { let best = k; for (const d of [1, -1, Heap.W, -Heap.W]) if (this.a[k + d] !== undefined && this.a[k + d]! < this.a[best]! - 0.0035) best = k + d; if (best === k) break; k = best; } const h = this.a[k]!; this.a[k]! += v; const i = k % Heap.W, j = (k / Heap.W) | 0; return { x: (i - Heap.W / 2) * Heap.C + (Math.random() - 0.5) * Heap.C, z: (j - Heap.H / 2) * Heap.C + (Math.random() - 0.5) * Heap.C, h, k }; }
  take(k: number, v: number) { this.a[k] = Math.max(0, this.a[k]! - v); }
  clear() { this.a.fill(0); }
}
const enum S { Off, Fly, Rest, Held }
interface G { s: S; p: THREE.Vector3; v: THREE.Vector3; r: THREE.Euler; w: THREE.Vector3; k: number; size: number; off: THREE.Vector3; zone: number }

/** Loose pieces (supari, tobacco) that fly, land, pile up and can be pinched. */
export class Grains {
  im: THREE.InstancedMesh; private g: G[] = []; private o = new THREE.Object3D(); private dirty = true;
  constructor(geo: THREE.BufferGeometry, mat: THREE.Material, n: number, private vol: number, private heap: Heap, cols: string[]) {
    this.im = new THREE.InstancedMesh(geo, mat, n); this.im.castShadow = this.im.receiveShadow = true; this.im.frustumCulled = false;
    for (let i = 0; i < n; i++) { this.g.push({ s: S.Off, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), k: 0, size: 0.75 + Math.random() * 0.6, off: new THREE.Vector3(), zone: 0 }); this.im.setColorAt(i, new THREE.Color(cols[i % cols.length])); }
  }
  /** Colours pieces that are not in use yet, so one pool can serve several ingredients. */
  tint(cols: string[]) { this.g.forEach((g, i) => { if (g.s === S.Off) this.im.setColorAt(i, new THREE.Color(cols[i % cols.length])); }); if (this.im.instanceColor) this.im.instanceColor.needsUpdate = true; }
  spawn(p: THREE.Vector3, n: number, spread: number, up: number, zone: number, dir?: THREE.Vector3) { for (const g of this.g) { if (n <= 0) break; if (g.s !== S.Off) continue; n--; g.s = S.Fly; g.zone = zone; g.p.copy(p).add(new THREE.Vector3((Math.random() - 0.5) * 0.02, Math.random() * 0.012, (Math.random() - 0.5) * 0.02)); g.v.set((Math.random() - 0.5) * spread, up * (0.4 + Math.random() * 0.8), (Math.random() - 0.5) * spread); if (dir) g.v.add(dir); g.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); g.w.set(Math.random() * 24 - 12, Math.random() * 24 - 12, Math.random() * 24 - 12); } this.dirty = true; }
  count(zone: number) { let n = 0; for (const g of this.g) if (g.s === S.Rest && g.zone === zone) n++; return n; }
  held() { let n = 0; for (const g of this.g) if (g.s === S.Held) n++; return n; }
  /** Pinches the highest pieces of a zone. */
  grab(zone: number, n: number) { const a = this.g.filter(g => g.s === S.Rest && g.zone === zone).sort((x, y) => y.p.y - x.p.y).slice(0, n); for (const g of a) { this.heap.take(g.k, this.vol); g.s = S.Held; g.off.set((Math.random() - 0.5) * 0.024, -Math.random() * 0.016, (Math.random() - 0.5) * 0.02); } this.dirty = true; return a.length; }
  /** Lets go so that the pieces land around `at`. */
  release(zone: number, at: THREE.Vector3, r = 0.024) { let n = 0; for (const g of this.g) if (g.s === S.Held) { g.s = S.Fly; g.zone = zone; const a = Math.random() * 6.3, q = Math.sqrt(Math.random()) * r, T = 0.13; g.v.set((at.x + Math.cos(a) * q - g.p.x) / T, 0, (at.z + Math.sin(a) * q - g.p.z) / T); g.w.set(Math.random() * 20 - 10, Math.random() * 20 - 10, 0); n++; } return n; }
  hide(zone?: number) { for (const g of this.g) if (g.s !== S.Off && (zone === undefined || g.zone === zone)) { if (g.s === S.Rest) this.heap.take(g.k, this.vol); g.s = S.Off; } this.dirty = true; }
  update(dt: number, hand?: THREE.Vector3) {
    let live = this.dirty;
    for (const g of this.g) {
      if (g.s === S.Fly) { live = true; g.v.y -= 5.5 * dt; g.p.addScaledVector(g.v, dt); g.r.x += g.w.x * dt; g.r.y += g.w.y * dt; g.r.z += g.w.z * dt; const h = this.heap.at(g.p.x, g.p.z); if (g.p.y <= h + 0.002 && g.v.y < 0) { const q = this.heap.drop(g.p.x, g.p.z, this.vol); g.p.set(q.x, q.h + 0.0018, q.z); g.k = q.k; g.r.x *= 0.12; g.r.z *= 0.12; g.s = S.Rest; } }
      else if (g.s === S.Held && hand) { live = true; g.p.copy(hand).add(g.off); }
    }
    if (!live) return; this.dirty = false;
    this.g.forEach((g, i) => { this.o.position.copy(g.p); this.o.rotation.copy(g.r); this.o.scale.setScalar(g.s === S.Off ? 0 : g.size); this.o.updateMatrix(); this.im.setMatrixAt(i, this.o.matrix); }); this.im.instanceMatrix.needsUpdate = true;
  }
}
