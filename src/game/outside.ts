import * as THREE from 'three';
import cfg from '../data/config.json';
import type { Text2 } from '../data/types';
import type { Game, Visit } from './game';
import { SHOPS } from './shopvisit';
import { type RoomId, tulsi } from '../world/rooms';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = THREE.MathUtils.clamp, C = cfg.outside, ME = 'dukandar';
const DOOR = V(0.75, 0, -2.5), HOME = V(0, 1.56, 0.44), LANE = -2.65;
/** things that cannot be walked through: x, z, radius */
const SOLID: [number, number, number][] = [[-4.1, -4.3, 1.08], [-5.9, -5.6, 1.0], [-1.9, -3.35, 0.62], [-2.75, -2.0, 0.55], [4.1, -4.0, 1.15], [3.1, -1.62, 0.72], [-9.2, -4.3, 1.5], [5.0, -12.0, 1.5], [-0.87, -11.1, 0.14], [0.63, -11.1, 0.14], [-1.9, -10.7, 0.3], [7.5, -11.2, 0.22], [-9.2, -11.2, 0.22], [11.2, -11.8, 0.5], [2.08, -1.6, 0.2], [6.95, -2.05, 0.2], [12.25, -2.05, 0.2], [0.25, -12.72, 0.75], [2.95, -12.72, 0.75], [-3.75, -12.35, 1.02]];
/** where one stands before the doors of the three shops */
const FRONT: Record<RoomId, THREE.Vector3> = { agro: V(-6.0, 0, -12.1), clinic: V(8.8, 0, -12.1), store: V(14.2, 0, -12.1) }, TULSI = V(-1.72, -0.02, -1.42);
interface Spot { id: string; at: () => THREE.Vector3; r: number; label: () => Text2 | null; go: () => void }

/** The shopkeeper on foot: he can stroll through the village, take things to people, shoo the cow and go to the bank. */
export class Outside {
  on = false; pos = V(); yaw = 0; pitch = 0; /** asked for while a customer was still there */ want = false;
  /** the next customer was held back until he returns */ held = false; trouble = false;
  onBanner: () => void = () => {};
  /** from the shops across the road: the night the leaves stay fresh, the tulsi in front, the days of the check-up and the certificate */
  fresh = 0; green = false; fitDay = 0; cert = -9; get fit() { return this.fitDay === this.g.day; } private pot: THREE.Group | null = null;
  private phase: 'out' | 'free' | 'in' = 'free'; private u = 0; private from = V(); private yaw0 = 0; private stick = { x: 0, y: 0 }; private keys = new Set<string>(); private route: THREE.Vector3[] = []; private face: number | null = null; private arrive?: () => void; private idle = 0; private stride = 0; private bob = 0; private eatT = 0; private busy = false;
  private day = { fed: 0, wet: 0, tea: 0, cow: 0, bell: 0, veg: 0, limbu: 0, asked: 0, askDay: 0 }; private spots: Spot[];

