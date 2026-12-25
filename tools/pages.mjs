// Makes the folder that GitHub Pages serves: node tools/pages.mjs <https://address/of/the/site/>
// The game itself is the normal full build; only the tags for link previews and search are added.
import fs from 'node:fs';
const site = process.argv[2]?.replace(/\/*$/, '/'); if (!site?.startsWith('https://')) { console.error('Give the address of the site, e.g. https://name.github.io/deluxe-simulator/'); process.exit(1); }
if (!fs.existsSync('dist-full/game.js')) { console.error('Run "npm run build" first.'); process.exit(1); }
fs.rmSync('pages', { recursive: true, force: true }); fs.cpSync('dist-full', 'pages', { recursive: true, filter: p => !fs.statSync(p).isDirectory() || fs.readdirSync(p).length > 0 });
let h = fs.readFileSync('pages/index.html', 'utf8'); const about = /<meta property="og:description" content="([^"]*)"/.exec(h)?.[1] ?? 'Deluxe Simulator';
h = h.replace(/<meta name="claude:search"/, '<meta name="description"').replace(/<link rel="artifact-thumbnail"[^>]*>/, `<link rel="canonical" href="${site}">\n<link rel="icon" href="data:,">\n<meta property="og:type" content="website">\n<meta property="og:url" content="${site}">\n<meta property="og:image" content="${site}thumb.jpg">\n<meta name="twitter:card" content="summary_large_image">\n<meta name="twitter:image" content="${site}thumb.jpg">`);
if (!h.includes('og:image')) throw new Error('index.html has changed: no place for the preview tags'); fs.writeFileSync('pages/index.html', h); fs.writeFileSync('pages/.nojekyll', ''); console.log('pages/ is ready for', site, '|', about.slice(0, 40));
