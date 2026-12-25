import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { Owner, Pattern } from '../core/settings';
import type { Clips } from './clips';
import { Person, loadModel } from './person';
import { wearGlasses, wearPagdi, wearTopi } from './wear';

/** Stripes or checks drawn over a plain cloth colour. */
export function weave(c: CanvasRenderingContext2D, w: number, h: number, p: Pattern, step: number) { if (p === 'plain') return; c.fillStyle = 'rgba(30,60,120,.42)'; for (let x = 0; x < w; x += step) c.fillRect(x, 0, Math.max(1, step / 8), h); if (p === 'check') { c.fillStyle = 'rgba(140,30,30,.36)'; for (let y = 0; y < h; y += step) c.fillRect(0, y, w, Math.max(1, step / 8)); } }
export const SKIN: Record<number, string> = { 1: '#9a6646', 2: '#8a5839', 3: '#935f41', 4: '#a26c4c', 5: '#a87a4c' };

const pic = (b64: string) => new Promise<HTMLImageElement>((ok, no) => { const bin = atob(b64.split(',')[1]!), b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); const u = URL.createObjectURL(new Blob([b], { type: 'image/jpeg' })), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); ok(im); }; im.onerror = no; im.src = u; });
const masks = new Map<string, Promise<HTMLCanvasElement>>();
/** The shirt area of a look, as a see-through stencil. */
const mask = (url: string) => { let m = masks.get(url); if (!m) { m = fetch(url).then(r => r.json()).then(async (j: { mask: string }) => { const im = await pic(j.mask), c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d', { willReadFrequently: true })!; x.drawImage(im, 0, 0, 512, 512); const d = x.getImageData(0, 0, 512, 512); for (let i = 0; i < d.data.length; i += 4) { d.data[i + 3] = d.data[i]!; d.data[i] = d.data[i + 1] = d.data[i + 2] = 255; } x.putImageData(d, 0, 0); return c; }); masks.set(url, m); } return m; };

/** Builds the shop owner: one of five faces, any shirt colour and pattern, headwear and glasses. */
export async function makeOwner(E: Engine, base: string, clips: Clips, o: Owner): Promise<Person> {
  const url = `${base}models/owner${o.look}.json`, [model, m] = await Promise.all([loadModel(url), mask(url)]); E.adopt(model, false, 0.95); const p = new Person(model, clips);
  p.root.traverse(q => { const s = q as THREE.SkinnedMesh, src = s.material as THREE.MeshStandardMaterial | undefined; if (!s.isMesh || src?.name !== 'body' || !src.map) return; const im = src.map.image as HTMLImageElement, N = 1024, dye = document.createElement('canvas'), all = document.createElement('canvas'); dye.width = dye.height = all.width = all.height = N; const d = dye.getContext('2d')!, a = all.getContext('2d')!; d.drawImage(im, 0, 0, N, N); d.globalCompositeOperation = 'multiply'; d.fillStyle = o.color; d.fillRect(0, 0, N, N); weave(d, N, N, o.pattern, 22); d.globalCompositeOperation = 'destination-in'; d.drawImage(m, 0, 0, N, N); a.drawImage(im, 0, 0, N, N); a.drawImage(dye, 0, 0);
    const t = new THREE.CanvasTexture(all); t.colorSpace = THREE.SRGBColorSpace; t.flipY = src.map.flipY; t.channel = src.map.channel; t.anisotropy = 4; const k = src.clone(); k.map = t; k.envMapIntensity = src.envMapIntensity; s.material = k; E.adopt(s, false, 0.95); p.own.push(k, t); });
  if (o.hat === 'pagdi') wearPagdi(p, E, '#d9731a', '#fff3c4'); if (o.hat === 'topi') wearTopi(p, E); if (o.glasses) wearGlasses(p, E); return p;
}
