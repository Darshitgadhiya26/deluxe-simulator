import * as THREE from 'three';
import cfg from '../data/config.json';
import type { StockItem, Text2 } from '../data/types';
import { Person, loadModel } from '../people/person';
import { wearGlasses, wearStethoscope } from '../people/wear';
import { ROOM_AT, type Room, type RoomId, buildRoom } from '../world/rooms';
import { EDITION } from '../core/edition';
import type { Game } from './game';
import { breakNote, stockFor, suggest } from './rules';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ME = 'dukandar', C = cfg.visit;
type Who = 'ashwin' | 'nirav' | 'mukesh';
/** The three shops across the road, their owners, and which board in Settings carries their name. */
export const SHOPS: Record<RoomId, { who: Who; name: Text2; board: number; ask: 'askAshwin' | 'askNirav' | 'askMukesh' }> = {
  agro: { who: 'ashwin', name: { gu: 'અશ્વિનભાઈ', en: 'Ashwinbhai', hi: 'अश्विनभाई' }, board: 0, ask: 'askAshwin' },
  clinic: { who: 'nirav', name: { gu: 'ડૉ. નીરવભાઈ', en: 'Dr. Niravbhai', hi: 'डॉ. नीरवभाई' }, board: 2, ask: 'askNirav' },
  store: { who: 'mukesh', name: { gu: 'મુકેશભાઈ', en: 'Mukeshbhai', hi: 'मुकेशभाई' }, board: 1, ask: 'askMukesh' },
};
interface Choice { t: Text2; go: () => void }