  constructor(private g: Game) {
    const K: Record<string, string> = { KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', ArrowRight: 'tr' };
    addEventListener('keydown', e => { const k = K[e.code]; if (!k || !this.on || (e.target as HTMLElement).tagName === 'INPUT') return; this.keys.add(k); e.preventDefault(); }); addEventListener('keyup', e => { const k = K[e.code]; if (k) this.keys.delete(k); }); addEventListener('blur', () => this.keys.clear());
    const cow = () => g.street.cow.root.position, done = (k: 'fed' | 'wet' | 'tea' | 'bell') => this.day[k] === g.day;
    this.spots = [
      { id: 'cow', at: cow, r: 2.7, label: () => (this.trouble ? { gu: 'ગાયને હાંકો', en: 'Shoo the cow', hi: 'गाय को भगाओ' } : g.street.cow.walking || done('fed') ? null : { gu: 'ગાયને રોટલી દ્યો', en: 'Give the cow a roti', hi: 'गाय को रोटी दो' }), go: () => (this.trouble ? this.shoo() : this.feed()) },
      { id: 'bank', at: () => V(9.6, 0, -3.1), r: 2.5, label: () => ({ gu: 'બેંકમાં જાવ', en: 'Go into the bank', hi: 'बैंक में जाओ' }), go: () => { this.stop(); g.bank.enter(() => { this.yaw = 0; }); } },
      { id: 'tea', at: () => V(3.7, 0, -2.75), r: 1.25, label: () => (done('tea') ? null : { gu: `ચા પીવો · ₹${C.tea}`, en: `Drink tea · ₹${C.tea}`, hi: `चाय पियो · ₹${C.tea}` }), go: () => this.tea() },
      { id: 'water', at: () => V(1.9, 0, -2.2), r: 1.15, label: () => (done('wet') ? null : { gu: 'આંગણે પાણી છાંટો', en: 'Sprinkle water in front', hi: 'आँगन में पानी छिड़को' }), go: () => this.water() },
      { id: 'banner', at: () => V(1.6, 0, -12.2), r: 3.0, label: () => ({ gu: 'બેનર બદલો', en: 'Change the banner', hi: 'बैनर बदलो' }), go: () => { this.stop(); this.onBanner(); } },
      { id: 'kalo', at: () => V(-3.6, 0, -11.7), r: 2.0, label: () => (g.crowd?.kalo ? { gu: 'કાળા બકાલીને મળો', en: 'Talk to Kalo Bakali', hi: 'कालो बकाली से मिलो' } : null), go: () => this.kalo() },
      ...(['agro', 'clinic', 'store'] as const).map((id): Spot => ({ id, at: () => FRONT[id], r: 1.75, label: () => { const n = g.set.shops[SHOPS[id].board]!; return { gu: `${n}માં જાવ`, en: `Go into ${id === 'agro' ? 'Ashwinbhai’s farm shop' : id === 'clinic' ? 'Dr. Niravbhai’s clinic' : 'Mukeshbhai’s wholesale store'}`, hi: `${id === 'agro' ? 'अश्विनभाई की दुकान' : id === 'clinic' ? 'डॉ. नीरवभाई के दवाख़ाने' : 'मुकेशभाई की दुकान'} में जाओ` }; }, go: () => this.shop(id) })),
      { id: 'bell', at: () => V(15.6, 0, -2.9), r: 2.0, label: () => ({ gu: 'ઘંટ વગાડો', en: 'Ring the bell', hi: 'घंटी बजाओ' }), go: () => { g.snd.bell(); if (!done('bell')) { this.day.bell = g.day; g.fame(0.5); } } },
      { id: 'shop', at: () => DOOR, r: 1.7, label: () => ({ gu: 'દુકાનમાં જાવ', en: 'Go into the shop', hi: 'दुकान में जाओ' }), go: () => this.home() },
    ];
  }

  // ---------- out and in
  enter(then?: () => void) {
    if (this.on) return; const g = this.g; this.on = true; this.want = this.held = false; this.phase = 'out'; this.u = 0; this.yaw = this.pitch = 0; this.pos.copy(HOME).setY(0); this.idle = 0; this.route = []; this.busy = false; this.arrive = then; g.view = 'walk'; g.yaw = g.pitch = 0; g.hands.left.away(); g.hands.right.away(); g.placeOwner(); if (!then) g.line(ME, 'goOut'); g.snd.foot(true);
    g.hud.walk({ stick: (x, y) => { this.stick = { x, y }; if (x || y) this.stop(); }, go: id => this.walkTo(id), places: [{ id: 'shop', label: { gu: 'દુકાન', en: 'Shop', hi: 'दुकान' } }, { id: 'bank', label: { gu: 'બેંક', en: 'Bank', hi: 'बैंक' } }, { id: 'tea', label: { gu: 'ચા', en: 'Tea', hi: 'चाय' } }, { id: 'banner', label: { gu: 'બેનર', en: 'Banner', hi: 'बैनर' } }, { id: 'kalo', label: { gu: 'શાક', en: 'Veg', hi: 'सब्ज़ी' } }, { id: 'store', label: { gu: 'હોલસેલ', en: 'Wholesale', hi: 'होलसेल' } }, { id: 'agro', label: { gu: 'એગ્રો', en: 'Farm shop', hi: 'एग्रो' } }, { id: 'clinic', label: { gu: 'દવાખાનું', en: 'Clinic', hi: 'दवाख़ाना' } }, { id: 'cow', label: { gu: 'ગાય', en: 'Cow', hi: 'गाय' } }] });
  }
  private stop() { this.route = []; this.face = null; if (this.phase === 'free') this.arrive = undefined; }
  /** One tap on a place: he walks there along the edge of the road. */
  walkTo(id: string) {
    if (this.phase !== 'free' || this.busy) return; const lane = (x: number) => V(x, 0, LANE), far = this.pos.z < -6, out: THREE.Vector3[] = []; this.arrive = undefined;
    const back = (x: number) => { if (far) { if (Math.abs(this.pos.x) > 4) out.push(V(this.pos.x - Math.sign(this.pos.x) * 0.3, 0, -9.8)); out.push(V(0.2, 0, -7.6), lane(0.2)); } else if (this.pos.z < -3.3) out.push(V(this.pos.x, 0, LANE)); out.push(lane(x)); };
    // to the far side, or along it, always clear of the bus stop and the carts
    const over = (x: number) => { if (!far) { if (this.pos.z < -3.3) out.push(V(this.pos.x, 0, LANE)); out.push(lane(x), V(x, 0, -7.6)); } else out.push(V(this.pos.x, 0, -9.8)); };
    if (id === 'shop') { back(DOOR.x); this.face = Math.PI; this.arrive = () => this.home(); } else if (id === 'bank') { back(9.6); out.push(V(9.6, 0, this.g.E.camera.aspect < 1 ? -5.1 : -4.3)); this.face = Math.PI; } else if (id === 'tea') { back(3.6); this.face = 0.15; }
    else if (id === 'agro' || id === 'clinic' || id === 'store') { const f = FRONT[id]; over(id === 'agro' ? -0.6 : 0.2); out.push(V(f.x, 0, -9.8), V(f.x, 0, -11.5)); this.face = 0; this.arrive = () => this.shop(id); }
    else if (id === 'kalo') { over(-0.6); out.push(V(-3.6, 0, -9.8)); out.push(V(-3.6, 0, -11.1)); this.face = 0; this.arrive = () => this.kalo(); }
    else if (id === 'banner') { over(0.2); out.push(V(1.6, 0, -9.7)); this.face = 0; } else { const c = this.g.street.cow.root.position, side = this.trouble ? V(c.x + 1.55, 0, c.z - 0.3) : V(c.x - 1.2, 0, c.z + 1.3); back(clamp(side.x, -1.2, 3)); out.push(side); this.face = this.look(side, c); }
    this.route = out;
  }
  /** Into one of the shops on the far side. */
  private shop(id: RoomId) { if (this.busy) return; this.stop(); this.g.shops.enter(id, () => { this.yaw = Math.PI; }); }
  /** The tulsi stands on its little pillar beside the shop. */
  plant() {
    if (this.pot || !this.green) return; const E = this.g.E, M = E.mat.bind(E), G = (this.pot = new THREE.Group()), add = (o: THREE.Mesh, y: number) => { o.position.y = y; o.castShadow = o.receiveShadow = true; G.add(o); }, red = M({ color: '#b8452e', roughness: 0.85, out: true }), wh = M({ color: '#f3ead6', roughness: 0.85, out: true });
    add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.08, 0.44), wh), 0.04); add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), red), 0.29); add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.05, 0.42), wh), 0.52); const p = tulsi(new THREE.Group(), M({ color: '#b5613a', roughness: 0.9, out: true }), M({ color: '#3d2a1c', roughness: 1, out: true }), M({ color: '#3f8a35', roughness: 0.7, side: THREE.DoubleSide, out: true }), 2); p.position.y = 0.545; G.add(p); G.position.set(TULSI.x, TULSI.y, TULSI.z); E.scene.add(G);
  }
  private look(a: THREE.Vector3, b: THREE.Vector3) { return Math.atan2(-(b.x - a.x), -(b.z - a.z)); }
  home() {
    if (this.phase !== 'free') return; if (Math.hypot(this.pos.x - DOOR.x, this.pos.z - DOOR.z) > 1.9) { this.walkTo('shop'); return; }
    this.phase = 'in'; this.u = 0; this.from.copy(this.pos); this.yaw0 = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw)); if (this.yaw0 < 0) this.yaw0 += Math.PI * 2; this.route = []; this.g.hud.act(null, () => {}); this.g.hud.walk(null); this.g.snd.foot(true);
  }
  private inside() { const g = this.g, k = g.cur; this.on = false; g.street.walker = null; g.view = 'home'; g.yaw = g.pitch = 0; g.fovSnap(); this.keys.clear(); this.stick = { x: 0, y: 0 }; if (k?.wait) g.resume(k); else if (this.trouble && g.street.cow.eating) this.askCow(); else if (this.held || !k) { this.held = false; g.after(0.5, () => g.next()); } }

  // ---------- small jobs
  private water() { const g = this.g; this.day.wet = g.day; g.street.wet = 1; g.snd.splash(); g.fame(1.4); g.line(ME, 'water'); g.hud.toast({ gu: 'આબરૂ વધી!', en: 'Respect went up!', hi: 'इज़्ज़त बढ़ी!' }); }
  private feed() { const g = this.g; this.day.fed = g.day; g.fame(1.4); g.line(ME, 'cowFeed'); g.after(1.4, () => g.snd.moo()); g.hud.toast({ gu: 'આબરૂ વધી!', en: 'Respect went up!', hi: 'इज़्ज़त बढ़ी!' }); }
  private tea() { const g = this.g; if (!g.spend(C.tea)) return; this.day.tea = g.day; g.goodwill = true; g.hud.cash(g.cashTotal); g.snd.sip(); g.after(1.7, () => g.line(ME, 'tea')); g.hud.toast({ gu: 'ચાની મોજ! આજ ગ્રાહક વધારે વાટ જોહે', en: 'Fresh again! Customers will wait longer today', hi: 'चाय की मौज! आज ग्राहक ज़्यादा इंतज़ार करेंगे' }); }

  // ---------- Kalo Bakali and his vegetable cart
  private kalo() {
    const g = this.g, K = C.kalo, p = g.crowd?.kalo; if (this.busy || !p) return; this.stop(); this.busy = true; g.hud.walkPause(true); g.snd.warm('kalo'); p.lookAt = V(this.pos.x, 1.55, this.pos.z);
    const bye = () => { const d = g.line('kalo', 'kaloBye'); g.after(d * 0.5, () => { this.busy = false; g.hud.walkPause(false); p.lookAt = null; }); }, pay = (n: number) => { if (g.spend(n)) { g.hud.cash(g.cashTotal); g.snd.note(); return true; } g.hud.toast({ gu: 'ગલ્લામાં એટલા પૈહા નથ!', en: 'Not enough money in the cash box!', hi: 'गल्ले में इतने पैसे नहीं हैं!' }); return false; };
    const menu = () => g.hud.ask({ text: { gu: 'કાળા બકાલી પાંહેથી હું લેવું સે?', en: 'What do you want from Kalo Bakali?', hi: 'कालो बकाली से क्या लेना है?' }, opts: [...(this.day.veg === g.day ? [] : [{ gu: `તાજું શાક · ₹${K.veg}`, en: `Fresh vegetables · ₹${K.veg}`, hi: `ताज़ी सब्ज़ी · ₹${K.veg}` }]), ...(this.day.limbu === g.day ? [] : [{ gu: `લીંબુ-મરચાં · ₹${K.limbu}`, en: `Lemon and chillies · ₹${K.limbu}`, hi: `नींबू-मिर्ची · ₹${K.limbu}` }]), { gu: 'બે વાતું કરો', en: 'Have a chat', hi: 'दो बातें करो' }, { gu: 'આવજો!', en: 'Bye!', hi: 'चलता हूँ!' }] }, i => {
      const at = ['veg', 'limbu', 'talk', 'bye'].filter(x => (x !== 'veg' || this.day.veg !== g.day) && (x !== 'limbu' || this.day.limbu !== g.day))[i];
      if (at === 'veg') { if (!pay(K.veg)) { menu(); return; } this.day.veg = g.day; g.fame(1.4); const d = g.line('kalo', 'kaloVeg'); g.hud.toast({ gu: 'ઘરે તાજું શાક પૂગ્યું! આબરૂ વધી', en: 'Fresh vegetables for home! Respect went up', hi: 'घर ताज़ी सब्ज़ी पहुँची! इज़्ज़त बढ़ी' }); g.after(d * 0.9, menu); }
      else if (at === 'limbu') { if (!pay(K.limbu)) { menu(); return; } this.day.limbu = g.day; g.goodwill = true; const d = g.line('kalo', 'kaloLimbu'); g.hud.toast({ gu: 'દુકાને લીંબુ-મરચાં લટક્યાં! આજ ગ્રાહક વધારે વાટ જોહે', en: 'Lemon and chillies hung up! Customers will wait longer today', hi: 'दुकान पर नींबू-मिर्ची टँगे! आज ग्राहक ज़्यादा इंतज़ार करेंगे' }); g.after(d * 0.9, menu); }
      else if (at === 'talk') { const a = g.line(ME, 'kaloTalk'); g.after(a * 0.85, () => { const d = g.line('kalo', 'kaloTalk'); g.after(d * 0.95, menu); }); } else bye(); });
    const d = g.line('kalo', 'kaloHi'); g.after(d * 0.8, menu);
  }
  // ---------- the cow at the counter
  /** Now and then she helps herself to the wafers. Returns true if she is on her way. */
  cowTime() {
    const g = this.g; if (g.day < 2 || this.day.cow === g.day || (g.stock.wafer ?? 0) < 4 || g.stats.n < 2 || Math.random() > C.cow) return false; this.cowCome(); return true;
  }
  cowCome() { const g = this.g; this.day.cow = g.day; this.trouble = true; g.snd.moo(); g.street.cow.go([V(0.7, -0.12, -4.3), V(-0.55, -0.02, -2.75)], 0.12, () => { g.street.cow.eating = true; this.eatT = 0.4; if (!this.on) this.askCow(); }); }
  private askCow() { const g = this.g; g.hud.ask({ text: { gu: 'ગાય વેફર ખાય સે! હું કરવું?', en: 'The cow is eating the wafers! What now?', hi: 'गाय वेफ़र खा रही है! क्या करें?' }, opts: [{ gu: "બા'ર જઈને હાંકો", en: 'Go out and shoo her', hi: 'बाहर जाकर भगाओ' }, { gu: 'આંયથી રાડ નાખો', en: 'Shout from here', hi: 'यहीं से चिल्लाओ' }] }, i => { if (i === 0) { this.enter(() => { const at = V(1.25, 0, -3.5); this.route = [at]; this.face = this.look(at, g.street.cow.root.position); }); g.line(ME, 'cow'); return; } const d = g.line(ME, 'cow'); g.after(d * 0.9, () => { if (Math.random() < 0.5) { this.goHome(); g.after(1.6, () => g.next()); } else { g.snd.moo(); g.hud.toast({ gu: 'ગાય હાંભળતી નથ!', en: 'The cow is not listening!', hi: 'गाय सुन नहीं रही!' }); g.after(0.8, () => this.askCow()); } }); }); }
  private goHome() { this.trouble = false; this.g.snd.moo(); this.g.street.cow.home(); }
  private shoo() { const g = this.g; this.goHome(); g.line(ME, 'cowGone'); g.fame(0.8); }

  // ---------- taking an order outside
  /** Some people would rather not come up to the counter. */
  asks(k: Visit) { const g = this.g; if (this.day.askDay !== g.day) { this.day.askDay = g.day; this.day.asked = 0; } return g.day > 1 && ['bhikhukaka', 'rameshbhai', 'bholo', 'gauri', 'jigo'].includes(k.c.id) && this.day.asked < C.askMax && !g.book[k.c.id] && Math.random() < C.ask && !!++this.day.asked; }
  deliver(k: Visit) {
    this.enter(() => { this.busy = true; const p = k.p.root.position, to = V(p.x + 0.12, 0, p.z + 1.25); this.route = [to]; this.face = this.look(to, p); this.arrive = () => { k.p.lookAt = null; k.p.root.rotation.y = 0.05; this.give(k, 0); }; });
  }
  private give(k: Visit, i: number) {
    const g = this.g, item = k.goods[i], cam = g.E.camera; if (!item) { this.paid(k); return; } if (!i) { g.line(ME, 'bringOut'); k.p.play('idle2', 0.3); } const o = item.o, a = cam.position.clone().add(V(0.12, -0.46, -0.32).applyQuaternion(cam.quaternion)), t0 = g.t; g.E.scene.attach(o); o.visible = true; o.rotation.set(0, 0, 0); k.p.reachTarget = k.p.headPos(V()).add(V(0.02, -0.42, 0.5)); g.reach(k.p, 1, 0.45);
    g.follow = () => { const u = Math.min(1, (g.t - t0) / 0.62), e = u * u * (3 - 2 * u), h = k.p.handPos(V()).add(V(0, 0.02 - item.lift, 0.03)); o.position.lerpVectors(a, h, e); }; g.after(0.66, () => g.snd.click(420)); g.after(1.15, () => g.reach(k.p, 0, 0.6)); g.after(1.75, () => { g.follow = null; g.clear(o); this.give(k, i + 1); });
  }
  private paid(k: Visit) { const g = this.g, x = k.o.price; k.way = 'cash'; g.back(x + C.tip); g.stats.tips += C.tip; g.snd.note(); g.after(0.25, () => g.snd.coin()); g.hud.cash(g.cashTotal, true); g.hud.toast({ gu: `₹${x} ને ઉપર ₹${C.tip} બક્ષિસ!`, en: `₹${x}, and ₹${C.tip} on top!`, hi: `₹${x} और ऊपर से ₹${C.tip} बख़्शिश!` }); k.p.mood = 1; k.p.play('talkFun', 0.3); const d = g.line(k.c.id, 'gotOut'); g.fame(1); g.after(d * 0.9, () => { this.busy = false; this.held = true; k.quiet = true; g.react(); this.walkTo('shop'); }); }

  // ---------- every frame
  update(dt: number) {
    const g = this.g, cow = g.street.cow; if (cow.eating) { this.eatT -= dt; if (this.eatT <= 0) { this.eatT = 5; if ((g.stock.wafer ?? 0) > 0) { g.stock.wafer!--; g.snd.wrap(); } } }
    if (!this.on) return; if (g.view === 'bank' || g.view === 'inside') return; g.street.walker = this.pos; const p = this.pos;
    if (this.phase === 'out') { this.u = Math.min(1, this.u + dt / 1.25); const e = this.u * this.u * (3 - 2 * this.u); p.set(DOOR.x * Math.min(1, e * 1.7), 0, HOME.z + (DOOR.z - HOME.z) * e); if (this.u >= 1) { this.phase = 'free'; const f = this.arrive; this.arrive = undefined; g.snd.foot(); f?.(); } return; }
    if (this.phase === 'in') { this.u = Math.min(1, this.u + dt / 1.5); const e = this.u * this.u * (3 - 2 * this.u), m = Math.min(1, e / 0.62); p.lerpVectors(this.from, V(0, 0, HOME.z), m); p.x = this.from.x + (0.7 - this.from.x) * Math.min(1, m * 2.2) - (m > 0.6 ? 0.7 * ((m - 0.6) / 0.4) : 0); this.pitch *= 1 - Math.min(1, dt * 5); this.yaw = e < 0.62 ? this.yaw0 + (Math.PI - this.yaw0) * Math.min(1, m * 1.6) : Math.PI * (1 + (e - 0.62) / 0.38); if (this.u >= 1) { this.yaw = 0; this.inside(); } return; }
    // walking by stick, keys or by himself
    const K = this.keys; if (K.has('tl')) this.yaw += dt * 1.9; if (K.has('tr')) this.yaw -= dt * 1.9; let x = this.stick.x + (K.has('r') ? 1 : 0) - (K.has('l') ? 1 : 0), y = this.stick.y + (K.has('f') ? 1 : 0) - (K.has('b') ? 1 : 0); const q = Math.hypot(x, y); if (q > 1) { x /= q; y /= q; } let v = 0; if (this.busy) x = y = 0;
    if (Math.hypot(x, y) > 0.08) { if (this.route.length) this.stop(); const s = Math.sin(this.yaw), c = Math.cos(this.yaw); v = 2.6 * Math.min(1, Math.hypot(x, y)); p.x += (-s * y + c * x) * 2.6 * dt; p.z += (-c * y - s * x) * 2.6 * dt; }
    else if (this.route.length) { const n = this.route[0]!, dx = n.x - p.x, dz = n.z - p.z, d = Math.hypot(dx, dz); if (d < 0.14) { this.route.shift(); } else { v = 3.1; const m = Math.min(d, v * dt); p.x += (dx / d) * m; p.z += (dz / d) * m; if (this.route.length > 1 || d > 1) this.turn(Math.atan2(-dx, -dz), dt * 4.2); else if (this.face !== null) this.turn(this.face, dt * 5); } }
    else if (this.face !== null) { if (this.turn(this.face, dt * 5)) { this.face = null; const f = this.arrive; this.arrive = undefined; f?.(); } }
    if (v || cow.walking) { const auto = this.route.length > 0; const man = g.cur?.p.root; for (const [a, b, r] of [...SOLID, ...(man && !this.busy ? [[man.position.x, man.position.z, 0.24] as [number, number, number]] : []), [cow.root.position.x, cow.root.position.z, 0.85] as [number, number, number]]) { const dx = p.x - a, dz = p.z - b, d = Math.hypot(dx, dz), R = r + (auto ? 0.12 : 0.28); if (d < R && d > 0.001) { p.x = a + (dx / d) * R; p.z = b + (dz / d) * R; } } p.x = clamp(p.x, -12.6, 15.8); p.z = clamp(p.z, -12.4, p.x > 6.7 && p.x < 12.6 ? -2.35 : p.x > 14 ? -2.7 : -1.85); this.stride += v * dt; if (this.stride > 0.78) { this.stride = 0; g.snd.foot(); } } this.bob += v * dt;
    // what can be done here
    let best: Spot | null = null, bd = 9; for (const s of this.spots) { const a = s.at(), d = Math.hypot(a.x - p.x, a.z - p.z) / s.r; if (d < 1 && d < bd && s.label()) { best = s; bd = d; if (this.trouble && s.id === 'cow') break; } } g.hud.act(this.busy || !best ? null : best.label(), () => { g.snd.click(620); best?.go(); });
    // the shop does not wait for ever
    if (!g.cur && !this.trouble && g.stats.n < g.perDay) { this.idle += dt; if (this.idle > C.customerAfter) { this.idle = 0; this.held = false; g.next(true); } }
  }
  private turn(to: number, k: number) { let d = to - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += clamp(d, -k, k) * (Math.abs(d) < 0.5 ? 0.6 : 1); return Math.abs(d) < 0.03; }
  drag(dx: number, dy: number, k: number) { if (this.phase !== 'free' || this.busy) return; if (Math.abs(dx) + Math.abs(dy) > 0) this.face = this.route.length ? this.face : null; this.yaw += dx * k * 1.25; this.pitch = clamp(this.pitch + dy * k * 0.9, -0.7, 0.6); }
  eye(pos: THREE.Vector3, at: THREE.Vector3, calm: boolean) { const z = this.pos.z, ground = -0.13 * clamp((-2.5 - z) / 0.4, 0, 1), c = Math.cos(this.pitch); pos.set(this.pos.x, 1.6 + ground + (calm ? 0 : Math.sin(this.bob * 8) * 0.012), z); if (this.phase !== 'free') pos.y += (HOME.y - 1.6) * (z > -1 ? 1 : 0); at.set(pos.x - Math.sin(this.yaw) * c, pos.y + Math.sin(this.pitch) - 0.05, pos.z - Math.cos(this.yaw) * c); }
}
