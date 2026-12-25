import * as THREE from 'three';

interface RawClip { dur: number; n: number; tr: [string, number, number, number][] }

export interface Clips { [name: string]: THREE.AnimationClip }
/** Ground speed in m/s of each walking clip, so feet do not slide. */
export const clipSpeed: Record<string, number> = {};

const boneName = (s: string) => ('Bip01 ' + s).trim().replace(/\s/g, '_');

/** Unpacks anims.json (int16 tracks shared by every character) into three.js clips. */
export async function loadClips(url: string): Promise<Clips> {
  const json = (await (await fetch(url)).json()) as { clips: Record<string, RawClip>; data: string };
  const bin = atob(json.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const all = new Int16Array(bytes.buffer);
  const out: Clips = {};
  for (const [name, c] of Object.entries(json.clips)) {
    const tracks: THREE.KeyframeTrack[] = [];
    for (const [bone, size, n, off] of c.tr) {
      const times = new Float32Array(n);
      for (let i = 0; i < n; i++) times[i] = n > 1 ? (c.dur * i) / (n - 1) : 0;
      const v = new Float32Array(n * size);
      const k = size === 4 ? 1 / 32767 : 1 / 8000;
      for (let i = 0; i < v.length; i++) v[i] = all[off + i]! * k;
      if (size === 3 && n > 1) {
        // take out forward travel: the game moves the character, the clip only bobs
        const dx = v[(n - 1) * 3]! - v[0]!, dz = v[(n - 1) * 3 + 2]! - v[2]!;
        clipSpeed[name] = Math.hypot(dx, dz) / c.dur;
        const x0 = v[0]!, z0 = v[2]!, walk = name.startsWith('walk');
        for (let i = 0; i < n; i++) {
          const u = i / (n - 1);
          v[i * 3]! -= x0 + (walk ? dx * u : 0);
          v[i * 3 + 2]! -= z0 + (walk ? dz * u : 0);
        }
      } else if (size === 3) { v[0] = 0; v[2] = 0; }
      tracks.push(size === 4
        ? new THREE.QuaternionKeyframeTrack(boneName(bone) + '.quaternion', times, v)
        : new THREE.VectorKeyframeTrack(boneName(bone) + '.position', times, v));
    }
    out[name] = new THREE.AnimationClip(name, c.dur, tracks);
  }
  return out;
}
