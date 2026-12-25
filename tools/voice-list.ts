// Lists every sentence the game can say, so that a voice can be made for each one.
import dialogue from '../src/data/dialogue.json'; import customers from '../src/data/customers.json'; import cfg from '../src/data/config.json';
import { PRODUCTS, countWords, itemWords, mostOf, wishes, type Item } from '../src/game/rules'; import type { Customer, Fill, Product, Text2 } from '../src/data/types';
const C = customers as unknown as Customer[], out = new Map<string, { s: string; t: string; adult: boolean }>();
const X = [2, 5, 10, 15, 20, 30, 40, 50, 80, 100], items = (p: Product, c: Customer): Item[] => {
  const base = { product: p, qty: 1, spice: 0, chuno: 0, fill: { ...(p.fill ?? {}) }, variety: 0 } as Item;
  if (p.varieties) return p.varieties.map((_, v) => ({ ...base, variety: v }));
  if (p.kind === 'mava') return [...new Set(c.taste.chuno)].flatMap(ch => (p.adult ? [...new Set(c.taste.spice)] : [0]).map(sp => ({ ...base, chuno: ch, spice: p.adult ? sp + 1 : 0 })));
  if (p.kind === 'paan') { const l: Item[] = [base]; if (p.fill!.gulkand) l.push({ ...base, fill: { ...p.fill, gulkand: 2 } }); if (Object.keys(p.fill!).length > 2) for (const f of ['topru', 'saunf', 'tutti'] as Fill[]) if (p.fill![f]) { const q = { ...p.fill }; delete q[f]; l.push({ ...base, fill: q }); } return l; }
  return [base];
};
const add = (s: string, line: string, v: Record<string, Text2 | number>, adult: boolean) => { const t = line.replace(/\{(\w)\}/g, (_, k: string) => { const x = v[k]!; return typeof x === 'object' ? x.gu : String(x); }); const o = out.get(s + '|' + t); if (!o) out.set(s + '|' + t, { s, t, adult }); else o.adult &&= adult; };
for (const l of dialogue as { speaker: string; event: string; for?: string; gu: string }[]) {
  const c = C.find(x => x.id === l.speaker), all = ['noStock', 'wrongItem'].includes(l.event), own = (k?: string) => (c ? Object.keys(all ? wishes(c) : c.orders).map(id => PRODUCTS.find(p => p.id === id)!).filter(p => p && (!k || p.kind === k)) : PRODUCTS);
  const adult0 = ['wrongSpice', 'muchChuno'].includes(l.event) || /તમાકુ|ચૂનો/.test(l.gu);
  if (l.event === 'askBig') for (let p = 205; p <= 700; p += 5) add(l.speaker, l.gu, { p }, false);
  else if (/\{m\}/.test(l.gu)) { if (['noStock', 'outOfStock'].includes(l.event)) for (const p of own()) add(l.speaker, l.gu, { m: p.name }, p.adult); else for (const p of own(l.event === 'order' ? l.for : 'shelf')) for (const i of items(p, c!)) for (const full of p.kind === 'mava' ? [true, false] : [true]) if (full ? p.editions.includes('full') : p.editions.includes('family')) add(l.speaker, l.gu, itemWords(i, full), p.adult || (full && p.kind === 'mava')); }
  else if (/\{p\}/.test(l.gu)) for (let p = 5; p <= (l.speaker === 'box' ? 700 : 200); p += 5) add(l.speaker, l.gu, { p }, false);
  else if (/\{n\}/.test(l.gu)) for (const n of l.event === 'kanaExtra' ? [50, 100, 200] : [10, 20, 50, 100, 200, 500]) add(l.speaker, l.gu, { n }, false);
  else if (/\{v\}/.test(l.gu)) for (const v of ['કણકિયા', 'ગામ']) add(l.speaker, l.gu, { v: { gu: v, en: v } }, adult0);
  else if (/\{x\}/.test(l.gu)) for (const x of X) add(l.speaker, l.gu, { x }, false);
  else add(l.speaker, l.gu, {}, adult0);
}
// a longer order is said as a list: "two sweet paan", "three bottles of cola", and how he wants it
for (const c of C) if (c.id !== 'kana') for (const id of Object.keys(wishes(c))) { const p = PRODUCTS.find(x => x.id === id)!; for (const i of items(p, c)) for (const full of p.kind === 'mava' ? [true, false] : [true]) { if (!p.editions.includes(full ? 'full' : 'family')) continue; for (let q = 1; q <= mostOf(p); q++) add(c.id, '{m}', { m: countWords(i, full, q) }, p.adult); if (p.kind !== 'shelf') add(c.id, '{c}', { c: itemWords(i, full).c }, p.adult || (full && p.kind === 'mava')); } }
void cfg; console.log(JSON.stringify([...out.values()]));
