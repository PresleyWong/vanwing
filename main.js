import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { listShips, iconUrl } from './shared/code/ships.js';
import * as R from './rules.js';
import * as U from './upgrades.js'; import * as T from './team.js'; import * as L from './layouts.js'; import * as C from './campaign.js'; import * as Radio from './radio.js';
import { BattleMap } from './map.js';
import { farLook } from './deepspace.js';
import { Duel } from './duel.js'; import { Showcase } from './showcase.js';
import { tween, tick } from './anim.js';
import { play, hush, setMode, setMusic, MODES, debug } from './sound.js'; import { themeOf, heat } from './music.js'; import { Guide, HOME } from './guide.js';

const $ = id => document.getElementById(id), num = n => n.toLocaleString('en');
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (const [k, v] of Object.entries(props)) k in e ? e[k] = v : e.setAttribute(k, v); e.append(...kids.filter(k => k != null && k !== false)); return e; }
const store = { get(k) { try { return JSON.parse(localStorage.getItem('tactics-' + k)); } catch { return null; } }, set(k, v) { try { v == null ? localStorage.removeItem('tactics-' + k) : localStorage.setItem('tactics-' + k, JSON.stringify(v)); } catch { /* private window: play without saving */ } } };
const json = f => fetch(f).then(r => { if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.json(); });

// ---------- Picture ----------
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9; $('stage').append(renderer.domElement);
const map = new BattleMap(renderer), sides = {};
const duel = new Duel(renderer, {
  open(l, r, before) { $('duel').hidden = false; $('tags').hidden = $('panel').hidden = $('top').hidden = true; for (const [id, u] of [['dl', l], ['dr', r]]) { const bar = el('i'), n = el('span'), lag = el('i', { className: 'lag' }); lag.style.width = before[u.id] / u.maxHp * 100 + '%'; $(id).className = 'side ' + u.team; $(id).replaceChildren(el('b', { textContent: u.name }), el('div', { className: 'bar' }, lag, bar), n); sides[u.id] = { bar, n, u, lag }; this.hp(u, before[u.id]); } },
  hp(u, hp) { const s = sides[u.id]; level(s.bar, hp / u.maxHp); s.lag.style.width = hp / u.maxHp * 100 + '%'; s.n.textContent = `${num(hp)} / ${num(u.maxHp)}`; },
  call(from, weapon, to, stance, covered, e) { chatter(e, 'fire'); $('call').textContent = `${from.name}: ${weapon}` + (covered ? ` · ${to.name} covers ${covered}` : stance === 'evade' ? ` · ${to.name} evades` : stance === 'guard' ? ` · ${to.name} guards` : ''); },
  damage(u, e, [x, y]) { chatter(e, 'hit'); const p = el('span', { className: `pop big${e.barred ? ' held' : e.hit ? ' loss' : ''}${e.crit ? ' crit' : ''}` }, ...struck(e)); p.style.top = y + '%'; $('duel').append(p); within(p, x / 100 * innerWidth); setTimeout(() => p.remove(), 1400); this.hp(u, e.hp); },
  close() { cue = null; $('said').replaceChildren(); $('duel').hidden = true; $('duel').querySelectorAll('.pop').forEach(p => p.remove()); $('tags').hidden = false; $('top').hidden = mode === 'start'; },
}), show = new Showcase(duel);
const within = (p, x) => { const half = p.offsetWidth / 2 + 6; p.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px'; };   // a number over a ship at the edge must not be cut off
const pass = new RenderPass(map.scene, map.camera), composer = new EffectComposer(renderer), bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .32, .4, .97); composer.addPass(pass); composer.addPass(bloom); composer.addPass(new OutputPass());
bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'clamp( texture2D( tDiffuse, vUv ), 0., 8. )');   // one broken or far too bright pixel must not spread over the screen
// Earth is bright and full of fine lines: only weapons and engines glow, and edges are smoothed
let bright = false, chosen = !!store.get('graphics'), graphics = store.get('graphics') ?? store.get('graphics-auto') ?? (Math.min(innerWidth, innerHeight) < 600 ? 'balanced' : 'high');   // chosen: by the player, so the game does not change it
function setting(place, time, look, air) { bright = place !== 'space' || ['moon', 'fortress', 'alien', 'colony', 'inside'].includes(look); duel.go(place, time, look, air); bloom.threshold = bright && time !== 'night' ? 1.7 : .97; document.body.classList.toggle('earth', bright); smooth(); }
function smooth() { const n = bright || show.on ? GRAPHICS[graphics].samples : 0; for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== n) { t.samples = n; t.dispose(); } }
const fit = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); map.resize(w, h); duel.resize(w, h); show.resize(); }; addEventListener('resize', fit);
map.edges = () => { const strip = $('strip').getBoundingClientRect(), low = strip.top > innerHeight / 2; return [1 - 2 * ((low ? $('top') : $('strip')).getBoundingClientRect().bottom + (low ? 6 : 44)) / innerHeight, low ? 1 - 2 * (strip.top - 6) / innerHeight : -.98]; };   // the free part of the picture between the bars, from 1 (top) to -1. On top there is room for the names over the ships of the far row
map.floor = () => { const p = $('panel'); return map.narrow ? Math.max(0, p.hidden ? 0 : 1 - 2 * (p.getBoundingClientRect().top - 45) / innerHeight) : -.86; };
const level = (bar, k) => { bar.style.width = k * 100 + '%'; bar.className = k > .5 ? '' : k > .25 ? 'mid' : 'low'; };

// ---------- State ----------
const works = new Map();   // the name tags of the parts of a fortress
let home = null;   // the name tag of the base, in a battle that has one
let b = null, mode = 'start', sel = null, cursor = null, run = 0;   // run changes when a battle is left, so old turns stop
let auto = store.get('auto') ?? false;   // quick defence
let pilot = false, reply = null;   // auto play (off at the start of every battle), and how it answers an attack that is waiting for you
// Lost hull is always shown with a minus sign, and in red (.pop.loss)
const loss = n => (n > 0 ? '−' : '') + num(n), struck = e => e.barred ? ['Blocked'] : e.hit ? [e.crit && el('i', { textContent: 'Critical ' }), loss(e.dmg)].filter(Boolean) : ['Miss'];
const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches; let scenes = store.get('scenes') ?? !STILL, radio = store.get('radio') ?? true;   // attack scenes: true (full), 'short' or false (off). radio: the crew speaks in them
const tags = new Map(), stats = await json('ship-stats.json'), ships = await listShips(), names = Object.fromEntries(ships.map(s => [s.id, s.name])), crew = T.pool(ships, stats);   // crew: the ships the player commands
const levels = await Promise.all((await json('levels/index.json')).map(async id => ({ id, ...await json(`levels/${id}.json`) })));

const story = await json('story.json'), voices = await json('voices.json');

// Money and upgrades. Battles won before there was money are paid when the fleet is first made
const retired = [{ id: 'picket-line', reward: 1500, module: 'booster' }, { id: 'hammer-and-anvil', reward: 2500, module: 'scope' }], paid = [...levels, ...retired];   // battles taken out of the game: what they earned stays
{ const s = JSON.stringify(store.get('save')); if (s.includes('"Lancer')) store.set('save', JSON.parse(s.replaceAll('"Lancer', '"Brionac'))); }   // renamed; a saved battle keeps the names it started with
{ const s = store.get('save'); if (s && (!levels.some(l => l.id === s.id) || s.units.some(u => !stats[u.ship] || (u.team === 'player') !== crew.includes(u.ship)))) store.set('save', null); }   // a battle or a ship in it was taken out of the game, or changed sides
{ const s = store.get('save'), l = s && levels.find(x => x.id === s.id), crowd = list => list.map(x => x.ship + (x.form ?? '')).sort().join(); if (l && crowd([...s.units.filter(u => u.team === 'enemy' && !u.launched), ...s.hidden ?? []]) !== crowd([...l.enemy, ...l.ambush ?? []])) store.set('save', null);   // the enemies on its map have changed since
  else if (s && s.units.some(u => u.weapons.map(w => w.name + w.kind).join() !== R.statsOf(stats, u.ship, u.form).weapons.map(w => w.name + w.kind).join())) store.set('save', null); }   // or a ship has other weapons now
const fleet = store.get('fleet') ?? { credits: paid.reduce((n, l) => n + ((store.get('won') ?? []).includes(l.id) ? l.reward : 0), 0), levels: {} };
if (!fleet.modules) { fleet.modules = {}; fleet.fit = {}; for (const l of paid) if ((store.get('won') ?? []).includes(l.id)) U.gain(fleet, l.module); }   // the same for modules
if (!fleet.modules.ace && (store.get('won') ?? []).includes('the-quiet')) { U.gain(fleet, 'ace'); store.set('fleet', fleet); }   // the last battle gave another module before
if (U.retire(fleet, crew) | U.refit(fleet, stats)) store.set('fleet', fleet);
const guide = new Guide({ store, map, look: () => ({ b, mode, sel, pilot, busy: duel.on || show.on || !$('opening').hidden }), skipped: () => { if (mode === 'start') return void ($('advice').hidden = true); note('Hints are off', '', 1.4); } });
const cash = n => `${num(n)} credits`;

function note(text, team, hold = 1.1) { const n = $('note'); n.textContent = text; n.style.color = team === 'enemy' ? 'var(--en)' : team === 'player' ? 'var(--pl)' : '#fff'; n.classList.add('on'); clearTimeout(note.t); note.t = setTimeout(() => n.classList.remove('on'), hold * 1000); }
const pop = (u, text, kind) => popAt(u.tiles ? map.spot(map.baseAt()) : map.screen(u), text, kind);
function popAt([x, y], text, kind = '') { const p = el('span', { className: 'pop ' + kind, }, ...[text].flat()); p.style.top = y + 'px'; $('tags').append(p); within(p, x); setTimeout(() => p.remove(), 1200); }
// The money for a destroyed enemy, just below its damage number. It is paid when the battle ends
function popBounty(u) { if (u.team !== 'enemy' || !U.bounty(u, b.easy)) return; const [x, y] = map.screen(u); popAt([x, y + 28], `+${cash(U.bounty(u, b.easy))}`, 'prize'); }
const goal = () => levels.find(l => l.id === b.id).goal;
function sync() {
  for (const u of b.units) { const t = tags.get(u.id); t.box.hidden = u.hp <= 0; t.box.classList.toggle('done', u.done && u.team === 'player'); level(t.bar, u.hp / u.maxHp); map.dim(u); }
  roll(); for (const [k, t] of works) { t.box.hidden = !b.works[k].hp; level(t.bar, b.works[k].hp / b.works[k].maxHp); }
  setMusic({ heat: heat(b, R.dist) }); if (b.base) level(home.bar, b.base.hp / b.base.maxHp);
  $('earned').textContent = `Earned ${cash(U.spoils(b).total)}`; const own = b.phase === 'player'; $('phase').textContent = `${own ? 'Your' : 'Enemy'}\u00a0turn\u00a0${Math.min(b.turn, b.turns ?? b.turn)}${b.turns ? ' of\u00a0' + b.turns : ''}`; $('phase').className = b.phase; $('goal').textContent = (b.dock && map.narrow ? `Dock ${names[b.dock.ship]}` : goal()) + (b.bonus ? `. City bonus ${num(U.cityBonus(b))}` : '') + (b.hidden?.length ? '. Some may be hiding' : '') + (R.standing(b, 'generator').length ? `. Generators left: ${R.standing(b, 'generator').length}` : '') + (b.dock ? (R.docksOpen(b) ? (map.narrow ? ': open' : '. The docks are open') : map.narrow ? ` from turn ${b.dock.opens}` : `. The docks open on turn ${b.dock.opens}`) : '') + (b.flare ? (R.flareIn(b) === 1 ? (map.narrow ? '. Flare next!' : '. Solar flare after this turn!') : `. ${map.narrow ? 'Flare' : 'Solar flare'} in ${R.flareIn(b)} turns`) : '') + (b.panes ? `. Windows broken: ${R.breaches(b).length} of ${b.panes}` : '') + (b.base && !map.narrow ? `. Base hull ${num(b.base.hp)}` : ''); const ready = R.alive(b, 'player').filter(u => !u.done).length;
  $('end').disabled = !own || mode === 'busy' || !!b.result; $('end').classList.toggle('ready', own && !ready); $('auto').querySelector('span').textContent = `Quick defence ${auto ? 'on' : 'off'}`; $('auto').setAttribute('aria-pressed', auto); $('pilot').disabled = !!b.result; $('pilot').querySelector('span').textContent = `Auto play ${pilot ? 'on' : 'off'}`; $('pilot').setAttribute('aria-pressed', pilot); $('scenes').textContent = `Scenes: ${scenes === 'short' ? 'short' : scenes ? 'full' : 'off'}`; $('scenes').setAttribute('aria-label', `Attack scenes ${scenes === 'short' ? 'short' : scenes ? 'full' : 'off'}. Change them`); $('radio').textContent = `Crew lines ${radio ? 'on' : 'off'}`; $('radio').setAttribute('aria-pressed', radio); $('radio').disabled = !scenes;
}

