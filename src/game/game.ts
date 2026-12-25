import * as THREE from 'three';
import type { Engine } from '../core/engine';
import type { Audio } from '../core/audio';
import { type Settings, saveSettings } from '../core/settings';
import { EDITION, isFull } from '../core/edition';
import cfg from '../data/config.json';
import customers from '../data/customers.json';
import type { Customer, DialogueEvent, Kind, Text2 } from '../data/types';
import { SKIN, makeOwner } from '../people/dress';
import { type Clips } from '../people/clips';
import type { Crowd } from '../people/crowd';
import type { Hand } from '../people/hands';
import { Person, loadModel } from '../people/person';
import { wearChaniyo, wearGlasses, wearPagdi } from '../people/wear';
import type { Zone } from '../world/shop';
import type { Street } from '../world/street';
import { place, signs } from '../world/signs';
import { tex, grime, text } from '../world/textures';
import { DENOM, type Hud, type Tray } from '../ui/hud';
import { BankVisit } from './bankvisit';
import { Dialogue, setVillage, villageName } from './dialogue';
import { Exam } from './exam';
import { Flame } from './fire';
import { GathiyaCraft } from './gathiya';
import { SodaCraft } from './soda';
import { ShopVisit } from './shopvisit';
import { MavaCraft } from './mava';
import { Outside } from './outside';
import { PaanCraft } from './paan';
import { Share } from './share';
import { type Ask, type Book, billOf, countWords, handMade, trim, scoreSoda, type Item, type Loan, type Order, type PayWay, type Score, type Slip, type Stock, PRODUCTS, addRep, ask, breakNote, canSell, combine, costOf, customersFor, inStock, itemWords, levelOf, makeChange, makeItem, makeSlip, nextLevel, overnight, owedIn, payOut, payWay, pickOrder, scoreGathiya, scoreMava, scorePaan, scoreShelf, startStock, stockFor, suggest, pieces, tender, use, weddingOn } from './rules';
import { type Shop as ShopT, buildShop } from '../world/shop';
import { Confetti, WED, type Wedding, buildWedding } from '../world/wedding';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, rad = THREE.MathUtils.degToRad;
const HOME = V(0, 1.56, 0.44), STAND = V(0, 0, -1.6), LIST = customers as unknown as Customer[];
const NOTE: Record<number, [string, string]> = { 500: ['#6d7276', '#a9afb2'], 200: ['#d9761f', '#f4b05e'], 100: ['#7a68b3', '#b3a5de'], 50: ['#1d92a3', '#74d0da'], 20: ['#8a9a28', '#c4d45a'], 10: ['#8a5529', '#c7935f'] };
/** where each shelf item is held, above its base */
const GRIP: Record<string, number> = { gathiya: 0.018, icepop: 0.06, kulfi: 0.03, icecream: 0.03, shrikhand: 0.028, cold: 0.1, wafer: 0.13, chocolate: 0.012, ...(isFull ? { cigarette: 0.05, bidi: 0.04, padiki: 0.06 } : {}) };
interface Spot { id: string; label: Text2; pos: THREE.Vector3; at: THREE.Vector3; w: number; h: number }
const SPOT: Record<string, Spot> = {
  left: { id: 'left', label: { gu: 'ડાબું કબાટ', en: 'Left shelf' }, pos: V(-0.36, 1.5, 0.08), at: V(-1.72, 1.42, 0.0), w: 0.64, h: 0.42 },
  front: { id: 'front', label: { gu: 'સામે', en: 'Front' }, pos: V(0, 1.6, 0.62), at: V(0, 1.5, -0.98), w: 1.64, h: 0.56 },
  frontL: { id: 'frontL', label: { gu: 'સામે ડાબે', en: 'Front left' }, pos: V(-0.8, 1.55, 0.25), at: V(-1.4, 1.58, -0.98), w: 0.27, h: 0.5 },
  frontR: { id: 'frontR', label: { gu: 'સામે જમણે', en: 'Front right' }, pos: V(0.75, 1.55, 0.25), at: V(1.27, 1.41, -0.9), w: 0.36, h: 0.7 },
  right: { id: 'right', label: { gu: 'ફ્રિજ', en: 'Fridge' }, pos: V(-0.1, 1.3, 0.12), at: V(1.35, 0.95, -0.02), w: 0.34, h: 0.8 },
  icebox: { id: 'right', label: { gu: 'બરફની પેટી', en: 'Ice box' }, pos: V(-0.12, 1.62, 0.1), at: V(1.36, 0.8, -0.02), w: 0.46, h: 0.42 },
  freezer: { id: 'freezer', label: { gu: 'આઈસ્ક્રીમ', en: 'Ice cream' }, pos: V(0.72, 1.66, 0.74), at: V(1.4, 0.7, 0.8), w: 0.4, h: 0.32 },
};
/** where somebody waits who does not want to come up to the counter */
const ROAD = V(-0.5, -0.12, -4.35);
const COLD = ['icepop', 'kulfi', 'icecream', 'shrikhand'], POST = V(1.42, 0, -1.7);
const DUKANDAR = 'dukandar', ALL = location.hash.includes('all');
type View = 'title' | 'owner' | 'intro' | 'home' | 'craft' | 'pick' | 'fire' | 'show' | 'wed' | 'walk' | 'bank' | 'inside' | 'reel';
interface Save { v: 5; /** the bigger cash box has been given */ box?: 1; day: number; till: Tray; stock: Stock; bought: number; hired: number; moj: number; met: string[]; level: number; rep: number; book: Book; away: Record<string, number>; owe: number; loan?: Loan | null; /** the tulsi in front of the shop, and the day of the last certificate */ green?: boolean; cert?: number }
export interface MojEntry { name: Text2; amount: number; at: number }
export interface Visit { /** he stands at an empty counter */ wait?: boolean; /** wants it brought outside */ out?: boolean; /** has already said thank you */ quiet?: boolean; c: Customer; p: Person; o: Order; i: number; scores: Score[]; goods: { o: THREE.Object3D; lift: number }[]; patience: number; max: number; waitSaid: number; mood: number; guide: boolean; wrong: number; t0: number; paid?: number; /** how they pay; the test tools may set it */ way?: PayWay; slip?: Slip; /** money that was trusted and is still on its way */ owed?: boolean; cheated?: boolean; sc?: ReturnType<typeof combine> }
const KEY = 'deluxe-sim-1';
type OldSave = Partial<Omit<Save, 'v' | 'met'>> & { v: number; met?: boolean | string[]; name?: string; lang?: 'gu' | 'en'; debt?: number };
const num = (x: unknown, d: number, lo = 0, hi = 1e7) => (Number.isFinite(Number(x)) && x !== null && x !== undefined && x !== '' ? Math.min(hi, Math.max(lo, Number(x))) : d);
/** Which shop to build first: the saved one, or the deluxe one as a picture for somebody new. */
export function firstLevel(): number { try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OldSave | null; if (s && [1, 2, 3, 4, 5].includes(s.v)) return ALL ? 4 : s.v < 5 ? 3 : Math.round(num(s.level, 1, 1, 4)); } catch { /* new */ } return ALL ? 4 : 3; }

export class Game {
  /** 1 galla, 2 proper shop, 3 deluxe, 4 AC deluxe */
  level = 1; rep: number = cfg.rep.start; book: Book = {}; away: Record<string, number> = {}; owe = 0; perDay = 8; newFor = 0; wed?: Wedding; confetti: Confetti; showT = 0; plateOn = false;
  craft: MavaCraft; paan: PaanCraft; gath: GathiyaCraft; soda: SodaCraft; out: Outside; bank: BankVisit; shops: ShopVisit; exam: Exam; share: Share; list = LIST; /** the player's own banner */ pic: HTMLImageElement | null = null; /** customers may come */ open = false; /** runs after every picture, for the film */ painted: ((dt: number) => void) | null = null; crowd: Crowd | null = null; people = new Map<string, Person>(); view: View = 'title'; day = 1; till: Tray = {}; stock: Stock = startStock(EDITION); hour = cfg.openHour + 0.0; busy = false;
  cur?: Visit; spot = 'front'; dark = 0; paused = false; saved = false; owner?: Person; helper?: Person;
  /** the day Chhotu was last paid for */
  hired = 0; /** money in the MojPay account, today's list, and whether Viki has been here */ moj = 0; mojLog: MojEntry[] = []; met: string[] = []; upiSeen = false; look = 0; lookNow = 0; /** when the last sentence ends */ spoken = 0; phone: THREE.Group; screen: THREE.MeshBasicMaterial; pics: { scan: THREE.Texture; done: THREE.Texture }; goodwill = false; kanaAt = 4; feedT = 0; ownerRun = 0;
  dlg = new Dialogue(); stats = this.zero(); lastId = ''; t = 0; timers: { at: number; f: () => void }[] = []; bought = 1; cutAt = -1; fireShown = false; slow = 1;
  camP = V(3.4, 1.9, -9.6); camQ = new THREE.Quaternion(); fov = 50; yaw = 0; pitch = 0; introT = 0; dragging = false; lx = 0; ly = 0; sx = 0; sy = 0; lean: THREE.Vector3 | null = null; craftCam: { pos: THREE.Vector3; at: THREE.Vector3; w: number };
  note: THREE.Mesh; carton: THREE.Mesh; noteTex = new Map<number, THREE.Texture>(); flame = new Flame(); calm = matchMedia('(prefers-reduced-motion: reduce)').matches; bulbAt: THREE.Vector3;

