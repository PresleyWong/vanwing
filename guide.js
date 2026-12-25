// The guided first battle: one short hint at a time, beside a ring round the ship, tile or button it is about. The player does everything; a hint goes away once its lesson
// was done in any way. Nothing is ever blocked: taps go through the hint to the map, except on Skip.
// What the player has done so far is kept as `tactics-guide`: a list of lessons while the guide runs, then 'done' or 'skipped'
import * as R from './rules.js';

export const HOME = 'raiders-nest';
const LESSONS = ['move', 'wait', 'fire', 'end', 'defend', 'mine'], num = n => n.toLocaleString('en');
// What it is the time for now. on: what to ring, says: the hint. Nothing if the player needs no help here
const HINTS = {
  idle(g, { b }) {
    const own = R.alive(b, 'player'), ready = own.filter(u => !u.done); if (!ready.length) return !g.knows('end') && { id: 'end', on: g.button('#panel.ask .main') ?? g.button('#end'), says: 'All your ships have acted. Press End turn, and the Raiders move.' };
    if (g.knows('move') || own.some(u => u.done)) return; const foes = R.alive(b, 'enemy'), near = u => Math.min(...foes.map(e => R.dist(u, e))); return { id: 'pick', on: ready.map(u => [u, near(u)]).sort((x, y) => x[1] - y[1])[0][0], says: 'Tap one of your ships, on the map or in the row of pictures.' };
  },
  orders(g, { b, sel: { u, reach } }) {
    const armed = u.weapons.some(w => R.targets(b, u, w).length); if (armed && !g.knows('fire')) return { id: 'weapon', on: g.button('#panel .acts>button:not(:disabled)'), says: `A Raider is in range of ${u.name}. Pick a weapon.` };
    if (u.moved) return !armed && !g.knows('wait') && { id: 'wait', on: g.button('#panel .row button:last-child'), says: 'No Raider is in range yet, so press Wait. Each ship acts once a turn: pick another one next.' };
    if (!g.knows('move')) { const to = g.way(b, u, reach); return { id: 'move', on: to, says: `Blue tiles show where ${u.name} can go. Tap one closer to the Raiders. ${to ? 'You can still undo the move.' : 'Drag the map to see more of them.'}` }; }
    const mine = !g.knows('mine') && Object.keys(b.mines).filter(k => reach.has(k) && !u.mineproof).map(k => k.split(',').map(Number)).filter(at => g.seen(at)).sort((p, q) => reach.get(p.join()).cost - reach.get(q.join()).cost)[0]; return mine && { id: 'mine', on: mine, says: `This is a mine. It stops a ship and costs ${num(R.mineHurt(u, b.mines[mine.join()]))} hull. Fly around it, or tap it to see if you can shoot it.` };
  },
  aim: (g, { b, sel }) => !g.knows('fire') && { id: 'aim', on: R.targets(b, sel.u, sel.w).find(t => g.seen(t)) ?? g.button('#panel .acts>button'), says: 'Red tiles show the Raiders it can hit. Tap one, on the map or in the list.' },
  confirm: (g, { b, sel }) => !g.knows('fire') && { id: 'fire', on: g.button('#panel .main'), says: `This is the forecast: your chance to hit, the damage, ${R.counterWeapon(b, sel.t, sel.u) ? `and what ${sel.t.name} does back` : `and that ${sel.t.name} cannot hit back`}. Press Attack to fire.` },
  defend: g => !g.knows('defend') && { id: 'defend', on: g.button('#panel .main'), says: 'You are under attack. Counter shoots back, Evade halves the chance to be hit, Guard halves the damage. Pick one.' },
};

