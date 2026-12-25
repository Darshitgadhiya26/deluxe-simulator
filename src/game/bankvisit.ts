import * as THREE from 'three';
import { wearGlasses } from '../people/wear';
import { Person, loadModel } from '../people/person';
import { BANK, type BankRoom, buildBank } from '../world/bank';
import type { Game } from './game';
import { LOANS, type Loan, type LoanPlan, instalment, newLoan, payoff } from './rules';
import cfg from '../data/config.json';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ME = 'dukandar';
/** A visit to Moj Bank: one manager, four loans, one instalment every evening. */
export class BankVisit {
  loan: Loan | null = null; man?: Person; private room?: BankRoom; private from: { view: Game['view']; tube: THREE.Vector3; bulb: THREE.Vector3; hour: number } | null = null; private stampT = -1;
  constructor(private g: Game) {}
  private async build() {
    const g = this.g; if (!this.room) { this.room = buildBank(g.E); g.E.scene.add(this.room.group); this.room.group.visible = false; } if (this.man) return;
    const m = await loadModel(`${g.base}models/manager.json`); g.E.adopt(m, false, 0.95); const p = (this.man = new Person(m, g.clips)); wearGlasses(p, g.E); p.root.position.copy(this.room.man); g.E.scene.add(p.root); g.E.probeHide.push(p.root); p.root.visible = false;
  }
  /** `back` runs when the player has left the bank and stands where he was before. */
  enter(back: () => void) {
    const g = this.g, E = g.E; if (this.from) return; this.from = { view: g.view, tube: E.tube.position.clone(), bulb: E.bulb.position.clone(), hour: g.hour }; g.snd.warm('manager'); g.hud.quiet();
    g.hud.fade(async () => {
      await this.build(); const r = this.room!, p = this.man!; r.group.visible = p.root.visible = true; g.shop.group.visible = false; g.view = 'bank'; document.body.classList.add('inbank'); g.fovSnap(); E.tube.position.copy(BANK).add(V(-0.7, 2.6, 0.9)); E.bulb.position.copy(BANK).add(V(1.3, 2.3, 0.7)); E.tube.intensity = 9; E.bulb.intensity = 4; p.lookAt = BANK.clone().add(V(0, 1.55, 2)); p.root.rotation.y = 0; p.mood = 0.3; p.play('idle2', 0); g.hud.clock(g.day, 11);
    }, () => { const d = g.line('manager', 'bankHello'); this.man!.play('talk', 0.3); g.after(d * 0.85, () => { this.man!.play('idle2', 0.4); const e = this.loan ? 0 : g.line(ME, 'bankHello'); g.after(e * 0.8, () => this.panel(back)); }); });
  }
  private panel(back: () => void) {
    const g = this.g, show = () => this.panel(back); g.hud.bank({ plans: LOANS, rep: g.rep, money: g.funds, loan: this.loan, pay: this.loan ? payoff(this.loan) : 0 }, {
      take: p => this.take(p, show), low: () => { this.man!.play('deny', 0.2); this.man!.mood = -0.2; g.line('manager', 'loanNo'); g.snd.okay(); },
      payAll: () => { const L = this.loan; if (!L || !g.spend(payoff(L))) return; this.loan = null; g.stats.emi += payoff(L); g.fame(3); g.hud.cash(g.cashTotal); g.save(); g.snd.good(); this.man!.mood = 1; this.man!.play('talkFun', 0.2); const d = g.line('manager', 'loanOver'); g.after(d * 0.9, () => g.line(ME, 'loanOver')); show(); },
      close: () => { g.hud.quiet(); this.man!.play('nod', 0.2); const d = g.line('manager', 'bankBye'); g.after(Math.min(d * 0.8, 3), () => this.leave(back)); },
    });
  }
  private take(p: LoanPlan, show: () => void) {
    const g = this.g; if (this.loan) return; g.hud.bank(null); this.loan = newLoan(p, g.day); this.man!.play('work', 0.25); this.stampT = 0; [0.35, 0.75, 1.15].forEach(t => g.after(t, () => g.snd.stampIt()));
    g.after(1.5, () => { this.man!.play('talkFun', 0.25); this.man!.mood = 0.9; g.moj += p.amount; g.stats.lent += p.amount; g.mojLog.unshift({ name: { gu: 'મોજ બેંક', en: 'Moj Bank', hi: 'मोज बैंक' }, amount: p.amount, at: 11 }); g.hud.moj(g.moj, true); g.snd.paid(); g.save(); const d = g.line('manager', 'loanYes'); g.after(d * 0.9, () => { const e = g.line(ME, 'loanThanks'); this.man!.play('idle2', 0.4); g.after(e * 0.6, show); }); });
  }
  private leave(back: () => void) {
    const g = this.g, E = g.E, f = this.from!; g.hud.fade(() => { this.room!.group.visible = this.man!.root.visible = false; g.shop.group.visible = true; E.tube.position.copy(f.tube); E.bulb.position.copy(f.bulb); E.setPower(g.dark ? 0 : 1); g.view = f.view; document.body.classList.remove('inbank'); g.fovSnap(); this.from = null; g.hud.clock(g.day, f.hour); back(); });
  }
  /** After closing time the instalment goes out by itself. Returns what was paid. */
  evening(): number {
    const g = this.g, L = this.loan, r = instalment(L, g.day, g.funds); if (!L) return 0; if (r.late) { L.missed++; g.fame(cfg.loan.lateRep); L.emi += Math.ceil(cfg.loan.late / Math.max(1, L.left)); g.hud.toast({ gu: `હપ્તો ચૂક્યા! દંડ ₹${cfg.loan.late}`, en: `Instalment missed! Fine ₹${cfg.loan.late}`, hi: `क़िस्त चूक गए! जुर्माना ₹${cfg.loan.late}` }); return 0; }
    if (r.pays) { g.spend(r.pays); L.left--; L.missed = 0; if (r.over) { this.loan = null; g.fame(4); g.hud.toast({ gu: 'લોન પૂરી થઈ!', en: 'The loan is paid off!', hi: 'लोन पूरा हुआ!' }); } } return r.pays;
  }
  /** The phone rings in the morning after a missed instalment. */
  calls() { return !!this.loan?.missed; }
  update(dt: number) { const g = this.g; if (g.view !== 'bank') return; this.room!.update(g.t); this.man!.update(dt); if (this.stampT >= 0) { this.stampT += dt; const s = this.room!.stamp, u = this.stampT / 0.4; if (this.stampT > 1.35) { this.stampT = -1; s.position.set(-0.36, 1.046, -0.12); } else s.position.set(-0.04, 1.05 + Math.abs(Math.sin((u + 0.12) * Math.PI)) * 0.13, -0.12); } }
  eye(pos: THREE.Vector3, at: THREE.Vector3, narrow: boolean, t: number, panel: boolean) { const s = Math.sin(t * 0.4) * 0.03; if (narrow) { pos.copy(BANK).add(V(0.02 + s, 1.6, 1.5)); at.copy(BANK).add(V(0.0, panel ? 0.72 : 1.22, -0.9)); } else { pos.copy(BANK).add(V(0.05 + s, 1.6, 1.32)); at.copy(BANK).add(V(panel ? 0.42 : 0.05, 1.42, -0.9)); } }
}
