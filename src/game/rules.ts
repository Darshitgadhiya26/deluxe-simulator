import { isFull as FULL } from '../core/edition';
import cfg from '../data/config.json';
import products from '../data/products.json';
import stockList from '../data/stock.json';
import levelList from '../data/levels.json';
import type { Customer, Edition, Fill, Level, Product, StockItem, Text2 } from '../data/types';

export const PRODUCTS = products as unknown as Product[];
export const STOCK = stockList as StockItem[];
export type Stock = Record<string, number>;

/** One thing the customer wants, and how many of it. */
export interface Item { product: Product; qty: number; /** for one, at this shop's level */ price: number; spice: number; chuno: number; fill: Partial<Record<Fill, number>>; variety: number }
export interface Order { items: Item[]; price: number }
export interface MavaMade { grams: number; chuno: number; spice: number; rub: number; cut: number; seconds: number }
/** pour: how far from the line, 0 to 1; stir 0 to 1 */
export interface SodaMade { pour: number; lemon: number; stir: number; seconds: number }
export interface PaanMade { fill: Partial<Record<Fill, number>>; spread: number; fold: number; wipe: number; finish: number; seconds: number }
/** extras: chillies and sambharo, 0 to 2; wrong: how often the wrong tray was touched */
export interface GathiyaMade { grams: number; extras: number; dust: number; wrong: number; seconds: number }
export type Verdict = 'happy' | 'okay' | 'angry';
export interface Score { total: number; verdict: Verdict; wrongSpice?: boolean; muchChuno?: boolean; missing?: boolean }

const clamp = (x: number) => Math.min(1, Math.max(0, x));
const verdict = (t: number): Verdict => (t >= cfg.score.happy ? 'happy' : t >= cfg.score.okay ? 'okay' : 'angry');

export const forEdition = (e: Edition) => PRODUCTS.filter(p => p.editions.includes(e));
/** The law in code: nothing for adults ever goes to a minor, whatever the player does. */
export const canSell = (c: Pick<Customer, 'isMinor'>, p: Pick<Product, 'adult'>) => !(c.isMinor && p.adult);

// ---------- shop levels
export const LEVELS = levelList as Level[];
export const levelOf = (n: number) => LEVELS[Math.min(LEVELS.length, Math.max(1, n)) - 1]!;
/** Everything that a shop of this level sells. */
export const sold = (e: Edition, lv: number) => forEdition(e).filter(p => p.level <= lv);
export const priceOf = (p: Product, lv: number) => p.price + (p.kind === 'shelf' ? 0 : levelOf(lv).extra);
/** What is still missing for the next level, or null at the top. */
export function nextLevel(lv: number, money: number, rep: number) { const n = LEVELS[lv]; return n ? { level: n, money: Math.max(0, n.cost - money), rep: Math.max(0, n.rep - Math.floor(rep)), ready: money >= n.cost && Math.floor(rep) >= n.rep } : null; }
/** આબરૂ runs from 0 to 100. The nearer to 100, the slower it grows. */
export const addRep = (rep: number, d: number) => Math.min(100, Math.max(0, rep + (d > 0 ? d * Math.max(0.12, 1 - rep / 100) : d)));
export const customersFor = (lv: number, rep: number) => levelOf(lv).customers + cfg.rep.moreCustomersAt.filter(x => rep >= x).length;

