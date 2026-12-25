import lines from '../data/dialogue.json';
import type { DialogueEvent, DialogueLine, Kind, Text2 } from '../data/types';

const ALL = lines as DialogueLine[];
/** The village in the lines. A name of the player's own has no recording, so the voice then says "the village". */
const HOME: Text2 = { gu: 'કણકિયા', en: 'Kanakiya', hi: 'कणकिया' }; let village: Text2 = HOME;
export const setVillage = (n: string) => { village = n === HOME.gu ? HOME : { gu: n, en: n, hi: n }; };
export const villageName = () => village;
/** Picks lines so that nothing repeats until every other choice has been used. */
export class Dialogue {
  private used = new Map<string, number>(); private last = '';
  newDay() { for (const [k, v] of this.used) this.used.set(k, Math.max(0, v - 1)); }
  pick(speaker: string, event: DialogueEvent, vars: Record<string, Text2 | string | number> = {}, kind?: Kind): DialogueLine | null {
    const opts = ALL.filter(l => l.speaker === speaker && l.event === event && (!l.for || l.for === kind)); if (!opts.length) return null;
    const least = Math.min(...opts.map(l => this.used.get(l.id) ?? 0));
    const pool = opts.filter(l => (this.used.get(l.id) ?? 0) === least && (opts.length === 1 || l.id !== this.last));
    const src = (pool.length ? pool : opts)[(Math.random() * (pool.length || opts.length)) | 0]!;
    this.used.set(src.id, (this.used.get(src.id) ?? 0) + 1); this.last = src.id;
    const fill = (s: string, k: 'gu' | 'en' | 'hi') => s.replace(/\{(\w)\}/g, (_, v: string) => { const x = v === 'v' ? village : vars[v]; return x === undefined ? '' : typeof x === 'object' ? x[k] ?? x.en : String(x); }), own = village !== HOME && src.gu.includes('{v}');
    const en = fill(src.en, 'en'); return { ...src, gu: fill(src.gu, 'gu'), hi: fill(src.hi, 'hi'), ...(own ? { say: src.gu.replaceAll('{v}', 'ગામ') } : {}), en: en.replace(/(^|[.!?] )([a-z])/g, (_, a: string, b: string) => a + b.toUpperCase()) };
  }
}
