import * as THREE from 'three';
import { Sky } from '../world/sky';
import { setAniso } from '../world/textures';
import { Post } from './post';

export type Quality = 'high' | 'low';
type StdOpts = THREE.MeshStandardMaterialParameters & { env?: number; out?: boolean };

/** Renderer, camera, lighting and the light probe that gives metal and glass real reflections of the shop. */
export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera = new THREE.PerspectiveCamera(58, 1, 0.03, 260);
  sky = new Sky();
  sun = new THREE.DirectionalLight('#fff', 3);
  tube = new THREE.PointLight('#eaf3ff', 6, 7, 1.6);
  bulb = new THREE.PointLight('#ffc27a', 2.5, 5, 1.8);
  lamp = new THREE.PointLight('#ffbf73', 0, 22, 1.3);
  hemi = new THREE.HemisphereLight('#cfe0ff', '#b08c62', 0.35);
  quality: Quality;
  width = 1; height = 1;
  private mats: { m: THREE.MeshStandardMaterial; out: boolean }[] = [];
  private pmrem: THREE.PMREMGenerator;
  private envIn?: THREE.WebGLRenderTarget; private envOut?: THREE.WebGLRenderTarget;
  private cubeRT = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType });
  private cube = new THREE.CubeCamera(0.05, 200, this.cubeRT);
  probeHide: THREE.Object3D[] = [];
  glow: { m: THREE.MeshStandardMaterial; day: number; night: number; car?: boolean; /** what it is now */ v?: number }[] = [];
  /** strength of the shop's own ceiling light: a bare bulb is weaker than a tube */
  tubeK = 1;
  /** the shopkeeper's phone torch, for power cuts at night */
  torch = new THREE.SpotLight('#eaf2ff', 0, 5, 0.62, 0.55, 1.4);
  post: Post | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const touch = matchMedia('(pointer: coarse)').matches;
    this.quality = touch || (navigator.hardwareConcurrency ?? 4) <= 4 && innerWidth < 900 ? 'low' : 'high';
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    const r = this.renderer;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    setAniso(Math.min(this.quality === 'high' ? 8 : 4, r.capabilities.getMaxAnisotropy()));
    this.pmrem = new THREE.PMREMGenerator(r);
    const s = this.sun, sz = this.quality === 'high' ? 2048 : 1024;
    s.castShadow = true; s.shadow.mapSize.set(sz, sz); s.shadow.bias = -0.0006; s.shadow.normalBias = 0.03;
    Object.assign(s.shadow.camera, { left: -11, right: 11, top: 9, bottom: -8, near: 1, far: 50 });
    s.target.position.set(0, 0.6, -4.5);
    this.tube.position.set(0, 2.38, -0.55); this.bulb.position.set(-1.2, 2.0, 0.2);
    this.cube.position.set(0, 1.35, -0.35);
    this.lamp.position.set(2.6, 5.2, -8.6); this.torch.position.set(-0.5, 1.95, 0.35); this.torch.target.position.set(0.1, 1.05, -1.0); this.scene.add(this.lamp, this.torch, this.torch.target, this.sky.mesh, s, s.target, this.tube, this.bulb, this.hemi);
    this.scene.fog = new THREE.Fog('#cfd8dc', 26, 120);
    if (this.quality === 'high') this.post = new Post(r);
    this.resize();
  }

  /** Standard material whose reflections come from the shop probe (default) or the open sky (out: true). */
  mat(o: StdOpts) {
    const { env = 1, out = false, ...p } = o;
    const m = new THREE.MeshStandardMaterial(p); m.envMapIntensity = env; this.mats.push({ m, out });
    m.envMap = (out ? this.envOut : this.envIn)?.texture ?? null; return m;
  }
  glass(o: THREE.MeshPhysicalMaterialParameters & { env?: number } = {}) {
    const { env = 1.4, ...p } = o;
    const m = new THREE.MeshPhysicalMaterial({ color: '#f4fbff', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, specularIntensity: 1, ...p });
    m.envMapIntensity = env; this.mats.push({ m, out: false }); m.envMap = this.envIn?.texture ?? null; return m;
  }
  adopt(root: THREE.Object3D, out = false, env = 1) {
    root.traverse(o => { const x = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (x?.isMeshStandardMaterial && !this.mats.some(q => q.m === x)) { x.envMapIntensity = env; x.envMap = (out ? this.envOut : this.envIn)?.texture ?? null; this.mats.push({ m: x, out }); } });
  }

  /** Frees everything a removed part of the world was using. */
  forget(root: THREE.Object3D) {
    const ms = new Set<THREE.Material>(); root.traverse(o => { const x = o as THREE.Mesh; x.geometry?.dispose(); for (const m of ([] as THREE.Material[]).concat(x.material ?? [])) ms.add(m); if ((x as THREE.InstancedMesh).isInstancedMesh) (x as THREE.InstancedMesh).dispose(); });
    this.mats = this.mats.filter(q => !ms.has(q.m)); this.glow = this.glow.filter(q => !ms.has(q.m)); for (const m of ms) { for (const v of Object.values(m)) if (v && (v as THREE.Texture).isTexture && v !== this.envIn?.texture && v !== this.envOut?.texture) (v as THREE.Texture).dispose(); m.dispose(); }
  }

  /** hour: 7 to 22. Moves the sun, sky and shop lights, then re-captures reflections. */
  setTime(hour: number) { this.key = this.sky.setTime(hour); this.lights(); this.capture(); }
  /** 1 = electricity on, 0 = power cut in the whole village. */
  setPower(p: number) { this.power = p; this.lights(); }
  private key?: ReturnType<Sky['setTime']>; private power = 1;
  private lights() {
    const k = this.key; if (!k) return; const P = this.power, L = THREE.MathUtils.lerp;
    this.sun.position.copy(k.sunDir).multiplyScalar(22).add(this.sun.target.position);
    this.sun.color.copy(k.sunColor); this.sun.intensity = k.sunInt;
    this.hemi.color.copy(k.top); this.hemi.groundColor.set('#a5835c'); this.hemi.intensity = k.hemi * (P ? 1 : 0.7);
    this.tube.intensity = L(2.4, 6.6, k.night) * P * this.tubeK; this.bulb.intensity = P ? L(0.8, 4.2, k.night) : 0.9;
    this.lamp.intensity = 34 * Math.max(0, k.night - 0.4) * P; this.torch.intensity = P ? 0 : 5 * k.night;
    for (const g of this.glow) g.m.emissiveIntensity = g.v = L(g.day, g.night, k.night) * (g.car ? 1 : P);
    (this.scene.fog as THREE.Fog).color.copy(k.horizon).multiplyScalar(0.92);
  }

  capture() {
    const r = this.renderer, sh = r.shadowMap.autoUpdate;
    const oldOut = this.envOut, oldIn = this.envIn;
    this.envOut = this.pmrem.fromScene(this.sky.probeScene(), 0, 0.1, 300);
    for (const q of this.mats) q.m.envMap = (q.out || !oldIn ? this.envOut : oldIn).texture;
    const vis = this.probeHide.map(o => o.visible); this.probeHide.forEach(o => { o.visible = false; });
    const tm = r.toneMapping; r.toneMapping = THREE.NoToneMapping;
    this.cube.update(r, this.scene);
    r.toneMapping = tm; this.probeHide.forEach((o, i) => { o.visible = vis[i]!; });
    this.envIn = this.pmrem.fromCubemap(this.cubeRT.texture);
    for (const q of this.mats) q.m.envMap = (q.out ? this.envOut : this.envIn).texture;
    oldOut?.dispose(); oldIn?.dispose(); r.shadowMap.autoUpdate = sh;
  }

  /** A fixed picture size, while a film is being made. */
  fixed: { w: number; h: number } | null = null;
  /** One picture of any size, taken from any place. The screen is put back afterwards. */
  shoot(w: number, h: number, aim: (c: THREE.PerspectiveCamera) => void) {
    const r = this.renderer, c = this.camera, pr = r.getPixelRatio(), k = this.quality === 'high' ? 1 : 0.8, keep = { p: c.position.clone(), q: c.quaternion.clone(), f: c.fov, a: c.aspect }; r.setPixelRatio(1); r.setSize(Math.round(w * k), Math.round(h * k), false); c.aspect = w / h; aim(c); c.updateProjectionMatrix(); c.updateMatrixWorld(); this.scene.updateMatrixWorld(); this.render();
    const o = document.createElement('canvas'); o.width = w; o.height = h; o.getContext('2d')!.drawImage(r.domElement, 0, 0, w, h); c.position.copy(keep.p); c.quaternion.copy(keep.q); c.fov = keep.f; c.aspect = keep.a; c.updateProjectionMatrix(); c.updateMatrixWorld(); r.setPixelRatio(pr); r.setSize(this.width, this.height, false); return o;
  }
  resize() {
    const c = this.renderer.domElement, w = this.fixed?.w ?? (c.clientWidth || innerWidth), h = this.fixed?.h ?? (c.clientHeight || innerHeight);
    if (w === this.width && h === this.height) return false;
    this.width = w; this.height = h;
    this.renderer.setPixelRatio(this.fixed ? 1 : Math.min(devicePixelRatio, this.quality === 'high' ? 2 : 1.6));
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); return true;
  }
  /** Drops resolution when the device cannot keep up. */
  slower() { if (this.post) { this.post.dispose(); this.post = null; return; } const r = this.renderer, p = r.getPixelRatio(); if (p > 0.8) { r.setPixelRatio(Math.max(0.75, p * 0.8)); r.setSize(this.width, this.height, false); } }
  render() { if (this.post) this.post.render(this.scene, this.camera); else this.renderer.render(this.scene, this.camera); }
}