// ---------- stock
export const stockFor = (e: Edition, lv = 4) => { const used = new Set(sold(e, lv).flatMap(p => Object.keys(p.uses))); return STOCK.filter(s => s.editions.includes(e) && used.has(s.id)); };
export const startStock = (e: Edition, lv = 4): Stock => Object.fromEntries(stockFor(e, lv).map(s => [s.id, s.start]));
export const inStock = (p: Product, s: Stock, q = 1) => Object.entries(p.uses).every(([k, n]) => (s[k] ?? 0) >= n * q);
export const use = (p: Product, s: Stock, q = 1) => { for (const [k, n] of Object.entries(p.uses)) s[k] = Math.max(0, (s[k] ?? 0) - n * q); };
/** What the whole order costs. */
export const billOf = (items: Item[]) => items.reduce((s, i) => s + i.price * i.qty, 0);
/** Goes through the order with the real shelves: `gone` cannot be sold at all, `less` only in a smaller number. */
export function trim(items: Item[], stock: Stock, may: (p: Product) => boolean = () => true): { items: Item[]; gone: Item[]; less: Item[] } {
  const s = { ...stock }, out: Item[] = [], gone: Item[] = [], less: Item[] = [];
  for (const i of items) { let q = may(i.product) ? i.qty : 0; while (q > 0 && !inStock(i.product, s, q)) q--; if (!q) { gone.push(i); continue; } use(i.product, s, q); const it = q === i.qty ? i : { ...i, qty: q }; if (q < i.qty) less.push(it); out.push(it); }
  return { items: out, gone, less };
}
export const costOf = (p: Product) => Math.round(Object.entries(p.uses).reduce((a, [k, n]) => { const s = STOCK.find(x => x.id === k); return a + (s ? (s.price / s.pack) * n : 0); }, 0));
/** Betel leaves dry out: half of what is left is lost overnight. */
export function overnight(s: Stock): number { let lost = 0; for (const i of STOCK) if (i.dries && s[i.id]) { const l = Math.floor(s[i.id]! / 2); s[i.id]! -= l; lost += l; } return lost; }
/** How many packs of each thing to buy to reach a comfortable level without spending more than `cash`. */
export function suggest(e: Edition, s: Stock, cash: number, lv = 4): Record<string, number> {
  const out: Record<string, number> = {}; let left = cash;
  const need = stockFor(e, lv).map(i => ({ i, gap: i.want - (s[i.id] ?? 0) })).filter(x => x.gap > 0).sort((a, b) => b.gap / b.i.want - a.gap / a.i.want);
  for (const { i, gap } of need) { let n = Math.ceil(gap / i.pack); while (n > 0 && n * i.price > left) n--; if (n) { out[i.id] = n; left -= n * i.price; } }
  return out;
}

// ---------- orders
export function makeItem(p: Product, c: Customer, rand: () => number = Math.random, lv = 1): Item {
  const one = (a: number[]) => a[(rand() * a.length) | 0]!, fill = { ...(p.fill ?? {}) } as Item['fill'];
  if (p.kind === 'paan') { // small wishes: double gulkand, or leave one thing out
    const r = rand(); if (fill.gulkand && r < 0.3) fill.gulkand = 2; else if (r > 0.72) { const k = (['topru', 'saunf', 'tutti'] as Fill[]).filter(f => fill[f] && Object.keys(fill).length > 2); if (k.length) delete fill[k[(rand() * k.length) | 0]!]; }
  }
  return { product: p, qty: 1, price: priceOf(p, lv), spice: p.deluxe ? 2 : p.kind === 'mava' && p.adult ? one(c.taste.spice) + 1 : 0, chuno: one(c.taste.chuno), fill, variety: p.varieties ? (rand() * p.varieties.length) | 0 : 0 };
}
/** Things made by hand on the counter, one at a time. */
export const handMade = (p: Product) => p.kind !== 'shelf' || !!p.make;
/** The most anybody asks for at once. */
export const mostOf = (p: Product) => (p.adult && p.kind === 'shelf' ? 2 : handMade(p) || p.price > 20 ? 3 : p.price > 10 ? 4 : 5);
/** What this customer may ask for: the usual things, and now and then something else. */
export const wishes = (c: Customer) => ({ ...c.orders, ...(c.extra ?? {}) });
/** One visit. `single`: one piece of one thing. `not`: products asked for lately come up less often. */
export function pickOrder(c: Customer, e: Edition, level: number, o: { kind?: Product['kind']; single?: boolean; lately?: string[] } = {}, rand: () => number = Math.random): Order {
  const B = cfg.basket, may = (id: string) => { const p = PRODUCTS.find(x => x.id === id); return p && p.editions.includes(e) && p.level <= level && canSell(c, p) ? p : null; };
  const list = Object.entries(o.single ? c.orders : wishes(c)).flatMap(([id, w]) => { const p = may(id); return p ? [{ p, w: Math.pow(w, 0.7) * (o.lately?.includes(id) ? B.recent : 1) }] : []; });
  const draw = (from: typeof list) => { let r = rand() * from.reduce((a, x) => a + x.w, 0); for (const x of from) { r -= x.w; if (r <= 0) return x.p; } return from[from.length - 1]!.p; };
  const roll = (w: number[], most: number) => { let r = rand() * w.slice(0, most).reduce((a, x) => a + x, 0); for (let i = 0; i < most; i++) { r -= w[i]!; if (r <= 0) return i + 1; } return 1; };
  const first = list.filter(x => !o.kind || x.p.kind === o.kind), a = draw(first.length ? first : list), items = [makeItem(a, c, rand, level)];
  if (o.single || a.finish === 'fire') return { items, price: billOf(items) };
  // each further thing is a little less likely than the one before; the counter has room for two things made by hand
  for (const k of B.more) {
    if (rand() >= levelOf(level).second * k) break; const made = items.filter(i => handMade(i.product)), has = (p: Product) => items.filter(i => i.product.id === p.id).length;
    const rest = list.filter(({ p }) => p.finish !== 'fire' && (handMade(p) ? made.length < B.made && !made.some(i => i.product.kind === p.kind && i.product.make === p.make) : has(p) < (p.varieties && !p.adult ? 2 : 1))); if (!rest.length) break;
    const it = makeItem(draw(rest), c, rand, level); if (items.some(i => i.product.id === it.product.id && i.variety === it.variety)) it.variety = (it.variety + 1) % it.product.varieties!.length; items.push(it);
  }
  for (const i of items) i.qty = roll(handMade(i.product) ? B.madeQty : B.shelfQty, mostOf(i.product));
  items.sort((x, y) => +handMade(y.product) - +handMade(x.product)); return { items, price: billOf(items) };
}

