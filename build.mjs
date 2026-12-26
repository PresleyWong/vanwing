// Makes dist/, the folder to publish:   node build.mjs   (SITE_URL=https://name.github.io/game/ adds the address for search and sharing)
// It copies only what the game loads, and gives the service worker its list of files. Needs nothing but Node.js.
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const ROOT = import.meta.dirname, OUT = path.join(ROOT, 'dist'), site = process.env.SITE_URL?.trim().replace(/\/*$/, '/');
const all = dir => fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap(f => f.isDirectory() ? all(path.join(dir, f.name)) : [path.join(dir, f.name)]).map(f => f.replaceAll('\\', '/'));
const top = fs.readdirSync(ROOT).filter(f => /\.(js|css|html|webmanifest)$/.test(f) && !/\.test\.js$|^sw\.js$/.test(f));
const files = [...top, 'ship-stats.json', 'story.json', 'voices.json', ...['levels', 'looks', 'faces', 'scenery', 'icons', 'shared'].flatMap(all)].filter(f => !f.startsWith('levels/removed/') && !/(^|\/)(high\.glb|package\.json|\..*)$/.test(f)).sort();
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 16), sums = {};

fs.rmSync(OUT, { recursive: true, force: true });
const write = (f, data) => { fs.mkdirSync(path.dirname(path.join(OUT, f)), { recursive: true }); fs.writeFileSync(path.join(OUT, f), data); };
for (const f of files) if (f !== 'index.html') { const data = fs.readFileSync(path.join(ROOT, f)); sums[f] = hash(data); write(f, data); }

let page = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const swap = (from, to) => { if (!page.includes(from)) throw new Error(`index.html no longer has: ${from}`); page = page.replace(from, () => to); };
swap('<html lang="en">', `<html lang="en" data-build="${hash(JSON.stringify(sums) + page)}">`);
swap('<!-- site address: build.mjs writes the canonical link and the share picture here -->', site ? `<link rel="canonical" href="${site}">\n<meta property="og:url" content="${site}">\n<meta property="og:image" content="${site}icons/screen-wide.webp">\n<meta name="twitter:card" content="summary_large_image">` : '');
if (site) swap('"name":"Vanwing: Fleet Commander",', `"name":"Vanwing: Fleet Commander","url":"${site}","image":"${site}icons/screen-wide.webp",`);
sums['index.html'] = hash(page); write('index.html', page);

// The ships are most of the download, so the game may start before they are all kept. Pictures for the install window are not needed offline
const kept = Object.fromEntries(Object.entries(sums).filter(([f]) => !/^icons\/screen-|LICENSE/.test(f))), core = Object.keys(kept).filter(f => !f.endsWith('.glb'));
const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8'), filled = sw.replace('FILES = {}, CORE = []', () => `FILES = ${JSON.stringify(kept)}, CORE = ${JSON.stringify(core)}`); if (filled === sw) throw new Error('sw.js no longer has the empty lists to fill in');
write('sw.js', filled); write('.nojekyll', '');
if (site) write('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}</loc></url></urlset>\n`);
const mb = list => (list.reduce((n, f) => n + fs.statSync(path.join(OUT, f)).size, 0) / 1e6).toFixed(1); console.log(`dist/: ${files.length} files, ${mb(files)} MB (${mb(core)} MB before the game can start offline)${site ? ', for ' + site : ''}`);
