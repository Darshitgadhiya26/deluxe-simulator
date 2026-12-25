import type { Lang } from '../data/types';

export type Pattern = 'plain' | 'stripe' | 'check';
export type Hat = 'none' | 'pagdi' | 'topi';
export interface Owner { name: string; look: number; color: string; pattern: Pattern; hat: Hat; glasses: boolean }
export interface Settings { shop: string; owner: Owner; villages: string[]; shops: string[]; ad: string; /** the player's own village */ village: string; /** the big banner across the road; an empty title means the village dayro */ wall: { a: string; b: string }; music: number; voice: number; /** how fast people talk: 1 is normal */ pace: number; lang: Lang }

/** What the player can change. Kept apart from the shop's progress, so a new shop keeps the names. */
export const DEFAULTS: Settings = {
  shop: 'ડીલક્સ પાન સેન્ટર',
  owner: { name: '', look: 2, color: '#f4f1e6', pattern: 'stripe', hat: 'none', glasses: false },
  villages: ['સીમાસી', 'કરેણી', 'બોડીદર'],
  shops: ['મારુતિ એગ્રો', 'શ્રદ્ધા જનરલ સ્ટોર', 'દર્શના ક્લિનિક', 'મહાદેવ પાન', 'માહીર પાન'],
  ad: 'ભક્તિ સોલાર એનર્જી', village: 'કણકિયા', wall: { a: '', b: 'મોજ, મસ્તી ને લોકસાહિત્ય' }, music: 0.6, voice: 1, pace: 1, lang: 'gu',
};
export const SHIRTS = ['#f4f1e6', '#8fb7e0', '#e9b44c', '#c8373b', '#2f8f5b', '#6a4a9c', '#e58fb0', '#3b4658'];
/** slowest and fastest speech the slider allows */
export const PACE = [0.8, 1.5] as const;
const KEY = 'deluxe-sim-set';
const str = (v: unknown, d: string, n: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, n) : d);
const list = (v: unknown, d: string[], n: number) => d.map((x, i) => str(Array.isArray(v) ? v[i] : null, x, n));
const num = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);

/** Accepts anything and returns settings that are always complete and safe to use. */
export function clean(raw: unknown): Settings {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<Settings>, o = (s.owner ?? {}) as Partial<Owner>, w = (s.wall && typeof s.wall === 'object' ? s.wall : {}) as Partial<Settings['wall']>, D = DEFAULTS;
  return {
    shop: str(s.shop, D.shop, 26), ad: str(s.ad, D.ad, 30), village: str(s.village, D.village, 16), wall: { a: typeof w.a === 'string' ? w.a.trim().slice(0, 26) : '', b: typeof w.b === 'string' ? w.b.trim().slice(0, 40) : D.wall.b }, villages: list(s.villages, D.villages, 16), shops: list(s.shops, D.shops, 24),
    music: num(s.music, D.music), voice: num(s.voice, D.voice), pace: typeof s.pace === 'number' && s.pace >= PACE[0] && s.pace <= PACE[1] ? s.pace : D.pace, lang: s.lang === 'en' || s.lang === 'hi' ? s.lang : 'gu',
    owner: { name: typeof o.name === 'string' ? o.name.trim().slice(0, 20) : '', look: [1, 2, 3, 4, 5].includes(o.look ?? 0) ? o.look! : D.owner.look, color: SHIRTS.includes(o.color ?? '') ? o.color! : D.owner.color, pattern: (['plain', 'stripe', 'check'] as const).find(p => p === o.pattern) ?? D.owner.pattern, hat: (['none', 'pagdi', 'topi'] as const).find(h => h === o.hat) ?? 'none', glasses: o.glasses === true },
  };
}
export function loadSettings(): Settings { try { return clean(JSON.parse(localStorage.getItem(KEY) ?? 'null')); } catch { return clean(null); } }
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage may be off */ } }

// ---------- a picture of the player's own for the big banner. It stays on this device.
const PIC = 'deluxe-sim-banner';
const image = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
export async function loadBanner(): Promise<HTMLImageElement | null> { try { const s = localStorage.getItem(PIC); return s?.startsWith('data:image/') ? await image(s) : null; } catch { return null; } }
/** Makes the picture small enough to keep, and returns it ready to paint. */
export async function saveBanner(f: File | null): Promise<HTMLImageElement | null> {
  if (!f) { try { localStorage.removeItem(PIC); } catch { /* storage may be off */ } return null; }
  const raw = await new Promise<string>((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = no; r.readAsDataURL(f); }), i = await image(raw), k = Math.min(1, 1280 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(i.naturalWidth * k)); c.height = Math.max(1, Math.round(i.naturalHeight * k));
  const x = c.getContext('2d')!; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height); const url = c.toDataURL('image/jpeg', 0.82); try { localStorage.setItem(PIC, url); } catch { /* shown now, but not kept */ } return image(url);
}