// Your ships in a row: hull, who has acted and who is lost. A tap on one selects it, as on the map
const berths = new Map();
function line() { berths.clear(); $('strip').replaceChildren(...b.units.filter(u => u.team === 'player').map(u => { const bar = el('i'), says = el('em'), box = el('button', { type: 'button', title: u.name, onclick: () => call(u) }, el('img', { src: iconUrl(u.ship), alt: '', width: 640, height: 360 }), says, el('span', { textContent: u.name }), el('div', { className: 'bar' }, bar)); berths.set(u, { box, bar, says }); return box; })); }
function roll() {
  const free = ['idle', 'orders', 'aim', 'confirm', 'mend', 'mine'].includes(mode); for (const [u, { box, bar, says }] of berths) {
    const lost = u.hp <= 0, now = sel?.u === u; level(bar, u.hp / u.maxHp); says.textContent = lost ? 'Lost' : u.done ? 'Done' : ''; box.className = (lost ? 'lost' : u.done ? 'done' : '') + (now ? ' now' : ''); if (now) { box.setAttribute('aria-current', 'true'); $('strip').scrollLeft = Math.max(box.offsetLeft + box.offsetWidth - $('strip').clientWidth, Math.min($('strip').scrollLeft, box.offsetLeft)); } else box.removeAttribute('aria-current');
    box.setAttribute('aria-disabled', lost || !free); box.setAttribute('aria-label', `${u.name}, ${lost ? 'lost' : `${u.done ? 'done' : 'ready'}, hull ${num(u.hp)} of ${num(u.maxHp)}`}`);
  }
}
function call(u) {
  if (berths.get(u).box.getAttribute('aria-disabled') === 'true') return; if (sel && (sel.u.moved || sel.stuck) && sel.u !== u) return refuse(`Finish ${sel.u.name}’s orders first`);
  cursor = xy(u); map.point(...cursor); play('select'); if (sel?.u === u) { orders(); map.focus(...cursor); } else if (u.done) { inspect(u); map.focus(...cursor); } else select(u);
}

// ---------- Panel ----------
const gauge = (name, now, max, energy) => { const i = el('i'); level(i, now / max); if (energy) i.className = 'en'; return el('div', { className: 'gauge' }, el('span', { textContent: name }), el('div', { className: 'bar' }, i), el('b', { textContent: `${num(now)} / ${num(max)}` })); };
const CLASS = { fighter: 'Fighter', corvette: 'Corvette', frigate: 'Frigate', capital: 'Capital ship' }, MANY = { fighter: 'fighters', corvette: 'corvettes', frigate: 'frigates', capital: 'capital ships' }, KIND = { shell: 'Gun', beam: 'Beam', missile: 'Missile' };
const ROLE = { striker: 'Striker', defender: 'Defender', bombard: 'Bombard', support: 'Support' };
const ICON = { striker: 'm4 3 4 5-4 5m5-10 4 5-4 5', defender: 'M2.500 2.500h11v5c0 3.500-3 5.500-5.500 6.500-2.500-1-5.500-3-5.500-6.500z', bombard: 'M8 1v4m0 6v4M1 8h4m6 0h4M8 7.900v.2', support: 'M8 3v10M3 8h10' };
function roleIcon(role) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('class', 'icon'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICON[role]); s.append(p); return s; }
const ability = u => u.role === 'striker' ? `Can move ${R.DASH} tiles after attacking` : u.role === 'defender' ? 'Can take a hit for a ship next to it' + (u.covered ? ' (used this turn)' : '') : u.role === 'bombard' ? `+${R.STEADY}% to hit if it has not moved` : u.aura ? `Ships within ${R.AURA_RANGE} tiles get +${u.aura}% to hit` : u.launches ? `Launches up to ${u.launches.count} ${b.types[u.launches.ship].name}s every ${u.launches.every} turns (${R.hangarLeft(u)} left)` : u.lays ? `Drops ${u.lays.count} mines each turn. They switch off when it is destroyed` : 'Repairs a ship next to it';
const card = u => el('div', { className: 'unit ' + u.team }, el('img', { src: iconUrl(u.ship), alt: '', width: 640, height: 360 }), el('div', {}, el('h2', { textContent: u.name }), el('div', { className: 'role' }, roleIcon(u.role), `${CLASS[u.class]} · ${ROLE[u.role]}` + (u.done && b.phase === u.team ? ' · done' : '')), u.team === 'enemy' && el('div', { className: 'bounty', textContent: U.bounty(u, b.easy) ? `Reward ${cash(U.bounty(u, b.easy))}` : 'No reward' }), gauge('Hull', u.hp, u.maxHp), gauge('Energy', u.en, u.maxEn, true)));
const button = (label, small, onclick, o = {}) => el('button', { type: 'button', onclick, ...o }, label, small && el('small', { textContent: small }));
function panel(...kids) { const p = $('panel'); p.hidden = !kids.length; p.className = ''; p.replaceChildren(...kids.filter(Boolean)); roll(); }
// Space and air grades. The one that counts in this battle is bright; now is 'space', 'air' or nothing
const PLACE = { space: 'Space', air: 'Air' };
const grades = (u, now) => u.grades && el('span', { className: 'grades' }, ...Object.keys(PLACE).map(p => el('span', { className: now && now !== p ? 'off' : '' }, PLACE[p] + ' ', el('b', { className: 'g' + u.grades[p], textContent: u.grades[p] }))));
const facts = u => el('p', { className: 'facts' }, grades(u, R.sky(b)), `Move ${R.moveOf(b, u)} · Armor ${num(u.armor)} · Evade ${u.evade}`, el('span', { className: 'ability', textContent: `+${Math.round((R.HUNT - 1) * 100)}% damage to ${MANY[R.PREY[u.class]]}` }), el('span', { className: 'ability', textContent: ability(u) }), u.launches && el('span', { className: 'ability', textContent: `Hangar ${u.open ? 'open: +' + Math.round((R.HANGAR - 1) * 100) + '% damage' : 'closed. It opens after ' + 'a launch' + ', for +' + Math.round((R.HANGAR - 1) * 100) + '% damage'}` }), u.modules && el('span', { className: 'ability', textContent: 'Modules: ' + u.modules.map(m => U.MODULES[m].name).join(', ') }), u.field && el('span', { className: 'ability', textContent: R.powered(b) ? `Energy field: it and ships within ${u.field.range} tiles take ${Math.round((1 - u.field.cut) * 100)}% less damage${R.hasGenerators(b) ? ' until every generator is destroyed' : ''}` : 'Its energy field is down' }), u.plates && el('span', { className: 'ability', textContent: `Front armor: −${Math.round((1 - u.plates.front) * 100)}% damage. Weak rear (amber bar): +${Math.round((u.plates.rear - 1) * 100)}% damage` }));
const span = w => w.range[0] === w.range[1] ? `${w.range[0]}` : `${w.range[0]}–${w.range[1]}`;
const armed = w => [w.name, el('span', { className: 'kind ' + w.kind, textContent: KIND[w.kind] })];
// Why this weapon does well or badly against this ship, or nothing if it is even
function edge(w, t) {   // green is good for you, amber is not
  const m = R.match(w, t), kin = MANY[t.class], hides = b.terrain[R.key(t.c, t.r)] === 'nebula', tint = strong => strong === (t.team === 'enemy') ? 'strong' : 'weak';
  const says = [m.hit && `${m.hit > 0 ? '+' : '−'}${Math.abs(m.hit)}% to hit`, m.dmg !== 1 && `${m.dmg > 1 ? '+' : '−'}${Math.round(Math.abs(m.dmg - 1) * 100)}% damage`].filter(Boolean).join(', ');
  if (m.good) return el('small', { className: tint(m.good > 0), textContent: `${m.good > 0 ? '▲ Strong' : '▼ Weak'} against ${kin}: ${says}` });
  return hides && !R.cover(b, w, t, t) && el('small', { className: tint(true), textContent: w.kind === 'missile' ? '▲ Missiles ignore nebula cover' : '▲ Nebula sensor sees through the cover' });
}
// Front plates: where the shot comes from
const huntEdge = (a, t) => R.hunts(a, t) && el('small', { className: t.team === 'enemy' ? 'strong' : 'weak', textContent: `▲ ${CLASS[a.class]} against ${MANY[t.class]}: +${Math.round((R.HUNT - 1) * 100)}% damage` });   // a class that hunts this one
function plateEdge(a, t) { const k = R.plate(a, t); return k !== 1 && el('small', { className: (k > 1) === (t.team === 'enemy') ? 'strong' : 'weak', textContent: k > 1 ? `▲ From behind: +${Math.round((k - 1) * 100)}% damage` : `▼ Hits its front armor: −${Math.round((1 - k) * 100)}% damage` }); }
const bayEdge = t => t.open && el('small', { className: t.team === 'enemy' ? 'strong' : 'weak', textContent: `▲ Hangar open: +${Math.round((R.HANGAR - 1) * 100)}% damage` });
const fieldEdge = t => { const s = R.fielded(b, t); return s && el('small', { className: t.team === 'enemy' ? 'weak' : 'strong', textContent: `${t.team === 'enemy' ? '▼' : '▲'} ${s === t ? 'Its' : s.name + '’s'} energy field: −${Math.round((1 - s.field.cut) * 100)}% damage${R.hasGenerators(b) ? '. Destroy the generators' : ''}` }); };
const barrierEdge = (t, f) => t.barrier && el('small', { className: f.blocked ? 'strong' : 'weak', textContent: !R.barred(t) ? `▼ ${t.barrier.name} is off: it needs ${t.barrier.en} energy` : f.blocked ? `▲ ${t.barrier.name} blocks this for ${t.barrier.en} energy${f.most ? '. A critical hit would break through' : ''}` : `▼ Too strong for the ${t.barrier.name.toLowerCase()}, which stops up to ${num(t.barrier.block)}` });
// Buildings around the target: harder to hit, and a miss costs money
const HIDDEN = { ion: 'Hidden in an ion storm', canopy: 'Hidden under the canopy', mist: 'Hidden in freezing mist', sand: 'The sandstorm scatters beams', fuel: 'Among fuel tanks', vent: 'Hidden in volcanic ash', squall: 'The squall throws guns and missiles off', crater: 'Low behind the crater rim', wreck: 'Among the wreckage' }, SEEN = { crater: 'Close enough to see into the crater', canopy: 'Next to it: the canopy does not hide it', sand: 'The sandstorm stops only beams', squall: 'The squall does not stop beams' };
function landEdge(a, w, t) {   // the same for the other places on Earth
  const kind = b.terrain[R.key(t.c, t.r)], n = HIDDEN[kind] ? R.cover(b, w, t, a) : 0, foe = t.team === 'enemy';
  if (n) return el('small', { className: foe ? 'weak' : 'strong', textContent: `${foe ? '▼' : '▲'} ${HIDDEN[kind]}: −${n}% to hit` + (kind === 'fuel' ? `. A miss blows them up: ${num(R.blastRisk(b, t))} damage` : '') });
  return SEEN[kind] && el('small', { className: foe ? 'strong' : 'weak', textContent: `${foe ? '▲' : '▼'} ${SEEN[kind]}` });
}
const paneEdge = t => b.panes && b.terrain[R.key(t.c, t.r)] === 'window' && el('small', { className: 'weak', textContent: `▼ Over a window: a miss breaks it. ${R.breaches(b).length} of ${b.panes} broken` });
const cityEdge = t => R.amongBuildings(b, t) && el('small', { className: t.team === 'enemy' ? 'weak' : 'strong', textContent: `${t.team === 'enemy' ? '▼' : '▲'} Among buildings: −${R.BLOCK_COVER}% to hit` + (U.cityBonus(b) ? `. A miss costs ${R.HARM} city bonus` : '') });
// Role bonuses to this shot
function roleEdge(a) { const s = R.steady(b, a), h = R.helper(b, a), up = R.height(b, a), says = [up && `High ground: +${up}%`, s && `Has not moved: +${s}%`, h && `${h.name} helps: +${h.aura}%`].filter(Boolean).join(' · '); return says && el('small', { className: a.team === 'player' ? 'strong' : 'weak', textContent: '▲ ' + says }); }
const weaponLine = w => `Power ${num(w.power)} · Range ${span(w)} · Energy ${w.en}${w.drain ? ` · Takes ${w.drain} energy` : ''}`;
let byKeys = false; const focusFirst = () => { if (byKeys) $('panel').querySelector('button:not(:disabled)')?.focus(); };