export class Guide {
  // look() gives the state of the game: { b, mode, sel, busy }
  constructor({ store, map, look, skipped }) {
    this.store = store; this.map = map; this.look = look; this.on = false; this.was = {}; this.wait = 0;
    this.box = document.getElementById('guide'); this.ring = document.getElementById('ring'); this.text = this.box.querySelector('p'); this.box.querySelector('button').onclick = e => { this.finish('skipped'); e.target.blur(); skipped(); };
  }
  get learnt() { const x = this.store.get('guide'); return Array.isArray(x) ? x : null; }
  // Somebody who never finished a battle and has nothing saved
  get fresh() { const { store } = this; return store.get('guide') == null && !store.get('save') && !store.get('won')?.length && !Object.values(store.get('layouts') ?? {}).some(x => 'lost' in x); }
  offered(id) { return id === HOME && (!!this.learnt || this.fresh); }
  ask() { this.store.set('guide', []); }   // from How to play
  start(on) { this.on = on; this.was = {}; this.told = null; this.hide(); if (on && !this.learnt) this.ask(); }
  finish(how) { if (!this.on && how === 'done') return; this.on = false; this.store.set('guide', how); this.hide(); }
  hide() { this.now = this.spot = null; this.box.hidden = this.ring.hidden = true; }
  knows(x) { return this.learnt?.includes(x); }
  learn(x) { if (!this.on || this.knows(x)) return; const all = [...this.learnt, x]; if (LESSONS.every(y => y === 'mine' || all.includes(y)) && (all.includes('mine') || this.look().b.turn > 3)) return this.finish('done'); this.store.set('guide', all); }

  // Called for every picture. What the player did is read from how the battle changes, so it does not matter which way it was done
  update(dt) {
    if (!this.on) return; const s = this.look(), { b, mode, sel } = s, { was } = this; if (!s.pilot && b) {
      if (sel?.u.moved && mode !== 'dash') this.learn('move'); if (was.mode === 'confirm' && mode === 'busy') this.learn('fire'); if (was.mode === 'defend' && mode === 'busy') this.learn('defend'); if (b.phase === 'enemy' && was.phase === 'player') this.learn('end');
      if (was.mode === 'orders' && mode === 'idle' && was.u?.done) this.learn('wait'); if (this.told && (mode === 'mine' || this.told.moved || this.told.done)) this.learn('mine'); if (!this.on) return; }
    this.was = { mode, u: sel?.u, phase: b?.phase }; const free = !s.pilot && !s.busy && b && !b.result && Object.hasOwn(HINTS, mode), key = free ? [mode, sel?.u.id, sel?.u.moved, sel?.w?.name, innerWidth, innerHeight].join() : null; if (!free) { if (this.now) this.hide(); return; }
    this.wait -= dt; if (this.now?.id === 'mine' && !this.seen(this.now.on)) this.hide();   // the map has moved
    if (key !== this.key || (!this.now && this.wait <= 0)) { this.key = key; const next = HINTS[mode](this, s); if (!next) { this.hide(); this.wait = .25; return; } if (next.says !== this.text.textContent || this.box.hidden) this.text.textContent = next.says; this.now = next; if (next.id === 'mine') this.told = sel.u; this.spot = null; this.box.hidden = false; this.wait = 0; if (next.on instanceof Element && next.on.closest('#panel')) next.on.scrollIntoView({ block: 'nearest' }); }
    if (!this.now) return; const at = this.place(this.now.on); this.ring.hidden = !at || !this.free(at); if (at) Object.assign(this.ring.style, { left: at.x + 'px', top: at.y + 'px', width: at.w + 'px', height: at.h + 'px', borderRadius: at.round ? '50%' : '12px' });
    if (this.wait <= 0) { this.wait = .25; this.settle(this.ring.hidden ? null : at); }
  }