// ---------- scores
export function scoreMava(o: Item, m: MavaMade): Score {
  const S = cfg.score.mava, [lo, hi] = cfg.chunoBands[o.chuno] as [number, number];
  const dG = Math.max(0, Math.abs(m.grams - cfg.portion.grams) - cfg.portion.slack), dC = Math.max(0, lo - m.chuno, m.chuno - hi);
  const t = S.portion * (1 - clamp(dG / 5)) + S.chuno * (1 - clamp(dC / 0.3)) + S.rub * clamp(m.rub) + S.speed * clamp((32 - m.seconds) / 16) * (0.6 + 0.4 * clamp(m.cut));
  const wrongSpice = m.spice !== o.spice, total = Math.round(Math.max(0, t - (wrongSpice ? S.wrongSpice : 0)));
  return { total, wrongSpice, muchChuno: m.chuno - hi > 0.12, verdict: verdict(total) };
}
export const fillErrors = (want: Item['fill'], got: Item['fill']) => (['supari', 'saunf', 'gulkand', 'topru', 'tutti'] as Fill[]).reduce((n, f) => n + Math.abs((want[f] ?? 0) - (got[f] ?? 0)), 0);
export function scorePaan(o: Item, m: PaanMade): Score {
  const S = cfg.score.paan, bad = fillErrors(o.fill, m.fill);
  const t = Math.max(0, S.fill * (0.35 + 0.65 * clamp(m.finish)) - bad * S.wrongEach) + S.spread * clamp(m.spread) + S.fold * clamp(m.fold) + S.wipe * clamp(m.wipe) + S.speed * clamp((55 - m.seconds) / 28);
  const total = Math.round(Math.max(0, t - Math.max(0, bad * S.wrongEach - S.fill))); return { total, missing: bad > 0, verdict: verdict(total) };
}
/** Shelf goods: right first time and quickly. */
export function scoreShelf(wrong: number, seconds: number): Score { const total = Math.round(Math.max(20, 100 - wrong * 22 - Math.max(0, seconds - 7) * 2.2)); return { total, verdict: verdict(total) }; }

/** Loose gathiya: a hundred grams, both extras, a good dusting, and quickly while they are hot. */
export function scoreGathiya(m: GathiyaMade): Score { const off = Math.max(0, 95 - m.grams, m.grams - 112), total = Math.round(Math.max(10, 100 - off * 1.6 - (2 - m.extras) * 14 - (1 - clamp(m.dust)) * 12 - m.wrong * 9 - Math.max(0, m.seconds - 9) * 1.8)); return { total, verdict: verdict(total) }; }

/** Nimbu soda: poured to the line, the whole lemon, well stirred, and quickly before the fizz is gone. */
export function scoreSoda(m: SodaMade): Score { const total = Math.round(Math.max(10, 100 - Math.max(0, m.pour - 0.06) * 190 - (1 - clamp(m.lemon)) * 30 - (1 - clamp(m.stir)) * 20 - Math.max(0, m.seconds - 11) * 1.8)); return { total, verdict: verdict(total) }; }