// ---------- Highlights ----------
const xy = t => [t.c, t.r], tilesIn = (from, w) => { const o = []; for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (b.terrain[R.key(c, r)] !== 'rock' && R.inRange(from, w, { c, r })) o.push([c, r]); return o; };
function threat(u, reach) { const seen = new Map(); for (const t of reach.values()) for (const w of u.weapons) if (!R.blocked(u, w, u.moved || t.cost > 0) && !R.jammed(b, w, t)) for (const p of tilesIn(t, w)) if (!reach.has(R.key(...p)) && R.unitAt(b, ...p)?.team !== u.team) seen.set(R.key(...p), p); return [...seen.values()]; }

// ---------- Your turn ----------
function idle() { mode = 'idle'; sel = null; map.show(); panel(); sync(); }
const rearTiles = u => { const o = []; if (u.plates) for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (b.terrain[R.key(c, r)] !== 'rock' && R.dist(u, { c, r }) <= 3 && R.side({ c, r }, u) === 'rear') o.push([c, r]); return o; };   // from here it takes more damage
function inspect(u) { sel = null; mode = 'idle'; const reach = R.reach(b, u); map.show([0xffd23a, .4, rearTiles(u)], [0xff5a4e, .16, threat(u, reach)], [u.team === 'enemy' ? 0xff9a5a : 0x3fa7ff, .2, [...reach.values()].map(xy)]); panel(card(u), facts(u), el('div', { className: 'acts' }, ...u.weapons.map(w => el('div', {}, ...armed(w), el('small', { textContent: weaponLine(w) + (w.heavy ? ' · Only before moving' : '') }))), el('div', { className: 'row' }, button('Close', '', idle)))); focusFirst(); }
function select(u) { sel = { u, from: xy(u), reach: R.reach(b, u) }; orders(); map.focus(u.c, u.r); }
const auraTiles = u => { const o = []; for (const s of R.alive(b, u.team)) if (s.aura && s !== u) for (let c = 0; c < b.cols; c++) for (let r = 0; r < b.rows; r++) if (R.dist(s, { c, r }) <= R.AURA_RANGE) o.push([c, r]); return o; };
function orders() {
  mode = 'orders'; const u = sel.u; map.show(...(u.moved ? [] : [[0x54e0a0, .1, auraTiles(u)], [0xff5a4e, .09, threat(u, sel.reach)], [0x3fa7ff, .19, [...sel.reach.values()].map(xy)]]), [0xffffff, .22, [xy(u)]]);
  const arms = u.weapons.map(w => { const why = R.blocked(u, w) || (R.jammed(b, w, u) ? 'No beams inside an ion storm' : '') || (R.targets(b, u, w).length ? '' : 'No enemy in range'); return el('button', { type: 'button', onclick: () => aim(w), disabled: !!why }, ...armed(w), el('small', { textContent: why || weaponLine(w) })); });
  if (u.repair) { const n = R.patients(b, u).length; arms.push(button('Repair', n ? `Restores ${num(u.repair)} hull to a ship next to you` : 'No damaged ship next to you', mend, { disabled: !n })); }
  if (u.rescue && !u.rescued) arms.push(button('Emergency repair', R.canRescue(u) ? `Restores ${num(Math.min(Math.round(u.maxHp * u.rescue / 10) * 10, u.maxHp - u.hp))} hull, once per battle. Does not use the turn` : 'Hull is full', () => { patch(u); orders(); }, { disabled: !R.canRescue(u) }));
  const bombs = R.sweepable(b, u); if (bombs.size) arms.push(button('Shoot a mine', `${bombs.size} in range. Uses this ship’s turn`, sweepMenu));
  if (R.canDock(b, u)) arms.unshift(button('Dock with the colony', 'Wins the battle', () => berth(u), { className: 'main' }));
  const near = R.standing(b).filter(t => R.breakers(b, u, t.k).length); if (near.length) arms.push(button('Shoot the fortress', `${near.length} ${near.length > 1 ? 'parts' : 'part'} in range. Never misses`, () => { if (near.length === 1) return workMenu(near[0].k); mode = 'mine'; map.show([0xffb84a, .5, near.map(xy)]); panel(card(u), el('p', { className: 'facts', textContent: 'Shoot which part?' }), el('div', { className: 'acts' }, ...near.map(t => button(PART[t.kind], `Hull ${num(t.hp)}`, () => workMenu(t.k))), el('div', { className: 'row' }, button('Back', '', orders)))); focusFirst(); }));
  panel(card(u), facts(u), el('div', { className: 'acts' }, ...arms, el('div', { className: 'row' }, !sel.stuck && button(u.moved ? 'Undo move' : 'Cancel', '', back), button('Wait', '', () => finish(u))))); focusFirst();
}
function aim(w) { mode = 'aim'; sel.w = w; const t = R.targets(b, sel.u, w); map.show([0xff5a4e, .13, tilesIn(sel.u, w)], [0xff5a4e, .5, t.map(xy)]); if (t.length === 1) return confirm(t[0]); panel(card(sel.u), el('p', { className: 'facts', textContent: `${w.name}: choose a target` }), el('div', { className: 'acts' }, ...t.map(x => { const f = R.forecast(b, sel.u, w, x), m = R.match(w, x).good; return button(x.name, `${f.hit}% to hit for ${num(f.dmg)}${m > 0 ? ' · ▲ Strong' : m < 0 ? ' · ▼ Weak' : ''}`, () => confirm(x)); }), el('div', { className: 'row' }, button('Back', '', back)))); focusFirst(); }
// How the two ships' grades change this shot
function gradeEdge(a, t) { const n = R.gradeEdge(b, a, t); return n !== 0 && el('small', { className: (n > 0) === (a.team === 'player') ? 'strong' : 'weak', textContent: `${n > 0 ? '▲' : '▼'} ${PLACE[R.sky(b)]} grade ${R.gradeOf(b, a)} against ${R.gradeOf(b, t)}: ${n > 0 ? '+' : '−'}${Math.abs(n)}% to hit` }); }
// One shot in the forecast: three big numbers, then why. The hull bars show what would be left
const figure = (n, says, kind = '') => el('span', { className: 'fig ' + kind }, el('b', { className: 'num', textContent: n }), says);
function shot(who, a, w, f, target, back) { const kill = f.dmg >= target.hp, left = Math.max(0, target.hp - f.dmg); return el('section', { className: back ? 'shot back' : 'shot' }, el('h3', {}, `${who}: `, ...armed(w)), el('div', { className: 'figs' }, figure(f.hit + '%', 'to hit'), f.blocked ? figure('0', 'blocked') : figure(loss(f.dmg), kill ? 'destroys it' : 'damage', 'hurt'), figure(f.crit + '%', 'critical')), back && after(el('div', { className: 'gauge' }, el('span', { textContent: target.name })), target, left), w.drain && !f.blocked && el('small', { textContent: `Takes ${w.drain} energy` }), edge(w, target), huntEdge(a, target), plateEdge(a, target), bayEdge(target), fieldEdge(target), barrierEdge(target, f), cityEdge(target), paneEdge(target), landEdge(a, w, target), gradeEdge(a, target), roleEdge(a)); }
// A hull bar with the part a hit would take off striped
function after(g, u, left) { const i = el('i'), cut = el('i', { className: 'cut' }); level(i, left / u.maxHp); cut.style.width = (u.hp - left) / u.maxHp * 100 + '%'; g.replaceChildren(g.firstChild, el('div', { className: 'bar split' }, i, cut), el('b', { textContent: `${num(u.hp)} → ${num(left)}` })); return g; }
function confirm(t) {
  mode = 'confirm'; const { u, w } = sel; sel.t = t; map.show([0xff5a4e, .55, [xy(t)]], [0xffffff, .22, [xy(u)]]); map.face(u, t); const back_ = R.counterWeapon(b, t, u), guard = R.coverers(b, t)[0], shield = guard && R.forecast(b, u, w, guard, 'guard');
  const others = u.weapons.filter(x => x !== w && R.targets(b, u, x).includes(t)).map(x => { const f = R.forecast(b, u, x, t); return el('button', { type: 'button', onclick: () => { sel.w = x; confirm(t); } }, 'Use ', ...armed(x), el('small', { textContent: `${f.hit}% to hit for ${num(f.dmg)} · Energy ${x.en}` })); });
  const f = R.forecast(b, u, w, t), top = card(t); after(top.querySelector('.gauge'), t, Math.max(0, t.hp - f.dmg));
  panel(top, shot(u.name, u, w, f, t), guard && el('small', { className: 'shot weak', textContent: `▼ ${guard.name} may take the hit instead: ${shield.hit}% for ${num(shield.dmg)}` }), back_ ? shot('Counter', t, back_, R.forecast(b, t, back_, u, 'none'), u, true) : el('section', { className: 'shot back' }, el('h3', { textContent: `${t.name} cannot counter` }), el('small', { textContent: 'You are outside its range or it lacks energy' })), el('div', { className: 'acts' }, ...others, el('div', { className: 'row' }, button('Back', '', back), button('Attack', '', () => strike(u, w, t), { className: 'main' })))); $('panel').querySelector('.main').focus({ preventScroll: true }); map.focus(t.c, t.r);
}
function mend() { mode = 'mend'; const list = R.patients(b, sel.u); if (list.length === 1) return fix(list[0]); map.show([0x54e0a0, .5, list.map(xy)]); panel(card(sel.u), el('p', { className: 'facts', textContent: 'Repair which ship?' }), el('div', { className: 'acts' }, ...list.map(t => button(t.name, `${num(t.maxHp - t.hp)} hull missing`, () => fix(t))), el('div', { className: 'row' }, button('Back', '', back)))); focusFirst(); }
function heal(u, t) { play('repair'); pop(t, '+' + num(R.repair(b, u, t)), 'heal'); sync(); }
function patch(u) { play('repair'); pop(u, '+' + num(R.rescue(u)), 'heal'); sync(); }
function fix(t) { const u = sel.u; heal(u, t); finish(u); }
// Parts of a fortress: turrets and generators
const PART = { turret: 'Turret', generator: 'Generator' };
function workMenu(k) {
  const u = sel?.u, t = b.works[k], [c, r] = tileOf(k), arms = u ? R.breakers(b, u, k) : [], zone = []; mode = u ? 'mine' : 'idle'; if (t.kind === 'turret') for (let x = 0; x < b.cols; x++) for (let y = 0; y < b.rows; y++) if (b.terrain[R.key(x, y)] !== 'rock' && R.dist({ c, r }, { c: x, r: y }) <= R.TURRET_RANGE) zone.push([x, y]); map.show([0xff5a4e, .25, zone], [0xffb84a, .5, [[c, r]]]);
  panel(el('h2', { textContent: PART[t.kind] }), gauge('Hull', t.hp, t.maxHp), el('p', { className: 'facts', textContent: t.kind === 'turret' ? `At the end of the enemy turn it fires at your nearest ship within ${R.TURRET_RANGE} tiles: ${num(t.power)} damage. It never misses, but cannot destroy a ship.` : 'Powers the energy field. The field falls when every generator is destroyed.' }), ...(u && !arms.length ? [el('p', { className: 'facts', textContent: `Out of range of ${u.name} from here.` })] : []), el('div', { className: 'acts' }, ...arms.map(w => { const d = R.workDamage(w); return el('button', { type: 'button', onclick: () => shootWork(k, w) }, 'Shoot with ', ...armed(w), el('small', { textContent: `Never misses. ${num(d)} damage${d >= t.hp ? ', destroys it' : ''} · Energy ${w.en}` })); }), el('div', { className: 'row' }, button(u ? 'Back' : 'Close', '', u ? orders : idle)))); focusFirst(); map.focus(c, r);
}
async function shootWork(k, w) { const id = run, u = sel.u; await wreck(u, k, w); if (id === run) finish(u); }
async function wreck(u, k, w) {
  const id = run, had = R.powered(b), { hurt, c, r, gone } = R.strikeWork(b, u, w, k); mode = 'busy'; map.show(); panel(); sync(); await map.sweep(u, w, c, r); if (id !== run) return; popAt(map.spot(map.at(c, r, 7)), loss(hurt), 'loss'); if (gone) { note(`${PART[b.works[k].kind]} destroyed`, 'player'); map.scrap(k); await map.blast(c, r); if (id !== run) return; if (had && !R.powered(b)) { note('The energy field is down', 'player', 1.8); await tween(1); } } else await tween(.3);
}
// Mines: shoot one from a distance, or fly into it
const tileOf = k => k.split(',').map(Number);
function sweepMenu() { mode = 'mine'; const list = [...R.sweepable(b, sel.u).keys()]; if (list.length === 1) return mineMenu(list[0]); map.show([0xffb84a, .5, list.map(tileOf)]); panel(card(sel.u), el('p', { className: 'facts', textContent: 'Tap the mine to shoot' }), el('div', { className: 'acts' }, el('div', { className: 'row' }, button('Back', '', orders)))); focusFirst(); }
function mineMenu(k) {
  const u = sel?.u, m = b.mines[k], [c, r] = tileOf(k), w = u && R.sweepable(b, u).get(k), way = u && !u.moved && sel.reach.get(k); mode = u ? 'mine' : 'idle'; map.show([0xffb84a, .5, [[c, r]]]); const layer = b.units[m.by];
  panel(el('h2', { textContent: 'Mine' }), el('p', { className: 'facts', textContent: `${u?.mineproof ? `${u.name} stops here, but its mine shield takes the blast.` : `Your ships stop here and lose ${num(m.power)} hull.`} ${layer.name}’s mines all switch off when it is destroyed.` }), el('div', { className: 'acts' }, w && button(`Shoot it with ${w.name}`, 'Never misses. Uses this ship’s turn', () => shootMine(k)), way && button('Fly into it', `${u.mineproof ? 'No damage' : `−${num(R.mineHurt(u, m))} hull`}, then ${u.name} can still act. No undo`, () => go(c, r)), el('div', { className: 'row' }, button(u ? 'Back' : 'Close', '', u ? orders : idle)))); focusFirst(); map.focus(c, r);
}
async function shootMine(k) { const id = run, u = sel.u, [c, r] = tileOf(k), w = R.sweep(b, u, k); mode = 'busy'; map.show(); panel(); sync(); await map.sweep(u, w, c, r); if (id !== run) return; map.mines(b); await map.blast(c, r); if (id === run) finish(u); }
function finish(u) { u.done = true; rest(); }
async function berth(u) { const id = run; if (!R.dock(b, u)) return; mode = 'busy'; map.show(); panel(); sync(); note(`${u.name} has docked`, 'player', 1.6); await map.berth(u); await tween(.5); if (id === run) finale(); }
// After a ship has acted: ask to end the turn if it was the last one
function rest() {
  idle(); if (pilot) return takeOver(); if (R.alive(b, 'player').some(u => !u.done)) return; const shown = performance.now();
  panel(el('h2', { textContent: 'End turn?' }), el('p', { className: 'facts', textContent: 'All your ships have acted.' }), el('div', { className: 'acts' }, el('div', { className: 'row' }, button('Not yet', '', idle), button('End turn', '', () => { if (performance.now() - shown > 400) endTurn(); }, { className: 'main' }))));   // the wait stops a double tap on the last order from ending the turn
  $('panel').className = 'ask'; if (byKeys) $('panel').querySelector('.main').focus();
}
function back() {
  if (mode === 'confirm' && R.targets(b, sel.u, sel.w).length > 1) return aim(sel.w);
  if (mode === 'dash') return finish(sel.u);
  if (mode === 'aim' || mode === 'confirm' || mode === 'mend' || mode === 'mine') return orders();
  if (mode === 'orders' && sel.stuck) return refuse(`No undo after ${sel.stuck}`);
  if (mode === 'orders' && sel.u.moved) { const u = sel.u; [u.c, u.r] = sel.from; u.dir = R.ahead(u.team); u.moved = false; map.put(u); return select(u); }
  if (mode === 'orders' || mode === 'idle') idle();
}
async function strike(u, w, t) { const id = run; mode = 'busy'; panel(); map.show(); sync(); await exchange(u, w, t, R.stanceFor(b, t, u, w)); if (id === run && !b.result) dash(u); }
function dash(u) {   // a striker may move again after its attack
  const tiles = R.dash(b, u); if (tiles.size < 2) return rest(); u.done = false; sel = { u, reach: tiles }; mode = 'dash'; if (pilot) return takeOver(); sync(); map.show([0x3fa7ff, .24, [...tiles.values()].map(xy)], [0xffffff, .22, [xy(u)]]);
  panel(card(u), el('p', { className: 'facts', textContent: `${u.name} can still move up to ${R.DASH} tiles. Tap a blue tile, or stay.` }), el('div', { className: 'acts' }, button('Stay here', '', () => finish(u), { className: 'main' }))); focusFirst(); map.focus(u.c, u.r);
}
async function go(c, r) { const u = sel.u, way = sel.reach.get(R.key(c, r)), last = mode === 'dash', now = sel; mode = 'busy'; map.show(); panel(); sync(); const met = await travel(u, way); if (!met) return; if (met.found) now.stuck = 'finding hidden enemies'; if (met.mined) now.stuck = 'hitting a mine'; if (last) return finish(u); map.focus(c, r); orders(); sync(); if (pilot) takeOver(); }
// Fly one of your ships, with the mine or the hidden enemies it runs into. Nothing if the battle was left on the way
async function travel(u, { c, r, path }) {
  const id = run; await map.fly(u, path); if (id !== run) return null; const mined = !!R.mineFor(b, u, c, r), hurt = R.moveTo(b, u, c, r, path), found = joined();
  if (mined) { map.mines(b); sync(); pop(u, hurt ? loss(hurt) : 'No damage', hurt ? 'loss' : ''); await map.blast(c, r); if (id !== run) return null; } if (found.length) { sync(); await ambush(found, 'You found'); if (id !== run) return null; } return { mined, found: found.length > 0 };
}

