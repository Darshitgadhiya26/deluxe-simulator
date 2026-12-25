import type { Text2 } from '../data/types';
import { isFull } from '../core/edition';
import type { Game } from './game';
import { type Grade, PRODUCTS, gradeOf, makeChange, makeItem, scoreSum } from './rules';

const KEY = 'deluxe-sim-exam';
export interface Marks { mavo: number; gathiya: number; sum: number; total: number; grade: Grade; best: number }
const SUMS: [number, number][] = [[35, 100], [45, 200], [65, 100], [85, 200], [115, 500], [70, 200], [55, 100]];
/** Kana Master's one-minute exam: one mavo, one plate of gathiya, one sum. Made to be sent to friends. */
export class Exam {
  on = false; constructor(private g: Game) {}
  best() { try { return Math.min(100, Math.max(0, Number(localStorage.getItem(KEY)) || 0)); } catch { return 0; } }
  start() {
    const g = this.g; if (this.on) return; this.on = true; document.body.classList.add('exam'); g.names(); g.snd.start(); g.snd.warm('kana'); g.hud.title(false); g.timers = []; g.follow = null; g.busy = false; g.craft.cancel(); g.paan.cancel(); g.gath.cancel(); for (const q of g.people.values()) { q.root.visible = false; q.stop(); } g.view = 'home'; g.yaw = g.pitch = 0; g.placeOwner(); g.fovSnap(); g.setHour(11);
    const c = g.list.find(x => x.id === 'kana')!, p = g.people.get('kana')!; p.root.visible = true; p.root.position.set(0, 0, -1.6); p.root.rotation.y = 0; p.mood = 0.1; p.lookAt = g.eyeAt(); p.reachTarget = null; p.reachW = 0; p.play('talkSoft', 0); g.cur = { c, p, o: { items: [], price: 0 }, i: 0, scores: [], goods: [], patience: 1, max: 999, waitSaid: 9, mood: 0, guide: true, wrong: 0, t0: g.t };
    g.after(0.7, () => { g.snd.bell(); const d = g.line('kana', 'exam'); g.after(Math.max(2, d * 0.85), () => void this.run()); });
  }
  private wait(s: number) { return new Promise<void>(r => this.g.after(s, r)); }
  private async run() {
    const g = this.g, c = g.cur!.c, one = PRODUCTS.find(p => p.id === (isFull ? 'sado_mavo' : 'mukhvas_mavo'))!, two = PRODUCTS.find(p => p.make === 'gathiya')!; g.hud.quiet();
    const a = await g.make(makeItem(one, c), true); g.hud.stamp(a.s); await this.wait(1.1); g.hud.stamp(null); a.o.visible = false; g.view = 'home';
    const d = g.line('kana', 'examTwo'); g.cur!.p.play('talkSoft', 0.3); await this.wait(Math.min(2.6, d * 0.7)); const b = await g.make(makeItem(two, c), true); g.hud.stamp(b.s); await this.wait(1.1); g.hud.stamp(null); b.o.visible = false; g.view = 'home';
    const e = g.line('kana', 'examThree'); await this.wait(Math.min(2.4, e * 0.7)); const sum = await this.sum(); const f = g.line('kana', 'examOver'); g.snd.bell(); await this.wait(Math.max(1.4, f * 0.85));
    const total = Math.round((a.s.total + b.s.total + sum) / 3), grade = gradeOf(total), best = Math.max(total, this.best()); try { localStorage.setItem(KEY, String(best)); } catch { /* storage may be off */ }
    const k = g.cur!.p; k.mood = grade === 'D' ? -0.8 : 1; k.play(grade === 'A' ? 'laugh' : grade === 'D' ? 'talkHot' : 'talkFun', 0.25); if (grade === 'D') g.snd.bad(); else if (grade === 'A') g.snd.fanfare(); else g.snd.good(); const h = g.line('kana', `exam${grade}`); await this.wait(Math.max(1.6, h * 0.9));
    g.share.marks({ mavo: a.s.total, gathiya: b.s.total, sum, total, grade, best }, () => this.leave());
  }
  /** The change question, with a till of its own. */
  private sum() {
    return new Promise<number>(done => {
      const g = this.g, [price, gave] = SUMS[(Math.random() * SUMS.length) | 0]!, till: Record<number, number> = { 500: 0, 200: 1, 100: 3, 50: 4, 20: 6, 10: 8, 5: 8, 2: 5, 1: 0 }, t0 = g.t; let wrong = 0;
      const ask = () => g.hud.drawer({ price, gave, till, hint: false, choc: 0, onPick: d => (d <= 5 ? g.snd.coin() : g.snd.note()), can: due => !!makeChange({ ...till }, due), onBreak: () => true, onGive: tray => { const got = Object.entries(tray).reduce((a, [d, n]) => a + +d * (n ?? 0), 0); g.hud.drawer(null); if (got !== gave - price) { wrong++; g.snd.bad(); g.cur!.p.play('deny', 0.2); g.hud.toast({ gu: 'ખોટું! ફરી ગણ!', en: 'Wrong! Count again!', hi: 'ग़लत! फिर गिन!' } satisfies Text2); if (wrong < 3) { g.after(0.7, ask); return; } } else g.snd.good(); done(scoreSum(wrong, g.t - t0)); } }); ask();
    });
  }
  private leave() { const g = this.g; this.on = false; document.body.classList.remove('exam'); g.cur = undefined; g.toTitle(); }
}
