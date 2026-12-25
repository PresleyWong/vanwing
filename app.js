// The game as an installed app: offline play, the Install button and updates. Only the built game (build.mjs) has a service worker,
// so while you work on the files in this folder the browser never shows an old copy.
const $ = id => document.getElementById(id), sw = navigator.serviceWorker, built = document.documentElement.dataset.build;
const installed = matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
const say = text => { $('offline').textContent = text; if (text) $('app').hidden = false; };

let offer = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('install').hidden = $('app').hidden = false; });
addEventListener('appinstalled', () => { offer = null; $('install').hidden = true; });
$('install').onclick = async () => { const o = offer; offer = null; $('install').hidden = true; await o?.prompt(); };

const ask = to => new Promise(ok => { const c = new MessageChannel(); c.port1.onmessage = e => ok(e.data); to.postMessage('missing', [c.port2]); });
// Fetching a file is enough: the service worker keeps it. One at a time, so play is not slowed
async function fill() {
  const hint = !installed && /iPhone|iPad/.test(navigator.userAgent) ? ' To install it, tap Share, then Add to Home Screen.' : '';
  const { list } = await ask(sw.controller);
  if (list.length && navigator.connection?.saveData) return say('Data saver is on, so ships are downloaded only when a battle needs them.' + hint);
  list.sort((a, b) => a.includes('/mid.') - b.includes('/mid.'));   // the light models first: every battle needs them
  for (const [i, path] of list.entries()) {
    say(`Downloading for offline play: ${Math.floor(i / list.length * 100)}%`);
    try { const r = await fetch(path); if (!r.ok) throw new Error(r.status); await r.arrayBuffer(); } catch { return say('The download for offline play stopped. It continues on your next visit.' + hint); }
  }
  say((await ask(sw.controller)).list.length ? '' : 'Ready to play offline.' + hint);
}
async function start() {
  const had = !!sw.controller; let wanted = false;
  sw.addEventListener('controllerchange', () => { if (wanted) location.reload(); else if (!had) fill(); });
  const reg = await sw.register('sw.js', { updateViaCache: 'none' });
  const ready = () => { if (!reg.waiting || !sw.controller) return; $('update').hidden = $('app').hidden = false; $('update').onclick = () => { wanted = true; reg.waiting?.postMessage('update'); }; };
  ready(); reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed') ready(); }); });
  if (had) fill();
}
if (sw && built) (document.readyState === 'complete' ? start() : addEventListener('load', start));