// ---------- Auto play ----------
// The computer plays your ships and answers attacks, turn after turn, until you press the button again or the battle ends
function setPilot(on) {
  pilot = on; sync(); note(`Auto play ${on ? 'on' : 'off'}`); if (!on) return;
  if (mode === 'defend') reply(); else if (['idle', 'orders', 'aim', 'confirm', 'mend', 'mine', 'dash'].includes(mode)) takeOver();   // in the middle of a move or the enemy's turn it starts as soon as that is over
}
async function takeOver() {
  const id = run, gone = () => id !== run || b.result, dashing = mode === 'dash' && sel.u, first = sel?.u; mode = 'busy'; sel = null; map.show(); panel(); sync(); await tween(.35); if (gone()) return;
  if (dashing) { await slip(dashing); if (gone()) return; dashing.done = true; }
  for (const u of R.alive(b, 'player').sort((x, y) => (y === first) - (x === first))) {   // a ship you had begun to move goes first
    if (!pilot) break; if (u.hp <= 0 || u.done) continue; await steer(u); if (gone()) return; u.done = true; sync(); await tween(.2); if (gone()) return;
  }
  if (!pilot) return rest(); await tween(.3); if (gone()) return; if (pilot) enemyTurn(); else rest();
}
// One ship's whole turn
async function steer(u) {
  const id = run, gone = () => id !== run || b.result; if (R.needsRescue(u)) { await map.focus(u.c, u.r); if (gone()) return; patch(u); await tween(.6); if (gone()) return; } const p = R.plan(b, u); if (!p.target && !p.repair && !p.work && !p.dock && p.to.cost === 0) return;
  await map.focus(u.c, u.r); if (gone()) return; if (p.to.cost && !await travel(u, p.to)) return;
  if (p.dock) return berth(u); if (p.work) return wreck(u, p.work, p.weapon); if (p.repair) return heal(u, p.repair); if (!p.target) return;
  await map.focus(p.target.c, p.target.r); await map.face(u, p.target); if (gone()) return; await exchange(u, p.weapon, p.target, R.stanceFor(b, p.target, u, p.weapon)); if (gone()) return; await slip(u);
}
async function slip(u) { const to = R.retreat(b, u); if (to?.cost) { await tween(.15); await travel(u, to); } }   // a striker's move after its attack

// The crew in an attack scene: a small strip with a face and one line. It goes by itself, and never makes a scene longer
let cue = null; const faces = new Map();   // cue: what will be said in this scene; faces: ready before the battle starts
function meet() { for (const who of Radio.speakers(voices, [...b.units, ...b.hidden ?? []])) if (!faces.has(who)) { const i = el('img', { src: `faces/${who}.webp`, alt: '' }); faces.set(who, i); i.decode().catch(() => faces.delete(who)); } }
function chatter(e, at) { const l = cue; if (l?.e !== e || l.at !== at) return; cue = null; const box = el('div', { className: l.enemy ? 'foe' : '' }, faces.get(l.who), el('div', {}, el('b', { textContent: l.name }), el('p', { textContent: l.text }))); $('said').replaceChildren(box); }
async function exchange(a, w, t, stance) {
  const id = run, before = Object.fromEntries(b.units.map(u => [u.id, u.hp])), log = R.attack(b, a, w, t, stance), unit = i => b.units[i], shield = log[0].cover && unit(log[0].to);
  if (shield) { note(`${shield.name} covers ${t.name}`, shield.team); await tween(.7); if (id !== run) return; }
  cue = scenes && radio ? Radio.pick(voices, log, b.units, { brief: scenes === 'short' }) : null;
  if (scenes) await duel.play(a, shield || t, log, before, scenes === 'short').catch(e => console.warn('Attack scene skipped:', e)); else for (const e of log) { await map.fire(e, unit(e.from), unit(e.to)); if (id !== run) return; pop(unit(e.to), struck(e), e.barred ? 'held' : e.hit ? 'loss' : ''); await tween(.3); }
  if (id === run) for (const e of log) if (e.drain && unit(e.to).hp > 0) pop(unit(e.to), `−${e.drain} energy`, 'harm');
  if (id === run) for (const e of log) if (e.barred && unit(e.to).hp > 0) pop(unit(e.to), `Barrier: −${e.barred} energy`, 'harm low');
  if (id !== run) return; sync(); map.mines(b); for (const e of log) if (e.harm) { map.fires(b); pop(unit(e.to), 'Buildings hit' + (b.bonus ? ` −${R.HARM}` : ''), 'harm'); await map.burn(unit(e.to)); if (id !== run) return; }
  for (const e of log) if (e.pane) { const n = R.breaches(b).length; note(n < b.panes ? `Window broken: ${n} of ${b.panes}` : 'The air is gone', 'enemy'); await map.smash(...tileOf(e.pane)); if (id !== run) return; }
  for (const e of log) if (e.blast !== undefined) { const u = unit(e.to); map.fires(b); pop(u, `Fuel explodes: ${loss(e.blast)}`, 'harm loss'); await map.blast(u.c, u.r); if (id !== run) return; }
  for (const e of log) { const u = unit(e.from); if (u.plates && u.hp > 0) map.heading(u); }
  for (const e of log) if (e.dead) { note(`${unit(e.to).name} destroyed`, unit(e.to).team === 'player' ? 'enemy' : 'player'); popBounty(unit(e.to)); await map.destroy(unit(e.to), scenes ? .35 : 1); if (id !== run) return; }
  if (b.result) finale();
}

