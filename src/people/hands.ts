import * as THREE from 'three';
import type { Engine } from '../core/engine';
import { loadModel } from './person';
import { tex, grime } from '../world/textures';
import type { Pattern } from '../core/settings';
import { weave } from './dress';

const CHAIN: [string, string[]][] = [
  ['thumb', ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip']],
  ...(['index', 'middle', 'ring', 'pinky'].map(f => [f, [`${f}-finger-metacarpal`, `${f}-finger-phalanx-proximal`, `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`, `${f}-finger-tip`]]) as [string, string[]][]),
];
/** curl per finger, 0 straight to 1 fist: thumb, index, middle, ring, little */
export type Curl = [number, number, number, number, number];
export const POSE: Record<string, Curl> = { open: [0.05, 0.05, 0.05, 0.08, 0.1], flat: [0, 0, 0, 0, 0], cup: [0.2, 0.28, 0.26, 0.28, 0.32], pinch: [0.55, 0.55, 0.6, 0.62, 0.7], grip: [0.6, 0.8, 0.85, 0.9, 0.95], hold: [0.45, 0.5, 0.55, 0.62, 0.7], press: [0.08, 0.12, 0.1, 0.12, 0.16], point: [0.5, 0.06, 0.72, 0.8, 0.86] };

/** First-person hand. Local frame: wrist at the origin, fingers along -Z, back of the hand up (+Y). */
export class Hand {
  root = new THREE.Group();
  private joints: { b: THREE.Object3D; q: THREE.Quaternion; f: number; k: number }[] = [];
  private curl: Curl = [...POSE.open!] as Curl; private want: Curl = [...POSE.open!] as Curl;
  pos = new THREE.Vector3(0, 0.6, 0.6); rot = new THREE.Euler(); private q = new THREE.Quaternion(); private wq = new THREE.Quaternion();
  private arm = new THREE.Group(); private elbow = new THREE.Vector3();
  tip = new THREE.Object3D(); shown = false; speed = 14; private skin!: THREE.MeshStandardMaterial; private cloth!: THREE.MeshStandardMaterial;
  /** Sleeve and skin to match the owner the player made. */
  dress(color: string, pattern: Pattern, skin: string) { this.skin.color.set(skin); this.cloth.map?.dispose(); this.cloth.map = tex(256, 256, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); weave(c, w, h, pattern, 16); grime(c, w, h, 0.2); }, { rx: 1, ry: 2 }); this.cloth.needsUpdate = true; }

  constructor(model: THREE.Group, E: Engine, readonly right: boolean) {
    const m = model, by: Record<string, THREE.Object3D> = {}; m.traverse(o => { by[o.name] = o; }); m.updateMatrixWorld(true);
    const wrist = by['wrist']!;
    for (const [, c] of CHAIN) { wrist.attach(by[c[0]!]!); for (let i = 1; i < c.length; i++) by[c[i - 1]!]!.attach(by[c[i]!]!); }
    CHAIN.forEach(([n, c], f) => c.forEach((b, i) => { if (b.endsWith('tip') || (n !== 'thumb' && i === 0)) return; const o = by[b]!; this.joints.push({ b: o, q: o.quaternion.clone(), f, k: n === 'thumb' ? [0.35, 0.55, 0.9][i]! : [0, 1.15, 1.45, 0.95][i]! }); }));
    const holder = new THREE.Group(); holder.applyMatrix4(wrist.matrixWorld.clone().invert()); holder.add(m); this.root.add(holder);
    by['index-finger-phalanx-distal']!.add(this.tip); this.tip.position.set(0, -0.006, -0.016);
    const skin = (this.skin = E.mat({ color: '#935f41', roughness: 0.56, env: 0.9 }));
    m.traverse(o => { const s = o as THREE.SkinnedMesh; if (s.isMesh) { s.material = skin; s.castShadow = true; s.receiveShadow = true; s.frustumCulled = false; } });
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.0285, 0.036, 0.15, 20, 1), skin); arm.rotation.x = Math.PI / 2; arm.scale.x = 1.12; arm.position.set(0, -0.002, 0.072); arm.castShadow = true;
    const cloth = (this.cloth = E.mat({ map: tex(256, 256, (c, w, h) => { c.fillStyle = '#efe9da'; c.fillRect(0, 0, w, h); for (let i = 0; i < w; i += 16) { c.fillStyle = 'rgba(70,110,170,.5)'; c.fillRect(i, 0, 2, h); } grime(c, w, h, 0.2); }, { rx: 1, ry: 2 }), roughness: 0.92 }));
    const sl = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.066, 0.66, 26, 14, true), cloth), p = sl.geometry.attributes.position!; for (let i = 0; i < p.count; i++) { const k = 1 + 0.045 * Math.sin(p.getY(i) * 70 + Math.atan2(p.getZ(i), p.getX(i)) * 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } sl.geometry.computeVertexNormals(); cloth.side = THREE.DoubleSide; sl.rotation.x = Math.PI / 2; sl.position.set(0, -0.002, 0.42); sl.castShadow = true;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0287, 18, 14), skin); ball.scale.set(1.1, 0.95, 1); ball.castShadow = true; this.arm.add(arm, sl, ball); this.root.add(this.arm); this.root.visible = false;
    if (!right) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.006, 8, 30), E.mat({ color: '#b01722', roughness: 0.8 })); w.position.z = 0.05; w.scale.y = 0.9; this.arm.add(w); } // rakshasutra on the wrist
  }
  pose(c: Curl | string) { this.want = [...(typeof c === 'string' ? POSE[c]! : c)] as Curl; }
  /** Target wrist position and orientation (yaw turns the hand, pitch tips the fingers, roll turns the palm). */
  to(x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) { this.pos.set(x, y, z); this.rot.set(pitch, yaw, roll, 'YXZ'); this.wq.setFromEuler(this.rot); if (!this.shown) { this.root.position.set(x + (this.right ? 0.25 : -0.25), y + 0.04, z + 0.42); this.q.copy(this.wq); this.shown = true; } this.root.visible = true; this.gone = false; }
  /** Same as to(), but places the index fingertip at the point. */
  tipTo(x: number, y: number, z: number, pitch = 0, yaw = 0, roll = 0) { const o = this.tipOff.clone().applyEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); this.to(x - o.x, y - o.y, z - o.z, pitch, yaw, roll); }
  tipWorld(out: THREE.Vector3) { return this.tip.getWorldPosition(out); }
  private tipOff = new THREE.Vector3(-0.01, -0.05, -0.15);
  /** Set when the hand reaches far from the slab, so that the arm still comes from the player. */
  farElbow: THREE.Vector3 | null = null;
  private gone = false;
  away() { if (!this.shown) return; this.pos.set(this.root.position.x + (this.right ? 0.22 : -0.22), this.root.position.y, this.root.position.z + 0.5); this.gone = true; }
  snap() { this.root.position.copy(this.pos); this.q.copy(this.wq); this.root.quaternion.copy(this.q); this.curl = [...this.want] as Curl; }
  update(dt: number) {
    if (!this.shown) return; const k = 1 - Math.exp(-dt * this.speed);
    this.root.position.lerp(this.pos, k); this.q.slerp(this.wq, k); this.root.quaternion.copy(this.q);
    for (let i = 0; i < 5; i++) this.curl[i]! += (this.want[i]! - this.curl[i]!) * k;
    for (const j of this.joints) j.b.quaternion.copy(j.q).multiply(tq.setFromAxisAngle(X, -this.curl[j.f]! * j.k));
    // the forearm always comes from the player's side of the counter
    if (this.farElbow) this.elbow.copy(this.farElbow); else this.elbow.set(this.right ? 0.3 : -0.3, 0.03, 0.62);
    const e = this.elbow.sub(this.root.position).applyQuaternion(tq.copy(this.q).invert()).normalize(), a = Math.acos(THREE.MathUtils.clamp(e.z, -1, 1)); if (a > 1.25) e.lerp(Z, 1 - 1.25 / a).normalize(); this.arm.quaternion.setFromUnitVectors(Z, e);
    this.root.updateMatrixWorld(true); this.root.worldToLocal(this.tip.getWorldPosition(this.tipOff));
    if (this.gone && this.root.position.distanceTo(this.pos) < 0.05) { this.root.visible = false; this.shown = false; this.gone = false; }
  }
}
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1), tq = new THREE.Quaternion();
export async function loadHands(E: Engine, base: string) { const [l, r] = await Promise.all([loadModel(base + 'models/hand_left.json'), loadModel(base + 'models/hand_right.json')]); return { left: new Hand(l, E, false), right: new Hand(r, E, true) }; }
