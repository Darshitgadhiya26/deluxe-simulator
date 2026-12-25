import * as THREE from 'three';

/** The hand-painted look of Gujarati shop boards. */
export const SG = '"Shrikhand", "Baloo", "Noto Sans Gujarati", serif';
export const GU = '"Baloo", "Noto Sans Gujarati", sans-serif';
let seed = 11;
export const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed & 0xffffff) / 0x1000000; };
export const rr = (a: number, b: number) => a + rnd() * (b - a);
type Ctx = CanvasRenderingContext2D;
export let maxAniso = 4;
export const setAniso = (n: number) => { maxAniso = n; };

export function canvas(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void) {
  const el = document.createElement('canvas'); el.width = w; el.height = h;
  const c = el.getContext('2d')!; draw(c, w, h); return el;
}
export function tex(w: number, h: number, draw: (c: Ctx, w: number, h: number) => void, o: { rx?: number; ry?: number; data?: boolean } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw));
  if (!o.data) t.colorSpace = THREE.SRGBColorSpace;
  if (o.rx || o.ry) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(o.rx ?? 1, o.ry ?? 1); }
  t.anisotropy = maxAniso; return t;
}
/** Tileable cloudy noise as a 0..1 lookup. */
function noise(n: number, oct = 5) {
  const out = new Float32Array(n * n); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const g = 4 << o; if (g > n) break;
    const v = new Float32Array(g * g).map(() => rnd());
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const fx = (x / n) * g, fy = (y / n) * g, x0 = fx | 0, y0 = fy | 0; let u = fx - x0, w = fy - y0; u = u * u * (3 - 2 * u); w = w * w * (3 - 2 * w);
      const x1 = (x0 + 1) % g, y1 = (y0 + 1) % g;
      out[y * n + x]! += amp * ((v[y0 * g + x0]! * (1 - u) + v[y0 * g + x1]! * u) * (1 - w) + (v[y1 * g + x0]! * (1 - u) + v[y1 * g + x1]! * u) * w);
    }
    tot += amp; amp *= 0.55;
  }
  return out.map(x => x / tot);
}
const N = new Map<number, Float32Array>();
const nz = (n: number) => { let a = N.get(n); if (!a) { a = noise(n, 7); N.set(n, a); } return a; };
/** Multiplies the canvas by noise to give dirt and wear. */
export function grime(c: Ctx, w: number, h: number, k: number, tint: [number, number, number] = [90, 70, 45], pow = 1) {
  const n = 256, a = nz(n), im = canvas(n, n, cc => { const d = cc.createImageData(n, n); for (let i = 0; i < n * n; i++) { const v = Math.pow(a[i]!, pow); d.data[i * 4] = tint[0]; d.data[i * 4 + 1] = tint[1]; d.data[i * 4 + 2] = tint[2]; d.data[i * 4 + 3] = Math.max(0, (v - 0.42) * 2.4) * 255 * k; } cc.putImageData(d, 0, 0); });
  c.imageSmoothingEnabled = true; c.drawImage(im, 0, 0, w, h);
}
export const speck = (c: Ctx, w: number, h: number, n: number, cols: string[], s0 = 0.5, s1 = 2) => { for (let i = 0; i < n; i++) { c.fillStyle = cols[(rnd() * cols.length) | 0]!; c.globalAlpha = rr(0.15, 0.7); const s = rr(s0, s1); c.fillRect(rnd() * w, rnd() * h, s, s); } c.globalAlpha = 1; };
export const rrect = (c: Ctx, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
export function text(c: Ctx, s: string, x: number, y: number, size: number, fill: string, o: { w?: number; align?: CanvasTextAlign; stroke?: string; sw?: number; shadow?: string; max?: number; sign?: boolean } = {}) {
  let z = size; c.textAlign = o.align ?? 'center'; c.textBaseline = 'middle';
  do { c.font = o.sign ? `400 ${z}px ${SG}` : `${o.w ?? 800} ${z}px ${GU}`; z *= 0.94; } while (o.max && c.measureText(s).width > o.max && z > 8);
  if (o.shadow) { c.shadowColor = o.shadow; c.shadowBlur = size * 0.25; }
  if (o.stroke) { c.lineJoin = 'round'; c.lineWidth = o.sw ?? size * 0.16; c.strokeStyle = o.stroke; c.strokeText(s, x, y); }
  c.fillStyle = fill; c.fillText(s, x, y); c.shadowBlur = 0; c.shadowColor = 'transparent';
}

export const T = {
  steel: () => tex(512, 512, (c, w, h) => { c.fillStyle = '#e4e5e4'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5200; i++) { c.globalAlpha = rr(0.02, 0.07); c.fillStyle = rnd() > 0.5 ? '#fff' : '#83888a'; c.fillRect(rr(-80, w), rnd() * h, rr(30, 260), 0.6); } c.globalAlpha = 1; grime(c, w, h, 0.1, [120, 104, 80]); }, { rx: 2, ry: 1 }),
  steelRough: () => tex(512, 512, (c, w, h) => { c.fillStyle = '#5a5a5a'; c.fillRect(0, 0, w, h); for (let i = 0; i < 500; i++) { c.globalAlpha = rr(0.08, 0.4); c.strokeStyle = rnd() > 0.35 ? '#a8a8a8' : '#2e2e2e'; c.lineWidth = rr(0.4, 1.4); const x = rnd() * w, y = rnd() * h, a = rnd() * 6.3, l = rr(10, 90); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l * 0.5, y + rr(-14, 14), x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } c.globalAlpha = 1; grime(c, w, h, 0.75, [190, 190, 190]); }, { rx: 2, ry: 1, data: true }),
  kadappa: () => tex(1024, 512, (c, w, h) => { c.fillStyle = '#34383a'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.5, [70, 76, 78]); grime(c, w, h, 0.3, [22, 24, 26], 1.6); speck(c, w, h, 9000, ['#565d60', '#23272a', '#6d7477'], 0.6, 1.7); c.strokeStyle = '#7b8486'; for (let i = 0; i < 260; i++) { c.globalAlpha = rr(0.04, 0.2); c.lineWidth = rr(0.4, 1.2); const x = rnd() * w, y = rnd() * h, a = rr(-0.5, 0.5), l = rr(10, 90); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); } /* dried chuno */ for (let i = 0; i < 420; i++) { c.globalAlpha = rr(0.03, 0.16); c.fillStyle = i % 5 ? '#e9e6dc' : '#7e3a22'; c.beginPath(); c.arc(w * (0.55 + (rnd() + rnd() - 1) * 0.36), h * (0.55 + (rnd() + rnd() - 1) * 0.42), rr(0.8, 5), 0, 6.3); c.fill(); } c.globalAlpha = 1; }),
  marble: () => tex(512, 512, (c, w, h) => { c.fillStyle = '#e6e3dc'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.35, [150, 146, 140]); c.strokeStyle = '#8d8a86'; for (let i = 0; i < 16; i++) { c.globalAlpha = rr(0.08, 0.35); c.lineWidth = rr(0.6, 3); let x = rnd() * w, y = rnd() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 9; k++) { x += rr(8, 60); y += rr(-34, 40); c.lineTo(x, y); } c.stroke(); } c.globalAlpha = 1;
    /* chuno, katho and supari stains of daily work */ for (let i = 0; i < 26; i++) { c.globalAlpha = rr(0.05, 0.2); c.fillStyle = rnd() > 0.5 ? '#7a3a22' : '#fff'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(4, 34), rr(3, 20), rnd() * 3, 0, 6.3); c.fill(); } c.globalAlpha = 1; speck(c, w, h, 500, ['#6b4024', '#8d5a34', '#3c2413'], 0.8, 2.4); }),
  wall: (top: string, low: string) => tex(1024, 1024, (c, w, h) => { c.fillStyle = top; c.fillRect(0, 0, w, h); c.fillStyle = low; c.fillRect(0, h * 0.58, w, h); c.fillStyle = '#5b2a1c'; c.fillRect(0, h * 0.575, w, 7); grime(c, w, h, 0.3); grime(c, w, h, 0.18, [40, 34, 28], 2); const g = c.createLinearGradient(0, h * 0.78, 0, h); g.addColorStop(0, 'rgba(70,45,25,0)'); g.addColorStop(1, 'rgba(70,45,25,.55)'); c.fillStyle = g; c.fillRect(0, h * 0.78, w, h);
    for (let i = 0; i < 22; i++) { const x = rnd() * w, y = rr(0, h * 0.7), l = rr(40, 240), q = c.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, 'rgba(60,45,30,.22)'); q.addColorStop(1, 'rgba(60,45,30,0)'); c.fillStyle = q; c.fillRect(x, y, rr(2, 9), l); } }),
  plaster: (col: string) => tex(512, 512, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); grime(c, w, h, 0.2); grime(c, w, h, 0.12, [255, 250, 235], 2); speck(c, w, h, 900, ['#3b2f22', '#fff'], 0.5, 1.6); }, { rx: 2, ry: 2 }),
  floor: () => tex(512, 512, (c, w, h) => { const n = 4, s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { c.fillStyle = (x + y) % 2 ? '#8d8276' : '#b5a996'; c.fillRect(x * s, y * s, s, s); } c.strokeStyle = '#5c5247'; c.lineWidth = 2; for (let i = 0; i <= n; i++) { c.strokeRect(i * s, 0, 0, h); c.strokeRect(0, i * s, w, 0); } grime(c, w, h, 0.5, [70, 52, 36]); speck(c, w, h, 700, ['#3a2a1c', '#d8cdb8']); }, { rx: 2, ry: 2 }),
  concrete: () => tex(512, 512, (c, w, h) => { c.fillStyle = '#a79d8f'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.5, [86, 72, 56]); speck(c, w, h, 3200, ['#6d6152', '#cfc6b6', '#4b4136'], 0.6, 2.2); c.strokeStyle = 'rgba(50,40,30,.45)'; for (let i = 0; i < 5; i++) { let x = rnd() * w, y = rnd() * h; c.lineWidth = rr(0.6, 1.8); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 12; k++) { x += rr(-10, 32); y += rr(-22, 24); c.lineTo(x, y); } c.stroke(); } /* paan stains */ for (let i = 0; i < 9; i++) { const x = rnd() * w, y = rnd() * h; c.fillStyle = 'rgba(120,28,16,.28)'; for (let k = 0; k < 22; k++) { c.beginPath(); c.arc(x + rr(-1, 1) * 16, y + rr(-1, 1) * 9, rr(0.8, 5), 0, 7); c.fill(); } } }, { rx: 6, ry: 1 }),
  dirt: () => tex(1024, 1024, (c, w, h) => { c.fillStyle = '#b1916a'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.65, [122, 92, 60]); grime(c, w, h, 0.3, [226, 200, 160], 1.6); speck(c, w, h, 9000, ['#7d5f3e', '#dcc299', '#65492e', '#a98d6a'], 0.8, 3.6); for (let i = 0; i < 160; i++) { c.fillStyle = ['#8a7a66', '#6f6252', '#a89984'][i % 3]!; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(2, 7), rr(1.5, 5), rnd() * 3, 0, 7); c.fill(); } }, { rx: 14, ry: 3 }),
  road: () => tex(1024, 1024, (c, w, h) => { c.fillStyle = '#4b4a49'; c.fillRect(0, 0, w, h); grime(c, w, h, 0.5, [108, 100, 90]); speck(c, w, h, 26000, ['#2b2b2c', '#7b7875', '#5d5b59', '#8f8a83'], 0.7, 2.4); for (const y of [0.24, 0.74]) { const g = c.createLinearGradient(0, h * (y - 0.1), 0, h * (y + 0.1)); g.addColorStop(0, 'rgba(25,24,23,0)'); g.addColorStop(0.5, 'rgba(25,24,23,.32)'); g.addColorStop(1, 'rgba(25,24,23,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); } c.strokeStyle = 'rgba(20,19,18,.7)'; for (let i = 0; i < 12; i++) { let x = rnd() * w, y = rnd() * h; c.lineWidth = rr(0.8, 2.6); c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 14; k++) { x += rr(-10, 40); y += rr(-26, 26); c.lineTo(x, y); } c.stroke(); } for (let i = 0; i < 5; i++) { c.fillStyle = 'rgba(38,37,36,.75)'; c.beginPath(); c.ellipse(rnd() * w, rnd() * h, rr(20, 80), rr(12, 40), 0, 0, 7); c.fill(); } }, { rx: 7, ry: 1 }),
  redCloth: () => tex(256, 256, (c, w, h) => { c.fillStyle = '#a3141b'; c.fillRect(0, 0, w, h); c.globalAlpha = 0.18; for (let i = 0; i < w; i += 2) { c.fillStyle = i % 4 ? '#5e070c' : '#e14a4a'; c.fillRect(i, 0, 1, h); c.fillRect(0, i, w, 1); } c.globalAlpha = 1; grime(c, w, h, 0.5, [50, 4, 8]); }, { rx: 3, ry: 2 }),
  leaf: () => tex(256, 256, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2f7a2b'); g.addColorStop(0.5, '#1f6424'); g.addColorStop(1, '#3f8a30'); c.fillStyle = g; c.fillRect(0, 0, w, h); grime(c, w, h, 0.3, [12, 52, 16]); c.strokeStyle = '#8fc873'; c.lineCap = 'round'; c.lineWidth = 3; c.beginPath(); c.moveTo(w / 2, h); c.lineTo(w / 2, 10); c.stroke(); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { c.lineWidth = 1.6; c.globalAlpha = 0.75; c.beginPath(); const y = h * (0.96 - i * 0.14); c.moveTo(w / 2, y); c.quadraticCurveTo(w / 2 + s * w * 0.32, y - h * 0.08, w / 2 + s * w * 0.42, y - h * 0.36); c.stroke(); } c.globalAlpha = 1; }),
  /** Loose material seen through a jar: supari, saunf, coriander seed, coconut, tutti frutti… */
  grain: (bg: string, cols: string[], len: number, wid: number, n = 1500) => tex(256, 256, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, a = rnd() * 3.14, l = len * rr(0.6, 1.3), q = wid * rr(0.7, 1.3); for (const ox of [-w, 0, w]) { if (x + ox < -20 || x + ox > w + 20) continue; c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(x + ox + 1.2, y + 1.6, l, q, a, 0, 7); c.fill(); c.fillStyle = cols[i % cols.length]!; c.beginPath(); c.ellipse(x + ox, y, l, q, a, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; c.beginPath(); c.ellipse(x + ox - q * 0.2, y - q * 0.35, l * 0.55, q * 0.35, a, 0, 7); c.fill(); } } }, { rx: 2, ry: 1 }),
  tin: () => tex(512, 64, (c, w, h) => { for (let i = 0; i < 32; i++) { const x = (i * w) / 32, g = c.createLinearGradient(x, 0, x + w / 32, 0); g.addColorStop(0, '#6f767a'); g.addColorStop(0.35, '#d9dee0'); g.addColorStop(0.7, '#9aa1a5'); g.addColorStop(1, '#5a6063'); c.fillStyle = g; c.fillRect(x, 0, w / 32 + 1, h); } grime(c, w, h, 0.5, [126, 74, 38]); }, { rx: 1, ry: 1 }),
  bark: () => tex(256, 512, (c, w, h) => { c.fillStyle = '#6f5c49'; c.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { c.globalAlpha = rr(0.12, 0.5); c.strokeStyle = rnd() > 0.45 ? '#33271c' : '#a08a70'; c.lineWidth = rr(0.8, 4); const x = rnd() * w, y = rnd() * h, l = rr(20, 110); c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + rr(-6, 6), y + l * 0.3, x + rr(-6, 6), y + l * 0.7, x + rr(-4, 4), y + l); c.stroke(); } c.globalAlpha = 1; grime(c, w, h, 0.4, [40, 34, 26]); }, { rx: 3, ry: 2 }),
  wood: (col = '#6d4526') => tex(512, 512, (c, w, h) => { c.fillStyle = col; c.fillRect(0, 0, w, h); for (let i = 0; i < 240; i++) { c.globalAlpha = rr(0.06, 0.28); c.strokeStyle = rnd() > 0.5 ? '#2c180b' : '#a8764a'; c.lineWidth = rr(0.5, 2.4); const y = rnd() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + rr(-9, 9), w * 0.6, y + rr(-9, 9), w, y + rr(-5, 5)); c.stroke(); } c.globalAlpha = 1; grime(c, w, h, 0.3, [30, 18, 10]); }, { rx: 1, ry: 1 }),
};
