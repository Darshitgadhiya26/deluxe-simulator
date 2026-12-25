import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

/** Words that must never reach the family edition: Gujarati, Hindi and English. */
const ADULT = /તમાકુ|સિગારેટ|બીડી|तंबाकू|सिगरेट|बीड़ी|tobacco|cigarette|\bbidis?\b|tamaku/i;
/** The family mava has gulkand instead of chuno, so the jokes about chuno go too. */
const CHUNO = /ચૂનો|muchChuno/;
type Any = Record<string, unknown> & { id?: string; editions?: string[]; speaker?: string; gu?: string };

/** The family edition is built from the same source, but everything about tobacco is taken out of the data, and the build stops if any word of it is left. */
function family(): Plugin {
  const src = (f: string) => JSON.parse(readFileSync(join(__dirname, 'src/data', f), 'utf8')) as unknown; const ok = new Set((src('products.json') as Any[]).filter(p => p.editions!.includes('family')).map(p => p.id!));
  return {
    name: 'family-edition', enforce: 'pre', apply: (_, { mode }) => mode === 'family',
    transform(code, id) {
      const f = /src\/data\/(\w+)\.json$/.exec(id)?.[1]; if (!f) return; let d = JSON.parse(code) as Any[] | Record<string, string>;
      if (f === 'products' || f === 'stock') d = (d as Any[]).filter(x => x.editions!.includes('family'));
      if (f === 'customers') { const only = (o: unknown) => Object.fromEntries(Object.entries((o ?? {}) as Record<string, number>).filter(([k]) => ok.has(k))); d = (d as Any[]).map(c => ({ ...c, orders: only(c.orders), extra: only(c.extra) })); }
      if (f === 'dialogue') d = (d as Any[]).filter(l => !ADULT.test(JSON.stringify(l)) && !CHUNO.test(l.gu! + l.event));
      if (f === 'hi') d = Object.fromEntries(Object.entries(d as Record<string, string>).filter(e => !ADULT.test(e.join())));
      return { code: JSON.stringify(d), map: null };
    },
    transformIndexHtml: html => html.replace(/Rub mava by swiping, wipe/, 'Wipe').replace('A shop simulator for adults.', 'A shop simulator for everyone.'),
    closeBundle() {
      const out = join(__dirname, 'dist-family'), v = join(out, 'voice'); for (const f of readdirSync(v)) if (f.includes('.adult.')) rmSync(join(v, f)); const l = JSON.parse(readFileSync(join(v, 'voices.json'), 'utf8')) as { files: string[] }; l.files = l.files.filter(f => !f.includes('.adult')); writeFileSync(join(v, 'voices.json'), JSON.stringify(l));
      const bad: string[] = []; const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (/\.(js|css|html|txt)$/.test(p) || /voices\.json$/.test(p)) { const m = ADULT.exec(readFileSync(p, 'utf8')); if (m) bad.push(`${p.slice(out.length)}: "${m[0]}"`); } } }; walk(out);
      if (bad.length) throw new Error('Family edition still holds adult words:\n' + bad.join('\n')); console.log('family edition: no adult words found');
    },
  };
}

// Edition: full (18+, default) or family. `vite build --mode family` makes the family build.
export default defineConfig(({ mode }) => {
  const edition = mode === 'family' ? 'family' : 'full';
  return {
    base: './', plugins: [family()],
    define: { __EDITION__: JSON.stringify(edition) },
    build: { outDir: `dist-${edition}`, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1400, rollupOptions: { output: { entryFileNames: 'game.js', chunkFileNames: '[name].js', assetFileNames: 'assets/[name][extname]' } } },
  };
});
