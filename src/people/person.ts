import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { type Clips, clipSpeed } from './clips';
import { reach } from './ik';

// Plain <img> decoding: strict page security rules can block the default image path.
const loader = new GLTFLoader().register(p => { (p as unknown as { textureLoader: THREE.TextureLoader }).textureLoader = new THREE.TextureLoader(); return { name: 'plain-images' }; });
async function unpack(url: string) {
  const { glb } = (await (await fetch(url)).json()) as { glb: string }, bin = atob(glb), b = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return (await loader.parseAsync(b.buffer, '')).scene as unknown as THREE.Group;
}
const cache = new Map<string, Promise<THREE.Group>>();
export const loadModel = (url: string) => {
  let p = cache.get(url);
  if (!p) { p = unpack(url); cache.set(url, p); }
  return p;
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const tmpV = V(), tmpV2 = V(), tmpQ = new THREE.Quaternion(), tmpQ2 = new THREE.Quaternion(), UP = V(0, 1, 0);

interface Aim { bone: THREE.Object3D; fwd: THREE.Vector3; max: number; w: number }

/** One animated character: walks a path, plays clips, looks at a point, talks and reaches with the right hand. */
export class Person {
  root = new THREE.Group();
  mixer: THREE.AnimationMixer;
  bones: Record<string, THREE.Object3D> = {};
  lookAt: THREE.Vector3 | null = null;
  lookWeight = 0;
  talkUntil = 0;
  mood = 0;
  /** textures and materials made just for this person */
  own: { dispose(): void }[] = [];
  /** 0 closed, 1 wide open */
  mouth = 0;
  private current?: THREE.AnimationAction;
  private currentName = '';
  private path: THREE.Vector3[] = [];
  private faceYaw: number | null = null;
  private onArrive?: () => void;
  private aims: Aim[] = [];
  private jaw?: { b: THREE.Object3D; q: THREE.Quaternion };
  private lids: { b: THREE.Object3D; p: THREE.Vector3; dir: THREE.Vector3; top: boolean }[] = [];
  private corners: { b: THREE.Object3D; p: THREE.Vector3; up: THREE.Vector3 }[] = [];
  private brows: { b: THREE.Object3D; p: THREE.Vector3; up: THREE.Vector3 }[] = [];
  private blinkAt = 1; private time = 0;
  reachTarget: THREE.Vector3 | null = null;
  reachW = 0;
  walkClip = 'walk'; walkRate = 1;
  height = 1.75;

  constructor(model: THREE.Group, private clips: Clips) {
    const m = cloneSkinned(model) as THREE.Group;
    m.traverse(o => {
      if ((o as THREE.Bone).isBone || o.name.startsWith('Bip01')) this.bones[o.name] = o;
      const sm = o as THREE.SkinnedMesh;
      if (sm.isMesh) { sm.castShadow = true; sm.receiveShadow = true; sm.frustumCulled = false; }
    });
    this.root.add(m);
    this.mixer = new THREE.AnimationMixer(m);
    m.updateMatrixWorld(true);
    const local = (b: THREE.Object3D, dir: THREE.Vector3) => dir.clone().applyQuaternion(b.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
    const B = (n: string) => this.bones['Bip01_' + n];
    const aim = (n: string, max: number, w: number) => { const b = B(n); if (b) this.aims.push({ bone: b, fwd: local(b, V(0, 0, 1)), max, w }); };
    aim('Neck', 0.35, 0.35); aim('Head', 0.55, 0.8); aim('REye', 0.45, 1); aim('LEye', 0.45, 1);
    const jaw = B('MJaw'); if (jaw) this.jaw = { b: jaw, q: jaw.quaternion.clone() };
    const parentDir = (b: THREE.Object3D, dir: THREE.Vector3) => dir.clone().applyQuaternion(b.parent!.getWorldQuaternion(new THREE.Quaternion()).invert());
    for (const s of ['R', 'L']) {
      const top = B(s + 'EyeBlinkTop'), bot = B(s + 'EyeBlinkBottom'), cor = B(s + 'MouthCorner'), br = B(s + 'InnerEyebrow');
      if (top) this.lids.push({ b: top, p: top.position.clone(), dir: parentDir(top, V(0, -1, 0)), top: true });
      if (bot) this.lids.push({ b: bot, p: bot.position.clone(), dir: parentDir(bot, V(0, 1, 0)), top: false });
      if (cor) this.corners.push({ b: cor, p: cor.position.clone(), up: parentDir(cor, V(s === 'R' ? -0.35 : 0.35, 1, -0.2)) });
      if (br) this.brows.push({ b: br, p: br.position.clone(), up: parentDir(br, V(0, 1, 0)) });
    }
    const head = B('Head'); if (head) this.height = head.getWorldPosition(V()).y + 0.2;
    this.blinkAt = 1 + Math.random() * 3;
  }

  get clip() { return this.currentName; }

  play(name: string, fade = 0.3, once = false) {
    if (name === this.currentName && !once) return;
    const clip = this.clips[name]; if (!clip) return;
    const next = this.mixer.clipAction(clip);
    next.reset(); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = once;
    next.setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    // a fade of zero seconds would leave the weight at 0, and the person in the bare model pose
    if (fade > 0) next.fadeIn(fade); if (this.current && this.current !== next) { if (fade > 0) this.current.fadeOut(fade); else this.current.stop(); }
    this.current = next; this.currentName = name;
  }

  walkTo(points: THREE.Vector3[], faceYaw: number | null, done?: () => void) {
    this.path = points.map(p => p.clone()); this.faceYaw = faceYaw; this.onArrive = done; this.play(this.walkClip, 0.25);
  }
  get walking() { return this.path.length > 0; }
  /** Held in place for a picture; the walk goes on afterwards. */
  still = false;
  get clock() { return this.time; }
  /** Forgets where he was going. */
  stop() { this.path = []; this.onArrive = undefined; this.faceYaw = null; }

  headPos(out: THREE.Vector3) { return (this.bones['Bip01_Head'] ?? this.root).getWorldPosition(out); }
  handPos(out: THREE.Vector3) { return (this.bones['Bip01_R_Finger2'] ?? this.root).getWorldPosition(out); }

  update(dt: number) {
    this.time += dt;
    if (this.path.length && !this.still) {
      const p = this.root.position, to = this.path[0]!, dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz);
      const speed = Math.max(0.6, clipSpeed[this.walkClip] ?? 1.3) * this.walkRate, step = speed * dt;
      const yaw = Math.atan2(dx, dz); this.turn(yaw, dt * 7);
      this.current?.setEffectiveTimeScale(this.walkRate);
      if (d <= step) { p.set(to.x, p.y, to.z); this.path.shift(); if (!this.path.length) { const f = this.onArrive; this.onArrive = undefined; this.play('idle', 0.35); f?.(); } }
      else { p.x += (dx / d) * step; p.z += (dz / d) * step; p.y += (to.y - p.y) * Math.min(1, dt * 3); }
    } else if (this.faceYaw !== null && !this.still) this.turn(this.faceYaw, dt * 5);
    this.mixer.update(dt);
    this.face(dt);
    this.gaze(dt);
    if (this.reachTarget) {
      const B = this.bones;
      reach(B['Bip01_R_UpperArm']!, B['Bip01_R_Forearm']!, B['Bip01_R_Hand']!, this.reachTarget, tmpV2.set(0, -1, 0), this.reachW);
    }
  }

  private turn(yaw: number, k: number) {
    let d = yaw - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
    this.root.rotation.y += d * Math.min(1, k);
  }

  private face(_dt: number) {
    const t = this.time;
    if (this.jaw) {
      const talking = t < this.talkUntil ? 1 : 0;
      const open = talking * Math.max(0, 0.07 + 0.065 * Math.sin(t * 21) + 0.06 * Math.sin(t * 13.3 + 1)) + this.mouth * 0.42;
      this.jaw.b.quaternion.copy(this.jaw.q).multiply(tmpQ.setFromAxisAngle(JAW_AXIS, open * JAW_SIGN));
    }
    if (t > this.blinkAt + 0.16) this.blinkAt = t + 1.5 + Math.random() * 4;
    const bl = t > this.blinkAt ? Math.sin(((t - this.blinkAt) / 0.16) * Math.PI) : 0;
    const squint = Math.max(0, this.mood) * 0.12;
    for (const l of this.lids) l.b.position.copy(l.p).addScaledVector(l.dir, Math.max(bl, squint) * (l.top ? 0.0105 : 0.002));
    for (const c of this.corners) c.b.position.copy(c.p).addScaledVector(c.up, this.mood * 0.0055);
    for (const b of this.brows) b.b.position.copy(b.p).addScaledVector(b.up, this.mood < 0 ? 0.0015 + this.mood * 0.007 : 0.0015 + this.mood * 0.003);
  }

  private gaze(dt: number) {
    const want = this.lookAt && !this.path.length ? 1 : 0;
    this.lookWeight += (want - this.lookWeight) * Math.min(1, dt * 4);
    if (!this.lookAt || this.lookWeight < 0.01) return;
    for (const a of this.aims) {
      a.bone.updateWorldMatrix(true, false);
      a.bone.getWorldQuaternion(tmpQ);
      const f = tmpV.copy(a.fwd).applyQuaternion(tmpQ), to = this.lookAt.clone().sub(a.bone.getWorldPosition(tmpV2)).normalize();
      const angle = f.angleTo(to); if (angle < 1e-3) continue;
      const axis = f.cross(to).normalize(), amt = Math.min(angle * a.w, a.max) * this.lookWeight;
      tmpQ2.setFromAxisAngle(axis.applyQuaternion(tmpQ.invert()), amt);
      a.bone.quaternion.multiply(tmpQ2);
    }
  }

  /** Attaches a mesh, placed in model space of the rest pose, to a bone. */
  wear(obj: THREE.Object3D, bone: string) {
    const b = this.bones['Bip01_' + bone]; if (!b) return;
    this.root.updateMatrixWorld(true); this.root.add(obj); obj.updateMatrixWorld(true); b.attach(obj);
  }
}
export const JAW_AXIS = V(0, 0, 1); export const JAW_SIGN = 1;
export { UP };