// ---------- Enemy turn ----------
// With quick defence on, the computer answers for you unless the ship could be destroyed
function respond(a, w, t) { if (pilot) return R.stanceFor(b, t, a, w); const f = R.forecast(b, a, w, t); return auto && f.most < t.hp ? R.stanceFor(b, t, a, w) : defend(a, w, t); }
function setAuto(on) { auto = on; store.set('auto', on); sync(); }
function defend(a, w, t) {   // you choose how to take each attack
  return new Promise(done => {
    mode = 'defend'; play('alert'); const c = R.counterWeapon(b, t, a), f = s => R.forecast(b, a, w, t, s), kill = (x, u = t) => x.dmg >= u.hp ? `, would destroy ${u.name}` : '', guard = R.coverers(b, t)[0], g = guard && R.forecast(b, a, w, guard, 'guard'), line = x => `${x.hit}% to be hit${x.blocked ? `, blocked by the barrier${x.most ? ' unless critical' : ''}` : ` for ${num(x.dmg)}`}${kill(x)}`, pick = s => () => { mode = 'busy'; panel(); done(s); }; reply = () => pick(R.stanceFor(b, t, a, w))();
    map.show([0xff5a4e, .5, [xy(t)]], [0xff9a5a, .35, [xy(a)]]); const n = f('none');
    panel(card(t), el('p', { className: 'facts', textContent: `${a.name} attacks ${t.name} with ${w.name} (${KIND[w.kind].toLowerCase()}). How do you respond?` }), el('div', { className: 'cast' }, ...[edge(w, t), huntEdge(a, t), fieldEdge(t), barrierEdge(t, n), cityEdge(t), paneEdge(t), landEdge(a, w, t), gradeEdge(a, t), roleEdge(a)].filter(Boolean).map(x => { x.classList.add('wide'); return x; })), el('div', { className: 'acts' },
      button(c ? `Counter with ${c.name}` : 'Hold position', line(n) + (c ? `. You hit back at ${R.forecast(b, t, c, a, 'none').hit}% for ${num(R.forecast(b, t, c, a, 'none').dmg)}` : '. You cannot reach to counter'), pick('counter'), { className: 'main' }), button('Evade', line(f('evade')), pick('evade')), button('Guard', line(f('guard')), pick('guard')), guard && button(`${guard.name} covers`, `${g.hit}% to be hit${g.blocked ? `, blocked by its barrier${g.most ? ' unless critical' : ''}` : ` for ${num(g.dmg)}`}${kill(g, guard)}. Once a turn`, pick('cover')), !auto && button('Quick defence', 'Counter for me from now on. Still ask if a ship could be destroyed', () => { setAuto(true); note('Quick defence on'); pick(R.stanceFor(b, t, a, w))(); }))); $('panel').querySelector('.main').focus({ preventScroll: true }); map.focus(t.c, t.r);
  });
}
async function enemyTurn() {
  const id = run, gone = () => id !== run || b.result; mode = 'busy'; map.show(); panel(); const news = R.endPhase(b), out = joined(); if (!fell(news).length) fed(news); sync(); note('Enemy turn', 'enemy'); play('turn', 'enemy'); setMusic({ mood: 'enemy' }); await tween(.9); if (gone()) return; if (fell(news).length) { await map.pull(fell(news)); if (gone()) return; fed(news); } if (out.length) { await ambush(out, 'Ambush!'); if (gone()) return; }
  for (const u of R.alive(b, 'enemy')) {
    if (gone()) return; if (u.hp <= 0) continue; const p = R.plan(b, u); if (!p.target && !p.repair && !p.base && !u.lays && !u.launches && p.to.cost === 0) continue;
    await map.focus(u.c, u.r); await map.fly(u, p.to.path); if (gone()) return; R.moveTo(b, u, p.to.c, p.to.r, p.to.path);
    if (p.target) { await map.focus(p.target.c, p.target.r); await map.face(u, p.target); if (gone()) return; const s = await respond(u, p.weapon, p.target); if (gone()) return; map.show(); await exchange(u, p.weapon, p.target, s); if (gone()) return; const to = R.retreat(b, u); if (to && to.cost) { await tween(.15); await map.fly(u, to.path); if (gone()) return; R.moveTo(b, u, to.c, to.r, to.path); } } else if (p.base) { await assault(u, p.weapon); if (gone()) return; } else if (p.repair) { play('repair'); pop(p.repair, '+' + num(R.repair(b, u, p.repair)), 'heal'); sync(); }
    if (gone()) return; const laid = R.lay(b, u); if (laid.length) { map.mines(b); await map.focus(u.c, u.r); await map.drop(u, laid); if (gone()) return; }
    if (u.launches) {
      const was = u.open, out = R.launch(b, u); if (out.length) { await map.focus(u.c, u.r); note(`${u.name} launches ${out.length} ${out.length > 1 ? b.types[u.launches.ship].name + 's' : b.types[u.launches.ship].name}`, 'enemy', 1.5); out.forEach(tag); await map.launch(u, out); if (gone()) return; sync(); await tween(.5); }
      else if (u.open && !was) { note(`${u.name}’s hangar is empty and open`, 'player', 1.5); await tween(.6); }
    }
    await tween(.2);
  }
  if (gone()) return; const next = R.endPhase(b), guns = next.filter(x => x.turret); if (b.result) { sync(); return finale(); } store.set('save', b); if (fell(next).length) { sync(); await map.pull(fell(next)); if (gone()) return; } for (const x of guns) { const u = b.units[x.id]; await map.focus(u.c, u.r); await map.battery(x.turret, u); if (gone()) return; pop(u, `Turret: ${loss(-x.hp)}`, 'harm loss'); await tween(.25); if (gone()) return; } const sun = next.filter(x => x.flare); if (sun.length || (b.flare && b.turn % b.flare === 0)) { note('Solar flare', 'enemy', 1.4); await map.flare(); if (gone()) return; sync(); for (const x of sun) pop(b.units[x.id], `Flare: ${loss(-x.hp)}`, 'harm loss'); await tween(.7); if (gone()) return; } fed(next.filter(x => !x.turret && !x.flare)); if (guns.length) sync(); await map.rest(); if (gone()) return; note(b.turn === b.turns ? 'Your last turn' : 'Your turn', 'player'); play('turn', 'player'); setMusic({ mood: 'player' }); idle(); if (pilot) takeOver();
}
// An enemy fires on the base you protect
async function assault(u, w) {
  const id = run, { hurt, c, r } = R.strikeBase(b, u, w); await map.focus(c, r); note(`${u.name} fires on the base`, 'enemy'); await map.strike(u, w, c, r); if (id !== run) return; pop(b.base, loss(hurt), 'loss'); sync(); if (u.plates) map.heading(u); await tween(.35); if (id !== run) return;
  if (b.result) { note('The base is destroyed', 'enemy'); await map.ruin(); if (id === run) finale(); }
}
// Tap the base: its hull, and the enemies that can fire on it from where they are
function baseMenu() {
  sel = null; mode = 'idle'; const near = R.alive(b, 'enemy').filter(u => u.weapons.some(w => R.inRange({ c: 0, r: 0 }, w, { c: R.baseDist(b, u), r: 0 }))); map.show([0xff5a4e, .4, near.map(xy)], [0x3fa7ff, .2, b.base.tiles]);
  panel(el('h2', { textContent: 'Lunar base' }), gauge('Hull', b.base.hp, b.base.maxHp), el('p', { className: 'facts', textContent: `Raiders in range can fire on it instead of on a ship. They never miss, and the base cannot shoot back or be repaired. ${near.length ? `In range now: ${near.map(u => u.name).join(', ')}.` : 'No Raider is in range now.'}` }), el('div', { className: 'acts' }, el('div', { className: 'row' }, button('Close', '', idle)))); focusFirst();
}
// Hidden enemies that have just come out: give them their name tags, then show them
const joined = () => { const out = b.units.filter(u => !tags.has(u.id)); out.forEach(tag); return out; };
async function ambush(out, says) { await map.focus(out[0].c, out[0].r); const n = out.length, name = b.types[out[0].ship].name; note(`${says} ${n} ${name}${n > 1 ? 's' : ''}`, 'enemy', 1.5); await map.appear(out); sync(); await tween(.5); }
const fell = list => list.filter(x => x.from).map(x => b.units[x.id]);   // ships that gravity has pulled
const fed = list => { if (list.some(x => x.hp > 0)) play('repair'); list.filter(x => x.hp).forEach(x => x.hp > 0 ? pop(b.units[x.id], '+' + num(x.hp), 'heal') : pop(b.units[x.id], `${x.torn ? 'Breach' : 'Burned'}: ${loss(-x.hp)}`, 'harm loss')); };
function endTurn() { if (mode !== 'idle' && mode !== 'orders' && mode !== 'dash') return; if (mode === 'dash' || (mode === 'orders' && sel.u.moved)) sel.u.done = true; enemyTurn(); }

