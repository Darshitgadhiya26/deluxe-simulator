import { EDITION } from './core/edition';
import { Engine } from './core/engine';
import { Audio } from './core/audio';
import { Hud } from './ui/hud';
import { Game, firstLevel } from './game/game';
import { buildShop } from './world/shop';
import { buildStreet } from './world/street';
import customers from './data/customers.json';
import { PRODUCTS, dareIn, forEdition, makeItem, startStock } from './game/rules';
import { loadClips } from './people/clips';
import { loadHands } from './people/hands';
import { DEFAULTS, loadBanner, loadSettings, saveBanner, saveSettings } from './core/settings';
import { place } from './world/signs';
import type { Lang } from './data/types';
import { Crowd } from './people/crowd';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const BASE = './';

async function boot() {
  const canvas = $<HTMLCanvasElement>('view'), E = new Engine(canvas), hud = new Hud(E), snd = new Audio(), set = loadSettings(), LANGS: Lang[] = ['gu', 'hi', 'en']; let done = 0; const tick = () => hud.progress(++done / 11), breathe = () => new Promise(r => setTimeout(r, 0)); hud.setLang(set.lang);
  await Promise.all([...[500, 700, 800].flatMap(w => [document.fonts.load(`${w} 40px Baloo`, 'ગુ'), document.fonts.load(`${w} 40px Baloo`, '₹a')]), document.fonts.load('400 40px Shrikhand', 'ગુ'), document.fonts.load('400 40px Shrikhand', 'aB')]).catch(() => {}); tick(); await breathe();
  place.v = set.village; const shop = buildShop(E, firstLevel()); E.scene.add(shop.group); tick(); await breathe();
  const street = await buildStreet(E, BASE); E.scene.add(street.group); tick(); await breathe();
  const [clips, hands] = await Promise.all([loadClips(BASE + 'models/anims.json'), loadHands(E, BASE)]); tick();
  const game = new Game(E, hud, snd, shop, street, hands, set, BASE, clips); await game.loadPeople(BASE, clips, tick);
  const name = $<HTMLInputElement>('fName'); name.value = set.shop; game.pic = await loadBanner(); game.names(); snd.setLevels(set.music, set.voice, set.pace); hud.setLang(set.lang); hud.home(game.saved ? { day: game.day, cash: game.funds } : null); hud.sound(true); await game.dressOwner().catch(e => console.warn('owner', e)); game.hour = 18.9; E.setTime(18.9); E.capture(); tick(); hud.ready();
  // the rest of the village arrives while the player looks at the first screen
  void Crowd.load(E, BASE, clips, street).then(c => { game.crowd = c; return game.loadHelper(); }).catch(e => console.warn('village people', e));

  let tmr = 0; name.oninput = () => { clearTimeout(tmr); tmr = window.setTimeout(() => { set.shop = name.value.trim() || DEFAULTS.shop; game.names(); }, 220); };
  const go = () => { if (!$('title').hidden) game.start(name.value); }; $('bStart').onclick = go; $('bAlt').onclick = () => { if (hud.confirmNew()) { game.fresh(); go(); } }; name.onkeydown = e => { if (e.key === 'Enter') name.blur(); };
  const lang = () => { set.lang = LANGS[(LANGS.indexOf(hud.lang) + 1) % 3]!; hud.setLang(set.lang); hud.sound(!snd.muted); hud.clock(game.day, game.hour); if (game.cur && !$('ticket').hidden) hud.ticket(game.cur.c.name, game.cur.o, game.cur.i); saveSettings(set); }; $('bLang').onclick = $('bLang2').onclick = lang;
  const mute = () => { snd.setMuted(!snd.muted); hud.sound(!snd.muted); }; $('bSound').onclick = $('bSound2').onclick = mute;
  let dress = 0; $('bOwner').onclick = () => { snd.start(); game.editOwner(true); hud.ownerPanel(set.owner, () => { clearTimeout(dress); dress = window.setTimeout(() => { game.names(); void game.dressOwner(); }, 120); }, () => { game.editOwner(false); saveSettings(set); }); };
  const settings = (first = '') => { snd.start(); const play = $('title').hidden; game.paused = play; hud.settingsPanel(set, set.shop, { names: () => game.names(), shop: v => { set.shop = v; name.value = v; game.names(); }, levels: () => { snd.setLevels(set.music, set.voice, set.pace); saveSettings(set); }, song: f => snd.loadSong(f), pic: async f => { game.pic = await saveBanner(f); game.names(); return game.pic; }, hasPic: () => !!game.pic, done: () => { game.paused = false; saveSettings(set); } }, first); }; $('bSet').onclick = $('bGear').onclick = () => settings(); game.out.onBanner = () => settings('fWall');
  $('bCam').onclick = () => { if (!document.querySelector('.panel:not([hidden])')) game.share.open(); }; $('bOut').onclick = () => game.goOut(); $('bExam').onclick = () => { if (!$('title').hidden) game.exam.start(); }; const dare = () => hud.dare(dareIn(location.hash)); dare(); addEventListener('hashchange', dare);
  $('bPlate').onclick = () => { if (game.view === 'title' || document.querySelector('.panel:not([hidden])') || !$('day').hidden) return; snd.click(620); game.openShop(); };
  $('bBook').onclick = () => { if (document.querySelector('.panel:not([hidden])') || !$('day').hidden) return; snd.click(620); game.openBook(); };
  $('bMoj').onclick = () => { game.paused = true; snd.click(620); hud.mojPanel(game.moj, game.mojLog, () => { game.paused = false; }); };
  let id = -1; canvas.addEventListener('pointerdown', e => { if (id !== -1) return; id = e.pointerId; try { canvas.setPointerCapture(id); } catch { /* fine */ } snd.start(); game.pointer('down', e.clientX, e.clientY); });
  canvas.addEventListener('pointermove', e => { if (id !== -1 && e.pointerId !== id) return; for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) game.pointer('move', q.clientX, q.clientY); });
  const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; game.pointer('up', e.clientX, e.clientY); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('contextmenu', e => e.preventDefault());
  document.addEventListener('visibilitychange', () => snd.suspend(document.hidden));

  let last = performance.now(), slow = 0, frames = 0, stop = false;
  const frame = (now: number) => { if (stop) return; requestAnimationFrame(frame); const raw = (now - last) / 1000; last = now; E.resize(); game.update(Math.min(raw, 0.05)); E.render(); game.painted?.(Math.min(raw, 0.5)); if (++frames > 90 && raw < 0.5) { slow = slow * 0.97 + raw * 0.03; if (slow > 0.03 && frames % 120 === 0) { E.slower(); slow = 0.016; } } };
  requestAnimationFrame(frame);
  if (location.hash.startsWith('#dev')) (window as unknown as Record<string, unknown>).DX = { game, E, hud, snd, get shop() { return game.shop; }, street, rules: { PRODUCTS, makeItem: (p: Parameters<typeof makeItem>[0], c: Parameters<typeof makeItem>[1]) => makeItem(p, c, Math.random, game.level), LIST: customers, forEdition: () => forEdition(EDITION), start: (n: number) => startStock(EDITION, n) }, halt: () => { stop = true; }, step: (dt: number, n = 1) => { for (let i = 0; i < n; i++) game.update(dt); }, draw: () => { E.resize(); E.render(); } };
}
boot().catch(e => { console.error(e); const s = document.querySelector('#bStart span'); if (s) s.textContent = 'લોડ નો થ્યું. પેજ ફરી ખોલો / Could not load, please reload'; });