/** Going into a shop, talking with the owner, and buying something useful. */
export class ShopVisit {
  private rooms: Partial<Record<RoomId, Room>> = {}; private men: Partial<Record<RoomId, Person>> = {}; at: RoomId | null = null; private from: { view: Game['view']; tube: THREE.Vector3; bulb: THREE.Vector3; hour: number } | null = null; private shopping = false; private back: () => void = () => {};
  constructor(private g: Game) {}
  host(who: string): { p: Person; name: Text2 } | null { const id = this.at; if (!id || SHOPS[id].who !== who || this.g.view !== 'inside') return null; return { p: this.men[id]!, name: SHOPS[id].name }; }
  private async build(id: RoomId) {
    const g = this.g; let r = this.rooms[id]; if (!r) { r = this.rooms[id] = buildRoom(g.E, id); g.E.scene.add(r.group); r.group.visible = false; } r.setName(g.set.shops[SHOPS[id].board]!); if (this.men[id]) return;
    const m = await loadModel(`${g.base}models/${SHOPS[id].who}.json`); g.E.adopt(m, false, 0.95); const p = (this.men[id] = new Person(m, g.clips)); if (id === 'clinic') { wearGlasses(p, g.E); wearStethoscope(p, g.E); } p.root.position.copy(r.man); g.E.scene.add(p.root); g.E.probeHide.push(p.root); p.root.visible = false;
  }
  /** `back` runs when he is out on the road again. */
  enter(id: RoomId, back: () => void) {
    const g = this.g, E = g.E, S = SHOPS[id]; if (this.from) return; this.from = { view: g.view, tube: E.tube.position.clone(), bulb: E.bulb.position.clone(), hour: g.hour }; this.back = back; g.snd.warm(S.who); g.hud.quiet();
    g.hud.fade(async () => {
      try { await this.build(id); } catch (e) { console.warn('shop', e); this.from = null; back(); return; }
      this.at = id; const r = this.rooms[id]!, p = this.men[id]!, at = ROOM_AT[id]; r.group.visible = p.root.visible = true; g.shop.group.visible = false; g.view = 'inside'; document.body.classList.add('inbank'); g.fovSnap(); E.tube.position.copy(at).add(V(-0.7, 2.6, 0.9)); E.bulb.position.copy(at).add(V(1.3, 2.3, 0.7)); E.tube.intensity = 9; E.bulb.intensity = 4; p.lookAt = at.clone().add(V(0, 1.55, 2)); p.root.rotation.y = 0; p.mood = 0.6; p.play('idle2', 0);
    }, () => { if (!this.at) return; const d = this.say('shopHi', 'talk'); g.after(d * 0.85, () => this.menu()); });
  }
  private say(ev: Parameters<Game['line']>[1], clip = 'talkSoft') { const p = this.men[this.at!]!, d = this.g.line(SHOPS[this.at!].who, ev); p.play(clip, 0.3); this.g.after(d * 0.8, () => p.play('idle2', 0.4)); return d; }
  private pay(n: number) { const g = this.g; if (g.spend(n)) { g.hud.cash(g.cashTotal); g.snd.note(); return true; } g.snd.okay(); g.hud.toast({ gu: 'ગલ્લામાં એટલા પૈહા નથ!', en: 'Not enough money in the cash box!', hi: 'गल्ले में इतने पैसे नहीं हैं!' }); this.menu(); return false; }
  private menu() {
    const g = this.g, id = this.at; if (!id || g.view !== 'inside') return; const S = SHOPS[id], o = g.out, day = g.day, list: Choice[] = [], done = (d: number, t: Text2) => { g.save(); g.hud.toast(t); g.after(d * 0.9, () => this.menu()); };
    if (id === 'agro') {
      if (o.fresh !== day) list.push({ t: { gu: `પાન હાટુ છંટકાવ · ₹${C.spray}`, en: `Spray for betel leaves · ₹${C.spray}`, hi: `पान के लिए छिड़काव · ₹${C.spray}` }, go: () => { if (!this.pay(C.spray)) return; o.fresh = day; done(this.say('spray'), { gu: 'આજ રાતે એકેય પાન નંઈ હુકાય!', en: 'No betel leaf will dry out tonight!', hi: 'आज रात एक भी पान नहीं सूखेगा!' }); } });
      if (!o.green) list.push({ t: { gu: `તુલસીનો છોડ · ₹${C.tulsi}`, en: `Tulsi plant · ₹${C.tulsi}`, hi: `तुलसी का पौधा · ₹${C.tulsi}` }, go: () => { if (!this.pay(C.tulsi)) return; o.green = true; o.plant(); g.fame(3); done(this.say('tulsi', 'talkFun'), { gu: 'દુકાનના આંગણે તુલસી રોપાઈ! આબરૂ વધી', en: 'The tulsi stands in front of your shop! Respect went up', hi: 'दुकान के आँगन में तुलसी लग गई! इज़्ज़त बढ़ी' }); } });
    } else if (id === 'clinic') {
      if (!o.fit) list.push({ t: { gu: `તબિયત તપાસો · ₹${C.check}`, en: `Get a check-up · ₹${C.check}`, hi: `जाँच कराओ · ₹${C.check}` }, go: () => { if (!this.pay(C.check)) return; o.fitDay = day; done(this.say('check', 'nod'), { gu: 'તબિયત ટનાટન! આજ ગ્રાહક વધારે વાટ જોહે', en: 'Fit as a fiddle! Customers will wait longer today', hi: 'तबीयत बढ़िया! आज ग्राहक ज़्यादा इंतज़ार करेंगे' }); } });
      if (day >= o.cert + C.certDays) list.push({ t: { gu: `ચોખ્ખાઈનું સર્ટિફિકેટ · ₹${C.cert}`, en: `Cleanliness certificate · ₹${C.cert}`, hi: `सफ़ाई का सर्टिफ़िकेट · ₹${C.cert}` }, go: () => { if (!this.pay(C.cert)) return; o.cert = day; g.fame(4); done(this.say('cert', 'talkFun'), { gu: 'ચોખ્ખી દુકાન, મોટી આબરૂ!', en: 'A clean shop, a good name! Respect went up', hi: 'साफ़ दुकान, बड़ी इज़्ज़त!' }); } });
    } else list.push({ t: { gu: 'માલ લેવો સે', en: 'Buy goods', hi: 'माल लेना है' }, go: () => this.market() });
    list.push({ t: { gu: 'બે વાતું કરો', en: 'Have a chat', hi: 'दो बातें करो' }, go: () => { const a = g.line(ME, S.ask); g.after(a * 0.85, () => { const d = this.say('shopTalk', 'talkFun'); g.after(d * 0.95, () => this.menu()); }); } }, { t: { gu: 'આવજો!', en: 'Bye!', hi: 'चलता हूँ!' }, go: () => { const d = this.say('shopBye', 'nod'); g.after(Math.min(d * 0.75, 3), () => this.leave()); } });
    g.hud.ask({ text: { gu: `${S.name.gu} હારે હું કરવું સે?`, en: `What do you want from ${S.name.en}?`, hi: `${S.name.hi} से क्या काम है?` }, opts: list.map(x => x.t) }, i => { g.snd.click(620); list[i]!.go(); });
  }
  /** Straight from the store it is a little cheaper than by phone. */
  private market() {
    const g = this.g, items: StockItem[] = stockFor(EDITION, g.level).map(s => ({ ...s, price: Math.round(s.price * C.off) })), full = suggest(EDITION, g.stock, g.funds - 60, g.level); this.shopping = true;
    g.hud.market({ who: g.set.shops[1]!, helper: null, line: { gu: 'આંય આવો તો દહ ટકા ઓછું!', en: 'Come here yourself and it is ten percent less!', hi: 'यहाँ आओ तो दस प्रतिशत कम!' }, items, stock: g.stock, cash: g.cashTotal, moj: g.moj, plan: full, dried: 0, tap: () => g.snd.click(620), bank: null }, (buy, small) => {
      const cost = items.reduce((a, s) => a + (buy[s.id] ?? 0) * s.price, 0); if (cost && !g.spend(cost)) return; for (const s of items) g.stock[s.id] = (g.stock[s.id] ?? 0) + (buy[s.id] ?? 0) * s.pack; if (small) breakNote(g.till); this.shopping = false; g.hud.market(null); g.hud.cash(g.cashTotal); g.save(); if (!cost) { this.menu(); return; }
      g.snd.note(); g.after(0.3, () => g.snd.thud()); const d = this.say('shopSold', 'talkFun'); g.hud.toast({ gu: `₹${cost}નો માલ દુકાને પૂગી ગ્યો!`, en: `Goods for ₹${cost} are in your shop!`, hi: `₹${cost} का माल दुकान पहुँच गया!` }); g.after(d * 0.9, () => this.menu());
    });
  }
  private leave() {
    const g = this.g, E = g.E, f = this.from!; g.hud.fade(() => { const id = this.at!; this.rooms[id]!.group.visible = this.men[id]!.root.visible = false; this.at = null; g.shop.group.visible = true; E.tube.position.copy(f.tube); E.bulb.position.copy(f.bulb); E.setPower(g.dark ? 0 : 1); g.view = f.view; document.body.classList.remove('inbank'); g.fovSnap(); this.from = null; this.back(); });
  }
  update(dt: number) { const g = this.g, id = this.at; if (!id || g.view !== 'inside') return; this.rooms[id]!.update(g.t); this.men[id]!.update(dt); }
  eye(pos: THREE.Vector3, at: THREE.Vector3, narrow: boolean, t: number) { const s = Math.sin(t * 0.4) * 0.03, o = ROOM_AT[this.at ?? 'agro']; if (narrow) { pos.copy(o).add(V(0.02 + s, 1.62, 2.5)); at.copy(o).add(V(0, 1.12, -0.9)); } else { pos.copy(o).add(V(0.05 + s, 1.62, 2.55)); at.copy(o).add(V(this.shopping ? 0.42 : 0.05, 1.34, -0.9)); } }
}