// ---------- Start and finish ----------
async function finale() {
  const id = run, told = store.get('campaign') === b.id; way = told ? 'campaign' : 'front'; mode = 'end'; pilot = false; guide.finish('done'); store.set('save', null); const won = b.result === 'won'; setMusic({ theme: null }); play(won ? 'victory' : 'defeat'); const at = levels.findIndex(l => l.id === b.id), next = levels[at + 1], pay = U.earnings(b, levels[at], (store.get('won') ?? []).includes(b.id)), prize = won && !(store.get('won') ?? []).includes(b.id) && levels[at].module; fleet.credits += pay.total; if (prize) U.gain(fleet, prize); store.set('fleet', fleet); if (won) store.set('won', [...new Set([...store.get('won') ?? [], b.id])]); store.set('layouts', { ...store.get('layouts'), [b.id]: { name: b.layout ?? '0', lost: !won } });
  map.show(); sync(); $('note').classList.remove('on'); const again = () => prepare(b.id), own = b.units.filter(u => u.team === 'player').sort((x, y) => x.name.localeCompare(y.name)), row = (says, n, icon) => el('li', {}, icon && el('img', { src: iconUrl(icon), alt: '', width: 640, height: 360 }), el('span', { textContent: says }), el('b', { textContent: num(n) }));
  const why = won ? `Finished in ${b.turn} ${b.turn === 1 ? 'turn' : 'turns'} with ${R.alive(b, 'player').length} of ${own.length} ships left.` : b.turns && b.turn > b.turns ? 'You ran out of turns.' : b.base?.hp === 0 ? 'The base was destroyed.' : b.panes && R.breaches(b).length >= b.panes ? 'Too many windows broke, and the colony lost its air.' : levels[at].limits + '.';
  if (!STILL) { curtain('ending'); await map.ending(won); if (id !== run) return; curtain(); }
  if (won && told) { await talk(story.battles[b.id].after); if (id !== run) return; }
  const through = won && !store.get('ending') && !C.next(story, store.get('won') ?? []);   // the last battle that was missing
  panel(el('header', {}, el('p', { className: 'where', textContent: levels[at].name + (b.easy ? ' · Easy' : ' · Normal') }), el('h2', { textContent: won ? 'Victory' : 'Defeat' }), el('p', { textContent: why })),
    el('section', {}, el('h3', { textContent: 'Your fleet' }), el('ul', { className: 'fleet' }, ...own.map(u => { const bar = el('i'); level(bar, Math.max(0, u.hp) / u.maxHp); return el('li', { className: u.hp > 0 ? '' : 'lost' }, el('img', { src: iconUrl(u.ship), alt: '', width: 640, height: 360 }), el('b', { textContent: u.name }), u.hp > 0 ? el('div', { className: 'bar' }, bar) : el('small', { textContent: 'Lost' })); }))),
    el('section', {}, el('h3', { textContent: 'Earned' }), el('p', { className: 'sum', textContent: `+${cash(pay.total)}` }), el('ul', { className: 'pays' }, won && row('Win', pay.win), won && !!b.bonus && row('City bonus', pay.city), ...U.spoils(b).list.toSorted((x, y) => names[x.ship].localeCompare(names[y.ship])).map(k => row(`${names[k.ship]} × ${k.count}`, k.pay, k.ship))), !b.easy && pay.win + pay.kills > 0 && el('small', { textContent: `Includes ${MORE}% extra for playing on Normal` }), el('small', { textContent: `You have ${cash(fleet.credits)}` })),
    prize && el('section', { className: 'gift' }, el('small', { textContent: 'New module' }), el('b', { textContent: U.MODULES[prize].name }), el('span', { textContent: `${U.MODULES[prize].says}. Fit it under Upgrade ships.` })),
    el('div', { className: 'acts' }, el('div', { className: 'row' }, button('Choose a battle', '', title), button('Upgrade ships', '', () => { const ship = own[0].ship; reset(); hangar(ship); }), won && button('Play again', '', again)), through ? button('See the ending', '', ending, { className: 'main' }) : won && told ? button('Continue the campaign', '', () => campaign(), { className: 'main' }) : won && next ? button('Next battle: ' + next.name, '', () => prepare(next.id), { className: 'main' }) : !won && button('Try again', '', again, { className: 'main' }))); $('panel').className = 'end ' + b.result; $('panel').querySelector('.main')?.focus({ preventScroll: true });
}
function tag(u) { const bar = el('i'), box = el('div', { className: 'tag ' + u.team }, roleIcon(u.role), el('span', { textContent: u.name }), el('div', { className: 'bar' }, bar)); box.style.visibility = 'hidden'; tags.set(u.id, { box, bar }); $('tags').append(box); }
// A random time of day for a battle over a planet, not the one this map had last
function hour(l) { const past = store.get('times') ?? {}, t = R.pickTime(l, past[l.id]); if (t) store.set('times', { ...past, [l.id]: t }); return t; }
// Random weather for it too. ?weather=rain in the address picks one, to look at it
function sky(l) { const asked = new URLSearchParams(location.search).get('weather'), past = store.get('weathers') ?? {}, w = R.WEATHERS[l.place]?.includes(asked) ? asked : R.pickWeather(l, past[l.id]); if (w) store.set('weathers', { ...past, [l.id]: w }); return w; }
// A random layout of the map. ?layout=2m in the address picks one, to look at it
function layout(l) { const asked = new URLSearchParams(location.search).get('layout'), past = store.get('layouts') ?? {}, name = L.names(l).includes(asked) ? asked : L.pick(l, past[l.id]); store.set('layouts', { ...past, [l.id]: { name } }); return L.arrange(l, name); }
async function begin(id, saved) {
  saved?.units.forEach(u => { const { hp, en, ...now } = u.team === 'player' ? R.own(stats[u.ship], saved.fleet?.[u.ship], saved.easy) : R.foe(R.statsOf(stats, u.ship, u.form), saved.easy); if (!now.repair) delete u.repair; if (u.maxHp !== hp) { u.hp = u.hp > 0 ? Math.max(10, Math.round(u.hp / u.maxHp * hp / 10) * 10) : 0; u.maxHp = hp; } Object.assign(u, now); u.dir ??= R.ahead(u.team); }); if (saved) { saved.mines ??= {}; saved.types ??= {}; for (const s in saved.types) Object.assign(saved.types[s], R.foe(stats[s], saved.easy)); }   // a saved battle picks up changes to ship-stats.json
  const l = levels.find(x => x.id === id), mine = ++run, learn = guide.offered(id); leave(); mode = 'busy'; pilot = false; panel(); b = saved ?? R.createBattle(id, { ...T.deploy(layout(l), teamFor(l)), easy, time: hour(l), weather: sky(l) }, stats, names, undefined, U.loadout(fleet));
  guide.start(learn); $('start').hidden = $('campaign').hidden = $('hangar').hidden = $('team').hidden = true; $('top').hidden = false; if (!saved) store.set('campaign', way === 'campaign' ? id : null); cursor = null; map.point(); $('tags').replaceChildren(); tags.clear();
  b.units.forEach(tag); line(); works.clear(); for (const k in b.works ?? {}) { const bar = el('i'), box = el('div', { className: 'tag enemy' }, el('span', { textContent: PART[b.works[k].kind] }), el('div', { className: 'bar' }, bar)); box.style.visibility = 'hidden'; works.set(k, { box, bar }); $('tags').append(box); } home = null; if (b.base) { const bar = el('i'), box = el('div', { className: 'tag player' }, el('b', { textContent: 'Base' }), el('div', { className: 'bar' }, bar)); box.style.visibility = 'hidden'; home = { box, bar }; $('tags').append(box); }
  sync(); setMusic({ theme: null, place: b.look ?? b.place }); const when = [b.time, b.weather].filter(x => x && x !== 'clear').join(', '); curtain('loading', l.name, when, l.goal); await pause(60); if (mine !== run) return;
  try { setting(b.place, b.time, farLook(b), b.weather); await map.load(b); if (mine !== run) return; meet(); if (scenes) await Promise.race([ready(), pause(8000)]); } catch (e) { console.error(e); if (mine === run) { title(); note('The ships could not be loaded. Check the server and try again.', 'enemy', 5); } return; }
  if (mine !== run) return; store.set('save', b); setMusic({ theme: themeOf(b), mood: 'player' });
  if (saved || STILL) note(l.name + (when && ', ' + when), 'player', 1.6); else { const seen = store.get('opened') ?? []; store.set('opened', [...new Set([...seen, id])]); curtain('film'); await map.opening(!seen.includes(id)); if (mine !== run) return; }
  curtain(); play('turn', 'player'); idle(); if (pilot) takeOver();
}
// The ships in 3D behind a page that is not a battle
function exhibit(kind, berth, ids = []) { if (!show.on || show.kind !== kind) setting('space', undefined, kind === 'front' ? null : 'cloud'); show.open(kind, berth, ids, ids[0] && iconUrl(ids[0])); smooth(); }
function ready() { const id = run; return duel.prepare([...b.units, ...b.hidden ?? []].map(u => u.ship).concat(Object.keys(b.types)), () => id === run, b.units.filter(u => u.barrier).map(u => u.ship)).catch(e => console.warn('Attack scenes were not prepared:', e)); }
const pause = ms => new Promise(r => setTimeout(r, ms));
function leave() { duel.stop(); map.hurry = true; show.close(); curtain(); }   // stop every film and scene that is running
// What covers the battle before its first turn: the name of the battle while it loads, and black bars while the camera flies. A tap ends the flight
function curtain(state, name, when, aim) {
  const c = $('opening'); c.hidden = !state; c.className = state ?? ''; document.body.classList.toggle('opening', !!state); $('skip').textContent = state === 'loading' ? 'Loading…' : 'Tap to skip'; if (state === 'ending') name = ''; if (name == null) return;
  for (const [x, text] of [['h2', name], ['.when', when], ['.aim', aim]]) c.querySelector(x).textContent = text ?? '';
}
$('opening').onclick = () => { map.hurry = true; }; $('abort').onclick = () => title();
function reset() { run++; leave(); hush(); setMusic({ theme: 'front', mood: 'player', heat: 0, place: 'space' }); mode = 'start'; guide.start(false); panel(); map.show(); $('note').classList.remove('on'); $('top').hidden = true; $('tags').replaceChildren(); tags.clear(); $('start').hidden = $('campaign').hidden = $('hangar').hidden = $('team').hidden = true; hushed?.(); document.body.classList.remove('finish'); }   // leave the battle
function title() {
  reset(); way = 'front'; $('start').hidden = false; $('money').textContent = cash(fleet.credits); $('start').scrollTop = 0; const won = store.get('won') ?? [], save = store.get('save'), l = save && levels.find(x => x.id === save.id);
  $('resume').replaceChildren(...(l ? [button(`Continue ${l.name}`, `Turn ${save.turn} · ${save.easy ? 'Easy' : 'Normal'}`, () => begin(l.id, store.get('save')), { className: 'main' })] : [])); $('tale').className = l ? '' : 'main'; $('tale').querySelector('small').textContent = C.progress(story, won); exhibit('front', $('patrol'));
  $('levels').replaceChildren(...levels.map((l, i) => el('button', { type: 'button', className: 'level', onclick: () => prepare(l.id) }, el('img', { className: 'look', loading: 'lazy', src: `looks/${l.id}.webp`, alt: '', width: 640, height: 360 }), el('div', { className: 'words' }, el('h3', { textContent: l.name }), el('p', { textContent: l.brief }), el('p', { textContent: `${l.goal}. ${l.limits}. Bring up to ${T.limit(l)} ships.` }), el('p', { className: 'prize', textContent: `Reward on ${easy ? 'Easy' : 'Normal'}: ${cash(U.reward(l, won.includes(l.id), easy))}${won.includes(l.id) ? '' : ` and a module: ${U.MODULES[l.module].name}`}${l.bonus ? `. City bonus: up to ${cash(l.bonus / (won.includes(l.id) ? 2 : 1))}` : ''}` }), won.includes(l.id) && el('span', { className: 'won', textContent: 'Won' })))));
}

// ---------- Campaign ----------
// The same battles as a route with a story. way: the page to go back to, 'front' or 'campaign'. A battle started from the campaign is kept as `tactics-campaign`, so a saved one still tells its story
let way = 'front', stop = null, said = 0, hushed = null;   // stop: the battle that is picked on the route; said: which line of it is shown; hushed: ends what is being said
const face = who => el('img', { className: 'face', src: `faces/${who}.webp`, alt: '', width: 768, height: 960 });
const words = ({ who, text }, when) => el('div', { className: 'words' }, el('p', { className: 'who' + (story.cast[who].enemy ? ' foe' : '') }, el('b', { textContent: story.cast[who].name }), ' ', el('span', { textContent: story.cast[who].job + (when ? ` · ${when}` : '') })), el('p', { className: 'line', textContent: text }));
const goBack = () => way === 'campaign' ? campaign(stop) : title();
function campaign(id) {
  title(); way = 'campaign'; $('start').hidden = true; $('campaign').hidden = false; const won = store.get('won') ?? []; $('purse').textContent = cash(fleet.credits); $('far').textContent = C.progress(story, won);
  $('again').hidden = !!C.next(story, won); $('again').textContent = store.get('ending') ? 'See the ending again' : 'See the ending'; $('campaign').scrollTop = 0; pickStop(id ?? C.next(story, won) ?? levels.at(-1).id); drawRoute(); const at = $('route').querySelector('[aria-pressed=true]'); const over = getComputedStyle($('talk')).position === 'sticky'; $('campaign').style.scrollPaddingBottom = over ? $('talk').offsetHeight + 'px' : ''; at.scrollIntoView({ block: over ? 'center' : 'nearest' }); at.focus({ preventScroll: true });
}
function drawRoute() {
  const won = store.get('won') ?? [], next = C.next(story, won), { wide, stops, heads, lead, height } = C.place(story, $('route').clientWidth), NS = 'http://www.w3.org/2000/svg', lines = document.createElementNS(NS, 'svg');
  lead.forEach((d, i) => { const p = document.createElementNS(NS, 'path'), to = stops[i + 1].id; p.setAttribute('d', d); p.setAttribute('class', won.includes(stops[i].id) && won.includes(to) ? 'won' : to === next ? 'next' : ''); lines.append(p); }); lines.setAttribute('aria-hidden', 'true');
  const all = []; stops.forEach(({ id, x, y, side }, i) => {
    const h = heads.find(h => story.chapters[h.chapter].battles[0] === id), l = levels.find(l => l.id === id), done = won.includes(id);
    if (h) all.push(el('h2', { style: `left:${h.x}px;top:${h.y}px` }, el('small', { textContent: `Chapter ${h.chapter + 1}` }), ' ', story.chapters[h.chapter].name));
    all.push(el('button', { type: 'button', className: `stop ${side}${done ? ' won' : id === next ? ' next' : ''}`, style: `left:${x}px;top:${y}px`, 'aria-pressed': id === stop, onclick: () => { pickStop(id); play('select'); for (const x of $('route').querySelectorAll('.stop')) x.setAttribute('aria-pressed', x.dataset.id === id); } }, el('img', { src: `looks/${id}.webp`, alt: '', width: 640, height: 360 }), el('span', {}, l.name, done ? el('small', { textContent: 'Won' }) : id === next && el('small', { textContent: 'Next' })))); all.at(-1).dataset.id = id;
  });
  $('route').className = wide ? 'wide' : ''; $('route').style.height = height + 'px'; $('route').replaceChildren(lines, ...all);
}
function pickStop(id) { stop = id; said = 0; $('campaign').style.setProperty('--look', `url("looks/${id}.webp")`); speak(); }
// The box below the route: who says what about this battle, and the way into it
function speak() {
  const l = levels.find(x => x.id === stop), won = store.get('won') ?? [], save = store.get('save'), on = save?.id === stop, all = C.lines(story, stop, won), now = all[said];
  const turn = by => { said = (said + by + all.length) % all.length; speak(); const x = $('talk').querySelector(by > 0 ? '.on' : '.back'); x?.focus({ preventScroll: true }); };
  $('talk').replaceChildren(face(now.who), el('div', { className: 'told' }, words(now, `${now.when} the battle`), all.length > 1 && el('div', { className: 'turns' }, el('button', { type: 'button', className: 'back', 'aria-label': 'Line before', textContent: '‹', onclick: () => turn(-1) }), el('span', { textContent: `${said + 1} of ${all.length}` }), el('button', { type: 'button', className: 'on', 'aria-label': 'Next line', textContent: '›', onclick: () => turn(1) }))),
    el('div', { className: 'into' }, el('h2', { textContent: l.name }), el('p', { textContent: `${l.goal}.` }), el('p', { className: 'prize', textContent: `Reward: ${cash(U.reward(l, won.includes(l.id), easy))}` }), on ? button('Continue the battle', `Turn ${save.turn}`, () => begin(stop, store.get('save')), { className: 'main' }) : button(won.includes(stop) ? 'Play again' : 'Choose your ships', '', () => prepare(stop), { className: 'main' })));
}
// What the crew says after a battle and at the end, one line at a time. It is over when the last line is read or skipped, or when the page is left
function talk(all) {
  return new Promise(over => {
    let i = 0, since = 0; const end = () => { hushed = null; $('story').hidden = true; $('story').replaceChildren(); over(); }; hushed = end;
    const on = () => { if (performance.now() - since < 350) return; if (++i < all.length) show(); else end(); };   // the wait stops a double tap from skipping a line
    const show = () => { since = performance.now(); const [who, text] = all[i], last = i === all.length - 1; $('story').replaceChildren(el('div', { className: 'talk' }, face(who), el('div', { className: 'told' }, words({ who, text })), el('div', { className: 'into' }, button(last ? 'Continue' : 'Next', '', on, { className: 'main' }), !last && button('Skip', '', end)))); $('story').hidden = false; $('story').querySelector('.line').id = 'spoken'; const x = $('story').querySelector('.main'); x.setAttribute('aria-describedby', 'spoken'); x.focus({ preventScroll: true }); };
    show();
  });
}
// All battles won: the fleet flies home, with the crew's last words
async function ending() {
  title(); const id = run; document.body.classList.add('finish'); await talk(story.ending); if (id !== run) return; store.set('ending', true); play('victory');
  $('story').replaceChildren(el('div', { className: 'theend' }, el('h2', { textContent: 'The end' }), el('p', { textContent: `You won all ${levels.length} battles, and the fleet is home. Every battle stays open if you want to fly again.` }), button('Back to the front page', '', title, { className: 'main' }))); hushed = () => { hushed = null; $('story').hidden = true; }; $('story').hidden = false; $('story').querySelector('.main').focus({ preventScroll: true });
}
$('tale').onclick = () => campaign(); $('again').onclick = ending; $('homeward').onclick = title; $('refit').onclick = () => { back2 = null; $('campaign').hidden = true; hangar(); $('hangar').scrollTop = 0; };
addEventListener('resize', () => { if (!$('campaign').hidden) drawRoute(); });
addEventListener('keydown', e => { if (e.key !== 'Escape') return; if (!$('story').hidden && hushed) hushed(); else if (!$('campaign').hidden) title(); else return; play('back'); e.stopImmediatePropagation(); }, true);