/** The whole visit: the made item counts double, and one bad mistake is still remembered. */
export function combine(items: Item[], scores: Score[]): Score & { kind: Product['kind'] } {
  const w = items.map(i => (i.product.kind === 'shelf' ? 1 : 2)), sum = w.reduce((a, b) => a + b, 0), total = Math.round(scores.reduce((a, s, i) => a + s.total * w[i]!, 0) / sum);
  const worst = scores.reduce((a, s, i) => (s.total < scores[a]!.total ? i : a), 0), v = verdict(total), k = v === 'happy' ? 0 : worst;
  return { ...scores[k]!, total, verdict: v, wrongSpice: scores.some(s => s.wrongSpice), missing: scores.some(s => s.missing), muchChuno: scores.some(s => s.muchChuno), kind: items[k]!.product.kind };
}

// ---------- cash
const NOTES = [10, 20, 50, 100, 200, 500];
/** What the customer hands over: exact most of the time, else the next useful note up. The first lessons always need change. */
export function tender(price: number, rand: () => number = Math.random, lesson = false): number {
  if (!lesson && rand() < cfg.exact) return price;
  const up = NOTES.filter(n => n >= price), r = rand();
  if (NOTES.includes(price) && r < 0.2) return price;
  const over = up.filter(n => n > price); if (!over.length) return price;
  return over[Math.min(r < 0.58 ? 0 : r < 0.84 ? 1 : 2, over.length - 1)]!;
}
export const total = (till: Record<number, number>) => Object.entries(till).reduce((a, [d, n]) => a + +d * n, 0);
/** The notes and coins that make up an amount, biggest first. */
export function pieces(x: number): Record<number, number> { const o: Record<number, number> = {}; for (const d of [500, 200, 100, 50, 20, 10, 5, 2, 1]) while (x >= d) { o[d] = (o[d] ?? 0) + 1; x -= d; } return o; }
/** Smallest-first change for an amount, or null if the till cannot make it. */
export function makeChange(till: Record<number, number>, amount: number): Record<number, number> | null {
  const D = Object.keys(till).map(Number).sort((a, b) => b - a), out: Record<number, number> = {};
  const go = (i: number, left: number): boolean => { if (left === 0) return true; const d = D[i]; if (d === undefined) return false; for (let k = Math.min(till[d]!, Math.floor(left / d)); k >= 0; k--) { out[d] = k; if (go(i + 1, left - k * d)) return true; } out[d] = 0; return false; };
  return go(0, amount) ? out : null;
}
/** Pays the wholesaler. Uses big notes first; any change comes back in tens and fives. */
export function payOut(till: Record<number, number>, amount: number) {
  if (total(till) < amount) return false; let left = amount;
  for (const d of [500, 200, 100, 50, 20, 10, 5, 2, 1]) while (left > 0 && (till[d] ?? 0) > 0) { till[d]!--; left -= d; }
  let back = -left; for (const d of [50, 20, 10, 5, 2, 1]) while (back >= d) { till[d] = (till[d] ?? 0) + 1; back -= d; } return true;
}
/** Swaps one note for smaller money: ₹100 if there is one, else the best note at hand. */
export function breakNote(till: Record<number, number>): boolean {
  const TO: Record<number, Record<number, number>> = { 100: { 20: 2, 10: 4, 5: 4 }, 200: { 100: 1, 20: 2, 10: 4, 5: 4 }, 500: { 200: 1, 100: 2, 20: 2, 10: 4, 5: 4 }, 50: { 20: 1, 10: 2, 5: 2 }, 20: { 10: 1, 5: 2 }, 10: { 5: 1, 2: 2, 1: 1 } };
  for (const d of [100, 200, 500, 50, 20, 10]) if ((till[d] ?? 0) > 0) { till[d]!--; for (const [k, n] of Object.entries(TO[d]!)) till[+k] = (till[+k] ?? 0) + n; return true; } return false;
}