  // ---------- Where things are on the screen ----------
  button(q) { return document.querySelector(q); }
  place(on) {
    if (!on) return null; if (on instanceof Element) { const r = on.getBoundingClientRect(); if (!r.width) return null; const p = document.getElementById('panel'), top = p.contains(on) ? p.getBoundingClientRect() : null; return top && (r.bottom > top.bottom + 2 || r.top < top.top - 2) ? null : { x: r.x - 5, y: r.y - 5, w: r.width + 10, h: r.height + 10 }; }
    const { map } = this, [c, r] = Array.isArray(on) ? on : [on.c, on.r], [x, y, front] = map.spot(map.at(c, r, on.id === undefined ? 0 : 2)), [x2] = map.spot(map.at(c + 1, r)), d = Math.max(34, Math.abs(x2 - x) * .95); return front ? { x: x - d / 2, y: y - d / 2, w: d, h: d, round: true } : null;
  }
  // The bars and the orders, which must not be covered
  walls() { return ['#top>div:first-child', '#tools', '#strip', '#panel', '#note.on'].map(q => document.querySelector(q)).filter(e => e && !e.hidden && getComputedStyle(e).visibility !== 'hidden').map(e => e.getBoundingClientRect()).filter(r => r.width); }
  // Is a ring round something on the map in sight, and not under a bar?
  free(at) { return !at.round || (at.x > -4 && at.y > 0 && at.x + at.w < innerWidth + 4 && at.y + at.h < innerHeight && !this.walls().some(r => over(at, box(r), -8))); }
  seen(tile) { const at = this.place(tile); return !!at && this.free(at); }
  // A good tile to fly to: the one the computer would take, or the one in sight that is nearest to a Raider
  way(b, u, reach) {
    const best = R.plan(b, u).to; if (best.cost && !R.mineFor(b, u, best.c, best.r) && this.seen([best.c, best.r])) return [best.c, best.r]; const foes = R.alive(b, 'enemy'), near = t => Math.min(...foes.map(e => R.dist(t, e))); const t = [...reach.values()].filter(t => t.cost && !R.mineFor(b, u, t.c, t.r) && this.seen([t.c, t.r])).sort((x, y) => near(x) - near(y))[0]; return t && [t.c, t.r];
  }
  // Put the hint next to what it is about, where it covers no bar, no orders and as few ships as possible. It stays put while that is still so
  settle(at) {
    const { offsetWidth: w, offsetHeight: h } = this.box, walls = this.walls().map(box), { b } = this.look(), ships = R.alive(b, 'player').concat(R.alive(b, 'enemy')).map(u => this.place(u)).filter(Boolean), edge = 8, goal = at ?? { x: innerWidth / 2, y: innerHeight / 2, w: 0, h: 0 };
    const cost = (x, y) => { const me = { x, y, w, h }; if (at && over(me, at, 6)) return 1e6; const gap = Math.hypot(Math.max(goal.x - x - w, x - goal.x - goal.w, 0), Math.max(goal.y - y - h, y - goal.y - goal.h, 0)); return gap + walls.reduce((n, r) => n + shared(me, r) * 20, 0) + ships.reduce((n, r) => n + shared(me, r) * .2, 0); };
    let best = this.spot && this.spot.w === w && this.spot.h === h ? { ...this.spot, n: cost(this.spot.x, this.spot.y) - 90 } : null; for (let y = edge; y <= innerHeight - h - edge; y += 14) for (let x = edge; x <= innerWidth - w - edge; x += 18) { const n = cost(x, y); if (!best || n < best.n) best = { x, y, w, h, n }; }
    if (best) { this.spot = best; this.box.style.transform = `translate(${best.x}px,${best.y}px)`; }
  }
}
const box = r => ({ x: r.x, y: r.y, w: r.width, h: r.height }), wide = (p, q, a, l) => Math.min(p[a] + p[l], q[a] + q[l]) - Math.max(p[a], q[a]);
const over = (p, q, gap = 0) => wide(p, q, 'x', 'w') > -gap && wide(p, q, 'y', 'h') > -gap, shared = (p, q) => Math.max(0, wide(p, q, 'x', 'w')) * Math.max(0, wide(p, q, 'y', 'h'));