  constructor(public E: Engine, public hud: Hud, public snd: Audio, public shop: ShopT, public street: Street, public hands: { left: Hand; right: Hand }, public set: Settings, public base: string, public clips: Clips) {
    this.craft = new MavaCraft(E, snd, hands.left, hands.right, hud); E.scene.add(this.craft.root, this.flame.group); E.probeHide.push(this.craft.root); this.paan = new PaanCraft(E, snd, hands.left, hands.right, hud, this.craft.root); this.gath = new GathiyaCraft(E, snd, hands.left, hands.right, hud, this.craft.root); this.soda = new SodaCraft(E, snd, hands.left, hands.right, hud, this.craft.root); this.craftCam = this.craft.cam; this.bulbAt = E.bulb.position.clone();
    this.note = new THREE.Mesh(new THREE.PlaneGeometry(0.146, 0.066, 8, 1), E.mat({ color: '#fff', roughness: 0.8, side: THREE.DoubleSide })); const p = this.note.geometry.attributes.position!; for (let i = 0; i < p.count; i++) p.setZ(i, Math.cos(p.getX(i) * 22) * 0.006); this.note.geometry.computeVertexNormals(); this.note.castShadow = true; this.note.visible = false;
    this.carton = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.26, 0.32), E.mat({ map: signs.carton(), roughness: 0.9 })); this.carton.castShadow = this.carton.receiveShadow = true; this.carton.visible = false; E.scene.add(this.note, this.carton);
    this.confetti = new Confetti(E, 170, { at: V(0, 0, -3), w: 7, d: 4, top: 5 }); E.scene.add(this.confetti.im); this.pics = { scan: signs.phone(false), done: signs.phone(true) }; this.screen = new THREE.MeshBasicMaterial({ map: this.pics.scan, toneMapped: false }); this.phone = new THREE.Group(); { const b = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.156, 0.009), E.mat({ color: '#1d2230', roughness: 0.25, metalness: 0.5 })), s = new THREE.Mesh(new THREE.PlaneGeometry(0.068, 0.148), this.screen), l = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.034, 0.003), E.mat({ color: '#0a0b10', roughness: 0.15, metalness: 0.7 })); b.castShadow = true; s.position.z = 0.0051; l.position.set(0.018, 0.053, -0.0055); this.phone.add(b, s, l); } this.phone.visible = false; E.scene.add(this.phone);
    street.onVehicle = (k, x) => { if (this.view === 'title') return; const near = 0.75 - Math.min(0.4, Math.abs(x) * 0.02); if (k === 'bike') snd.bike(near); else snd.honk(k, near); };
    this.out = new Outside(this); this.bank = new BankVisit(this); this.shops = new ShopVisit(this); this.exam = new Exam(this); this.share = new Share(this); this.till = Object.fromEntries(Object.entries(cfg.till)); this.load();
  }
  zero() { return { n: 0, served: 0, happy: 0, sales: 0, cost: 0, lost: 0, missed: 0, best: 0, tips: 0, pay: 0, upi: 0, fake: 0, caught: 0, rent: 0, credit: 0, got: 0, owe: 0, emi: 0, lent: 0 }; }
  get cashTotal() { return DENOM.reduce((a, d) => a + d * (this.till[d] ?? 0), 0); }
  /** cash and MojPay together: what the shop can spend */
  get funds() { return this.cashTotal + this.moj; }
  /** Pays for goods and wages: MojPay money first, then cash. */
  spend(x: number) { const m = Math.min(this.moj, x); if (x > m && !payOut(this.till, x - m)) return false; this.moj -= m; this.hud.moj(this.moj); return true; }
  load() {
    if (ALL) this.level = 4;
    try {
      const s = JSON.parse(localStorage.getItem(KEY) ?? 'null') as OldSave | null; if (!s || ![1, 2, 3, 4, 5].includes(s.v)) { this.stock = startStock(EDITION, this.level); return; }
      // shops from before the levels already sold nearly everything: they go on as a deluxe paan centre
      this.level = ALL ? 4 : s.v < 5 ? 3 : Math.round(num(s.level, 1, 1, 4)); this.rep = s.v < 5 ? cfg.rep.oldShops : num(s.rep, cfg.rep.start, 0, 100);
      this.day = s.day!; this.till = s.till!; if (!s.box) for (const [d, n] of Object.entries(cfg.till)) this.till[+d] = Math.max(this.till[+d] ?? 0, n); this.stock = { ...startStock(EDITION, this.level), ...(s.v > 1 ? s.stock : {}) }; this.bought = s.v > 1 ? s.bought! : s.day!; this.hired = s.hired ?? 0; this.moj = Math.floor(num(s.moj, 0)); this.met = Array.isArray(s.met) ? s.met : s.met ? ['viki'] : [];
      for (const [k, d] of Object.entries(s.book ?? {})) if (LIST.some(c => c.id === k) && num(d?.amount, 0) > 0) this.book[k] = { amount: num(d.amount, 0), day: num(d.day, 1), tries: num(d.tries, 0), asked: num(d.asked, 0) }; if (s.debt) this.book.kana = { amount: s.debt, day: s.day!, tries: 0, asked: 0 }; this.away = { ...(s.away ?? {}) }; this.owe = num(s.owe, 0); this.out.green = s.green === true; this.out.cert = num(s.cert, -9, -9); this.out.plant(); const L = s.loan; if (L && num(L.left, 0) > 0 && num(L.emi, 0) > 0) this.bank.loan = { amount: num(L.amount, 0), emi: num(L.emi, 1), left: Math.round(num(L.left, 1, 1, 60)), missed: num(L.missed, 0), day: num(L.day, 1) }; this.saved = true;
      if (s.v < 3 && s.name) { this.set.shop = /પાન/.test(s.name) ? s.name : s.name + ' પાન સેન્ટર'; this.set.lang = s.lang ?? 'gu'; }
    } catch { this.stock = startStock(EDITION, this.level); /* a fresh start is fine */ }
  }
  save() { this.saved = true; try { localStorage.setItem(KEY, JSON.stringify({ v: 5, box: 1, day: this.day, till: this.till, stock: this.stock, bought: this.bought, hired: this.hired, moj: this.moj, met: this.met, level: this.level, rep: Math.round(this.rep * 100) / 100, book: this.book, away: this.away, owe: this.owe, loan: this.bank.loan, green: this.out.green, cert: this.out.cert } satisfies Save)); } catch { /* storage may be off */ } }
  /** Forgets the old shop and starts again with the little galla. Names, owner and sound settings stay. */
  fresh() { this.day = 1; this.level = ALL ? 4 : 1; this.rep = cfg.rep.start; this.till = Object.fromEntries(Object.entries(cfg.till)); this.stock = startStock(EDITION, this.level); this.bought = 1; this.hired = this.moj = this.owe = 0; this.mojLog = []; this.met = []; this.book = {}; this.away = {}; this.bank.loan = null; }
  /** Puts up the building that belongs to this level. */
  rebuild() {
    if (this.shop.level === this.level) return; const old = this.shop, E = this.E; E.scene.remove(old.group); old.feed.dispose(); E.forget(old.group); this.shop = buildShop(E, this.level); E.scene.add(this.shop.group); this.names(); E.setTime(this.hour);
  }
  /** આબરૂ: what the village thinks of the shop. */
  fame(d: number) { this.rep = addRep(this.rep, d); this.hud.rep(this.rep, this.level); }
  write(id: string, amount: number) { const d = (this.book[id] ??= { amount: 0, day: this.day, tries: 0, asked: 0 }); d.amount += amount; this.stats.credit += amount; this.snd.pen(); this.hud.owed(owedIn(this.book)); }

  /** Puts the player's own names on every board. */
  names() { const S = this.set, moved = place.v !== S.village; place.v = S.village; setVillage(S.village); this.shop.setName(S.shop, S.owner.name); this.street.setNames(S, this.pic); if (moved) { const m = this.carton.material as THREE.MeshStandardMaterial; m.map?.dispose(); m.map = signs.carton(); m.needsUpdate = true; } this.hud.shop(S.shop); saveSettings(S); }
  /** Rebuilds the owner after a change of face or clothes. */
  async dressOwner() {
    const run = ++this.ownerRun, o = this.set.owner; for (const h of [this.hands.left, this.hands.right]) h.dress(o.color, o.pattern, SKIN[o.look]!); const p = await makeOwner(this.E, this.base, this.clips, { ...o }); if (run !== this.ownerRun) return;
    const old = this.owner; if (old) { old.root.removeFromParent(); this.E.probeHide.splice(this.E.probeHide.indexOf(old.root), 1); old.own.forEach(x => x.dispose()); } this.owner = p; this.E.scene.add(p.root); this.E.probeHide.push(p.root); this.placeOwner();
  }
  /** On the first screen he stands in his shop. During play only the CCTV camera sees him. */
  placeOwner() { const p = this.owner; if (!p) return; const ed = this.view === 'owner', play = this.view !== 'title' && this.view !== 'show' && !ed; p.root.position.set(ed ? 0.02 : play ? 0 : -0.12, 0, ed ? -2.1 : play ? 0.5 : -0.12); p.root.rotation.y = Math.PI; p.play(ed ? 'idle' : play ? 'work' : 'idle2', 0.2); p.lookAt = ed ? V(0, 1.55, -5) : null; p.root.traverse(q => q.layers.set(play ? 1 : 0)); }
  editOwner(on: boolean) { this.view = on ? 'owner' : 'title'; for (const id of ['bhikhukaka', 'bholo']) this.people.get(id)!.root.visible = !on; this.placeOwner(); }

  /** resolves when every customer is there */ extras: Promise<void> = Promise.resolve();
  async loadPeople(base: string, clips: Clips, tick: () => void) {
    const add = async (c: Customer) => { const m = await loadModel(`${base}models/${c.model}.json`); this.E.adopt(m, false, 0.95); const p = new Person(m, clips); if (c.id === 'bhikhukaka') wearPagdi(p, this.E); if (c.id === 'keshu') wearPagdi(p, this.E, '#f6f1e4', '#c4301c'); if (c.id === 'gauri') wearChaniyo(p, this.E, { skirt: '#a3151f', veil: '#c98a12', edge: '#7a0f1c', dot: '#fff3cf' }); if (c.id === 'hansa') wearChaniyo(p, this.E, { skirt: '#0f5f66', veil: '#0f6f74', edge: '#e0a92a', dot: '#ffe9b0', head: false }); if (c.id === 'kana') wearGlasses(p, this.E); if (c.id === 'viki') wearGlasses(p, this.E, true); p.walkClip = c.walk; p.walkRate = c.walk === 'walkSlow' ? 1.25 : 1.15; p.root.visible = false; this.E.scene.add(p.root); this.E.probeHide.push(p.root); this.people.set(c.id, p); };
    // the newest customers are fetched while the player is already busy
    const later = ['keshu', 'jadav', 'hansa', 'paresh']; for (const c of LIST) if (!later.includes(c.id)) { await add(c); tick(); }
    this.titlePeople(); this.extras = (async () => { for (const c of LIST) if (later.includes(c.id)) await add(c); })().catch(e => console.warn('customers', e));
  }
  /** someone at the counter for the title picture */
  titlePeople() { const p = this.people.get('bhikhukaka')!; p.root.visible = true; p.root.position.set(0.35, 0, -1.75); p.root.rotation.y = 0.12; p.play('talkSoft', 0); const q = this.people.get('bholo')!; q.root.visible = true; q.root.position.set(-0.75, 0, -1.85); q.root.rotation.y = 0.75; q.play('idle2', 0); }
  async loadHelper() { const m = await loadModel(`${this.base}models/chhotu.json`); this.E.adopt(m, false, 0.95); const p = (this.helper = new Person(m, this.clips)); p.walkRate = 1.45; p.root.visible = false; this.E.scene.add(p.root); this.E.probeHide.push(p.root); if (this.view !== 'title' && this.hired === this.day) this.showHelper(); }

  // ---------- small timeline
  after(s: number, f: () => void) { this.timers.push({ at: this.t + s, f }); }
  line(who: string, ev: DialogueEvent, vars: Record<string, Text2 | string | number> = {}, kind?: Kind): number {
    const l = this.dlg.pick(who, ev, vars, kind); if (!l) return 0; const k = this.cur; if (k && who === k.c.id) this.share.heard(who, k.c.name, l); return this.utter(who, l, [l.say ?? l.gu]);
  }
  /** Says a sentence that is made of one or more recordings, and shows it. */
  utter(who: string, l: Text2, said: string[]): number {
    const clip = this.snd.voiceLen(who, said), me = who === DUKANDAR, k = this.cur;
    // nobody talks over the end of the last sentence: a short wait first
    const left = clip ? this.spoken - this.t : 0, gap = left > 0.05 && left < 1.6 ? left + 0.08 : 0, len = clip ? clip + gap : 0; if (clip) this.spoken = this.t + len; if (gap) this.after(gap, () => this.snd.voice(who, said)); else this.snd.voice(who, said);
    // the next thing waits until the voice has finished; without a voice, until the line can be read
    const wait = (d: number) => (len ? (len + 0.14) / 0.77 : d);
    if (who === 'box') { const b = this.shop.box, d = this.hud.say({ gu: 'મોજPay', en: 'MojPay', hi: 'मोजPay' }, l, () => b.at, true); b.talk = len || 2; if (len) this.hud.hold(false, len); return wait(d); }
    if (me) { const d = this.hud.speak(l); if (len) this.hud.hold(true, len); return wait(d); }
    if (who === 'kalo') { const q = this.crowd?.kalo; if (!q) return 0; const d = this.hud.say({ gu: 'કાળો બકાલી', en: 'Kalo Bakali', hi: 'कालो बकाली' }, l, () => q.headPos(V()).add(V(0.1, 0.2, 0))); if (len) this.hud.hold(false, len); q.play('talkFun', 0.25); q.talkUntil = (q as unknown as { time: number }).time + (len || Math.min(d - 0.6, 3.6)); return wait(d); }
    const host = this.shops.host(who); if (host) { const d = this.hud.say(host.name, l, () => host.p.headPos(V()).add(V(0.1, 0.2, 0))); if (len) this.hud.hold(false, len); host.p.talkUntil = (host.p as unknown as { time: number }).time + (len || Math.min(d - 0.6, 3.6)); return wait(d); }
    const boss = who === 'manager', p = who === 'chhotu' ? this.helper : boss ? (this.view === 'bank' ? this.bank.man : undefined) : k?.p, MAN = { gu: 'મેનેજર સાયબ', en: 'Bank manager', hi: 'मैनेजर साहब' }; if (boss && !p) { const d = this.hud.say(MAN, l, () => null); if (len) this.hud.hold(false, len); return wait(d); } if (!p) return 0; const d = this.hud.say(boss ? MAN : who === 'chhotu' ? { gu: 'છોટુ', en: 'Chhotu', hi: 'छोटू' } : k!.c.name, l, () => p.headPos(V()).add(V(0.1, 0.2, 0))); if (len) this.hud.hold(false, len); p.talkUntil = (p as unknown as { time: number }).time + (len || Math.min(d - 0.6, 3.6)); return wait(d);
  }

  start(name: string) {
    if (this.shop.level !== this.level) { this.hud.shutter({ gu: 'ગલ્લો ખૂલે સે…', en: 'Opening your galla…' }, () => this.rebuild(), () => this.begin(name)); this.snd.start(); this.snd.shutter(); return; }
    this.begin(name);
  }
  begin(name: string) {
    this.set.shop = name.trim() || this.set.shop; this.names(); this.hud.title(false); this.hud.cash(this.cashTotal); this.hud.moj(this.moj); this.hud.rep(this.rep, this.level); this.hud.owed(owedIn(this.book)); this.save(); this.snd.start(); this.snd.shutter();
    for (const p of this.people.values()) p.root.visible = false; this.view = this.calm ? 'home' : 'intro'; this.placeOwner(); this.introT = 0; this.setHour(cfg.openHour); this.after(this.calm ? 0.6 : 2.3, () => this.morning());
  }
  setHour(h: number) { this.hour = h; this.E.setTime(h); this.hud.clock(this.day, h); }
  openDay() { this.open = true; this.mojLog = []; const paid = this.hired === this.day; this.stats = this.zero(); this.goodwill = false; this.perDay = customersFor(this.level, this.rep); this.kanaAt = 3 + ((Math.random() * 4) | 0); if (paid) { this.stats.pay = cfg.helper.salary; this.showHelper(); } else if (this.helper) this.helper.root.visible = false; this.dlg.newDay(); this.setHour(cfg.openHour); const P = cfg.powerCut; this.cutAt = Math.random() < P.chance ? P.fromCustomer + ((Math.random() * (this.perDay - P.fromCustomer)) | 0) : -1; }

  // ---------- morning buying from the wholesaler
  dried = 0; /** asked for by the last few customers */ lately: string[] = []; /** once a day is enough for some lines */ private said: Record<string, number> = {};
  morning(again = false) {
    if (this.day < 2 || this.bought >= this.day) { this.openDay(); this.after(0.3, () => this.next()); return; }
    // a missed instalment: first the bank rings
    if (!again && this.bank.calls()) { this.snd.ring(); this.after(0.9, () => { const d = this.line('manager', 'emiMiss'); this.after(d * 0.95, () => { const e = this.line(DUKANDAR, 'emiMiss'); this.after(e * 0.95, () => this.morning(true)); }); }); return; }
    if (!again) this.snd.ring(); this.after(again ? 0.2 : 1.1, () => {
      // no money at all? Mukeshbhai gives credit, so the game never ends
      const lend = this.funds < 120 && !this.owe; if (lend) { this.owe = cfg.credit.lend; this.back(cfg.credit.lend); this.hud.cash(this.cashTotal, true); this.hud.toast({ gu: `મુકેશભાઈએ ₹${cfg.credit.lend} ઉધાર દીધા`, en: `Mukeshbhai lent you ₹${cfg.credit.lend}`, hi: `मुकेशभाई ने ₹${cfg.credit.lend} उधार दिए` }); }
      const l = this.dlg.pick('mukesh', lend ? 'lend' : 'market'); if (l) this.snd.voice('mukesh', l.gu);
      this.hud.market({ who: this.set.shops[1]!, helper: this.day >= cfg.helper.fromDay ? { salary: cfg.helper.salary, hired: false } : null, line: l, items: stockFor(EDITION, this.level), stock: this.stock, cash: this.cashTotal, moj: this.moj, plan: suggest(EDITION, this.stock, this.funds - 60, this.level), dried: this.dried, tap: () => this.snd.click(620), bank: () => this.bank.enter(() => { this.view = 'home'; this.hud.cash(this.cashTotal); this.morning(true); }) }, (buy, small, hire) => {
        let cost = 0; for (const s of stockFor(EDITION, this.level)) cost += (buy[s.id] ?? 0) * s.price; const all = cost + (hire ? cfg.helper.salary : 0); if (all && !this.spend(all)) return; if (hire) this.hired = this.day; for (const s of stockFor(EDITION)) this.stock[s.id] = (this.stock[s.id] ?? 0) + (buy[s.id] ?? 0) * s.pack; if (small) breakNote(this.till);
        this.bought = this.day; this.dried = 0; this.hud.market(null); this.hud.cash(this.cashTotal); this.save(); this.openDay();
        if (hire && this.helper) this.after(cost ? 1.5 : 0.2, () => this.line('chhotu', 'hired'));
        if (!cost) { this.after(hire ? 2.6 : 0.3, () => this.next()); return; } const b = this.carton, at = V(-0.28, 0.98 + 0.13, -0.72), t0 = this.t; b.visible = true; let hit = false; this.follow = () => { const u = Math.min(1, (this.t - t0) / 0.38); b.position.set(at.x, at.y + 0.7 * (1 - u * u), at.z); b.rotation.set((1 - u) * 0.2, 0.22, (1 - u) * -0.15); if (u >= 1 && !hit) { hit = true; this.snd.thud(); } };
        this.after(hire ? 4 : 1.7, () => { this.follow = null; b.visible = false; this.next(); });
      });
    });
  }

  // ---------- one customer
  /** `called`: he comes although the shopkeeper is outside. */
  next(called = false) {
    if (this.out.on && !called) { this.out.held = true; return; }
    if (this.stats.n >= this.perDay) { if (!called) this.close(); return; }
    if (!called) { if (this.out.want) { this.out.enter(); return; } if (this.out.cowTime()) return; }
    const i = this.stats.n++, teach = this.day === 1 && i < 3 && !ALL, want = (['mava', 'paan', 'shelf'] as const)[i];
    let c = LIST[0]!; if (this.day > 1 || i > 0) { let pool = LIST.filter(x => this.people.has(x.id) && x.id !== this.lastId && x.id !== 'kana' && (this.day > 1 || !['viki', 'mansukh'].includes(x.id)) && !(this.away[x.id]! >= this.day)); if (teach) pool = pool.filter(x => PRODUCTS.some(p => p.kind === want && p.level <= this.level && p.editions.includes(EDITION) && x.orders[p.id])); c = i === this.kanaAt ? LIST.find(x => x.id === 'kana')! : pool[(Math.random() * pool.length) | 0]!;
      // MojPay is shown once on the first day, and Viki comes for the first time on the second
      if (this.day === 1 && i === 4 && !this.upiSeen && this.lastId !== 'jigo') c = LIST.find(x => x.id === 'jigo')!; const intro = this.day > 1 && !this.met.includes('mansukh') ? 'mansukh' : this.day > 2 && !this.met.includes('viki') ? 'viki' : ''; if (intro && i >= 2 && i !== this.kanaAt) c = LIST.find(x => x.id === intro)!; }
    if (['viki', 'mansukh'].includes(c.id) && !this.met.includes(c.id)) this.met.push(c.id);
    this.lastId = c.id; const ease = cfg.patienceEase[Math.min(this.day - 1, cfg.patienceEase.length - 1)]!;
    let o = pickOrder(c, EDITION, this.level, teach ? { kind: want!, single: true } : c.id === 'kana' ? { single: true } : { lately: this.lately }); this.lately = [...o.items.map(x => x.product.id), ...this.lately].slice(0, 6); if (teach && i === 0) o.items[0]!.chuno = 1;
    const fire = PRODUCTS.find(p => p.finish === 'fire')!; if (this.level === 4 && c.id === 'jigo' && !this.fireShown && inStock(fire, this.stock)) { const it = makeItem(fire, c, Math.random, this.level); o = { items: [it], price: it.price }; } if (c.id === 'kana') for (const x of o.items) x.variety = 0; if (o.items[0]!.product.finish === 'fire') this.fireShown = true;
    this.arrive(c, o, teach, ease); if (!teach && !called && o.items[0]!.product.finish !== 'fire' && this.out.asks(this.cur!)) this.toRoad();
  }
  /** Also used by the test tools to send in one exact order. */
  arrive(c: Customer, o: Order, teach = false, ease = 1.5) {
    this.snd.warm(c.id); const p = this.people.get(c.id)!, side = Math.random() < 0.5 ? -1 : 1, i = this.stats.n - 1; this.setHour(cfg.openHour + ((cfg.closeHour - cfg.openHour) * i) / (this.perDay - 1) * 0.97);
    this.carton.visible = false; p.root.visible = true; p.root.position.set(side * 5.4, 0, -2.95); p.root.rotation.y = -side * 1.57; p.mood = 0.2; p.mouth = 0; p.lookAt = null; p.reachTarget = null; p.reachW = 0;
    this.cur = { c, p, o, i: -1, scores: [], goods: [], patience: 1, max: (c.patienceSec + o.items.slice(1).reduce((a, x) => a + cfg.basket.patience[handMade(x.product) ? 'made' : 'shelf'], 0)) * ease * (this.goodwill ? cfg.goodwill : 1) * (this.out.fit ? cfg.patienceFit : 1) * (0.92 + (this.rep / 100) * cfg.rep.patience), waitSaid: 0, mood: 0, guide: teach, wrong: 0, t0: 0 };
    p.walkTo([V(side * 1.15, 0, -2.5), STAND], 0, () => this.greet());
  }
  /** He stays by the road and calls from there. */
  toRoad() { const k = this.cur!; k.out = true; k.p.stop(); k.p.walkTo([ROAD], 0.12, () => this.greet()); }
  greet() {
    const k = this.cur!; k.p.lookAt = V(0, 1.56, 0.4);
    // nobody behind the counter: he calls, and does not wait for ever
    if (this.out.on) { k.wait = true; k.max = this.helper?.root.visible ? 70 : 34; this.busy = true; k.p.play('look', 0.3); this.line(k.c.id, 'waitOut'); if (this.helper?.root.visible) this.helper.play('talkSoft', 0.3); return; }
    k.p.play(k.c.talk, 0.3); const T = cfg.talk, fresh = this.newFor > 0 ? 'newShop' : this.level === 4 && Math.random() < 0.18 ? 'ac' : 'greet'; let d = fresh === 'greet' ? 0 : this.line(k.c.id, fresh); if (d && fresh === 'newShop') this.newFor--;
    // most people come straight to the point; the first of the day, and the Master, always say hello
    if (!d && (this.stats.n < 2 || k.c.id === 'kana' || Math.random() < T.greet)) d = this.line(k.c.id, 'greet');
    this.after(d ? d * 0.82 : 0.25, () => { k.p.play('idle', 0.4); const e = d && Math.random() < T.reply ? this.line(DUKANDAR, 'greet') : 0; this.after(e * 0.8, () => this.order(k)); });
  }
  /** The shopkeeper is back. */
  resume(k: Visit) { k.wait = false; this.busy = false; k.patience = 1; k.max = k.c.patienceSec * 1.4; const d = this.line(DUKANDAR, 'comeIn'); this.after(d * 0.85, () => { if (this.cur === k) this.order(k); }); }
  order(k: Visit) {
    const [a, b] = k.o.items, plain = (i: Item) => i.qty === 1 && !!k.c.orders[i.product.id]; k.p.play(k.c.talk, 0.3);
    // a longer order is said as a list: what and how many. The small wishes are on the ticket when there is much to say
    if (k.o.items.length > 2 || !k.o.items.every(plain) || (b && b.product.kind !== 'shelf')) {
      const parts: Text2[] = []; const few = k.o.items.length < 3; for (const i of k.o.items) { parts.push(countWords(i, isFull)); if (few && (i.product.kind === 'mava' || (i.product.kind === 'paan' && (i.fill.gulkand === 2 || Object.keys(i.fill).length < Object.keys(i.product.fill ?? {}).length)))) parts.push(itemWords(i, isFull).c); }
      const end = parts.length < 4 && Math.random() < 0.6 ? this.dlg.pick(k.c.id, 'orderEnd') : null, all = [...parts, ...(end ? [end] : [])], say = (g: 'gu' | 'en' | 'hi') => { const s = parts.map(x => x[g] ?? x.en).join(', '); return s[0]!.toUpperCase() + s.slice(1) + (end ? (g === 'hi' ? '। ' : '. ') + (end[g] ?? end.en) : ''); };
      const d = this.utter(k.c.id, { gu: say('gu'), en: say('en'), hi: say('hi') }, all.map(x => x.gu)); this.after(Math.min(d * 0.86, 5.5), () => this.check()); return;
    }
    {
      const d = this.line(k.c.id, 'order', itemWords(a!, isFull), a!.product.kind); this.after(Math.min(d * 0.8, 4), () => { if (!b) { this.check(); return; } const e = this.line(k.c.id, 'also', itemWords(b, isFull)); this.after(e * 0.85, () => this.check()); });
    }
  }
  /** Anything that has run out is told straight away. The visit goes on if something else is left. */
  check() {
    const k = this.cur!, R = trim(k.o.items, this.stock, p => canSell(k.c, p)), gone = R.gone, go = () => { if (R.less.length) { const l = R.less[0]!, n = itemWords(l, isFull).m; this.hud.toast({ gu: `${n.gu}: ${l.qty} જ બચ્યાં સે`, en: `${n.en}: only ${l.qty} left`, hi: `${n.hi ?? n.en}: सिर्फ़ ${l.qty} बचे हैं` }); } this.hud.quiet(); this.hud.ticket(k.c.name, k.o, 0); this.hud.patience(1); this.snd.click(520); this.item(0); };
    k.o.items = R.items; k.o.price = billOf(k.o.items); if (!gone.length) { if (k.out) { const d = this.line(k.c.id, 'askOut'); this.after(d * 0.85, go); } else go(); return; }
    k.mood -= 1; const d = this.line(DUKANDAR, 'outOfStock', { m: gone[0]!.product.name });
    this.after(d * 0.8, () => { k.p.mood = -0.6; k.p.play('shrug', 0.3); const d = this.line(k.c.id, 'noStock', { m: gone[0]!.product.name }); this.after(d * 0.85, () => { if (k.o.items.length) go(); else { this.stats.missed++; this.fame(cfg.rep.missed); this.leave(); } }); });
  }

  // ---------- making and fetching
  item(i: number) {
    const k = this.cur!, it = k.o.items[i]; k.i = i; if (!it) { this.view = 'home'; this.yaw = 0; this.after(0.45, () => { if (k.out) this.bringOut(k); else if (k.c.id === 'kana') this.kanaPay(); else this.pay(); }); return; }
    use(it.product, this.stock, it.qty); k.p.play('wait', 0.5); this.hud.ticket(k.c.name, k.o, i); this.busy = true; k.t0 = this.t; const kind = it.product.kind;
    if (kind === 'shelf' && !it.product.make) { if (this.helper?.root.visible) this.helperFetch(); else this.startPick(); return; }
    void this.make(it, k.guide || (this.day <= 2 && !this.taught.has(it.product.id))).then(({ s, o, mava }) => {
      if (this.cur !== k) return; this.busy = false; this.stack(o, it); k.scores.push(s); k.goods.push({ o, lift: mava ? 0 : 0.008 }); if (it.qty > 1) this.hud.pop({ gu: `×${it.qty} તૈયાર!`, en: `×${it.qty} ready!`, hi: `×${it.qty} तैयार!` }, 'good', o.getWorldPosition(V())); this.hud.stamp(s); this.hud.ticket(k.c.name, k.o, i + 1); this.stats.best = Math.max(this.stats.best, s.total); const said = it.product.make && !this.dark && Math.random() < cfg.talk.fresh ? this.line(DUKANDAR, it.product.make) * 0.85 : 0;
      this.after(Math.max(mava ? 0.8 : 1.1, said), () => { this.hud.stamp(null); this.craft.tools.visible = true; this.item(i + 1); });
    });
  }
  /** One thing made by hand on the slab. Also used by the Master's exam. */
  make(it: Item, guide: boolean): Promise<{ s: Score; o: THREE.Object3D; mava: boolean }> {
    const mava = it.product.kind === 'mava', gath = it.product.make === 'gathiya', soda = it.product.make === 'soda', W = mava ? this.craft : gath ? this.gath : soda ? this.soda : this.paan; this.view = 'craft'; this.craft.tools.visible = mava; this.craftCam = W.cam; this.hud.craft(true, guide, mava ? MavaCraft.steps(it) : gath ? GathiyaCraft.steps() : soda ? SodaCraft.steps() : PaanCraft.steps(it.product.finish)); this.taught.add(it.product.id);
    // what is ready already moves out of the way
    if (!this.exam.on) this.cur?.goods.forEach((g, i) => g.o.position.set(0.4 + i * 0.13, g.o.position.y, 0.02));
    const made = mava ? this.craft.begin(it).then(m => scoreMava(it, m)) : gath ? this.gath.begin(it).then(scoreGathiya) : soda ? this.soda.begin().then(scoreSoda) : this.paan.begin(it).then(m => scorePaan(it, m));
    return made.then(s => { this.hud.craft(false); if (s.verdict === 'happy') this.snd.good(); else if (s.verdict === 'okay') this.snd.okay(); else this.snd.bad(); return { s, o: mava ? this.craft.pouch : gath ? this.gath.product : soda ? this.soda.product : this.paan.product, mava }; });
  }
  /** The second and third of a thing made by hand: they lie beside the first one and go along with it. */
  stack(o: THREE.Object3D, it: Item) { const m = it.product.kind === 'mava' ? V(0.066, 0, 0.012) : it.product.make === 'gathiya' ? V(0.03, 0.05, -0.05) : it.product.make === 'soda' ? V(0.082, 0, 0) : V(0.078, 0, 0.012), all = Array.from({ length: it.qty - 1 }, () => o.clone(true)); all.forEach((c, i) => { c.position.copy(m).multiplyScalar(i + 1).divideScalar(o.scale.x || 1); c.rotation.set(0, 0.12 * (i % 2 ? 1 : -1), 0); c.scale.setScalar(1); c.userData.more = true; c.visible = true; o.add(c); }); }
  /** Several of one thing from the shelf, side by side. */
  bunch(id: string, v: number, q: number): THREE.Object3D { if (q < 2) return this.shop.goods.make(id, v); const g = new THREE.Group(), one = this.shop.goods.make(id, v), w = new THREE.Box3().setFromObject(one).getSize(V()).x, step = Math.min(w * 0.94, 0.085); for (let i = 0; i < q; i++) { const c = i ? this.shop.goods.make(id, v) : one; c.position.x = (i - (q - 1) / 2) * step; c.position.z = (i % 2) * (step < w * 0.9 ? 0.03 : 0.004); g.add(c); } g.userData.w = step * (q - 1) + w; return g; }
  /** The next free place on the counter. */
  private slot(w = 0.1) { let x = 0, z = 0; const used = this.cur!.goods; for (const g of used) { x += Math.max(0.12, ((g.o.userData.w as number | undefined) ?? 0.1) + 0.03); } x += (w - 0.1) / 2; if (x > 0.4) { x -= 0.4; z = -0.1; } return { x, z }; }
  taught = new Set<string>();

  get spots(): Spot[] { const f = this.E.camera.aspect > 1.45 && this.E.height > 520 ? ['front'] : ['frontL', 'frontR']; return [...(isFull ? ['left'] : []), ...f, 'right', ...(this.level > 1 ? ['freezer'] : [])].map(s => (s === 'right' && this.level === 1 ? SPOT.icebox! : SPOT[s]!)); }
  zoneFor() { const it = this.cur!.o.items[this.cur!.i]!; return this.shop.zones.find(z => z.id === it.product.id && z.variety === it.variety)!; }
  spotOf(z: Zone) { const l = this.spots; if (z.at.x < -1.6) return 'left'; if (z.id === 'cold') return 'right'; if (COLD.includes(z.id)) return 'freezer'; return l.some(s => s.id === 'front') ? 'front' : z.at.x < 0 ? 'frontL' : 'frontR'; }
  startPick() {
    const k = this.cur!, z = this.zoneFor(), right = this.spotOf(z), g = k.guide || (this.day <= 2 && !this.taught.has(z.id)); this.taught.add(z.id); this.view = 'pick'; this.lean = null; this.yaw = this.pitch = 0; this.spot = g ? right : this.spots.some(s => s.id === this.spot) ? this.spot : this.spots[1]!.id; this.showPick(g);
  }
  pickH = 120;
  showPick(guide: boolean) {
    const k = this.cur!, it = k.o.items[k.i]!, z = this.zoneFor(), w = it.qty > 1 ? countWords(it, isFull) : itemWords(it, isFull).m, on = guide && this.spotOf(z) === this.spot;
    this.hud.pick({ text: { gu: `${w.gu} ગોતો ને ટેપ કરો`, en: `Find and tap: ${w.en[0]!.toUpperCase() + w.en.slice(1)}`, hi: `${w.hi ?? w.en} ढूँढकर टैप करो` }, spots: this.spots.map(s => ({ id: s.id, label: s.label })), on: this.spot, hot: guide ? this.spotOf(z) : '', finger: on ? z.at : null, go: id => { this.spot = id; this.yaw = this.pitch = 0; this.snd.click(560); this.showPick(guide); } }); this.pickH = this.hud.panelHeight;
  }
  tapShelf(n: { x: number; y: number }) {
    const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(n.x, n.y), this.E.camera); let best: Zone | null = null, bd = 9; const p = V(), q = V();
    for (const z of this.shop.zones) { if (!r.ray.intersectBox(z.box.clone().expandByScalar(0.012), p)) continue; q.copy(z.at).project(this.E.camera); const d = Math.hypot((q.x - n.x) * this.E.camera.aspect, q.y - n.y); if (d < bd) { bd = d; best = z; } } if (!best || this.lean) return;
    this.fetch(best);
  }
  /** Sets a thing down on the counter. Long thin things lie flat. */
  rest(o: THREE.Object3D, id: string) { const flat = id === 'icepop' || id === 'kulfi'; o.quaternion.identity(); o.position.y = flat ? (id === 'kulfi' ? 0.021 : 0.014) : 0.001; if (flat) { o.rotation.x = -Math.PI / 2; o.position.z += 0.04; } }
  fetch(z: Zone) {
    const k = this.cur!, want = this.zoneFor(), ok = z === want || (z.id === want.id && z.variety === want.variety), R = this.hands.right, root = this.craft.root, ice = COLD.includes(z.id), wall = z.at.x < -1.6 ? 1 : z.id === 'cold' || ice ? -1 : 0, yaw = wall * (ice ? 1.05 : 1.35), pitch = ice ? -0.75 : z.id === 'chocolate' || z.id === 'gathiya' ? -0.4 : 0, lift = GRIP[z.id] ?? 0.05, it = this.bunch(z.id, z.variety, ok ? k.o.items[k.i]!.qty : 1), roll = z.id === 'chocolate' || z.id === 'gathiya' || ice ? -0.2 : -1.25;
    this.hud.pick(null); this.lean = z.at.clone(); this.snd.click(480); root.add(it); it.visible = false; const cam = SPOT[this.spot]!.pos.clone().lerp(z.at, 0.36); R.farElbow = cam.clone().add(V(wall ? 0.05 : 0.22, -0.42, wall ? 0.16 * wall + 0.12 : 0.2)).sub(root.position); R.pose('hold');
    const face = z.at.clone(); if (ice) face.y += 0.04; else if (wall) face.x += wall * (z.id === 'cold' ? 0.12 : 0.02); else face.z += 0.03; const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, wall === 1 ? Math.PI / 2 : wall ? -Math.PI / 2 : 0, 0)), q1 = new THREE.Quaternion(), palm = (o: THREE.Vector3) => { const p = V(-0.03, -0.05, -0.1).applyEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); return o.clone().sub(root.position).sub(p); };
    const a = palm(face); if (z.id === 'cold') this.shop.door.open = 1; if (ice) this.shop.lid.open = 1; const wait = z.id === 'cold' || ice ? 0.38 : 0.08;
    this.after(wait, () => R.to(a.x, a.y, a.z, pitch, yaw, roll)); const held = () => { const p = V(-0.03, -0.05, -0.1).applyQuaternion(R.root.quaternion).add(R.root.position); it.position.set(p.x, p.y - lift, p.z); };
    let turn = 0; this.after(wait + 0.5, () => { R.pose('grip'); it.visible = true; it.quaternion.copy(q0); this.snd.pinch(); this.follow = () => { turn = Math.min(1, turn + 0.05); it.quaternion.slerpQuaternions(q0, q1, turn > 0.3 ? (turn - 0.3) / 0.7 : 0); held(); }; });
    this.after(wait + 0.72, () => { this.view = 'home'; this.yaw = this.pitch = 0; this.shop.door.open = this.shop.lid.open = 0; this.lean = null; R.farElbow = null; const s = this.slot(it.userData.w as number | undefined); if (ok) R.to(0.02 + s.x, lift + 0.055, -0.02 + s.z, 0, 0.2, -1.2); else R.to(0.05, 0.2 + lift, -0.2, 0, 0.1, -1.2); });
    this.after(wait + 1.35, () => {
      if (this.cur !== k) { root.remove(it); this.follow = null; return; }
      if (ok) { this.follow = null; this.rest(it, z.id); k.goods.push({ o: it, lift }); k.scores.push(scoreShelf(k.wrong, this.t - k.t0 - 1.35)); k.wrong = 0; this.busy = false; if (z.id === 'cold') this.snd.psst(); else this.snd.click(360); this.hud.pop({ gu: 'આ રયું!', en: 'Here it is!' }, 'good', it.getWorldPosition(V())); this.hud.ticket(k.c.name, k.o, k.i + 1); this.after(0.25, () => { R.pose('open'); R.away(); }); this.after(0.5, () => this.item(k.i + 1)); return; }
      k.wrong++; k.patience -= 0.1; k.p.mood = -0.4; k.p.play('shrug', 0.25); this.snd.okay(); const d = this.line(k.c.id, 'wrongItem', { m: itemWords(k.o.items[k.i]!, isFull).m }); this.after(d * 0.62, () => { R.away(); this.after(0.3, () => { root.remove(it); this.follow = null; if (this.cur !== k || !this.busy) return; k.p.play('wait', 0.5); this.view = 'pick'; this.showPick(false); }); });
    });
  }

  // ---------- Chhotu
  showHelper() { const p = this.helper; if (!p) return; p.root.visible = true; p.root.position.copy(POST); p.root.rotation.y = -0.55; p.lookAt = V(0, 1.5, 0.3); p.play('idle2', 0); }
  /** He slips round the side, comes back with the thing and puts it on the counter. */
  helperFetch() {
    const k = this.cur!, i = k.i, p = this.helper!; this.view = 'home'; if (p.walking) { this.after(0.15, () => { if (this.cur === k && this.busy) this.helperFetch(); }); return; } const z = this.zoneFor(), root = this.craft.root, o = this.bunch(z.id, z.variety, k.o.items[i]!.qty), lift = GRIP[z.id] ?? 0.05, s = this.slot(o.userData.w as number | undefined), first = this.said.chhotu !== this.day; this.said.chhotu = this.day; this.yaw = this.pitch = 0; if (first) this.line('chhotu', 'fetch'); root.add(o); o.visible = false; let hold = true;
    p.lookAt = null; p.walkTo([V(2.35, 0, -1.75)], null, () => {
      o.visible = true; this.snd.pinch(); this.follow = () => { if (!hold) return; const w = p.handPos(V()).sub(root.position); o.position.set(w.x, w.y - lift, w.z); }; p.walkTo([V(0.66, 0, -1.62)], -0.25, () => {
        p.reachTarget = V(0.32, 1.02, -0.95); this.reach(p, 1, 0.35); this.after(0.45, () => { hold = false; this.follow = null; if (this.cur !== k || !this.busy) { root.remove(o); this.reach(p, 0, 0.3); this.after(0.35, () => this.goPost()); return; }
          o.position.set(0.14 + s.x, 0, -0.3 + s.z * 0.5); this.rest(o, z.id); o.position.y -= 0.019; this.snd.click(360); if (z.id === 'cold') this.snd.psst(); k.goods.push({ o, lift }); k.scores.push(scoreShelf(0, 0)); this.busy = false; if (first) this.line('chhotu', 'fetched'); this.hud.ticket(k.c.name, k.o, i + 1); this.reach(p, 0, 0.35); this.after(0.4, () => this.goPost()); this.after(0.7, () => this.item(i + 1)); });
      });
    });
  }
  goPost() { const p = this.helper!; p.reachTarget = null; p.walkTo([POST], -0.55, () => { p.lookAt = V(0, 1.5, 0.3); p.play('idle2', 0.4); }); }

  /** Everything is ready, but he is standing by the road. */
  bringOut(k: Visit) {
    this.hud.ask({ text: { gu: `${k.c.name.gu} બા'ર ઊભા સે. હું કરવું?`, en: `${k.c.name.en} is waiting outside. What now?`, hi: `${k.c.name.hi} बाहर खड़े हैं। क्या करें?` }, opts: [{ gu: "બા'ર દેવા જાવ", en: 'Take it outside', hi: 'बाहर देने जाओ' }, { gu: 'આંય આવો ને!', en: 'Please come here!', hi: 'यहाँ आओ ना!' }] }, i => {
      if (i === 0) { this.out.deliver(k); return; } k.mood -= 1; k.p.mood = -0.4; const d = this.line(k.c.id, 'comeIn'); this.after(d * 0.7, () => { k.out = false; k.p.walkTo([V(-0.2, 0, -2.6), STAND], 0, () => { k.p.lookAt = V(0, 1.56, 0.4); this.pay(); }); });
    });
  }

  // ---------- Kana Master pays in his own way
  kanaPay() {
    const k = this.cur!, price = k.o.price, first = this.day === 1, roll = Math.random(), how = this.book.kana ? 'pay' : first || roll < 0.45 ? 'extra' : roll < 0.82 ? 'none' : 'pay'; if (how === 'pay') { this.pay(); return; }
    if (how === 'none') {
      k.paid = 0; k.p.play('shrug', 0.3); const d = this.line('kana', 'kanaNone'); this.after(d * 0.8, () => this.hud.ask({ text: { gu: `માસ્તર પાહે પૈહા નથ. ભાવ ₹${price}`, en: `The Master has no money. Price: ₹${price}`, hi: `मास्टर के पास पैसे नहीं हैं। भाव ₹${price}` }, opts: [{ gu: 'એમ જ ખાવ, માસ્તર!', en: 'Eat for free, Master!' }, { gu: 'ઉધાર લખી લો', en: 'Write it down as credit' }] }, i => { const free = i === 0; if (!free) this.write('kana', price); this.honour(free ? 'kanaFree' : 'kanaDebt', free); })); return;
    }
    const n = [50, 100, 200].filter(x => x > price)[(Math.random() * 3) | 0] ?? 100, x = n - price; k.paid = price; k.p.play('idle2', 0.3); const said = this.line('kana', 'kanaExtra', { n }); this.takeNote(n, () => this.after(Math.max(0.5, said * 0.95 - 1.8), () => this.hud.ask({ text: { gu: `માસ્તરે ₹${n} દીધા, ભાવ ₹${price} સે. વધેલા ₹${x}નું હું કરવું?`, en: `The Master gave ₹${n} for ₹${price}. What about the extra ₹${x}?`, hi: `मास्टर ने ₹${n} दिए, भाव ₹${price} है। बाकी ₹${x} का क्या करें?` }, opts: [{ gu: 'પાછા આપો', en: 'Give it back' }, { gu: 'રાખી લો', en: 'Keep it' }] }, i => { const back = i === 0; if (back) { this.giveBack(x); this.hud.cash(this.cashTotal); this.snd.note(); this.honour('kanaBack', true); } else { this.stats.tips += x; const d = this.line(DUKANDAR, 'kanaKeep'); this.after(d * 0.8, () => this.hand(0)); } })));
  }
  /** Kindness is noticed: everybody waits a little longer for the rest of the day. */
  honour(ev: 'kanaBack' | 'kanaFree' | 'kanaDebt', kind: boolean) { const d = this.line(DUKANDAR, ev); this.after(d * 0.8, () => { const k = this.cur!; k.p.mood = 1; k.p.play('talkFun', 0.25); const e = this.line('kana', ev); if (kind) { this.goodwill = true; this.fame(cfg.rep.kind); this.snd.good(); this.hud.toast({ gu: 'ગામમાં તારું નામ થ્યું! આજ બધા વધારે વાટ જોહે', en: 'The village respects you! Everyone will wait longer today' }); } this.after(e * 0.8, () => this.hand(0)); }); }
  giveBack(x: number) { for (let i = 0; i < 6; i++) { const c = makeChange(this.till, x); if (c) { for (const [d, n] of Object.entries(c)) this.till[+d]! -= n; return; } if (!breakNote(this.till)) break; } }
  /** The note passes from the customer's hand to the counter and into the till. */
  takeNote(n: number, then: () => void) {
    const k = this.cur!, got = pieces(n); this.paintNote(Math.max(10, ...Object.keys(got).map(Number))); this.note.visible = true; k.p.reachTarget = V(0.12, 1.12, -1.02); this.reach(k.p, 1, 0.5); let held = true;
    this.follow = () => { if (held) { k.p.handPos(this.note.position); this.note.position.y += 0.02; this.note.position.z += 0.05; this.note.rotation.set(-1.1, 0.3, 0.2); } };
    this.after(0.9, () => { held = false; this.follow = null; this.note.position.set(0.2, 0.987, -0.85); this.note.rotation.set(-Math.PI / 2, 0, 0.25); this.snd.note(); this.reach(k.p, 0, 0.6); });
    this.after(1.8, () => { this.note.visible = false; for (const [d, c] of Object.entries(got)) this.till[+d] = (this.till[+d] ?? 0) + c; this.snd.drawer(); this.hud.cash(this.cashTotal, true); then(); });
  }

  // ---------- money
  pay() {
    const k = this.cur!, id = k.c.id, d = this.book[id]; let back = false;
    // honest people clear their old account first; Mansukh does so once in a blue moon
    if (d && d.day < this.day && (id !== 'mansukh' || Math.random() < 0.15) && k.o.price + d.amount <= 500) { k.o.price += d.amount; delete this.book[id]; back = id !== 'kana' && id !== 'mansukh'; k.way ??= k.c.payment.upi > Math.random() ? 'upi' : 'cash'; this.hud.owed(owedIn(this.book)); this.fame(0.5); }
    const price = k.o.price; k.p.play('idle', 0.4); const a = this.line(DUKANDAR, price > 200 ? 'askBig' : 'askMoney', { p: price });
    const way = (k.way ??= k.c.id === 'kana' || (k.guide && k.c.payment.upi < 0.5) ? 'cash' : payWay(k.c, this.day, this.dark > 0)); this.after(a * 0.75, () => { const go = () => { if (way === 'cash') this.payCash(price, back); else if (way === 'udhaar') this.credit(); else this.payMoj(way); }; if (back) { const b = this.line(id, 'debtBack'); this.after(b * 0.7, go); } else go(); });
  }
  payCash(price: number, quiet = false) {
    const k = this.cur!, n = tender(price, Math.random, k.guide); k.p.play('idle2', 0.3); if (!quiet) { if (n === price) { if (Math.random() < cfg.talk.exact) this.line(k.c.id, 'payExact'); } else if (k.guide || Math.random() < cfg.talk.pay) this.line(k.c.id, 'pay', { n }); } this.takeNote(n, () => { if (n === price) this.after(0.5, () => this.hand(0)); else this.change(n, price); });
  }

  // ---------- credit
  credit() {
    const k = this.cur!, price = k.o.price, id = k.c.id, old = this.book[id]?.amount ?? 0, n = k.c.name; k.p.play(k.c.talk, 0.3); const d = this.line(id, 'askCredit');
    this.after(d * 0.95, () => this.hud.ask({ text: { gu: `${n.gu} ઉધાર માંગે સે: ₹${price}` + (old ? `. ચોપડીમાં ₹${old} બાકી સે!` : ''), en: `${n.en} wants credit: ₹${price}` + (old ? `. He already owes ₹${old}!` : ''), hi: `${n.hi} उधार माँगता है: ₹${price}` + (old ? `। बही में ₹${old} बाकी हैं!` : '') }, opts: [{ gu: 'ચોપડીમાં લખી લો', en: 'Write it in the book' }, { gu: 'આજે રોકડા, કાલે ઉધાર', en: 'Cash today, credit tomorrow' }] }, i => {
      if (i === 0) { k.paid = 0; this.write(id, price); this.fame(id === 'mansukh' ? cfg.rep.credit * 0.4 : cfg.rep.credit); const a = this.line(DUKANDAR, 'creditYes'); this.after(a * 0.85, () => { k.p.mood = 1; k.p.play('talkFun', 0.3); const b = this.line(id, 'creditYes'); this.after(b * 0.85, () => this.hand(0)); }); return; }
      const a = this.line(DUKANDAR, 'creditNo'); k.p.mood = -0.4; this.after(a * 0.85, () => {
        if (id === 'mansukh' && Math.random() < cfg.credit.leaves) { // he walks off; what came from the shelf goes back
          k.p.play('talkHot', 0.3); const b = this.line(id, 'creditGo'); for (const it of k.o.items) if (it.product.kind === 'shelf') for (const [s, n] of Object.entries(it.product.uses)) this.stock[s] = (this.stock[s] ?? 0) + n * it.qty; this.stats.missed++; this.after(b * 0.85, () => this.leave()); return; }
        k.mood -= 1; if (id !== 'mansukh') this.fame(cfg.rep.refuse); const b = this.line(id, 'creditNo'); this.after(b * 0.7, () => this.payCash(price, true)); });
    }));
  }

  // ---------- MojPay: the customer scans, the sound box speaks, and only then is it true
  phoneOut(show: boolean) {
    const k = this.cur!, o = this.phone; o.visible = true; this.screen.map = show ? this.pics.done : this.pics.scan; k.p.reachTarget = show ? V(0.0, 1.36, -1.08) : V(0.1, 1.17, -1.06); this.reach(k.p, 1, 0.45);
    this.follow = () => { k.p.handPos(o.position); if (show) { o.position.y += 0.05; o.position.z += 0.035; o.rotation.set(-0.12, 0.05, 0.04); } else { o.position.y += 0.045; o.position.z += 0.03; o.rotation.set(0.25, Math.PI + 0.55, -0.12); } };
  }
  phoneAway() { if (!this.phone.visible) return; this.phone.visible = false; this.follow = null; }
  payMoj(way: 'upi' | 'late' | 'fake') {
    const k = this.cur!, S = cfg.mojpay.boxSeconds as [number, number]; this.upiSeen = true; this.look = -0.24; k.p.play('idle2', 0.3); const d = this.line(k.c.id, 'payUpi'); this.phoneOut(false);
    this.after(1.05, () => { this.snd.beep(); this.screen.map = this.pics.done; });
    this.after(Math.max(d * 0.8, 1.7), () => { this.reach(k.p, 0, 0.5); this.after(0.5, () => this.phoneAway());
      const wait = Math.max(0.55, S[0] + Math.random() * (S[1] - S[0]) - 0.7); if (way === 'upi') this.after(wait, () => this.credited(k.c.name, k.o.price, () => { this.look = 0; this.hand(0); })); else this.after(2.3, () => this.doubt(way, 0)); });
  }
  /** The money is really here: the box says so, and it is in today's list. */
  credited(name: Text2, amount: number, then: () => void) {
    this.snd.paid(); this.moj += amount; this.stats.upi += amount; this.mojLog.push({ name, amount, at: this.hour }); this.hud.moj(this.moj, true);
    this.after(0.42, () => { const d = this.line('box', 'paid', { p: amount }); this.after(d * 0.85, then); });
  }
  /** The box stays silent. The customer shows his phone, and the player decides. */
  doubt(way: 'late' | 'fake', round: number) {
    const k = this.cur!, price = k.o.price, fake = way === 'fake'; k.slip ??= makeSlip(price, this.set.shop, [this.set.shops[3]!, this.set.shops[4]!], fake, this.day); this.look = 0; k.p.play(k.c.talk, 0.3); const d = this.line(k.c.id, 'upiShow'); this.phoneOut(true);
    this.after(d * 0.95, () => { this.hud.phone(k.slip!, this.hour); this.hud.ask({ text: { gu: `બોક્સ બોયલું નથ! ભાવ ₹${price} સે. ફોન બરોબર જોવો.`, en: `The box is silent! The price is ₹${price}. Look at the phone carefully.`, hi: `बॉक्स नहीं बोला! भाव ₹${price} है। फ़ोन ध्यान से देखो।` }, opts: [{ gu: 'માલ આપી દો', en: 'Hand it over' }, { gu: 'બોક્સની વાટ જોવો', en: 'Wait for the box' }, { gu: 'રોકડા માંગો', en: 'Ask for cash' }] }, i => {
      this.hud.phone(null); this.reach(k.p, 0, 0.4); this.after(0.4, () => { this.phoneAway(); if (i === 0) this.trust(fake); else if (i === 1) this.waitBox(fake, round); else if (fake) this.caught(); else { k.mood = Math.min(k.mood, 0) - 2; k.p.mood = -0.7; const a = this.line(DUKANDAR, 'upiCash'); this.after(a * 0.8, () => { k.p.play('talkHot', 0.3); const b = this.line(k.c.id, 'upiDoubt'); this.after(b * 0.6, () => this.payCash(price, true)); }); } });
    }); });
  }
  trust(fake: boolean) {
    const k = this.cur!, a = this.line(DUKANDAR, 'upiTrust'); if (fake) { k.cheated = true; this.stats.fake += k.o.price; this.after(a * 0.8, () => { k.p.mood = 0.8; this.hand(0); }); return; }
    this.fame(cfg.rep.kind * 0.5); k.owed = true; k.mood = Math.max(k.mood, 0) + 1; this.after(a * 0.8, () => { k.p.mood = 1; k.p.play('talkFun', 0.3); const b = this.line(k.c.id, 'upiTrust'); this.after(b * 0.85, () => this.hand(0)); });
  }
  waitBox(fake: boolean, round: number) {
    const k = this.cur!, a = this.line(DUKANDAR, 'upiWait'); this.look = -0.24; k.p.play('wait', 0.4); if (!fake) { k.mood -= 1; k.p.mood = -0.2; }
    this.after(a * 0.8 + 1.4, () => { if (fake) { this.look = 0; this.caught(); } else if (round > 0 || Math.random() < cfg.mojpay.comesOnWait) this.credited(k.c.name, k.o.price, () => { this.look = 0; const b = this.line(DUKANDAR, 'upiLate'); this.after(b * 0.8, () => this.hand(0)); }); else this.doubt('late', round + 1); });
  }
  caught() {
    const k = this.cur!; this.stats.caught++; this.snd.good(); this.hud.toast({ gu: 'ખોટો ફોટો પકડાઈ ગ્યો!', en: 'You caught a fake screenshot!' }); k.p.mood = -0.4; const a = this.line(DUKANDAR, 'fakeCaught');
    this.after(a * 0.85, () => { k.p.play('shrug', 0.3); const b = this.line(k.c.id, 'fakeShame'); this.after(b * 0.7, () => this.payCash(k.o.price, true)); });
  }
  follow: (() => void) | null = null;
  reach(p: Person, to: number, secs: number) { const from = p.reachW, t0 = this.t; const f = () => { const u = Math.min(1, (this.t - t0) / secs), e = u * u * (3 - 2 * u); p.reachW = from + (to - from) * e; if (u < 1) this.after(0.001, f); else if (to === 0) p.reachTarget = null; }; f(); }

  change(gave: number, price: number) {
    const k = this.cur!, left = Math.floor(this.stock.chocolate ?? 0); this.hud.drawer({ price, gave, till: this.till, hint: k.guide, choc: Math.min(4, left), onPick: d => (d <= 5 ? this.snd.coin() : this.snd.note()), can: (due, c) => { for (let i = 0; i <= c; i++) if (due - i * 5 >= 0 && makeChange({ ...this.till }, due - i * 5)) return true; return false; }, onBreak: () => { const ok = breakNote(this.till); if (ok) this.snd.drawer(); return ok; }, onGive: (tray, choc) => {
      const got = DENOM.reduce((a, d) => a + d * (tray[d] ?? 0), 0) + choc * cfg.chocolateValue, diff = got - (gave - price);
      if (diff < 0) { this.hud.drawer(null); this.snd.bad(); k.mood -= 1; k.p.mood = -0.6; k.p.play('talkHot', 0.2); const d = this.line(k.c.id, 'shortChange', { x: -diff }); this.after(d * 0.8, () => { k.p.play('idle', 0.3); this.change(gave, price); }); return; }
      for (const d of DENOM) this.till[d] = (this.till[d] ?? 0) - (tray[d] ?? 0); this.stock.chocolate = left - choc; this.hud.drawer(null); let wait = 0.2;
      if (gave > price && (choc || Math.random() < cfg.talk.change)) wait = this.line(DUKANDAR, choc ? 'chocolate' : 'change') * 0.7;
      this.hud.cash(this.cashTotal);
      this.after(wait, () => {
        if (diff > 0) { const honest = Math.random() < 0.75; if (honest) { this.back(diff); const d = this.line(k.c.id, 'extraChange', { x: diff }); this.hud.cash(this.cashTotal, true); this.after(d * 0.75, () => this.hand(0)); return; } this.stats.lost += diff; }
        else if (choc) { k.mood -= k.c.id === 'bhikhukaka' ? 0 : 0.2; const d = this.line(k.c.id, 'chocolate'); this.after(d * 0.75, () => this.hand(0)); return; }
        this.hand(0);
      });
    } });
  }
  back(x: number) { for (const d of DENOM) while (x >= d) { this.till[d] = (this.till[d] ?? 0) + 1; x -= d; } }

  // ---------- handing over, one thing after another
  hand(i: number) {
    const k = this.cur!, g = k.goods[i], R = this.hands.right, root = this.craft.root.position; if (!g) { this.react(); return; }
    if (k.o.items[i]!.product.finish === 'fire') { this.fire(i); return; }
    const meet = V(0.03, 1.17, -0.99).sub(root), P = g.o, from = P.position.clone(), flat = P === this.paan.product || P === this.gath.product, off = flat ? V(-0.02, -0.03, -0.135) : V(-0.035, -0.045, -0.105); R.pose('hold');
    const grip = (o: THREE.Vector3) => { const q = off.clone().applyQuaternion(R.root.quaternion).add(R.root.position); return o.copy(q).setY(q.y - (flat ? 0 : g.lift)); };
    R.to(from.x + 0.03, from.y + g.lift + 0.05, from.z + 0.1, 0.05, 0.2, flat ? -0.35 : -1.1); // pick it up
    this.after(0.32, () => { R.pose(flat ? 'pinch' : 'grip'); this.follow = () => { grip(P.position); P.rotation.set(0, flat ? 0 : 0.2, 0); }; R.to(meet.x + 0.045, meet.y + 0.03, meet.z + 0.11, 0.1, 0.25, flat ? -0.35 : -1.1); k.p.reachTarget = V(0.03, 1.17, -1.06); });
    this.after(0.6, () => this.reach(k.p, 1, 0.45));
    this.after(1.25, () => { this.follow = () => { const w = k.p.handPos(V()).sub(root); P.position.copy(w.add(V(0, 0.015 - g.lift, 0.02))); }; R.pose('open'); R.away(); this.reach(k.p, 0, 0.8); this.snd.click(420); if (k.goods[i + 1]) this.after(0.75, () => { this.clear(P); this.follow = null; this.hand(i + 1); }); else this.react(); });
  }
  clear(o: THREE.Object3D) { if (o === this.craft.pouch || o === this.paan.product || o === this.gath.product || o === this.soda.product) { for (const c of [...o.children]) if (c.userData.more) o.remove(c); o.visible = false; if (o.parent !== this.craft.root) { this.craft.root.add(o); o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.setScalar(1); } } else o.removeFromParent(); }

  /** Fire paan: lit in the hand, then straight into the customer's mouth in slow motion. */
  fire(i: number) {
    const k = this.cur!, P = k.goods[i]!.o, R = this.hands.right, root = this.craft.root.position, F = this.flame, bulb = this.E.bulb, b0 = bulb.intensity, mouth = V(), M = () => k.p.headPos(mouth).add(V(0, -0.012, 0.125));
    this.view = 'fire'; k.p.play('idle', 0.4); k.p.mood = -0.2; this.line(DUKANDAR, 'fire'); R.farElbow = this.E.camera.aspect < 1.25 ? V(-0.32, 0.02, 0.12) : V(0.62, 0.05, 0.35); R.pose('pinch'); const nar = this.E.camera.aspect < 1.25; R.to(nar ? 0.2 : 0.1, nar ? 0.53 : 0.5, -0.27, 0.12, 0.35, -0.2);
    const hold = () => { const q = V(-0.022, -0.062, -0.185).applyQuaternion(R.root.quaternion).add(R.root.position); P.position.copy(q); P.rotation.set(0.15, 0.35, 0); F.group.position.copy(q).add(root).add(V(0, 0.022, -0.01)); if (F.k > 0.02) { bulb.position.copy(F.group.position).add(V(-0.02, 0.24, 0.02)); bulb.intensity = (0.5 + Math.sin(this.t * 31) * 0.08 + Math.sin(this.t * 47) * 0.06) * F.k; k.p.lookAt = F.group.position; } };
    this.follow = hold; this.after(1.5, () => this.snd.lighter()); this.after(1.95, () => { F.on(); this.snd.whoosh(); k.p.mood = -0.7; this.hud.quiet(); });
    this.after(3.1, () => { this.slow = this.calm ? 1 : 0.32; const t0 = this.t, s = R.root.position.clone(); const go = () => { const u = Math.min(1, (this.t - t0) / 0.95), e = u * u * (3 - 2 * u), m = M().clone().sub(root).add(V(0.077, 0.058, 0.215)); k.p.mouth = clamp(u * 1.8, 0, 1); R.to(s.x + (m.x - s.x) * e, s.y + (m.y - s.y) * e + Math.sin(e * 3.1) * 0.03, s.z + (m.z - s.z) * e, 0.12, 0.3, -0.2); if (u < 1) { this.after(0.001, go); return; }
      this.after(0.12, () => { F.off(); P.visible = false; this.follow = null; k.p.mouth = 0; R.pose('open'); R.away(); this.snd.fizz(); this.after(0.3, () => { this.slow = 1; R.farElbow = null; k.p.lookAt = V(0, 1.56, 0.4); bulb.position.copy(this.bulbAt); bulb.intensity = b0; k.p.mood = 1; k.p.play('talkFun', 0.25); const d = this.line(k.c.id, 'fireAte', {}, 'paan'); this.after(d * 0.85, () => { this.view = 'home'; if (k.goods[i + 1]) this.hand(i + 1); else this.react(); }); }); }); }; go(); });
  }

  react() {
    const k = this.cur!, s = (k.sc = combine(k.o.items, k.scores)); this.hud.ticket(null); this.stats.served++; this.stats.sales += k.paid ?? k.o.price; for (const i of k.o.items) this.stats.cost += costOf(i.product) * i.qty;
    const v = k.mood <= -2 && s.verdict === 'happy' ? 'okay' : s.verdict; if (v === 'happy') { this.stats.happy++; this.fame(cfg.rep.happy); if (k.o.items.some(x => x.product.kind !== 'shelf') && !k.cheated && k.paid !== 0 && !k.c.isMinor && Math.random() < cfg.rep.tipBase + (this.rep / 100) * cfg.rep.tip) this.after(1.5, () => { const x = cfg.rep.tips[this.level - 1]!; this.back(x); this.stats.tips += x; this.snd.coin(); this.hud.cash(this.cashTotal, true); this.hud.toast({ gu: `+ ₹${x} બક્ષિસ!`, en: `+ ₹${x} tip!`, hi: `+ ₹${x} बख़्शिश!` }); }); } else if (v === 'angry') this.fame(cfg.rep.angry);
    k.p.mood = v === 'happy' ? 1 : v === 'okay' ? 0.1 : -1; const ev: DialogueEvent = k.cheated ? 'fakeWin' : s.wrongSpice ? 'wrongSpice' : s.missing ? 'missing' : s.muchChuno && v !== 'happy' ? 'muchChuno' : v === 'angry' && s.kind === 'shelf' ? 'okay' : v; if (s.wrongSpice || s.missing) k.p.mood = -0.8;
    if (k.quiet && v === 'happy') { this.snd.good(); this.leave(); return; }
    this.after(0.5, () => { k.p.play(v === 'happy' && ev === 'happy' ? (Math.random() < 0.4 ? 'laugh' : 'talkFun') : v === 'okay' ? 'shrug' : 'talkHot', 0.25); const d = ev === 'happy' && Math.random() > cfg.talk.happy ? 1.3 : this.line(k.c.id, ev, {}, s.kind); if (v === 'happy') this.snd.good(); this.after(d * 0.85, () => { if (v !== 'angry' && Math.random() < cfg.talk.thanks) this.line(DUKANDAR, 'thanks'); this.leave(); }); });
  }
  leave() { const k = this.cur!; this.follow = null; this.phoneAway(); for (const g of k.goods) this.clear(g.o); this.cur = undefined; this.hud.ticket(null); k.p.lookAt = null; k.p.reachTarget = null; k.p.reachW = 0; k.p.mouth = 0; const to = Math.random() < 0.5 ? -1 : 1; k.p.walkTo(k.out ? [V(to * 6.2, -0.12, -5.3)] : [V(to * 1.15, 0, -2.5), V(to * 5.6, 0, -2.95)], null, () => { if (this.cur?.p !== k.p) k.p.root.visible = false; }); this.save();
    if (k.owed) { this.after(1.1, () => this.credited(k.c.name, k.o.price, () => { const d = this.line(DUKANDAR, 'upiLate'); this.after(d * 0.8, () => this.next()); })); return; }
    if (k.cheated) { this.after(1.3, () => { this.snd.bad(); const d = this.line(DUKANDAR, 'fakeLost'); this.after(d * 0.9, () => this.next()); }); return; }
    this.after(1.5, () => this.next()); }
  giveUp() { const k = this.cur!; this.craft.cancel(); this.paan.cancel(); this.gath.cancel(); this.soda.cancel(); k.wait = false; this.craft.tools.visible = true; this.busy = false; this.lean = null; this.shop.door.open = this.shop.lid.open = 0; this.hands.right.farElbow = null; this.hud.pick(null); this.hud.craft(false); if (!this.out.on) this.view = 'home'; this.yaw = 0; this.hud.ticket(null); this.snd.bad(); this.stats.missed++; this.fame(cfg.rep.missed); k.p.mood = -1; k.p.play('talkHot', 0.2); const d = this.line(k.c.id, 'leave'); this.after(d * 0.85, () => this.leave()); }

  close() {
    this.open = false; this.setPower(true); this.hour = cfg.closeHour; this.hud.clock(this.day, this.hour); const s = this.stats; s.rent = Math.min(levelOf(this.level).rent, this.funds); this.spend(s.rent); s.emi += this.bank.evening(); if (this.owe && this.funds >= this.owe + 150) { s.owe = this.owe; this.spend(this.owe); this.owe = 0; } this.hud.cash(this.cashTotal); this.save();
    this.line(DUKANDAR, 'closing'); this.after(2.6, () => { this.snd.shutter(); this.evening(); });
  }
  /** The accounts, and what can still be done tonight: collect old credit, or make the shop bigger. */
  evening() {
    const s = this.stats, good = s.happy >= this.perDay * 0.7; this.view = 'home'; this.cur = undefined; this.look = 0; this.save();
    this.hud.summary({ day: this.day, total: this.perDay, ...s, rep: this.rep, owed: owedIn(this.book), ready: !!nextLevel(this.level, this.funds, this.rep)?.ready, top: this.level === 4, line: good ? { gu: `આખા ${villageName().gu}માં તારી જ વાતું થાય સે!`, en: `All of ${villageName().en} is talking about you!`, hi: `पूरे ${villageName().hi} में आपकी ही बातें हैं!` } : s.happy ? { gu: 'કાલે હજી હારું કરહું!', en: 'Tomorrow we’ll do even better!' } : { gu: 'હાથ બેહવા દે, આવડી જાહે!', en: 'Give it time, you’ll get the hang of it!' } }, {
      next: () => { this.dried = this.out.fresh === this.day ? 0 : overnight(this.stock); this.day++; this.save(); this.snd.shutter(); this.setHour(cfg.openHour); this.after(0.8, () => this.morning()); }, book: () => this.openBook(true), shop: () => this.openShop(true) });
  }
  /** The red book. Money can be asked for in the evening only, once from each person. */
  openBook(night = false) {
    this.hud.book({ rows: Object.entries(this.book).sort((a, b) => b[1].amount - a[1].amount).map(([id, d]) => ({ id, name: LIST.find(c => c.id === id)!.name, amount: d.amount, day: d.day, free: night && id !== 'kana' && d.asked < this.day, self: id === 'kana' })), day: this.day, night, wedding: weddingOn(this.day), gift: cfg.credit.chandlo, owe: this.owe, tap: () => this.snd.click(540) }, night ? (id, how) => this.collect(id, how) : null, () => { if (night) this.evening(); else this.paused = false; }); if (!night) this.paused = true;
  }
  openShop(night = false) {
    this.hud.levels({ level: this.level, rep: this.rep, money: this.funds, night, extra: this.set.shop }, () => this.upgrade(), () => { if (night) this.evening(); else this.paused = false; }, night ? () => this.bank.enter(() => { this.view = 'home'; this.hud.cash(this.cashTotal); this.openShop(true); }) : undefined); if (!night) this.paused = true;
  }

  // ---------- asking for the money back
  cashIn(x: number, then: () => void) {
    const k = this.cur!, n = [500, 200, 100, 50, 20, 10].find(d => d <= x) ?? 10; this.paintNote(n); this.note.visible = true; if (this.view !== 'wed') { k.p.reachTarget = V(0.1, 1.14, -1.04); this.reach(k.p, 1, 0.5); } else { k.p.reachTarget = WED.clone().add(V(0.42, 1.2, 0.35)); this.reach(k.p, 1, 0.5); }
    this.follow = () => { k.p.handPos(this.note.position); this.note.position.y += 0.02; this.note.position.z += 0.05; this.note.rotation.set(-0.6, 0.3, 0.2); };
    this.after(1.15, () => { this.follow = null; this.note.visible = false; this.snd.note(); this.snd.drawer(); this.back(x); this.stats.got += x; this.hud.cash(this.cashTotal, true); this.reach(k.p, 0, 0.5); then(); });
  }
  collect(id: string, how: Ask) {
    const d = this.book[id]; if (!d) { this.evening(); return; } const c = LIST.find(x => x.id === id)!, p = this.people.get(id)!, r = ask(id, how, d); d.tries++; d.asked = this.day; if (how === 'wedding') this.spend(cfg.credit.chandlo);
    this.timers = []; this.follow = null; for (const q of this.people.values()) { q.root.visible = false; q.stop(); } this.cur = { c, p, o: { items: [], price: 0 }, i: 0, scores: [], goods: [], patience: 1, max: 99, waitSaid: 9, mood: 0, guide: false, wrong: 0, t0: this.t }; p.mood = 0; p.mouth = 0; p.reachTarget = null; p.reachW = 0; p.root.visible = true; this.snd.warm(id); this.hud.cash(this.cashTotal);
    const guests: Person[] = [], others = ['bholo', 'jigo', 'gauri', 'rameshbhai', 'bhikhukaka'].filter(x => x !== id); const put = (x: string, at: THREE.Vector3, yaw: number, clip: string) => { const q = this.people.get(x)!; q.root.visible = true; q.root.position.copy(at); q.root.rotation.y = yaw; q.stop(); q.lookAt = null; q.reachTarget = null; q.reachW = 0; q.mood = 0.8; q.play(clip, 0); q.mixer.update(Math.random() * 3); guests.push(q); };
    let hat: THREE.Object3D | null = null; const tube = this.E.tube.position.clone(), bulb = this.E.bulb.position.clone();
    const over = () => { for (const q of guests) q.root.visible = false; p.root.visible = false; hat?.removeFromParent(); if (how === 'wedding') { this.wed!.group.visible = false; this.wed!.plate.visible = false; this.wed!.petals.stop(); this.shop.group.visible = true; this.E.tube.position.copy(tube); this.E.bulb.position.copy(bulb); this.E.setPower(1); this.snd.party(false); this.fov = 50; } this.evening(); };
    const end = () => { this.fame(r.rep); if (r.away) this.away[id] = this.day + r.away; const left = d.amount - r.pays; if (left <= 0) delete this.book[id]; else d.amount = left; this.hud.owed(owedIn(this.book)); this.save(); this.snd[r.pays ? 'good' : 'okay'](); const e = this.line(DUKANDAR, left <= 0 ? 'collectGot' : r.pays ? 'collectPart' : 'collectNone'); if (r.rep) this.hud.toast({ gu: `આબરૂ ${r.rep}: ગામને રાડું નો ગમી`, en: `Respect ${r.rep}: the village did not like the shouting`, hi: `इज़्ज़त ${r.rep}: गाँव को चिल्लाना पसंद नहीं आया` }); this.after(e * 0.95 + 0.4, over); };
    const talk = () => { p.lookAt = how === 'wedding' ? WED.clone().add(V(0, 1.6, 3)) : V(0, 1.56, 0.4); const a = this.line(DUKANDAR, how === 'soft' ? 'askSoft' : how === 'loud' ? 'askLoud' : 'askWedding'); if (how === 'loud') { this.snd.crowd(); p.mood = -0.8; for (const g of guests) g.play('laugh', 0.4); }
      this.after(a * 0.95, () => { p.play(r.pays ? (how === 'soft' ? 'talkFun' : 'shrug') : 'talkHot', 0.3); if (how === 'wedding') this.plateOn = false; const b = this.line(id, r.pays ? (how === 'soft' ? 'softPay' : how === 'loud' ? 'loudPay' : 'weddingPay') : how === 'loud' ? 'loudNo' : 'softNo'); this.after(b * 0.8, () => { if (r.pays) this.cashIn(r.pays, end); else end(); }); }); };
    if (how === 'wedding') {
      if (!this.wed) { this.wed = buildWedding(this.E); this.E.scene.add(this.wed.group); this.E.capture(); } const w = this.wed; this.view = 'wed'; w.group.visible = true; w.petals.start(); this.shop.group.visible = false; this.E.tube.position.copy(WED).add(V(0.6, 2.5, 1.7)); this.E.bulb.position.copy(WED).add(V(-1.6, 2.1, 1.4)); this.E.tube.intensity = 15; this.E.bulb.intensity = 8; this.snd.party(true); this.fov = 50;
      p.root.position.copy(WED).add(V(0.55, 0, -0.55)); p.root.rotation.y = 0.05; p.play('idle2', 0); p.lookAt = null; if (id !== 'bhikhukaka' && !c.id.startsWith('gauri')) hat = wearPagdi(p, this.E, '#e0457b', '#ffd05e');
      const at = [V(-1.55, 0, -0.9), V(-0.75, 0, -1.7), V(1.6, 0, -0.75), V(-2.5, 0, -1.6)]; others.slice(0, 4).forEach((x, i) => put(x, WED.clone().add(at[i]!), [0.5, 0.2, -0.5, 0.8][i]!, ['talkFun', 'laugh', 'talkFun', 'talkFun'][i]!)); this.plateOn = true; w.plate.visible = true;
      this.follow = () => { w.plate.visible = this.plateOn; if (this.plateOn) { p.handPos(w.plate.position); w.plate.position.y += 0.03; w.plate.position.z += 0.06; } }; p.reachTarget = WED.clone().add(V(0.32, 1.12, -0.12)); this.reach(p, 1, 0.1); this.hud.toast({ gu: 'લગનમાં ₹11 ચાંદલો કર્યો', en: 'You gave ₹11 as a wedding gift' }); this.after(1.6, talk); return;
    }
    this.view = 'home'; this.yaw = this.pitch = 0; if (how === 'loud') { put(others[0]!, V(-1.15, 0, -2.0), 0.55, 'idle2'); put(others[2]!, V(1.22, 0, -2.0), -0.6, 'idle2'); }
    p.root.position.set(-4.6, 0, -2.95); p.root.rotation.y = 1.57; p.walkTo([V(-1.0, 0, -2.5), STAND], 0, () => { p.play('idle2', 0.3); talk(); });
  }

  // ---------- a bigger shop
  upgrade() {
    const n = nextLevel(this.level, this.funds, this.rep); if (!n?.ready || !this.spend(n.level.cost)) return; const before = startStock(EDITION, this.level); this.level++; for (const [k, v] of Object.entries(startStock(EDITION, this.level))) if (!(k in before)) this.stock[k] = (this.stock[k] ?? 0) + v; this.newFor = 5; this.save(); this.hud.cash(this.cashTotal); this.paused = true; this.snd.shutter(); this.snd.work();
    this.hud.shutter({ gu: 'કામ હાલે સે…', en: 'Work in progress…' }, () => {
      this.hour = 19.4; this.rebuild(); this.view = 'show'; this.showT = 0; this.fov = 50; this.timers = []; this.cur = undefined; this.placeOwner(); this.E.setTime(19.4); this.hud.clock(this.day, 19.4);
      for (const q of this.people.values()) { q.root.visible = false; q.stop(); } this.gather();
    }, () => { this.paused = false; this.hud.rep(this.rep, this.level); this.confetti.start(); this.snd.fanfare(); this.line(DUKANDAR, `up${this.level}` as DialogueEvent); this.hud.grand(levelOf(this.level), () => { this.confetti.stop(); for (const q of this.people.values()) q.root.visible = false; this.view = 'home'; this.placeOwner(); this.fov = 50; this.setHour(cfg.closeHour); this.evening(); }); });
  }

  // ---------- scenes for pictures: each returns a function that puts everybody back
  /** A happy crowd in front of the shop. */
  gather() { const spots: [string, number, number, number, string][] = [['bhikhukaka', -1.35, -2.75, 0.35, 'talkSoft'], ['jigo', -2.2, -3.3, 2.6, 'talkFun'], ['bholo', 1.45, -2.8, -0.4, 'laugh'], ['gauri', 2.25, -3.2, -2.7, 'talkFun'], ['rameshbhai', 0.85, -3.5, -0.2, 'idle2']]; for (const [id, x, z, yaw, clip] of spots) { const q = this.people.get(id)!; q.root.visible = true; q.root.position.set(x, 0, z); q.root.rotation.y = yaw; q.lookAt = null; q.reachTarget = null; q.reachW = 0; q.mood = 1; q.play(clip, 0); q.mixer.update(Math.random() * 3); } }
  frozen() {
    const all = [...this.people.values(), ...(this.helper ? [this.helper] : [])].map(p => ({ p, v: p.root.visible, at: p.root.position.clone(), y: p.root.rotation.y, look: p.lookAt, rt: p.reachTarget, rw: p.reachW, mood: p.mood, clip: p.clip, mouth: p.mouth })), hands = [this.hands.left.root.visible, this.hands.right.root.visible], note = this.note.visible, view = this.view, cow = this.street.cow.root.visible; for (const q of all) { q.p.root.visible = false; q.p.still = true; } this.hands.left.root.visible = this.hands.right.root.visible = this.note.visible = false;
    return () => { for (const q of all) { const p = q.p; p.still = false; p.root.visible = q.v; p.root.position.copy(q.at); p.root.rotation.y = q.y; p.lookAt = q.look; p.reachTarget = q.rt; p.reachW = q.rw; p.mood = q.mood; p.mouth = q.mouth; p.talkUntil = 0; if (q.clip) p.play(q.clip, 0); if (q.v) p.update(0.001); } this.hands.left.root.visible = hands[0]!; this.hands.right.root.visible = hands[1]!; this.note.visible = note; this.street.cow.root.visible = cow; const v = this.view; this.view = view; this.placeOwner(); this.view = v; };
  }
  crowdScene() { const back = this.frozen(), v = this.view; this.gather(); this.view = 'show'; this.placeOwner(); this.view = v; this.street.cow.root.visible = false; for (const p of [...this.people.values(), this.owner]) if (p?.root.visible) p.update(0.02); return back; }
  /** One customer close up, looking at us. */
  portrait(id: string, live = false) { const back = this.frozen(), p = this.people.get(id)!; p.root.visible = true; p.root.position.copy(STAND); p.root.rotation.y = 0.06; p.lookAt = V(0.16, 1.56, -0.3); p.reachTarget = null; p.reachW = 0; p.mood = 0.7; p.play('talkFun', 0); p.mixer.update(0.6 + Math.random() * 1.6); p.mouth = live ? 0 : 0.45; for (let i = 0; i < 24; i++) p.update(0.016); this.street.cow.root.visible = false; const T = this.E.torch, k = { p: T.position.clone(), t: T.target.position.clone(), i: T.intensity }; T.position.set(0.55, 2.0, 0.35); T.target.position.set(0, 1.45, -1.6); T.target.updateMatrixWorld(); T.intensity = 7; return () => { T.position.copy(k.p); T.target.position.copy(k.t); T.target.updateMatrixWorld(); T.intensity = k.i; back(); }; }
  /** The shopkeeper himself, as for a passport photo. */
  ownerShot() { const back = this.frozen(), v = this.view; this.view = 'owner'; this.placeOwner(); this.view = v; const p = this.owner; if (p) { p.lookAt = V(0, 1.6, -3.7); for (let i = 0; i < 24; i++) p.update(0.016); } return back; }
  eyeAt() { return V(0, 1.56, 0.4); }
  fovSnap() { this.fov = 50; }
  /** Back to the first screen, for instance after the exam. */
  toTitle() { this.timers = []; this.follow = null; this.busy = false; this.hud.quiet(); this.hud.ticket(null); this.view = 'title'; for (const p of this.people.values()) p.root.visible = false; this.titlePeople(); this.placeOwner(); this.fovSnap(); this.hour = 18.9; this.E.setTime(18.9); this.hud.title(true); this.hud.home(this.saved ? { day: this.day, cash: this.funds } : null); }
  /** The button at the side: now, or when this customer has gone. */
  goOut() { if (this.out.on || !this.open || this.exam.on) return; this.snd.click(620); if (this.out.trouble) this.hud.ask(null); if (this.cur) this.out.want = !this.out.want; else this.out.enter(); }

  // ---------- power cut
  setPower(on: boolean) { if (on === !this.dark) return; this.dark = on ? 0 : cfg.powerCut.seconds[0]! + Math.random() * (cfg.powerCut.seconds[1]! - cfg.powerCut.seconds[0]!); this.shop.power = on ? 1 : 0; this.E.setPower(on ? 1 : 0); this.E.capture(); this.snd.power(on); }
  lights(dt: number) {
    const k = this.cur; if (this.dark) { this.dark -= dt; if (this.dark <= 0) { this.dark = 0.001; this.setPower(true); this.line(DUKANDAR, 'lightBack'); } return; }
    if (k && this.busy && this.cutAt >= 0 && this.stats.n - 1 === this.cutAt && this.t - k.t0 > 2.5) { this.cutAt = -1; this.setPower(false); const d = this.line(DUKANDAR, 'lightGone'); this.after(d * 0.9, () => { if (this.cur === k && this.dark) this.line(k.c.id, 'darkness'); }); }
  }

  paintNote(n: number) {
    let t = this.noteTex.get(n); if (!t) { const [a, b] = NOTE[n]!; t = tex(512, 232, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, a); g.addColorStop(0.5, b); g.addColorStop(1, a); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; c.strokeRect(12, 12, w - 24, h - 24); for (let i = 0; i < 9; i++) { c.lineWidth = 2; c.beginPath(); c.arc(w * 0.72, h / 2, 14 + i * 8, 0, 7); c.stroke(); } text(c, '₹' + n, w * 0.28, h * 0.45, 92, '#fff', { stroke: a, sw: 10 }); text(c, 'રમતના પૈસા', w * 0.28, h * 0.8, 30, '#fff', { w: 700 }); grime(c, w, h, 0.25); }); this.noteTex.set(n, t); }
    const m = this.note.material as THREE.MeshStandardMaterial; m.map = t; m.needsUpdate = true;
  }

  // ---------- input
  pointer(type: 'down' | 'move' | 'up', x: number, y: number) {
    const n = { x: (x / this.E.width) * 2 - 1, y: -(y / this.E.height) * 2 + 1 };
    if (this.view === 'craft') { this.craft.pointer(type, n, { x, y }); this.paan.pointer(type, n, { x, y }); this.gath.pointer(type, n); this.soda.pointer(type, n); return; }
    if (this.view === 'walk') { if (type === 'down') { this.dragging = true; this.lx = x; this.ly = y; } if (type === 'move' && this.dragging) { this.out.drag(x - this.lx, y - this.ly, 1.9 / Math.min(this.E.width, 900)); this.lx = x; this.ly = y; } if (type === 'up') this.dragging = false; return; }
    if (this.view !== 'home' && this.view !== 'pick') return; const pick = this.view === 'pick';
    if (type === 'down') { this.dragging = true; this.lx = this.sx = x; this.ly = this.sy = y; const r = new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(n.x, n.y), this.E.camera); if (!pick && r.intersectObject(this.shop.radio, true).length) this.radio(); }
    if (type === 'move' && this.dragging && !this.lean) { const k = 1.9 / Math.min(this.E.width, 900), a = pick ? 0.4 : 0.87; this.yaw = clamp(this.yaw + (x - this.lx) * k, -a, a); this.pitch = clamp(this.pitch + (y - this.ly) * k * 0.7, -0.35, 0.3); this.lx = x; this.ly = y; }
    if (type === 'up') { if (pick && this.dragging && Math.hypot(x - this.sx, y - this.sy) < 12) this.tapShelf(n); this.dragging = false; }
  }

  radio() { const t = this.snd.turnRadio(); if (t) this.hud.toast({ ...t, gu: '♪ ' + t.gu, hi: '♪ ' + t.hi, en: '♪ ' + t.en }); else this.hud.radioOff(); }
  /** The small screen shows what the shop camera sees, a few times a second, and only while somebody can look at it. */
  cctv(dt: number) {
    this.feedT -= dt; if (this.feedT > 0 || this.view === 'title' || this.view === 'owner' || ['craft', 'wed', 'walk', 'bank', 'inside', 'reel'].includes(this.view)) return; const mon = this.shop.monitor; if (!mon) return; const c = this.E.camera, m = mon.getWorldPosition(V()), d = m.clone().sub(c.position).normalize(), f = V(0, 0, -1).applyQuaternion(c.quaternion); if (d.dot(f) < 0.62) return;
    this.feedT = this.E.quality === 'high' ? 0.22 : 1; const r = this.E.renderer, au = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false; mon.visible = false; r.setRenderTarget(this.shop.feed); r.render(this.E.scene, this.shop.cam); r.setRenderTarget(null); mon.visible = true; r.shadowMap.autoUpdate = au;
  }

  // ---------- frame
  update(real: number) {
    if (this.view === 'reel') { this.filming(real); return; } if (this.paused) { this.camera(real); return; }
    const dt = real * this.slow; this.t += dt; const due = this.timers.filter(q => q.at <= this.t); this.timers = this.timers.filter(q => q.at > this.t); for (const q of due) q.f();
    for (const p of this.people.values()) if (p.root.visible) p.update(dt); if (this.helper?.root.visible) this.helper.update(dt); if (this.owner && (this.view === 'title' || this.view === 'owner' || this.view === 'show' || this.feedT < 0.05)) this.owner.update(dt);
    const k = this.cur; this.lights(dt); this.cctv(dt);
    if (k && this.busy && !this.exam.on && this.view !== 'bank' && this.view !== 'inside') { k.patience -= dt / k.max; this.hud.patience(k.patience); if (k.waitSaid < 2 && k.patience < (k.waitSaid ? 0.24 : 0.52)) { k.waitSaid++; k.p.mood = -0.3 * k.waitSaid; this.line(k.c.id, 'waiting'); } if (k.patience <= 0 && !this.lean) this.giveUp(); }
    this.craft.update(dt); this.paan.update(dt); this.gath.update(dt); this.soda.update(dt); this.out.update(dt); this.bank.update(dt); this.shops.update(dt); this.hud.side(!this.exam.on && ['home', 'pick', 'walk'].includes(this.view), this.out.on || !this.open ? 'no' : this.out.want ? 'soon' : 'yes'); this.follow?.(); this.flame.update(dt); this.shop.update(dt, this.hour); this.street.update(dt); this.crowd?.update(dt); this.confetti.update(dt, this.t); this.wed?.update(dt, this.t); this.snd.update(dt, this.hour < 18.5 ? 0.6 : 0.08); this.camera(real); this.hud.update(real);
  }
  /** While a film is made nothing happens in the shop: only the picture moves. */
  filming(dt: number) { this.reelT += dt; for (const p of this.people.values()) if (p.root.visible) p.update(dt); this.owner?.update(dt); this.shop.update(dt, this.hour); this.street.update(dt); this.crowd?.update(dt); this.confetti.update(dt, this.reelT); this.snd.update(dt, 0.4); this.camera(dt); }
  reelT = 0;
  camera(dt: number) {
    const c = this.E.camera, A = c.aspect, m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = V(), at = V(); let fov = 58, rate = 5.5; const nar = A < 1.25; const wide = (half: number, max: number) => Math.min(max, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(rad(half)) / A)));
    if (this.view === 'title') { const s = this.calm ? 0 : Math.sin(this.t * 0.16) * 0.7; if (nar) { pos.set(0.4 + s * 0.4, 1.75, -9.4); at.set(0.15, 0.95, -1); } else { pos.set(1.9 + s, 1.72, -8.6); at.set(1.25, 2.02, -1); } fov = nar ? wide(16.5, 66) : 44; rate = 3; }
    else if (this.view === 'owner') { if (nar) { pos.set(0.1, 1.5, -5.1); at.set(0.0, 0.62, -2.1); fov = 47; } else { pos.set(0.35, 1.45, -5.0); at.set(-0.62, 1.05, -2.1); fov = 38; } rate = 4; }
    else if (this.view === 'show') { this.showT += dt; const u = Math.min(1, this.showT / 5), e = u * u * (3 - 2 * u), s = Math.sin(this.t * 0.25) * 0.3; if (nar) { pos.set(0.3 + s * 0.4, 1.8, -11.4 + e * 1.6); at.set(0, 1.55, -1); fov = wide(17, 64); } else { pos.set(2.2 - e * 1.7 + s, 1.75, -9.4 + e * 1.5); at.set(0.95, 1.95, -1); fov = 42; } rate = u < 0.05 ? 60 : 3; }
    else if (this.view === 'walk') { this.out.eye(pos, at, this.calm); fov = nar ? 74 : 62; rate = 22; }
    else if (this.view === 'bank') { this.bank.eye(pos, at, nar, this.calm ? 0 : this.t, !document.getElementById('bank')!.hidden); fov = nar ? wide(20, 66) : 50; rate = 5; }
    else if (this.view === 'inside') { this.shops.eye(pos, at, nar, this.calm ? 0 : this.t); fov = nar ? wide(20, 66) : 50; rate = 5; }
    else if (this.view === 'reel') { const i = this.share.filmScene, s = Math.sin(this.reelT * 0.5) * 0.2; if (i === 1 || i === 2) { pos.set(0.18 + s * 0.15, 1.56, -0.22); at.set(0, 1.4, -1.6); fov = 41; } else { pos.set(0.4 + s, 1.75, -9.8 + Math.min(1.4, this.reelT * 0.3)); at.set(0.05, 1.45, -1); fov = 48; } rate = 6; }
    else if (this.view === 'wed') { const s = Math.sin(this.t * 0.3) * 0.15; if (nar) { pos.set(WED.x + 0.35 + s, 1.6, WED.z + 3.4); at.set(WED.x + 0.35, 1.15, WED.z - 1); fov = wide(19, 62); } else { pos.set(WED.x + s, 1.62, WED.z + 3.1); at.set(WED.x + 0.2, 1.32, WED.z - 1); fov = 50; } rate = 90; }
    else if (this.view === 'intro') { this.introT += dt / 2.3; const u = Math.min(1, this.introT), e = u * u * (3 - 2 * u); const cv = new THREE.CatmullRomCurve3([V(1.6, 1.75, -8.2), V(0.5, 1.95, -4.2), V(0.02, 1.75, -1.4), HOME]); pos.copy(cv.getPoint(e)); const a0 = V(0.1, 1.9, -1), a1 = V(0, 1.6, 1.25); at.copy(a0.lerp(a1, Math.min(1, e * 1.3))); if (e > 0.72) { const f = (e - 0.72) / 0.28, ang = f * Math.PI; at.set(pos.x + Math.sin(ang) * 1.5, 1.45, pos.z + Math.cos(ang) * 1.5); } fov = nar ? wide(23, 76) : 56; rate = 30; if (u >= 1) this.view = 'home'; }
    else if (this.view === 'craft') { const w = this.craftCam; at.copy(w.at); const d = V().subVectors(w.pos, w.at), fv = nar ? 58 : 44, need = w.w / (Math.tan(rad(fv / 2)) * A); pos.copy(at).addScaledVector(d.clone().normalize(), Math.max(w.w < 0.3 ? 0.66 : 0.8, need)); if (nar) { at.z -= 0.07; pos.z -= 0.07; } fov = fv; rate = 5; }
    else if (this.view === 'pick') { const s = this.spots.find(x => x.id === this.spot) ?? this.spots[1]!, d = s.pos.distanceTo(s.at), H = this.E.height, top = nar ? 190 : 14, F = Math.max(120, H - this.pickH - top), tan = Math.min(0.95, Math.max((s.h / d) * (H / F), s.w / (d * A)) * 1.04); pos.copy(s.pos); at.copy(s.at); fov = 2 * THREE.MathUtils.radToDeg(Math.atan(tan)); at.y += ((top + F / 2 - H / 2) / (H / 2)) * tan * d; if (this.lean) { pos.lerp(this.lean, this.spot === 'freezer' ? 0.12 : 0.36); at.lerp(this.lean, 0.6); fov = Math.min(fov, nar ? 74 : 56); } else { const f = at.clone().sub(pos); f.applyAxisAngle(V(0, 1, 0), this.yaw); f.y += this.pitch; at.copy(pos).add(f); } rate = 6; }
    else if (this.view === 'fire') { const h = this.cur!.p.headPos(V()); pos.set(nar ? 0.42 : 0.66, h.y + 0.02, nar ? -0.6 : -0.62); at.set(nar ? 0.03 : 0, h.y - 0.08, h.z + 0.2); fov = nar ? wide(18, 64) : 40; rate = 3; }
    else { this.lookNow += ((nar ? this.look : this.look * 0.3) - this.lookNow) * Math.min(1, dt * 4); if (!this.dragging && this.cur && !this.cur.p.walking) { this.yaw *= 1 - Math.min(1, dt * 1.3); this.pitch *= 1 - Math.min(1, dt * 1.3); } const b = this.calm ? 0 : 1, y = this.yaw + this.lookNow + Math.sin(this.t * 0.5) * 0.004 * b, pt = -0.14 + this.pitch + Math.sin(this.t * 0.9) * 0.002 * b; pos.copy(HOME); pos.y += Math.sin(this.t * 1.5) * 0.0025 * b; at.set(pos.x - Math.sin(y) * Math.cos(pt), pos.y + Math.sin(pt), pos.z - Math.cos(y) * Math.cos(pt)); fov = nar ? wide(23, 76) : 58; }
    m.lookAt(pos, at, V(0, 1, 0)); q.setFromRotationMatrix(m); const k = 1 - Math.exp(-dt * rate), first = this.fov === 50; this.camP.lerp(pos, first ? 1 : k); this.camQ.slerp(q, first ? 1 : k); this.fov += (fov - this.fov) * (first ? 1 : k); if (first) this.fov = fov + 0.001;
    c.position.copy(this.camP); c.quaternion.copy(this.camQ); if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
}