// ---------- MojPay
export type PayWay = 'cash' | 'upi' | 'late' | 'fake' | 'udhaar';
/** How this customer pays today. On the first day every MojPay payment goes through. */
export function payWay(c: Customer, day: number, dark: boolean, r: () => number = Math.random): PayWay {
  const p = c.payment; let x = r();
  if ((x -= p.fakeUpi) < 0) return day > 1 ? 'fake' : 'upi';
  if ((x -= p.upi) < 0) return day > 1 && !p.fakeUpi && r() < (dark ? cfg.mojpay.lateInPowerCut : cfg.mojpay.late) ? 'late' : 'upi';
  if ((x -= p.udhaar) < 0) return day > 1 ? 'udhaar' : 'cash';
  return 'cash';
}
export type Clue = 'time' | 'amount' | 'shop' | 'app';
/** What the customer's phone shows. A fake one has exactly one thing wrong. */
export interface Slip { app: string; amount: number; shop: string; old: boolean; no: string; clue: Clue | null }
export function makeSlip(price: number, shop: string, others: string[], fake: boolean, day: number, r: () => number = Math.random): Slip {
  const s: Slip = { app: 'મોજPay', amount: price, shop, old: false, no: 'MJ' + (10000 + ((r() * 89999) | 0)), clue: null }; if (!fake) return s;
  const rival = others.find(o => o !== shop), all: Clue[] = ['time', 'amount', ...(rival ? ['shop' as const] : []), ...(day > 3 ? ['app' as const] : [])]; s.clue = all[Math.min(all.length - 1, (r() * all.length) | 0)]!;
  if (s.clue === 'time') s.old = true; else if (s.clue === 'amount') s.amount = Math.max(1, Math.floor(price / 10)); else if (s.clue === 'shop') s.shop = rival!; else s.app = 'મોજોPay';
  return s;
}

// ---------- the red credit book
export interface Debt { amount: number; /** the day it was written */ day: number; /** how often he was asked */ tries: number; /** the last evening he was asked */ asked: number }
export type Book = Record<string, Debt>;
export type Ask = 'soft' | 'loud' | 'wedding';
export const owedIn = (b: Book) => Object.values(b).reduce((a, d) => a + d.amount, 0);
export const weddingOn = (day: number) => day >= cfg.credit.weddingEvery && day % cfg.credit.weddingEvery === 0;
/** What happens when a debtor is asked. Everybody but Mansukh is honest; shouting works, but the village does not like it. */
export function ask(who: string, how: Ask, d: Debt, r: () => number = Math.random): { pays: number; rep: number; away: number } {
  const C = cfg.credit, rogue = who === 'mansukh', half = Math.max(5, Math.floor(d.amount / 10) * 5);
  if (how === 'wedding') return { pays: d.amount, rep: 0, away: 0 };
  if (how === 'loud') return rogue ? (r() < C.loud ? { pays: d.amount, rep: -3, away: 2 } : { pays: 0, rep: -3, away: 3 }) : { pays: d.amount, rep: -8, away: 3 };
  if (!rogue) return { pays: d.amount, rep: 0, away: 0 }; const x = r(), full = Math.min(0.8, C.soft + C.softAgain * d.tries);
  return { pays: x < full ? d.amount : x < full + C.half && d.amount > 5 ? half : 0, rep: 0, away: 0 };
}

// ---------- the bank
export interface LoanPlan { amount: number; days: number; /** paid every evening */ emi: number; /** આબરૂ the manager wants to see */ rep: number }
export interface Loan { amount: number; emi: number; /** instalments still to pay */ left: number; /** missed in a row */ missed: number; /** the day it was taken */ day: number }
export const LOANS = cfg.loans as LoanPlan[];
export const newLoan = (p: LoanPlan, day: number): Loan => ({ amount: p.amount, emi: p.emi, left: p.days, missed: 0, day });
/** All that is left, a little less than the instalments because the interest stops. */
export const payoff = (l: Loan) => Math.round((l.emi * l.left * (l.left > 1 ? cfg.loan.early : 1)) / 5) * 5;
/** One evening: the instalment goes out if the money is there. The first one is due the day after. */
export function instalment(l: Loan | null, day: number, funds: number): { pays: number; late: boolean; over: boolean } {
  if (!l || l.left <= 0 || day <= l.day) return { pays: 0, late: false, over: false };
  if (funds < l.emi) return { pays: 0, late: true, over: false };
  return { pays: l.emi, late: false, over: l.left === 1 };
}

