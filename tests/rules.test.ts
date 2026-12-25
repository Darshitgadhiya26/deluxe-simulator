import { describe, expect, it } from 'vitest';
import customers from '../src/data/customers.json';
import dialogue from '../src/data/dialogue.json';
import type { Customer } from '../src/data/types';
import { billOf, countWords, handMade, mostOf, scoreSoda, trim, wishes, LOANS, instalment, newLoan, payoff, gradeOf, scoreSum, dareIn, scoreGathiya, type Debt, type Slip, LEVELS, PRODUCTS, addRep, ask, customersFor, levelOf, nextLevel, priceOf, sold, stockFor, pieces, weddingOn, STOCK, breakNote, canSell, costOf, forEdition, inStock, itemWords, makeChange, makeItem, makeSlip, overnight, payOut, payWay, pickOrder, scoreMava, scorePaan, scoreShelf, startStock, suggest, tender, total, use } from '../src/game/rules';
const C = customers as unknown as Customer[], P = (id: string) => PRODUCTS.find(p => p.id === id)!;
const TILL = { 500: 0, 200: 0, 100: 1, 50: 3, 20: 6, 10: 8, 5: 8, 2: 5, 1: 0 };

import { clean } from '../src/core/settings';
import HI from '../src/data/hi.json';
describe('age law', () => {
  it('never lets a minor order or buy anything 18+', () => { for (const c of C) { const kid = { ...c, isMinor: true }; for (const p of PRODUCTS) expect(canSell(kid, p)).toBe(!p.adult); for (let i = 0; i < 1500; i++) for (const it of pickOrder(kid, 'full', 2).items) expect(it.product.adult).toBe(false); } });
  it('has one child, and never offers him anything for adults', () => { const kids = C.filter(c => c.isMinor); expect(kids.map(c => c.id)).toEqual(['tino']); for (const k of kids) { for (const id of Object.keys(k.orders)) expect(P(id)!.adult, id).toBe(false); for (let i = 0; i < 3000; i++) for (const it of pickOrder(k, 'full', 2).items) expect(it.product.adult).toBe(false); } });
});
describe('products', () => {
  it('every product can be ordered by someone', () => { for (const p of PRODUCTS) expect(C.some(c => c.orders[p.id]), p.id).toBe(true); });
  it('every order id exists', () => { for (const c of C) for (const id of Object.keys(c.orders)) expect(P(id), id).toBeTruthy(); });
  it('makes money on every product', () => { for (const p of PRODUCTS) expect(p.price, p.id).toBeGreaterThan(costOf(p)); });
  it('has stock for every product in its own edition', () => { for (const e of ['full', 'family'] as const) for (const p of forEdition(e)) expect(inStock(p, startStock(e)), p.id).toBe(true); });
  it('family edition has nothing 18+', () => { expect(forEdition('family').some(p => p.adult)).toBe(false); for (const c of C) for (let i = 0; i < 300; i++) for (const it of pickOrder(c, 'family', 2).items) expect(it.product.adult).toBe(false); });
  it('has words for every order', () => { for (const c of C) for (const p of PRODUCTS) for (let i = 0; i < 20; i++) { const w = itemWords(makeItem(p, c), true); expect(w.m.gu && w.m.en && w.c.gu && w.c.en).toBeTruthy(); } });
});
describe('bigger orders', () => {
  const many = (lv: number, n = 6000) => Array.from({ length: n }, (_, i) => pickOrder(C.filter(c => c.id !== 'kana')[i % (C.length - 1)]!, 'full', lv));
  it('most people want several things or several pieces, and more so in a bigger shop', () => { const share = (lv: number) => { const l = many(lv); return { more: l.filter(o => o.items.length > 1).length / l.length, pieces: l.filter(o => o.items.some(i => i.qty > 1)).length / l.length, three: l.filter(o => o.items.length > 2).length / l.length, sum: l.reduce((a, o) => a + o.price, 0) / l.length }; }; const a = share(1), b = share(4); expect(a.more).toBeGreaterThan(0.5); expect(a.pieces).toBeGreaterThan(0.6); expect(a.three).toBeGreaterThan(0.12); expect(b.more).toBeGreaterThan(a.more); expect(b.sum).toBeGreaterThan(a.sum); expect(a.sum).toBeGreaterThan(45); });
  it('never asks for the same thing twice, for more than the limit, or for too much hand work', () => { for (const lv of [1, 4]) for (const o of many(lv, 4000)) { const k = o.items.map(i => i.product.id + i.variety); expect(new Set(k).size).toBe(k.length); for (const i of o.items) { expect(i.qty).toBeGreaterThanOrEqual(1); expect(i.qty).toBeLessThanOrEqual(mostOf(i.product)); } const made = o.items.filter(i => handMade(i.product)); expect(made.length).toBeLessThanOrEqual(2); expect(new Set(made.map(i => i.product.kind + (i.product.make ?? ''))).size).toBe(made.length); if (o.items.some(i => i.product.finish === 'fire')) expect([o.items.length, o.items[0]!.qty]).toEqual([1, 1]); } });
  it('every customer has a wide list, and what was just sold comes up less often', () => { for (const c of C) if (c.id !== 'kana') expect(Object.keys(wishes(c)).length, c.id).toBeGreaterThanOrEqual(8); const c = C.find(x => x.id === 'bholo')!, n = (lately: string[]) => { let k = 0; for (let i = 0; i < 4000; i++) if (pickOrder(c, 'full', 1, { lately }).items[0]!.product.id === 'cold') k++; return k; }; expect(n(['cold'])).toBeLessThan(n([])); });
  it('one lesson, one thing', () => { for (const c of C) for (let i = 0; i < 100; i++) { const o = pickOrder(c, 'full', 1, { single: true }); expect(o.items).toHaveLength(1); expect(o.items[0]!.qty).toBe(1); } });
  it('sells what is there and leaves the rest', () => { const I = (id: string, qty: number) => ({ ...makeItem(P(id)!, C[0]!), qty }), items = [I('nimbu_soda', 3), I('cold', 2), I('wafer', 4)], r = trim(items, { cold: 4, limbu: 9, wafer: 0 }); expect(r.items.map(i => [i.product.id, i.qty])).toEqual([['nimbu_soda', 3], ['cold', 1]]); expect(r.gone.map(i => i.product.id)).toEqual(['wafer']); expect(r.less).toHaveLength(1); expect(billOf(r.items)).toBe(3 * 30 + 20); });
  it('counts in proper words', () => { const w = (id: string, qty: number, variety = 0) => countWords({ ...makeItem(P(id)!, C[0]!), qty, variety }, true); expect(w('mithu_paan', 2).gu).toBe('બે મીઠાં પાન'); expect(w('sado_mavo', 3).gu).toBe('ત્રણ સાદા માવા'); expect(w('gathiya', 2, 2)).toEqual({ gu: 'બે ડીશ ફાફડા', en: 'two plates of fafda', hi: 'दो प्लेट फाफड़ा' }); expect(w('wafer', 1).gu).toBe('એક પડીકું કડક વેફર'); expect(w('nimbu_soda', 2)).toMatchObject({ gu: 'બે લીંબુ સોડા', en: 'two nimbu sodas' }); });
});
describe('scores', () => {
  it('nimbu soda: to the line, the whole lemon, well stirred', () => { const s = { pour: 0, lemon: 1, stir: 1, seconds: 8 }; expect(scoreSoda(s).total).toBe(100); for (const bad of [{ pour: 0.3 }, { lemon: 0 }, { stir: 0 }, { seconds: 30 }]) expect(scoreSoda({ ...s, ...bad }).total).toBeLessThan(86); });
  const o = { product: P('tamaku_mavo'), qty: 1, price: 20, spice: 2, chuno: 1, fill: {}, variety: 0 }, good = { grams: 12, chuno: 0.55, spice: 2, rub: 1, cut: 1, seconds: 14 };
  it('perfect mava is 100', () => expect(scoreMava(o, good).total).toBe(100));
  it('wrong strength is noticed', () => { const s = scoreMava(o, { ...good, spice: 0 }); expect(s.wrongSpice).toBe(true); expect(s.verdict).not.toBe('happy'); });
  const paan = { product: P('mithu_paan'), qty: 1, price: 25, spice: 0, chuno: 1, fill: { gulkand: 1, saunf: 1, topru: 1, tutti: 1 }, variety: 0 }, pg = { fill: { ...paan.fill }, spread: 1, fold: 1, wipe: 1, finish: 1, seconds: 22 };
  it('perfect paan is 100', () => expect(scorePaan(paan, pg).total).toBe(100));
  it('one wrong masala still passes, three do not', () => { expect(scorePaan(paan, { ...pg, fill: { gulkand: 1, saunf: 1, topru: 1 } }).missing).toBe(true); expect(scorePaan(paan, { ...pg, fill: { gulkand: 1, saunf: 1, topru: 1 } }).verdict).not.toBe('angry'); expect(scorePaan(paan, { ...pg, fill: { supari: 2 }, spread: 0.4 }).verdict).toBe('angry'); });
  it('shelf goods reward the right pick', () => { expect(scoreShelf(0, 5).verdict).toBe('happy'); expect(scoreShelf(1, 9).verdict).toBe('okay'); expect(scoreShelf(3, 20).verdict).toBe('angry'); });
});
describe('stock and market', () => {
  it('leaves dry overnight, nothing else does', () => { const s = startStock('full'), b = { ...s }; expect(overnight(s)).toBe(8); expect(s.leaf).toBe(8); for (const i of STOCK) if (!i.dries) expect(s[i.id]).toBe(b[i.id]); });
  it('using goods never goes below zero', () => { const s = { leaf: 1 }; use(P('sadu_paan'), s); use(P('sadu_paan'), s); expect(Object.values(s).every(v => v >= 0)).toBe(true); });
  it('suggestion never costs more than the cash', () => { for (const cash of [0, 45, 130, 260, 900]) { const g = suggest('full', {}, cash), c = Object.entries(g).reduce((a, [k, n]) => a + STOCK.find(s => s.id === k)!.price * n, 0); expect(c).toBeLessThanOrEqual(cash); } });
  it('paying the wholesaler keeps the total right', () => { for (const a of [5, 20, 70, 130, 272, 495]) { const t: Record<number, number> = { ...TILL }, b = total(t); expect(payOut(t, a)).toBe(true); expect(total(t)).toBe(b - a); expect(Object.values(t).every(n => n >= 0)).toBe(true); } const t = { ...TILL }; expect(payOut(t, 5000)).toBe(false); });
  it('breaking a note keeps the total right', () => { for (const t of [{ ...TILL }, { 500: 1 }, { 200: 1 }, { 50: 2 }, { 50: 1 }, { 20: 1 }, { 10: 3 }] as Record<number, number>[]) { const b = total(t); expect(breakNote(t)).toBe(true); expect(total(t)).toBe(b); } expect(breakNote({ 5: 3 })).toBe(false); });
});
describe('cash', () => {
  it('hands over the exact money about seven times in ten', () => { for (const p of [15, 35, 55, 100]) { let n = 0; for (let i = 0; i < 6000; i++) if (tender(p) === p) n++; expect(n / 6000).toBeGreaterThan(0.67); expect(n / 6000).toBeLessThan(0.8); } });
  it('still teaches change in the first lessons', () => { for (let i = 0; i < 300; i++) expect(tender(35, Math.random, true)).toBeGreaterThan(35); });
  it('splits an amount into real notes and coins', () => { for (let p = 1; p <= 700; p++) expect(Object.entries(pieces(p)).reduce((s, [d, n]) => s + +d * n, 0)).toBe(p); expect(pieces(35)).toEqual({ 20: 1, 10: 1, 5: 1 }); });
  it('always pays at least the price', () => { for (let p = 5; p <= 200; p += 5) for (let i = 0; i < 300; i++) expect(tender(p)).toBeGreaterThanOrEqual(p); });
  it('makes exact change or says it cannot', () => { expect(makeChange({ 50: 1, 20: 2 }, 85)).toBeNull(); const c = makeChange(TILL, 185)!; expect(total(c)).toBe(185); });
});
describe('dialogue', () => {
  it('uses Kathiawadi forms, not standard Gujarati', () => { for (const l of dialogue) expect(l.gu, l.id).not.toMatch(/(^|[\s,.!?])(છે|છું|છો|શું|સારું|સાચું|પૈસા|નથી|પેલો|ચાલો|અહીં)(?=$|[\s,.!?])/); });
  it('covers every moment each customer can reach', () => {
    const has = (c: string, e: string, k?: string) => dialogue.some(l => l.speaker === c && l.event === e && (!k || !('for' in l) || l.for === k));
    for (const c of C) {
      const kinds = [...new Set(Object.keys(c.orders).map(id => P(id)!.kind))], adult = Object.keys(c.orders).some(id => P(id)!.adult && P(id)!.kind === 'mava');
      const ev = ['greet', 'waiting', 'wrongItem', 'noStock', 'pay', 'leave', 'darkness', ...(c.id === 'kana' ? ['kanaExtra', 'kanaNone', 'kanaBack', 'kanaFree', 'kanaDebt'] : ['orderEnd', 'also', 'shortChange', 'extraChange', 'chocolate']), ...(kinds.includes('paan') ? ['missing'] : []), ...(adult ? ['wrongSpice', 'muchChuno'] : [])];
      for (const e of ev) expect(has(c.id, e), c.id + ' ' + e).toBe(true);
      for (const k of kinds) for (const e of ['order', 'happy', 'okay', 'angry']) if (!(k === 'shelf' && e === 'angry')) expect(has(c.id, e, k), `${c.id} ${e} ${k}`).toBe(true);
    }
    for (const e of ['hired', 'fetch', 'fetched']) expect(has('chhotu', e)).toBe(true); for (const s of ['ashwin', 'nirav', 'mukesh']) for (const e of ['shopHi', 'shopTalk', 'shopBye']) expect(has(s, e), s + ' ' + e).toBe(true); for (const [s, e] of [['ashwin', 'spray'], ['ashwin', 'tulsi'], ['nirav', 'check'], ['nirav', 'cert'], ['mukesh', 'market'], ['mukesh', 'lend'], ['mukesh', 'shopSold'], ['dukandar', 'soda'], ['dukandar', 'askBig'], ['dukandar', 'askAshwin'], ['dukandar', 'askNirav'], ['dukandar', 'askMukesh']] as const) expect(has(s, e), s + ' ' + e).toBe(true);
    for (const c of C) { if (c.payment.upi) for (const e of ['payUpi', ...(c.payment.fakeUpi ? [] : ['upiShow', 'upiDoubt', 'upiTrust'])]) expect(has(c.id, e), c.id + ' ' + e).toBe(true); if (c.payment.fakeUpi) for (const e of ['upiShow', 'fakeShame', 'fakeWin']) expect(has(c.id, e), c.id + ' ' + e).toBe(true); }
    for (const e of ['upiWait', 'upiTrust', 'upiCash', 'upiLate', 'fakeCaught', 'fakeLost']) expect(has('dukandar', e), e).toBe(true); expect(has('box', 'paid')).toBe(true);
  });
  it('keeps the same blanks in all three languages', () => { const v = (s: string) => (s.match(/\{\w\}/g) ?? []).sort().join(); for (const l of dialogue) { expect(v(l.en), l.id).toBe(v(l.gu)); expect(v(l.hi), l.id).toBe(v(l.gu)); } });
  it('has unique ids', () => expect(new Set(dialogue.map(l => l.id)).size).toBe(dialogue.length));
});
describe('MojPay', () => {
  const by = (id: string) => C.find(c => c.id === id)!;
  it('shares add up, children and the Master pay cash', () => { for (const c of C) { const p = c.payment; expect(p.cash + p.upi + p.udhaar + p.fakeUpi, c.id).toBeCloseTo(1); if (c.isMinor || c.id === 'kana') expect(p.cash).toBe(1); } expect(C.filter(c => c.payment.fakeUpi).map(c => c.id)).toEqual(['viki']); });
  it('nothing gets stuck or faked on the first day', () => { for (const c of C) for (let i = 0; i < 400; i++) expect(['cash', 'upi']).toContain(payWay(c, 1, true)); });
  it('later, about one payment in eight is late and only Viki cheats', () => { const n = { cash: 0, upi: 0, late: 0, fake: 0, udhaar: 0 }; for (let i = 0; i < 20000; i++) n[payWay(by('jigo'), 5, false)]++; expect(n.fake).toBe(0); expect(n.late / (n.late + n.upi)).toBeGreaterThan(0.09); expect(n.late / (n.late + n.upi)).toBeLessThan(0.15); let f = 0; for (let i = 0; i < 5000; i++) { const w = payWay(by('viki'), 5, true); expect(w).not.toBe('late'); if (w === 'fake') f++; } expect(f / 5000).toBeGreaterThan(0.5); });
  it('a true screen matches the shop, a fake one has exactly one mistake', () => {
    const wrong = (s: Slip, price: number) => [s.app !== 'મોજPay', s.amount !== price, s.shop !== 'મારી દુકાન', s.old].filter(Boolean).length, seen = new Set<string>();
    for (let p = 5; p <= 120; p += 5) for (let i = 0; i < 60; i++) { expect(wrong(makeSlip(p, 'મારી દુકાન', ['અ', 'બ'], false, 9), p)).toBe(0); const f = makeSlip(p, 'મારી દુકાન', ['અ', 'બ'], true, 9); expect(wrong(f, p)).toBe(1); seen.add(f.clue!); expect(wrong(makeSlip(p, 'મારી દુકાન', ['મારી દુકાન'], true, 2), p)).toBe(1); }
    expect(seen.size).toBe(4);
  });
});
describe('shop levels', () => {
  it('starts free and every step costs more and gives more', () => { expect(LEVELS.map(l => l.id)).toEqual([1, 2, 3, 4]); expect(LEVELS[0]).toMatchObject({ cost: 0, rep: 0 }); for (let i = 1; i < 4; i++) for (const k of ['cost', 'rep', 'rent', 'customers', 'second'] as const) expect(LEVELS[i]![k], k).toBeGreaterThan(LEVELS[i - 1]![k]); });
  it('every level sells something new, and the top sells everything', () => { for (const e of ['full', 'family'] as const) { for (let l = 2; l <= 4; l++) expect(sold(e, l).length).toBeGreaterThan(sold(e, l - 1).length); expect(sold(e, 4)).toEqual(forEdition(e)); } });
  it('customers only order what this level sells, and pay its prices', () => { for (let l = 1; l <= 4; l++) for (const c of C) for (let i = 0; i < 150; i++) { const o = pickOrder(c, 'full', l); expect(o.items.length).toBeGreaterThan(0); for (const it of o.items) { expect(it.product.level).toBeLessThanOrEqual(l); expect(it.price).toBe(priceOf(it.product, l)); } expect(o.price).toBe(o.items.reduce((a, x) => a + x.price * x.qty, 0)); expect(o.price % 5).toBe(0); expect(o.price).toBeLessThanOrEqual(700); } });
  it('the wholesaler only offers what the shop can use', () => { expect(stockFor('full', 1).map(s => s.id)).not.toContain('kulfi'); expect(stockFor('full', 1).map(s => s.id)).not.toContain('special'); expect(stockFor('full', 2).map(s => s.id)).toContain('special'); for (let l = 1; l <= 4; l++) for (const p of sold('full', l)) for (const k of Object.keys(p.uses)) expect(stockFor('full', l).some(s => s.id === k), k).toBe(true); });
  it('needs both the money and the good name', () => { expect(nextLevel(1, 5000, 10)!.ready).toBe(false); expect(nextLevel(1, 10, 90)!.ready).toBe(false); expect(nextLevel(1, LEVELS[1]!.cost, LEVELS[1]!.rep)!.ready).toBe(true); expect(nextLevel(4, 1e6, 100)).toBeNull(); });
  it('respect stays between 0 and 100', () => { let r = 0; for (let i = 0; i < 2000; i++) r = addRep(r, 2); expect(r).toBeLessThanOrEqual(100); expect(r).toBeGreaterThan(95); expect(addRep(3, -8)).toBe(0); expect(customersFor(1, 0)).toBe(levelOf(1).customers); expect(customersFor(4, 100)).toBe(levelOf(4).customers + 2); });
});
describe('credit', () => {
  const d = (amount: number, tries = 0): Debt => ({ amount, day: 1, tries, asked: 0 });
  it('nobody asks for credit on the first day, and only Mansukh does it all the time', () => { for (const c of C) for (let i = 0; i < 300; i++) expect(payWay(c, 1, false)).not.toBe('udhaar'); const rate = (id: string) => { let n = 0; for (let i = 0; i < 4000; i++) if (payWay(C.find(c => c.id === id)!, 5, false) === 'udhaar') n++; return n / 4000; }; expect(rate('mansukh')).toBeGreaterThan(0.7); for (const id of ['bholo', 'bhikhukaka', 'rameshbhai']) { expect(rate(id)).toBeGreaterThan(0.03); expect(rate(id)).toBeLessThan(0.15); } expect(rate('tino')).toBe(0); });
  it('never collects more than was written', () => { for (const who of ['mansukh', 'bholo']) for (const how of ['soft', 'loud', 'wedding'] as const) for (const a of [5, 15, 20, 45, 130]) for (let i = 0; i < 200; i++) { const r = ask(who, how, d(a, i % 6)); expect(r.pays).toBeGreaterThanOrEqual(0); expect(r.pays).toBeLessThanOrEqual(a); expect(r.pays % 5).toBe(0); expect(r.rep).toBeLessThanOrEqual(0); } });
  it('a wedding always works, shouting costs respect, politeness never does', () => { for (let i = 0; i < 100; i++) { expect(ask('mansukh', 'wedding', d(60)).pays).toBe(60); expect(ask('bholo', 'loud', d(60)).rep).toBeLessThan(0); expect(ask('mansukh', 'soft', d(60)).rep).toBe(0); expect(ask('bhikhukaka', 'soft', d(60)).pays).toBe(60); } let n = 0; for (let i = 0; i < 3000; i++) if (ask('mansukh', 'soft', d(60)).pays === 0) n++; expect(n / 3000).toBeGreaterThan(0.3); });
  it('has a wedding every third evening', () => { expect([1, 2, 3, 4, 5, 6].map(weddingOn)).toEqual([false, false, true, false, false, true]); });
  it('has words for asking and for every answer', () => { const has = (c: string, e: string) => dialogue.some(l => l.speaker === c && l.event === e); for (const e of ['creditYes', 'creditNo', 'askSoft', 'askLoud', 'askWedding', 'collectGot', 'collectPart', 'collectNone', 'up2', 'up3', 'up4']) expect(has('dukandar', e), e).toBe(true); for (const c of C.filter(c => c.payment.udhaar)) for (const e of ['askCredit', 'creditYes', 'creditNo', 'softPay', 'loudPay', 'weddingPay', ...(c.id === 'mansukh' ? ['softNo', 'loudNo', 'creditGo'] : ['debtBack'])]) expect(has(c.id, e), c.id + ' ' + e).toBe(true); });
});
describe('the bank', () => {
  it('every loan costs a little more than it gives, and bigger ones need a better name', () => { LOANS.forEach((l, i) => { const all = l.emi * l.days; expect(all).toBeGreaterThan(l.amount); expect(all).toBeLessThan(l.amount * 1.2); if (i) { expect(l.amount).toBeGreaterThan(LOANS[i - 1]!.amount); expect(l.rep).toBeGreaterThan(LOANS[i - 1]!.rep); } }); expect(LOANS[0]!.rep).toBe(0); });
  it('takes one instalment an evening from the next day on, and stops at the last one', () => { const l = newLoan(LOANS[0]!, 4); expect(instalment(l, 4, 999).pays).toBe(0); let day = 5, paid = 0; while (l.left) { const r = instalment(l, day++, 999); expect(r.pays).toBe(l.emi); expect(r.over).toBe(l.left === 1); paid += r.pays; l.left--; } expect(paid).toBe(LOANS[0]!.emi * LOANS[0]!.days); expect(instalment(l, 99, 999).pays).toBe(0); expect(instalment(null, 5, 999).late).toBe(false); });
  it('never takes money that is not there', () => { const l = newLoan(LOANS[1]!, 1), r = instalment(l, 2, l.emi - 1); expect(r).toEqual({ pays: 0, late: true, over: false }); });
  it('paying early is never dearer', () => { for (const p of LOANS) for (let n = 1; n <= p.days; n++) expect(payoff({ ...newLoan(p, 1), left: n })).toBeLessThanOrEqual(p.emi * n + 2); });
  it('has words for the bank, the walk and the exam', () => { const has = (c: string, e: string) => dialogue.some(l => l.speaker === c && l.event === e); for (const e of ['bankHello', 'loanYes', 'loanNo', 'loanOver', 'emiMiss', 'bankBye']) expect(has('manager', e), e).toBe(true); for (const e of ['goOut', 'comeIn', 'bringOut', 'cow', 'cowGone', 'cowFeed', 'water', 'tea', 'bankHello', 'loanThanks', 'emiMiss', 'loanOver', 'gathiya']) expect(has('dukandar', e), e).toBe(true); for (const c of C) expect(has(c.id, 'waitOut'), c.id).toBe(true); for (const id of ['bhikhukaka', 'rameshbhai', 'bholo', 'gauri', 'jigo']) for (const e of ['askOut', 'gotOut', 'comeIn']) expect(has(id, e), id + ' ' + e).toBe(true); for (const e of ['exam', 'examTwo', 'examThree', 'examOver', 'examA', 'examB', 'examC', 'examD']) expect(has('kana', e), e).toBe(true); });
});
describe('gathiya and the exam', () => {
  const g = { grams: 100, extras: 2, dust: 1, wrong: 0, seconds: 7 };
  it('sells gathiya loose in three kinds, never in a packet', () => { const p = P('gathiya'); expect(p.make).toBe('gathiya'); expect(p.varieties).toHaveLength(3); for (const v of p.varieties!) expect(v.gu + v.en).not.toMatch(/પડીક|પેકેટ|pack/i); });
  it('a full hundred grams with everything is perfect; mistakes cost marks', () => { expect(scoreGathiya(g).total).toBe(100); for (const bad of [{ grams: 60 }, { grams: 140 }, { extras: 0 }, { dust: 0 }, { wrong: 2 }, { seconds: 30 }]) expect(scoreGathiya({ ...g, ...bad }).total).toBeLessThan(95); });
  it('grades and sums stay between 0 and 100', () => { expect([100, 90, 89, 70, 69, 45, 44, 0].map(gradeOf).join('')).toBe('AABBCCDD'); expect(scoreSum(0, 5)).toBe(100); expect(scoreSum(3, 200)).toBe(0); });
  it('only understands honest marks in a link', () => { expect(dareIn('#exam-87')).toBe(87); for (const h of ['', '#dev', '#exam-', '#exam-101', '#exam-8x', '#exam-<b>', '#exam--5']) expect(dareIn(h)).toBeNull(); });
});
describe('settings', () => {
  it('keeps the village and the banner, and repairs them', () => { const d = clean(null); expect(d.village).toBe('કણકિયા'); expect(d.wall.a).toBe(''); const s = clean({ village: ' રામપરા ', wall: { a: 'અ'.repeat(80), b: 5 } }); expect(s.village).toBe('રામપરા'); expect(s.wall.a.length).toBeLessThanOrEqual(26); expect(typeof s.wall.b).toBe('string'); expect(clean({ village: '', wall: 'x' }).village).toBe('કણકિયા'); });
  it('repairs anything it is given', () => { for (const x of [null, 5, 'x', [], {}, { villages: 'a', shops: [1, null, 'મારી દુકાન'], owner: { look: 99, color: 'red', hat: 'crown' }, music: 7, lang: 'fr' }]) { const s = clean(x); expect(s.villages).toHaveLength(3); expect(s.shops).toHaveLength(5); expect(s.shops.every(n => n.length > 0)).toBe(true); expect([1, 2, 3, 4, 5]).toContain(s.owner.look); expect(s.music).toBeLessThanOrEqual(1); expect(s.lang).toBe('gu'); expect(s.pace).toBe(1); expect('kana' in s).toBe(false); } expect(clean({ shops: [1, null, 'મારી દુકાન'] }).shops[2]).toBe('મારી દુકાન'); });
  it('cuts names that are too long for a board', () => expect(clean({ shop: 'અ'.repeat(90) }).shop.length).toBeLessThanOrEqual(26));
});
describe('Hindi', () => {
  it('has Hindi for every piece of interface text', () => { const src = import.meta.glob('../src/{ui,game,core}/**/*.ts', { query: '?raw', import: 'default', eager: true }) as Record<string, string>; const miss: string[] = []; for (const s of Object.values(src)) for (const m of s.matchAll(/\{ gu: '((?:[^'\\]|\\.)*)', en: '(?:[^'\\]|\\.)*'(, hi)?/g)) if (!m[2] && !(m[1]! in HI)) miss.push(m[1]!); expect(miss).toEqual([]); });
  it('names every product, stock item and customer in Hindi', () => { for (const x of [...PRODUCTS, ...STOCK, ...C]) expect(x.name.hi, x.id).toBeTruthy(); for (const p of PRODUCTS) for (const v of p.varieties ?? []) expect(v.hi, v.en).toBeTruthy(); });
});