// ---------- Hangar ----------
// Every ship you can choose for a battle
let shown = crew[0], back2 = null;   // back2: the battle whose ships are being chosen, if the hangar was opened from there
const gift = s => s.repair ? `Repairs ${num(s.repair)}` : s.aura ? `Allies within ${R.AURA_RANGE} tiles +${s.aura}% to hit` : '';   // what a support ship does for the others
const SAYS_UP = {   // what a level changes, in the ship's own numbers
  hull: s => num(s.hp), armor: s => num(s.armor), engine: s => `Evade ${s.evade} · Move ${s.move}`, aim: s => `+${s.aim}% to hit`, weapons: s => s.weapons.map(w => `${w.name} ${num(w.power)}`).join(' · '),
};
// The module slots, more on larger ships, and the list to choose from when one is open
const focusOn = id => ($(id) ?? $('leave')).focus({ preventScroll: true });
function slots(ship, open) {
  return el('div', { className: 'slots' }, ...U.slotsOf(fleet, ship, U.room(stats[ship])).map((m, i) => el('button', { type: 'button', id: 'slot-' + i, 'aria-expanded': open === i, onclick: () => { hangar(ship, open === i ? null : i); focusOn('slot-' + i); } }, m ? U.MODULES[m].name : 'Empty slot', el('small', { textContent: m ? U.MODULES[m].says : 'Choose a module' }))));
}
function choices(ship, slot) {
  const now = U.slotsOf(fleet, ship, U.room(stats[ship])), put = m => { U.fit(fleet, ship, slot, m); store.set('fleet', fleet); play(m ? 'repair' : 'back'); hangar(ship); focusOn('slot-' + slot); };
  const row = (name, says, ...buttons) => el('div', { className: 'track' }, el('div', {}, el('h3', { textContent: name }), el('p', { textContent: says })), el('div', { className: 'picks' }, ...buttons));
  const sell = (m, here) => U.MODULES[m].price && button('Sell', '+' + num(U.MODULES[m].price), () => { if (here) U.unfit(fleet, ship, m); if (!U.sellModule(fleet, m)) return; store.set('fleet', fleet); play('back'); hangar(ship, here ? null : slot); focusOn('slot-' + slot); });   // the full price, so buying it again undoes a slip
  return [now[slot] && row(U.MODULES[now[slot]].name, 'In this slot now', button('Remove', '', () => put(null)), sell(now[slot], true)), ...Object.entries(U.MODULES).filter(([m]) => m !== now[slot] && U.fits(m, stats[ship])).map(([m, { name, says, price, from: source }]) => {
    if (now.includes(m)) return row(name, says, el('b', { className: 'full', textContent: 'Fitted' })); if (U.rival(now.filter((_, i) => i !== slot), m)) return row(name, says, el('b', { className: 'part', textContent: 'This ship has a barrier' }), U.spare(fleet, m) > 0 && sell(m)); if (U.spare(fleet, m) > 0) return row(name, says, button('Fit', `${U.spare(fleet, m)} spare`, () => put(m), { className: 'main' }), sell(m));
    const from = U.holders(fleet, m)[0]; return row(name, says, from && button('Take', 'from ' + names[from], () => { U.unfit(fleet, from, m); put(m); }), !price ? !from && el('b', { className: 'part', textContent: source }) : !U.full(fleet, m) && button('Buy', num(price), () => { if (U.buyModule(fleet, m)) put(m); }, { disabled: price > fleet.credits }));
  })].filter(Boolean);
}
function hangar(ship = shown, open = null) {   // open is the module slot being changed
  shown = ship; $('start').hidden = $('team').hidden = true; $('leave').textContent = back2 ? 'Back to your team' : way === 'campaign' ? 'Back to the campaign' : 'Back to battles'; $('hangar').hidden = false; $('wallet').textContent = cash(fleet.credits); const save = store.get('save'); $('later').hidden = !save;
  $('crew').replaceChildren(...crew.map(id => el('button', { type: 'button', 'aria-pressed': id === ship, onclick: () => { hangar(id); $('crew').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); } }, el('img', { src: iconUrl(id), alt: '', width: 640, height: 360 }), el('span', {}, names[id], el('small', { textContent: `${U.totalOf(fleet, id)} / ${U.MAX * Object.keys(U.TRACKS).length}` })))));
  const row = $('crew'), pick = row.querySelector('[aria-pressed=true]'); row.scrollLeft = pick.offsetLeft - row.offsetLeft - (row.clientWidth - pick.offsetWidth) / 2;   // on phones the ships are in a row that scrolls
  exhibit('bay', $('dock'), [ship]); const s = stats[ship], kit = U.loadout(fleet)[ship], now = U.upgrade(s, kit);
  $('bay').replaceChildren(el('div', { className: 'unit player' }, el('div', {}, el('h2', { textContent: names[ship] }), el('div', { className: 'role' }, roleIcon(s.role), `${CLASS[s.class]} · ${ROLE[s.role]}${gift(s) && ' · ' + gift(s)}`), grades(now), el('p', { className: 'facts', textContent: 'Can fight in ' + levels.filter(l => T.choices(l, crew).includes(ship)).map(l => l.name).join(', ') }))), el('h3', { className: 'part', textContent: `Modules: ${U.room(s)} slots on a ${CLASS[s.class].toLowerCase()}` }), slots(ship, open),
    ...(open !== null ? choices(ship, open) : [el('h3', { className: 'part', textContent: 'Upgrades' })]), ...Object.entries(open !== null ? {} : U.TRACKS).map(([t, { name }]) => {
      const n = U.levelOf(fleet, ship, t), cost = U.price(fleet, ship, t), next = cost !== null && U.upgrade(s, { ...kit, [t]: n + 1 }), pips = el('span', { className: 'pips', role: 'img', 'aria-label': `Level ${n} of ${U.MAX}` }, ...U.COST.map((_, i) => el('i', { className: i < n ? 'on' : '' })));
      return el('div', { className: 'track' }, el('div', {}, el('h3', {}, name, pips), el('p', {}, SAYS_UP[t](now)), next && el('p', { className: 'next', textContent: '→ ' + SAYS_UP[t](next) })), cost === null ? el('b', { className: 'full', textContent: 'Full' }) : el('button', { type: 'button', id: 'buy-' + t, disabled: cost > fleet.credits, 'aria-label': `Upgrade ${name.toLowerCase()} for ${cash(cost)}`, onclick: () => { if (!U.buy(fleet, ship, t)) return; store.set('fleet', fleet); play('repair'); hangar(ship); const again = $('buy-' + t); (again && !again.disabled ? again : $('bay').querySelector('button:not(:disabled)') ?? $('leave')).focus({ preventScroll: true }); } }, 'Upgrade', el('small', { textContent: num(cost) })));
    }));
}
for (const [button, to] of [['fight', 'battles'], ['learn', 'help']]) $(button).onclick = () => { $(to).scrollIntoView({ behavior: STILL ? 'auto' : 'smooth' }); $(to).focus({ preventScroll: true }); };
$('open').onclick = () => { back2 = null; hangar(); $('hangar').scrollTop = 0; }; $('leave').onclick = () => { const id = back2; back2 = null; if (id) prepare(id); else goBack(); };
addEventListener('keydown', e => { if (e.key !== 'Escape' || ($('hangar').hidden && $('team').hidden)) return; play('back'); if ($('team').hidden) $('leave').onclick(); else goBack(); });

// ---------- Choosing ships for a battle ----------
// Easy until the player asks for more
let easy = store.get('easy') ?? true; const MORE = Math.round((U.NORMAL_PAY - 1) * 100);
function setEasy(on) { easy = on; store.set('easy', on); $('easy').setAttribute('aria-pressed', on); $('normal').setAttribute('aria-pressed', !on); $('hard').textContent = on ? `Enemies have ${Math.round((1 - R.EASY.hull) * 100)}% less hull, ${Math.round((1 - R.EASY.power) * 100)}% weaker weapons and worse aim (−${-R.EASY.aim}%). Normal pays ${MORE}% more.` : `Enemies at full strength. Pays ${MORE}% more for the win and for each destroyed ship.`; }
$('easy').onclick = () => { setEasy(true); play('select'); }; $('normal').onclick = () => { setEasy(false); play('select'); }; setEasy(easy);
function teamFor(l) { return T.tidy(l, crew, store.get('squad')?.[l.id]); }
function prepare(id) {
  reset(); const l = levels.find(x => x.id === id); $('team').hidden = false; $('team').scrollTop = 0; $('mission').textContent = l.name; $('quit').textContent = way === 'campaign' ? 'Back to the campaign' : 'Back to battles'; if (way === 'campaign') stop = id; $('brief').textContent = `${l.brief} ${l.goal}. ${l.limits}.`;
  const foe = {}; for (const e of l.enemy) foe[e.ship] = (foe[e.ship] ?? 0) + 1; $('foes').replaceChildren(...Object.entries(foe).sort(([a], [b]) => names[a].localeCompare(names[b])).map(([s, n]) => el('li', {}, el('img', { src: iconUrl(s), alt: '', width: 640, height: 360 }), names[s] + (n > 1 ? ` ×${n}` : '')))); $('match').textContent = `${T.foes(l)} Raiders here${l.ambush ? `, ${l.ambush.length} of them hiding` : ''}. You can bring up to ${T.limit(l)} ships.`;
  $('overwrite').hidden = !store.get('save'); $('go').onclick = () => begin(id); $('outfit').onclick = () => { back2 = id; hangar(teamFor(l)[0] ?? crew[0]); $('hangar').scrollTop = 0; };
  $('advice').hidden = !guide.offered(id); choose(l, teamFor(l)); ($('go').disabled ? $('roster').querySelector('button') : $('go')).focus({ preventScroll: true });
}
function choose(l, team) {
  store.set('squad', { ...store.get('squad'), [l.id]: team }); const max = T.limit(l), can = T.choices(l, crew), kit = U.loadout(fleet), must = T.required(l), now = R.sky(l), out = crew.filter(s => !can.includes(s));
  $('count').textContent = `${team.length} of ${max} ships chosen` + (team.length === max && can.length > max ? '. Take one out to swap it' : team.length ? '' : '. Pick the ships you want to bring'); $('go').disabled = !team.length;
  $('absent').textContent = out.length ? `Fighting for the enemy here: ${out.map(s => names[s]).join(', ')}.` : ''; $('absent').hidden = !out.length;
  exhibit('team', $('parade'), team); $('roster').replaceChildren(...can.map(ship => {
    const s = U.upgrade(stats[ship], kit[ship]), on = team.includes(ship), fixed = must.includes(ship), full = !on && team.length >= max;
    return el('button', { type: 'button', id: 'pick-' + ship, className: 'pick', 'aria-pressed': on, 'aria-disabled': fixed || full, onclick: () => { if (fixed) return refuse(`${names[ship]} must come`); if (full) return refuse('Your team is full. Take a ship out first'); choose(l, T.toggle(l, team, ship)); play(on ? 'back' : 'select'); focusOn('pick-' + ship); } },
      el('img', { src: iconUrl(ship), alt: '', width: 640, height: 360 }), el('span', { className: 'who' }, el('b', { textContent: names[ship] }), el('span', { className: 'role' }, roleIcon(s.role), `${CLASS[s.class]} · ${ROLE[s.role]}`), grades(s, now), el('small', { textContent: `Hull ${num(s.hp)} · Move ${R.moveOf(l, s)}` }), gift(s) && el('small', { textContent: gift(s) })), el('span', { className: 'mark', textContent: fixed ? 'Must come' : on ? 'Chosen' : '' }));
  }));
}
$('quit').onclick = goBack; $('coach').onclick = () => { guide.ask(); prepare(HOME); }; $('alone').onclick = () => { guide.finish('skipped'); $('advice').hidden = true; $('roster').querySelector('button').focus({ preventScroll: true }); };

