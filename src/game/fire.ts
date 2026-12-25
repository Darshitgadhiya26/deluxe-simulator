import * as THREE from 'three';
import { tex } from '../world/textures';

/** Flames for the fire paan: soft sprites that rise, shrink and turn to smoke, plus a few sparks. */
export class Flame {
  group = new THREE.Group(); k = 0; private want = 0; private s: { o: THREE.Sprite; t: number; v: number; x: number; z: number; r: number }[] = []; private sm: { o: THREE.Sprite; t: number }[] = []; private n = 0;
  constructor() {
    const f = tex(64, 96, (c, w, h) => { c.clearRect(0, 0, w, h); const g = c.createRadialGradient(w / 2, h * 0.66, 2, w / 2, h * 0.6, h * 0.42); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,220,130,.8)'); g.addColorStop(0.75, 'rgba(255,120,30,.25)'); g.addColorStop(1, 'rgba(255,60,0,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(w / 2, 2); c.bezierCurveTo(w * 0.72, h * 0.36, w, h * 0.52, w * 0.86, h * 0.8); c.bezierCurveTo(w * 0.72, h, w * 0.28, h, w * 0.14, h * 0.8); c.bezierCurveTo(0, h * 0.52, w * 0.28, h * 0.36, w / 2, 2); c.fill(); });
    const d = tex(32, 32, c => { c.clearRect(0, 0, 32, 32); const g = c.createRadialGradient(16, 16, 1, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 32); });
    for (let i = 0; i < 26; i++) { const blue = i % 5 === 0, o = new THREE.Sprite(new THREE.SpriteMaterial({ map: f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: blue ? new THREE.Color(0.5, 0.9, 3) : new THREE.Color(3.2, 1.7, 0.7) })); o.renderOrder = 9; this.group.add(o); this.s.push({ o, t: Math.random(), v: 0.9 + Math.random() * 0.9, x: (Math.random() - 0.5) * 0.05, z: (Math.random() - 0.5) * 0.06, r: 0.6 + Math.random() * 0.7 }); }
    for (let i = 0; i < 6; i++) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: d, transparent: true, depthWrite: false, color: '#c9ccd2', opacity: 0 })); o.renderOrder = 8; this.group.add(o); this.sm.push({ o, t: i / 6 }); }
    this.group.visible = false;
  }
  on() { this.want = 1; this.group.visible = true; } off() { this.want = 0; }
  update(dt: number) {
    if (!this.group.visible) return; this.n += dt; this.k += (this.want - this.k) * Math.min(1, dt * (this.want ? 6 : 9)); if (!this.want && this.k < 0.01) { this.k = 0; this.group.visible = false; return; }
    for (const p of this.s) { p.t += dt * p.v * 1.7; if (p.t > 1) { p.t -= 1; p.x = (Math.random() - 0.5) * 0.05; p.z = (Math.random() - 0.5) * 0.06; } const u = p.t, sz = 0.045 * p.r * (1 - u * 0.75) * Math.min(1, u * 6) * this.k; p.o.position.set(p.x * (1 - u * 0.7) + Math.sin(this.n * 9 + p.r * 20) * 0.006 * u, 0.012 + u * 0.12 * this.k, p.z * (1 - u * 0.7)); p.o.scale.set(sz, sz * 1.7, 1); p.o.material.opacity = (1 - u) * 0.85; p.o.material.rotation = Math.sin(this.n * 6 + p.r * 9) * 0.18; }
    for (const p of this.sm) { p.t = (p.t + dt * 0.5) % 1; const z = 0.03 + p.t * 0.1; p.o.position.set(Math.sin(p.t * 6 + this.n) * 0.012, 0.12 + p.t * 0.22, 0); p.o.scale.set(z, z, 1); p.o.material.opacity = 0.16 * (1 - p.t) * this.k; }
  }
}
