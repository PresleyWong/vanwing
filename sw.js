// Service worker: keeps the game on the device, so it starts offline. build.mjs fills in FILES; the copy in this folder is never registered.
// FILES: path -> start of its SHA-256. A file is kept under path?v=hash, so an update downloads only what changed.
// `core` (code, levels, pictures) is fetched before this version may start. app.js then fetches the ships, the largest part.
const FILES = {}, CORE = [], CACHE = 'vanwing-files', HOME = self.registration.scope;
const url = path => `${HOME}${path}?v=${FILES[path]}`, open = () => caches.open(CACHE);

async function download(path) {
  const r = await fetch(url(path), { cache: 'no-cache' }); if (!r.ok) throw new Error(`${path}: ${r.status}`);
  // Just after an update the server can still send the old file, or already the new one: play with it, but don't keep it
  const sum = await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer()), hex = [...new Uint8Array(sum)].map(x => x.toString(16).padStart(2, '0')).join('');
  if (hex.startsWith(FILES[path])) { await (await open()).put(url(path), r.clone()); return { r, kept: true }; }
  return { r, kept: false };
}
async function answer(path) {
  const cache = await open(), had = await cache.match(url(path)); if (had) return had;
  try { return (await download(path)).r; } catch (e) {
    const light = path.replace('/mid.glb', '/low.glb'), low = light !== path && await cache.match(url(light));   // offline before every ship was fetched: the light model will do
    if (low) return low; throw e;
  }
}
const missing = async () => { const cache = await open(), has = new Set((await cache.keys()).map(q => q.url)); return Object.keys(FILES).filter(p => !has.has(url(p))); };

self.addEventListener('install', e => e.waitUntil((async () => {
  const todo = (await missing()).filter(p => CORE.includes(p));
  await Promise.all(Array.from({ length: 6 }, async () => { while (todo.length) { const p = todo.shift(); if (!(await download(p)).kept) throw new Error(`${p} is not the version expected; trying again on the next visit`); } }));
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  const cache = await open(), keep = new Set(Object.keys(FILES).map(url));
  await Promise.all((await cache.keys()).filter(q => !keep.has(q.url)).map(q => cache.delete(q))); await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || !u.href.startsWith(HOME)) return;
  const path = decodeURIComponent((u.origin + u.pathname).slice(HOME.length)) || 'index.html'; if (Object.hasOwn(FILES, path)) e.respondWith(answer(path));
});
self.addEventListener('message', e => {
  if (e.data === 'update') self.skipWaiting();
  if (e.data === 'missing') e.waitUntil(missing().then(list => e.ports[0].postMessage({ list, total: Object.keys(FILES).length })));
});