// ---------- Input ----------
function tap(c, r) {
  const was = mode, ship = sel?.u; act(c, r);
  if (mode === 'confirm' || (mode === 'mine' && was !== 'mine')) play('lock'); else if (mode === 'orders' ? was !== 'orders' || sel.u !== ship : mode === 'idle' && R.unitAt(b, c, r)) play('select'); else if (mode === 'idle' && was !== 'idle') play('back');
}
const refuse = text => { play('no'); note(text); };
function act(c, r) {
  if (!['idle', 'orders', 'aim', 'confirm', 'mend', 'dash', 'mine'].includes(mode)) return; const who = R.unitAt(b, c, r), u = sel?.u, k = R.key(c, r), mine = !who && b.mines[k];
  if (mode === 'dash') { if (who === u) finish(u); else if (sel.reach.has(R.key(c, r))) go(c, r); else refuse(`Move ${u.name} or press Stay here`); return; }
  if (b.works?.[k]?.hp > 0) return workMenu(k);
  if (mode === 'mine') return mine && R.sweepable(b, u).has(k) ? mineMenu(k) : orders();
  if (mine && (mode === 'idle' || mode === 'orders')) return mineMenu(k);
  if (mode === 'idle' && b.base?.tiles.some(([x, y]) => x === c && y === r)) return baseMenu();
  if (mode === 'idle') { if (who) who.team === 'player' && !who.done ? select(who) : inspect(who); else idle(); return; }
  if (mode === 'aim' || mode === 'confirm') { if (who && R.targets(b, u, sel.w).includes(who)) { if (who !== sel.t || mode === 'aim') confirm(who); } else orders(); return; }
  if (mode === 'mend') { if (who && R.patients(b, u).includes(who)) fix(who); else orders(); return; }
  if (who && who.team === 'enemy') { const w = u.weapons.filter(w => R.targets(b, u, w).includes(who)).sort((x, y) => { const f = R.forecast(b, u, x, who), g = R.forecast(b, u, y, who); return g.hit * g.dmg - f.hit * f.dmg; })[0]; if (w) { sel.w = w; confirm(who); } else refuse(u.moved ? `${who.name} is out of range` : `Move closer to attack ${who.name}`); return; }
  if (who === u) return; if (u.moved) return refuse(`Finish ${u.name}'s orders first`);
  if (who && !who.done) return select(who); if (!who && sel.reach.has(R.key(c, r))) return go(c, r); idle();
}
let down = null; const cv = renderer.domElement;
cv.addEventListener('pointerdown', e => { down = e.isPrimary ? [e.clientX, e.clientY] : null; byKeys = false; });
cv.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 8) return; down = null; if (!b || mode === 'start') return; const t = map.pick(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); if (t) { cursor = t; map.point(...t); tap(...t); } });
const step4 = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || mode === 'start') return; if (!$('opening').hidden) { if (e.key === 'Escape' && $('opening').className === 'loading') title(); else if (['Enter', ' ', 'Escape'].includes(e.key) && document.activeElement !== $('abort')) { map.hurry = true; e.preventDefault(); } return; } if (duel.on) { if (['Enter', ' ', 'Escape'].includes(e.key)) { duel.skip = true; e.preventDefault(); } return; }
  const own = R.alive(b, 'player'); byKeys = true;
  if (step4[e.key]) { const [x, y] = cursor ?? xy(own[0] ?? b.units[0]), [dx, dy] = step4[e.key]; cursor = [Math.min(b.cols - 1, Math.max(0, x + dx)), Math.min(b.rows - 1, Math.max(0, y + dy))]; map.point(...cursor); map.focus(...cursor); if (document.activeElement !== document.body && mode !== 'defend') document.activeElement.blur(); e.preventDefault(); }
  else if (e.key === 'Enter' && cursor && document.activeElement === document.body) { tap(...cursor); e.preventDefault(); }
  else if (e.key === 'Escape') { if (sel) play('back'); back(); }
  else if ((e.key === 'n' || e.key === 'N') && (mode === 'idle' || (mode === 'orders' && !sel.u.moved))) { const ready = own.filter(u => !u.done); if (ready.length) { const u = ready[(ready.indexOf(sel?.u) + 1) % ready.length]; cursor = xy(u); map.point(...cursor); select(u); play('select'); } }
});
$('duel').onclick = () => { duel.skip = true; }; $('end').onclick = endTurn; $('menu').onclick = title;
// The settings are in a menu, which closes at a tap outside it
function openMenu(on) { $('options').classList.toggle('open', on); $('more').setAttribute('aria-expanded', on); }
$('more').onclick = () => openMenu(!$('options').classList.contains('open')); addEventListener('pointerdown', e => { if (!e.target.closest('#options,#more')) openMenu(false); }); $('menu').addEventListener('click', () => openMenu(false)); addEventListener('keydown', e => { if (e.key !== 'Escape' || !$('options').classList.contains('open')) return; if ($('options').contains(document.activeElement)) $('more').focus(); openMenu(false); e.stopImmediatePropagation(); }, true);
$('auto').onclick = () => { setAuto(!auto); note(`Quick defence ${auto ? 'on' : 'off'}`); };
$('pilot').onclick = () => setPilot(!pilot);
addEventListener('keydown', e => { if ((e.key === 'a' || e.key === 'A') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && mode !== 'start' && !$('pilot').disabled) setPilot(!pilot); });
// The lines between tiles, on or off. The choice is kept for every battle
function setGrid(on) { map.showGrid(on); store.set('grid', on); const x = $('lines'); x.querySelector('span').textContent = `Grid ${on ? 'on' : 'off'}`; x.setAttribute('aria-pressed', on); }
$('lines').onclick = () => { setGrid(!map.lines); note(`Grid ${map.lines ? 'on' : 'off'}`); }; setGrid(store.get('grid') ?? true);
addEventListener('keydown', e => { if ((e.key === 'g' || e.key === 'G') && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && mode !== 'start' && !duel.on) $('lines').onclick(); });
$('scenes').onclick = () => { scenes = scenes === 'short' ? false : scenes ? 'short' : true; store.set('scenes', scenes); sync(); if (scenes === true) ready(); };
$('radio').onclick = () => { radio = !radio; store.set('radio', radio); sync(); };

// One button for sound, here and on the start page: everything, effects only, off
const SAYS = { all: 'Sound on', effects: 'Effects only', off: 'Sound off' };
function setSound(m) { const now = setMode(m); store.set('sound', now); for (const x of document.querySelectorAll('.sound')) { x.dataset.mode = now; x.querySelector('span').textContent = SAYS[now]; x.setAttribute('aria-label', SAYS[now] + '. Change sound'); } return now; }
const nextSound = () => { const now = setSound(MODES[(MODES.indexOf(debug().mode) + 1) % 3]); if (mode !== 'start') note(SAYS[now]); };
document.querySelectorAll('.sound').forEach(x => { x.onclick = nextSound; }); setSound(store.get('sound'));
addEventListener('keydown', e => { if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey) nextSound(); });
addEventListener('click', e => { const x = e.target.closest?.('button'); if (x && !x.disabled) play('click'); }, true);

// ---------- Graphics ----------
// How finely the picture is drawn. scale: part of the screen's own points; samples: smoothing of edges; rich: how much fire; fps: the most pictures a second (0: as many as the screen shows)
const GRAPHICS = { high: { name: 'High', scale: 1, samples: 4, rich: 1, fps: 0 }, balanced: { name: 'Balanced', scale: .8, samples: 2, rich: .7, fps: 0 }, saver: { name: 'Battery saver', scale: .65, samples: 0, rich: .45, fps: 30 } }, ORDER = Object.keys(GRAPHICS);
function setGraphics(level) {
  graphics = level; const g = GRAPHICS[level]; duel.rich = g.rich; duel.shadows = map.rich = level !== 'saver'; if (b && !show.on) b.units.forEach(u => map.dim(u)); show.level = level; renderer.setPixelRatio(Math.min(devicePixelRatio, 2) * g.scale); fit(); smooth();
  for (const x of document.querySelectorAll('.gear')) { x.querySelector('span').textContent = `Graphics: ${g.name}`; x.title = `Graphics: ${g.name}`; x.setAttribute('aria-label', `Graphics: ${g.name}. Change it`); }
}
document.querySelectorAll('.gear').forEach(x => { x.onclick = () => { const next = ORDER[(ORDER.indexOf(graphics) + 1) % ORDER.length]; chosen = true; store.set('graphics', next); setGraphics(next); if (mode !== 'start') note(`Graphics: ${GRAPHICS[next].name}`); }; });
// If the player has not chosen, five slow seconds in a row turn it down one step
const pace = { time: 0, frames: 0 };
function gauged(dt) {
  if (chosen || graphics === 'saver') return; if (dt > .4 || !$('opening').hidden || (duel.on && duel.skip)) { pace.time = pace.frames = 0; return; } pace.time += dt; pace.frames++; if (pace.time < 5) return;
  const slow = pace.frames / pace.time < 34; pace.time = pace.frames = 0; if (!slow) return; const next = ORDER[ORDER.indexOf(graphics) + 1]; store.set('graphics-auto', next); setGraphics(next); note(`The game was slow. Graphics: ${GRAPHICS[next].name}`, '', 2.6);
}

// ---------- Loop ----------
function step(dt) {
  guide.update(dt);
  tick((duel.on && duel.skip) || (map.film && map.hurry) ? 9 : duel.on ? dt * duel.pace : dt); const now = duel.on ? duel : show.on ? show : map; now.update(dt); pass.scene = now.scene; pass.camera = now.camera;
  if (!duel.on && works.size && map.b === b) for (const [k, t] of works) { const [x, y, on] = map.spot(map.at(...tileOf(k), 8)); t.box.style.visibility = on ? '' : 'hidden'; t.box.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
  if (!duel.on && b?.base && home && map.b === b) { const [x, y, on] = map.spot(map.baseAt()); home.box.style.visibility = on ? '' : 'hidden'; home.box.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
  if (!duel.on && b) for (const u of b.units) { const t = tags.get(u.id); if (!t || !map.ships.has(u.id) || u.hp <= 0) continue; const [x, y, on] = map.screen(u); t.box.style.visibility = on ? '' : 'hidden'; t.box.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; }
}
const clock = new THREE.Clock(); let late = 0;
renderer.setAnimationLoop(() => {
  const dt = clock.getDelta(), most = GRAPHICS[graphics].fps; gauged(dt); late += dt; if (most && late < 1 / most - .004) return; const spent = Math.min(late, .05);
  if (show.on && !duel.on && !show.due()) return; late = 0; step(spent); composer.render();
});
setGraphics(graphics); title();
if (location.hostname === 'localhost') window.game = { get b() { return b; }, get mode() { return mode; }, get sel() { return sel; }, map, duel, tap, step, R, begin, campaign, ending, finale, prepare, debug, title, fleet, U, store, renderer, guide, set scenes(v) { scenes = v; } };   // for testing