// ---------- the Master's exam
export type Grade = 'A' | 'B' | 'C' | 'D';
export const gradeOf = (t: number): Grade => (t >= 90 ? 'A' : t >= 70 ? 'B' : t >= 45 ? 'C' : 'D');
/** The sum: right the first time and quickly. */
export const scoreSum = (wrong: number, seconds: number) => Math.round(Math.max(0, Math.min(100, 100 - wrong * 25 - Math.max(0, seconds - 8) * 3)));
/** Only a plain name may follow the # in a link, so a friend's score travels as #exam-87. */
export const dareIn = (hash: string): number | null => { const m = /^#exam-(\d{1,3})$/.exec(hash); return m && +m[1]! <= 100 ? +m[1]! : null; };

// ---------- words for the order
const FILL: Record<Fill, Text2> = { supari: { gu: 'સોપારી', en: 'supari', hi: 'सुपारी' }, saunf: { gu: 'વરિયાળી', en: 'fennel', hi: 'सौंफ' }, gulkand: { gu: 'ગુલકંદ', en: 'gulkand', hi: 'गुलकंद' }, topru: { gu: 'ટોપરું', en: 'coconut', hi: 'नारियल' }, tutti: { gu: 'ટુટી ફ્રુટી', en: 'tutti frutti', hi: 'टूटी फ्रूटी' } };
export const fillName = (f: Fill) => FILL[f];
const NUM: Record<'gu' | 'en' | 'hi', string[]> = { gu: ['', 'એક', 'બે', 'ત્રણ', 'ચાર', 'પાંચ'], en: ['', 'one', 'two', 'three', 'four', 'five'], hi: ['', 'एक', 'दो', 'तीन', 'चार', 'पाँच'] };
/** "two sweet paan", "three bottles of cola" */
export function countWords(i: Item, isFull: boolean, q = i.qty): Text2 {
  const p = i.product, m = itemWords(i, isFull).m, u = p.unit, many = q > 1, one = many ? 1 : 0; let { gu, en } = m, hi = m.hi ?? m.en;
  if (many && !u) { if (p.kind === 'shelf') en += en.endsWith('s') ? '' : 's'; gu = gu.replace('માવો', 'માવા').replace('સાદો', 'સાદા').replace('નો મા', 'ના મા').replace('સાદું', 'સાદાં').replace('મીઠું', 'મીઠાં'); if (p.kind !== 'shelf') hi = hi.replace('मावा', 'मावे').replace('वाला', 'वाले').replace('सादा', 'सादे').replace('मीठा', 'मीठे'); }
  const f = (k: 'gu' | 'en' | 'hi', s: string) => `${NUM[k][q]} ${u ? u[k][one] + ' ' : ''}${s}`; return { gu: f('gu', gu), en: f('en', en.toLowerCase()), hi: f('hi', hi) };
}
export function itemWords(i: Item, isFull: boolean): { m: Text2; c: Text2 } {
  const p = i.product; let m: Text2 = { ...p.name, en: p.name.en.toLowerCase() };
  if (FULL && p.kind === 'mava' && p.adult) m = ([{ gu: 'ઓછી તમાકુનો માવો', en: 'mava with light tobacco', hi: 'कम तंबाकू वाला मावा' }, { gu: 'માપની તમાકુનો માવો', en: 'mava with medium tobacco', hi: 'मध्यम तंबाकू वाला मावा' }, { gu: 'કડક તમાકુનો માવો', en: 'mava with strong tobacco', hi: 'कड़क तंबाकू वाला मावा' }] as Text2[])[i.spice - 1]!;
  if (p.varieties) { const v = p.varieties[i.variety]!; m = v; }
  let c: Text2 = (FULL && isFull ? ([{ gu: 'ચૂનો ઓછો રાખજો', en: 'Easy on the chuno', hi: 'चूना कम रखना' }, { gu: 'ચૂનો માપનો રાખજો', en: 'Medium chuno', hi: 'चूना ठीक-ठाक रखना' }, { gu: 'ચૂનો વધારે નાખજો', en: 'Extra chuno', hi: 'चूना ज़्यादा डालना' }] as Text2[]) : ([{ gu: 'ગુલકંદ ઓછો રાખજો', en: 'Easy on the gulkand', hi: 'गुलकंद कम रखना' }, { gu: 'ગુલકંદ માપનો રાખજો', en: 'Medium gulkand', hi: 'गुलकंद ठीक-ठाक रखना' }, { gu: 'ગુલકંદ વધારે નાખજો', en: 'Extra gulkand', hi: 'गुलकंद ज़्यादा डालना' }] as Text2[]))[i.chuno]!;
  if (p.kind === 'paan') { const gone = (Object.keys(p.fill ?? {}) as Fill[]).find(f => !i.fill[f]); c = i.fill.gulkand === 2 ? { gu: 'ગુલકંદ ડબલ નાખજો', en: 'Double gulkand', hi: 'गुलकंद डबल डालना' } : gone ? { gu: `${FILL[gone].gu} નો નાખતા`, en: `No ${FILL[gone].en}`, hi: `${FILL[gone].hi} मत डालना` } : { gu: 'મસાલો માપનો રાખજો', en: 'Just the usual masala', hi: 'मसाला ठीक-ठाक रखना' }; }
  return { m, c };
}
