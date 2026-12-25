// The battle rules: no graphics and no page, so they can be tested with `npm test`.
// A battle is plain data (it can be saved as JSON). Positions are [column, row]; the player starts at the bottom.
import { upgrade } from './upgrades.js';
export const key = (c, r) => c + ',' + r;
export const dist = (a, b) => Math.abs(a.c - b.c) + Math.abs(a.r - b.r);
const TILES = { '.': 'open', '#': 'rock', '~': 'nebula', '+': 'supply', b: 'block', f: 'canopy', i: 'mist', s: 'sand', o: 'fuel', h: 'ridge', v: 'vent', r: 'squall', w: 'wreck', g: 'gravity', a: 'heat', c: 'crater', m: 'rock', n: 'rock', t: 'rock', z: 'ion', 1: 'gate', 2: 'gate', 3: 'gate', d: 'dock', y: 'shade', x: 'window' };   // over a planet, rock is a tower, a peak or a mesa. block is mid-rise buildings, canopy tall jungle, mist freezing mist, sand a sandstorm, fuel a fuel depot (burnt once it has blown up), ridge high ground, vent a volcanic vent, squall a rainstorm at sea, wreck drifting wreckage, gravity the pull of a planet on the right, heat the burning top of its atmosphere, crater a crater on the moon. m is a base the player protects: it blocks like rock, and its hull is in b.base. n and t are a fortress's generators and turrets: they block too, and are kept in b.works. z is an ion storm. A digit is a jump gate, and the two gates with the same digit are joined (b.gates). d is a docking port of a colony, y the shadow of a mirror, where a solar flare does not reach. x is a window in the floor of a colony (breach once it has broken)
const SLOW = { nebula: 2, block: 2, canopy: 2, mist: 2, sand: 2, fuel: 2, ridge: 2, vent: 2, squall: 2, wreck: 2, crater: 2, ion: 2 };
// Entering a tile costs 1, or 2 where it is slow. In a planet's gravity it costs 2 to climb (away from the planet, to the left) and 1 any other way
const toll = (b, k, dc) => { const t = b.terrain[k]; return t === 'gravity' || t === 'heat' ? (dc < 0 ? 2 : 1) : SLOW[t] ?? 1; };
export const HARM = 150;   // credits of the city bonus lost for each shot that hits buildings
export const NEBULA_COVER = 15, BLOCK_COVER = 15, CANOPY_COVER = 20, MIST_COVER = 20, SAND_COVER = 30, FUEL_COVER = 15, FUEL_BLAST = 1200, HIGH = 15, ASH_COVER = 20, BURN = 800, SQUALL_COVER = 25, WRECK_COVER = 20, CRATER_COVER = 25, CRATER_NEAR = 2, ION_COVER = 15, SUPPLY = .2, EN_PER_TURN = 15;
export const DASH = 2, STEADY = 15, AURA_RANGE = 2;   // the role abilities

// Which way a ship faces, as a step on the grid. The player starts at the bottom, facing up
export const ahead = team => team === 'player' ? [0, -1] : [0, 1];
const toward = (a, t) => { const x = t.c - a.c, y = t.r - a.r; return Math.abs(x) > Math.abs(y) ? [Math.sign(x), 0] : [0, Math.sign(y)]; };

// Easy: every enemy has less hull, hits much less hard and aims worse. full is the hull it is paid for, so the pay does not shrink with it (Normal pays more: NORMAL_PAY in upgrades.js)
export const EASY = { hull: .75, power: .6, aim: -10 };
export function foe(stats, easy) {
  const s = structuredClone(stats); if (!easy) return s; const cut = (n, k) => Math.round(n * k / 10) * 10; s.full = s.hp; s.hp = cut(s.hp, EASY.hull); s.aim += EASY.aim;
  for (const w of s.weapons) w.power = cut(w.power, EASY.power); if (s.lays) s.lays.power = cut(s.lays.power, EASY.power); if (s.repair) s.repair = cut(s.repair, EASY.hull); return s;
}

// A ship can have more than one form, such as a boss that comes back stronger: `form` in a level file names one of its `forms` in ship-stats.json, which replaces some of its numbers
export function statsOf(stats, ship, form) { const { forms, ...s } = stats[ship]; if (form && !forms?.[form]) throw new Error(`${ship} has no form "${form}"`); return form ? { ...s, ...forms[form] } : s; }

// fleet holds the upgrades of the player's ships, as { ship: { hull: 1, modules: ['scope'] } }. The battle keeps its own copy
// A ship of the player with its upgrades and modules. Enemies hit less hard on Easy, so an energy barrier stops less there, or hardly any hit would come through
export function own(stats, levels, easy) { const s = upgrade(stats, levels); if (easy && s.barrier) s.barrier.block = Math.round(s.barrier.block * EASY.power / 10) * 10; return s; }
export function createBattle(id, level, stats, names, seed = Date.now() % 1e9, fleet = {}) {
  const base = level.base ? { tiles: level.map.flatMap((row, r) => [...row].flatMap((ch, c) => ch === 'm' ? [[c, r]] : [])), hp: level.base, maxHp: level.base } : null; if (base && !base.tiles.length) throw new Error(`${id}: the base has no tiles`);
  const works = {}; level.map.forEach((row, r) => [...row].forEach((ch, c) => { const kind = { n: 'generator', t: 'turret' }[ch]; if (!kind) return; const w = WORKS[kind], hp = Math.round(w.hp * (level.easy ? EASY.hull : 1) / 10) * 10; works[key(c, r)] = { kind, hp, maxHp: hp, ...(w.power && { power: Math.round(w.power * (level.easy ? EASY.power : 1) / 10) * 10 }) }; }));
  const gates = {}, pairs = {}; level.map.forEach((row, r) => [...row].forEach((ch, c) => { if (TILES[ch] === 'gate') (pairs[ch] ??= []).push(key(c, r)); })); for (const [n, p] of Object.entries(pairs)) { if (p.length !== 2) throw new Error(`${id}: jump gate ${n} needs two tiles`); gates[p[0]] = p[1]; gates[p[1]] = p[0]; }
  const terrain = {}, units = [], mines = {}, count = {}, many = (team, ship) => [...level[team], ...(team === 'enemy' ? level.ambush ?? [] : [])].filter(p => p.ship === ship).length > 1 || level[team].some(p => stats[p.ship]?.launches?.ship === ship), types = {};
  level.map.forEach((row, r) => [...row].forEach((ch, c) => { if (!TILES[ch]) throw new Error(`${id}: unknown tile "${ch}" at ${c},${r}`); if (ch !== '.') terrain[key(c, r)] = TILES[ch]; }));
  for (const team of ['player', 'enemy']) for (const p of level[team]) {
    const [c, r] = p.at; if (!stats[p.ship]) throw new Error(`${id}: no stats for "${p.ship}"`); const s = team === 'player' ? own(stats[p.ship], fleet[p.ship], level.easy) : foe(statsOf(stats, p.ship, p.form), level.easy);
    if (terrain[key(c, r)] === 'rock' || r >= level.map.length || c >= level.map[0].length || units.some(u => u.c === c && u.r === r)) throw new Error(`${id}: ${p.ship} cannot start at ${c},${r}`);
    units.push({ ...structuredClone(s), id: units.length, ship: p.ship, ...(p.form && { form: p.form }), name: (names[p.ship] ?? stats[p.ship].name) + (many(team, p.ship) ? ' ' + (count[team + p.ship] = (count[team + p.ship] ?? 0) + 1) : ''), team, c, r, dir: ahead(team), maxHp: s.hp, maxEn: s.en, hold: !!p.hold, guard: p.guard ?? null, moved: false, done: false });
  }
  for (const u of units) if (u.launches) { const ship = u.launches.ship; types[ship] = { ...foe(stats[ship], level.easy), name: names[ship] ?? stats[ship].name }; }   // what a carrier can send out
  for (const { ship, at: [c, r] } of level.ambush ?? []) { if (terrain[key(c, r)] !== 'wreck') throw new Error(`${id}: ${ship} has no wreck to hide in at ${c},${r}`); types[ship] ??= { ...foe(stats[ship], level.easy), name: names[ship] ?? stats[ship].name }; }
  const layer = units.find(u => u.lays);   // mines that are there from the start belong to the first ship that lays them
  for (const [c, r] of level.mines ?? []) { if (!layer || terrain[key(c, r)] || units.some(u => u.c === c && u.r === r)) throw new Error(`${id}: no mine can be at ${c},${r}`); mines[key(c, r)] = { team: layer.team, by: layer.id, power: layer.lays.power }; }
  return { id, cols: level.map[0].length, rows: level.map.length, terrain, mines, types, units, win: level.win ?? null, lose: level.lose ?? null, turn: 1, phase: 'player', result: null, seed, place: level.place ?? 'space', time: level.time ?? null, weather: level.weather ?? null, layout: level.layout ?? null, turns: level.turns ?? null, look: level.look ?? null, base, works, gates, dock: level.dock ?? null, flare: level.flare ?? null, panes: level.panes ?? null, air: !!level.air, hidden: (level.ambush ?? []).map(({ ship, at: [c, r] }) => ({ ship, c, r })), easy: !!level.easy, bonus: level.bonus ?? 0, harm: 0, fires: {}, fleet: structuredClone(fleet) };
}
const roll = b => { b.seed = b.seed + 0x6D2B79F5 | 0; let t = Math.imul(b.seed ^ b.seed >>> 15, 1 | b.seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 * 100; };

export const alive = (b, team) => b.units.filter(u => u.hp > 0 && (!team || u.team === team));
export const unitAt = (b, c, r) => b.units.find(u => u.hp > 0 && u.c === c && u.r === r);
export const foes = (b, u) => alive(b, u.team === 'player' ? 'enemy' : 'player');

// ---------- Mines ----------
// A mine hurts the other side's ships. One that enters its tile stops there and sets it off, but is never destroyed by it.
export const mineFor = (b, u, c, r) => { const m = b.mines[key(c, r)]; return m && m.team !== u.team ? m : null; };
export const mineHurt = (u, m) => u.mineproof ? 0 : Math.max(0, Math.min(m.power, u.hp - 10));
// Mines a ship can shoot, each with the weapon that costs least energy
export function sweepable(b, u) {
  const out = new Map(); for (const k in b.mines) { const [c, r] = k.split(',').map(Number); if (!mineFor(b, u, c, r) || unitAt(b, c, r)) continue; const w = u.weapons.filter(w => !blocked(u, w) && !jammed(b, w, u) && inRange(u, w, { c, r })).sort((x, y) => x.en - y.en)[0]; if (w) out.set(k, w); }
  return out;
}
export function sweep(b, u, k) { const w = sweepable(b, u).get(k); if (!w) return null; u.en -= w.en; u.done = true; delete b.mines[k]; return w; }
// A ship that lays mines drops them near itself, on the side its enemies are, up to its limit. Returns the new tiles
export function lay(b, u) {
  if (!u.lays || u.hp <= 0) return []; const near = foes(b, u), out = []; let left = u.lays.max - Object.values(b.mines).filter(m => m.by === u.id).length;
  const free = []; for (let c = u.c - 2; c <= u.c + 2; c++) for (let r = u.r - 2; r <= u.r + 2; r++) { const at = { c, r }, d = dist(u, at), k = key(c, r); if (d < 1 || d > 2 || c < 0 || r < 0 || c >= b.cols || r >= b.rows || b.mines[k] || unitAt(b, c, r) || ['rock', 'supply', 'block', 'canopy', 'mist', 'sand', 'fuel', 'ridge', 'vent', 'squall', 'wreck', 'heat', 'crater', 'ion', 'gate', 'dock', 'window', 'breach'].includes(b.terrain[k])) continue; free.push({ c, r, d: Math.min(...near.map(f => dist(f, at))) }); }
  free.sort((x, y) => x.d - y.d);
  for (const at of free) { if (out.length >= u.lays.count || left <= 0) break; if (out.some(([c, r]) => dist({ c, r }, at) === 1)) continue; b.mines[key(at.c, at.r)] = { team: u.team, by: u.id, power: u.lays.power }; out.push([at.c, at.r]); left--; }
  return out;
}

// A ship that joins during the battle
function enlist(b, ship, team, at, more) { const t = b.types[ship], x = { ...structuredClone(t), id: b.units.length, ship, name: `${t.name} ${b.units.filter(v => v.team === team && v.ship === ship).length + 1}`, team, c: at.c, r: at.r, dir: ahead(team), maxHp: t.hp, maxEn: t.en, hold: false, guard: null, moved: false, done: false, ...more }; b.units.push(x); return x; }

// ---------- Base ----------
// A base the player must protect. Enemies in range can fire on it instead of on a ship: that never misses, and it cannot
// shoot back. The battle is lost when its hull is gone
export const BASE_ARMOR = 1000;
export const baseDist = (b, at) => Math.min(...b.base.tiles.map(([c, r]) => dist(at, { c, r })));
const baseInRange = (b, w, at) => { const d = baseDist(b, at); return d >= w.range[0] && d <= w.range[1]; };
export const baseDamage = w => Math.max(100, w.power - BASE_ARMOR);
export function strikeBase(b, u, w) { const [c, r] = b.base.tiles.find(([c, r]) => dist(u, { c, r }) === baseDist(b, u)), hurt = Math.min(b.base.hp, baseDamage(w)); u.en -= w.en; u.done = true; u.hold = false; u.dir = toward(u, { c, r }); b.base.hp -= hurt; judge(b); return { hurt, c, r }; }

// ---------- Fortress ----------
// Parts of an enemy fortress that can be shot at. Like the base, they are never missed and cannot dodge. A turret fires at the
// nearest of the player's ships in range at the end of the enemy's turn; that never destroys a ship. Generators power the
// energy field of a ship that has one: until the last is gone, it and its friends close by take less damage
export const WORK_ARMOR = 800, WORKS = { generator: { hp: 3000 }, turret: { hp: 3000, power: 700 } }, TURRET_RANGE = 3;
export const standing = (b, kind) => Object.entries(b.works ?? {}).filter(([, w]) => w.hp > 0 && (!kind || w.kind === kind)).map(([k, w]) => { const [c, r] = k.split(',').map(Number); return { k, c, r, ...w }; });
export const workDamage = w => Math.max(100, w.power - WORK_ARMOR);
// The weapons a ship can use on one of them now, strongest first
export const breakers = (b, u, k, at = u, moved = u.moved) => { const [c, r] = k.split(',').map(Number); return u.weapons.filter(w => !blocked(u, w, moved) && !jammed(b, w, at) && inRange(at, w, { c, r })).sort((x, y) => y.power - x.power); };
export function strikeWork(b, u, w, k) { const [c, r] = k.split(',').map(Number), t = b.works[k], hurt = Math.min(t.hp, workDamage(w)); t.hp -= hurt; u.en -= w.en; u.done = true; u.dir = toward(u, { c, r }); return { hurt, c, r, gone: !t.hp }; }
export const hasGenerators = b => Object.values(b.works ?? {}).some(w => w.kind === 'generator');   // destroyed ones count too
export const powered = b => !Object.values(b.works ?? {}).some(w => w.kind === 'generator') || standing(b, 'generator').length > 0;
// The ship whose energy field covers t, if any
export const fielded = (b, t) => powered(b) ? alive(b, t.team).find(u => u.field && dist(u, t) <= u.field.range) ?? null : null;
function batteries(b) {
  const out = []; for (const t of standing(b, 'turret')) { const u = alive(b, 'player').filter(u => dist(u, t) <= TURRET_RANGE).sort((x, y) => dist(x, t) - dist(y, t) || x.hp - y.hp)[0]; if (!u) continue; const hurt = Math.max(0, Math.min(t.power, u.hp - 10)); u.hp -= hurt; out.push({ id: u.id, hp: -hurt, turret: t.k }); }
  return out;
}

// ---------- Gravity ----------
// A ship that starts its turn in gravity is first pulled one tile towards the planet, unless something is in the way. Then it
// burns if it is in the heat. fall gives the tile it would end up on
export function fall(b, u, at = u) {
  const t = b.terrain[key(at.c, at.r)], c = at.c + 1, k = key(c, at.r), who = unitAt(b, c, at.r); if ((t !== 'gravity' && t !== 'heat') || c >= b.cols || b.terrain[k] === 'rock' || b.mines[k] || (who && who !== u)) return { c: at.c, r: at.r };
  return { c, r: at.r };
}
const scorched = (b, u, at) => { const to = fall(b, u, at); return b.terrain[key(to.c, to.r)] === 'heat'; };

// ---------- Colony ----------
// The ship named in b.dock wins the battle by docking: it must be on a docking port, from the turn the ports open
export const docksOpen = b => !!b.dock && b.turn >= b.dock.opens;
export const canDock = (b, u) => docksOpen(b) && u.team === 'player' && u.ship === b.dock.ship && !u.done && b.terrain[key(u.c, u.r)] === 'dock';
export function dock(b, u) { if (!canDock(b, u)) return false; u.done = true; b.result = 'won'; return true; }
// A solar flare sweeps the map at the start of every b.flare-th turn. It hits every ship of both sides that is not in shade,
// but never destroys one. flareIn is how many more times the player's turn ends before the next
export const FLARE = { hp: 500, en: 60 };
export const flareIn = b => b.flare ? b.flare - b.turn % b.flare : Infinity;
const exposed = (b, at) => flareIn(b) === 1 && b.terrain[key(at.c, at.r)] !== 'shade';
const spared = (u, n) => u.hardy ? n / 2 : n;   // a mine shield halves what places do to a ship
function burst(b) { if (!b.flare || b.turn % b.flare) return []; return alive(b).filter(u => b.terrain[key(u.c, u.r)] !== 'shade').map(u => { const hurt = Math.max(0, Math.min(spared(u, FLARE.hp), u.hp - 10)), en = Math.min(u.en, FLARE.en); u.hp -= hurt; u.en -= en; return { id: u.id, hp: -hurt, en, flare: true }; }); }

// ---------- Windows ----------
// Inside a colony, a shot that misses a ship over a window breaks it. A breach pulls at every ship within DRAFT tiles: it is
// dragged one tile closer at the start of its turn, and one that ends up in the breach is battered, but never destroyed.
// The battle is lost once b.panes windows have broken
export const DRAFT = 2, TEAR = 600;
export const breaches = b => Object.keys(b.terrain).filter(k => b.terrain[k] === 'breach').map(k => { const [c, r] = k.split(',').map(Number); return { c, r }; });
export function drag(b, u, at = u) {
  if (!b.panes) return { c: at.c, r: at.r }; const hole = breaches(b).filter(h => dist(h, at) <= DRAFT).sort((x, y) => dist(x, at) - dist(y, at))[0]; if (!hole || !dist(hole, at)) return { c: at.c, r: at.r };
  const ways = [[Math.sign(hole.c - at.c), 0], [0, Math.sign(hole.r - at.r)]].filter(([x, y]) => x || y).map(([x, y]) => ({ c: at.c + x, r: at.r + y })).filter(t => { const k = key(t.c, t.r), who = unitAt(b, t.c, t.r); return b.terrain[k] !== 'rock' && !b.mines[k] && (!who || who === u); }); return ways[0] ?? { c: at.c, r: at.r };
}
const drafty = (b, u, at) => { if (!b.panes) return 0; const to = drag(b, u, at); return b.terrain[key(to.c, to.r)] === 'breach' ? TEAR * .8 : 0; };

// ---------- Ambush ----------
// Enemies hidden in wrecks. A player's ship that stops within SEARCH tiles finds them. Otherwise they come out at the start of
// the enemy's turn if a ship is within POUNCE tiles, and all of them from turn PATIENCE or once no other enemy is left
export const SEARCH = 2, POUNCE = 4, PATIENCE = 5;
export function spring(b, near, all = false) {
  const out = []; if (!b.hidden?.length) return out;
  b.hidden = b.hidden.filter(h => {
    if (!all && !alive(b, 'player').some(u => dist(u, h) <= near)) return true;
    const free = []; for (let c = h.c - 2; c <= h.c + 2; c++) for (let r = h.r - 2; r <= h.r + 2; r++) { const d = dist(h, { c, r }); if (d <= 2 && c >= 0 && r >= 0 && c < b.cols && r < b.rows && !unitAt(b, c, r) && b.terrain[key(c, r)] !== 'rock' && !b.mines[key(c, r)]) free.push({ c, r, d }); }
    if (!free.length) return true; out.push(enlist(b, h.ship, 'enemy', free.sort((x, y) => x.d - y.d)[0])); return false;
  });
  return out;
}

// ---------- Carriers ----------
// Every few turns a carrier launches ships next to itself, up to a number at once and a total for the battle. Launching
// opens its hangar until its next turn, and an open hangar takes more damage. Once it has none left, the hangar stays open.
export const HANGAR = 1.5;
export const hangarLeft = u => u.launches.total - (u.sent ?? 0);
export function launch(b, u) {
  if (!u.launches || u.hp <= 0) return []; const { ship, count, every, max } = u.launches; if (hangarLeft(u) <= 0) { u.open = true; return []; }
  u.open = false; if ((b.turn - 1) % every) return []; const near = foes(b, u), free = [], out = [], n = Math.min(count, hangarLeft(u), max - alive(b, u.team).filter(x => x.ship === ship).length);
  for (let c = u.c - 2; c <= u.c + 2; c++) for (let r = u.r - 2; r <= u.r + 2; r++) { const at = { c, r }, d = dist(u, at); if (d < 1 || d > 2 || c < 0 || r < 0 || c >= b.cols || r >= b.rows || unitAt(b, c, r) || b.terrain[key(c, r)] === 'rock' || mineFor(b, u, c, r)) continue; free.push({ c, r, d: Math.min(...near.map(f => dist(f, at))) }); }
  free.sort((x, y) => x.d - y.d);
  for (const at of free.slice(0, Math.max(0, n))) out.push(enlist(b, ship, u.team, at, { launched: true }));
  u.sent = (u.sent ?? 0) + out.length; u.open = out.length > 0; return out;
}

// ---------- Grades ----------
// Every ship has a grade for space and one for air (over a planet). An A makes its shots 5% more likely to hit and shots at
// it 5% less likely; a C does the opposite and takes 1 off its movement. B changes nothing
export const GRADES = { A: 5, B: 0, C: -5 }, GRADE_SLOW = 1;
// The time of day over a planet. It changes only the light, not the rules. Never the same twice in a row on one map; none in space
export const TIMES = ['morning', 'afternoon', 'evening', 'night'];
export function pickTime(level, last, random = Math.random) { if (!level.place || level.place === 'space') return null; const can = TIMES.filter(t => t !== last); return can[Math.floor(random() * can.length)]; }
// The weather over a planet, chosen the same way. It changes only the look. A place never gets weather that would hide or copy its own tiles: no fog where there is freezing mist, no snow in the desert
export const WEATHERS = { city: ['clear', 'cloudy', 'rain', 'storm', 'fog'], port: ['clear', 'cloudy', 'rain', 'storm', 'fog'], jungle: ['clear', 'cloudy', 'rain', 'storm'], mountains: ['clear', 'cloudy', 'snow', 'fog'], tundra: ['clear', 'cloudy', 'snow'], desert: ['clear', 'cloudy'], island: ['clear', 'cloudy', 'rain'], ocean: ['clear', 'rain', 'storm'] };
export function pickWeather(level, last, random = Math.random) { const can = WEATHERS[level.place]?.filter(w => w !== last); return can ? can[Math.floor(random() * can.length)] : null; }
export const sky = b => b.air || b.place && b.place !== 'space' ? 'air' : 'space';
export const gradeOf = (b, u) => u.grades?.[sky(b)] ?? 'B';
export const moveOf = (b, u) => Math.max(1, u.move - (gradeOf(b, u) === 'C' ? GRADE_SLOW : 0));
export const gradeEdge = (b, a, t) => GRADES[gradeOf(b, a)] - GRADES[gradeOf(b, t)];

// The steps a ship can take from a tile: to the four next to it, and from a jump gate also straight to its twin
const steps = (b, c, r) => { const out = [[1, 0], [-1, 0], [0, 1], [0, -1]], twin = b.gates?.[key(c, r)]; if (twin) { const [x, y] = twin.split(',').map(Number); out.push([x - c, y - r]); } return out; };
// Tiles a ship can stop on, with the way there. Nebula, city blocks, canopy, mist, sandstorms, fuel depots, ridges, vents, squalls, wreckage, craters and ion storms cost 2; going through a jump gate costs 1; rocks and enemy ships block; friends can be passed; an enemy mine ends the move.
export function reach(b, u, move = moveOf(b, u)) {
  const best = new Map([[key(u.c, u.r), { c: u.c, r: u.r, cost: 0, path: [[u.c, u.r]] }]]), open = [best.get(key(u.c, u.r))];
  while (open.length) {
    open.sort((x, y) => x.cost - y.cost); const at = open.shift(); if (best.get(key(at.c, at.r)) !== at || (at.cost && mineFor(b, u, at.c, at.r))) continue;
    for (const [dc, dr] of steps(b, at.c, at.r)) {
      const c = at.c + dc, r = at.r + dr, k = key(c, r); if (c < 0 || r < 0 || c >= b.cols || r >= b.rows || b.terrain[k] === 'rock') continue;
      const who = unitAt(b, c, r); if (who && who.team !== u.team) continue;
      const cost = at.cost + toll(b, k, dc); if (cost > move || (best.has(k) && best.get(k).cost <= cost)) continue;
      const next = { c, r, cost, path: [...at.path, [c, r]] }; best.set(k, next); open.push(next);
    }
  }
  for (const [k, t] of [...best]) { const who = unitAt(b, t.c, t.r); if (who && who !== u) best.delete(k); }
  return best;
}
export const inRange = (from, w, to) => { const d = dist(from, to); return d >= w.range[0] && d <= w.range[1]; };
export const blocked = (u, w, moved = u.moved) => w.heavy && moved ? "Can't fire after moving" : u.en < w.en ? 'Not enough energy' : '';
// No beam can be fired from inside an ion storm
export const jammed = (b, w, at) => w.kind === 'beam' && b.terrain[key(at.c, at.r)] === 'ion';
export const targets = (b, u, w) => blocked(u, w) || jammed(b, w, u) ? [] : foes(b, u).filter(t => inRange(u, w, t));
export const patients = (b, u) => u.repair ? alive(b, u.team).filter(t => t !== u && t.hp < t.maxHp && dist(u, t) === 1) : [];

// How each kind of weapon does against each class of ship. Frigates are even for all. Nebula does not hide a ship from missiles
export const MATCH = {
  shell: { fighter: { hit: 10, dmg: 1, good: 1 }, capital: { hit: 0, dmg: .8, good: -1 } },
  beam: { fighter: { hit: -15, dmg: 1, good: -1 }, capital: { hit: 0, dmg: 1.2, good: 1 } },
  missile: { corvette: { hit: 10, dmg: 1, good: 1 } },
};
const EVEN = { hit: 0, dmg: 1, good: 0 };
export const match = (w, t) => MATCH[w.kind]?.[t.class] ?? EVEN;
// The class each class hunts, with every weapon: more damage to it
export const PREY = { fighter: 'capital', corvette: 'fighter', frigate: 'corvette', capital: 'frigate' }, HUNT = 1.15;
export const hunts = (a, t) => PREY[a.class] === t.class;
// City blocks cover a ship from every weapon, but a shot that misses it there hits the buildings
export const amongBuildings = (b, t) => b.terrain[key(t.c, t.r)] === 'block';
// How much harder a ship is to hit where it is, for this weapon fired from there. Canopy hides it only from ships that are not
// right next to it, mist from every weapon, and a sandstorm only from beams
export function cover(b, w, t, from) {
  switch (b.terrain[key(t.c, t.r)]) {
    case 'block': return BLOCK_COVER; case 'mist': return MIST_COVER; case 'fuel': return FUEL_COVER; case 'vent': return ASH_COVER; case 'wreck': return WRECK_COVER; case 'ion': return ION_COVER;
    case 'nebula': return w.kind !== 'missile' && !w.sees ? NEBULA_COVER : 0;
    case 'canopy': return dist(from, t) > 1 ? CANOPY_COVER : 0;
    case 'crater': return dist(from, t) > CRATER_NEAR ? CRATER_COVER : 0;   // the rim hides it from far away
    case 'sand': return w.kind === 'beam' ? SAND_COVER : 0;
    case 'squall': return w.kind === 'shell' || w.kind === 'missile' ? SQUALL_COVER : 0;   // the opposite of a sandstorm
    default: return 0;
  }
}

// Front plates: a ship with them takes less damage from the front and more from behind. Diagonals count as front or behind.
// It turns only when it moves or shoots, so one ship can draw its fire while another gets behind it
export function side(from, t) { const x = from.c - t.c, y = from.r - t.r, along = x * t.dir[0] + y * t.dir[1], across = Math.abs(x * t.dir[1]) + Math.abs(y * t.dir[0]); return along >= across ? 'front' : -along >= across ? 'rear' : 'side'; }
export const plate = (from, t) => t.plates?.[side(from, t)] ?? 1;

// ---------- Roles ----------
// Striker: tiles it can move to after attacking
export const dash = (b, u) => u.role === 'striker' && u.hp > 0 ? new Map([...reach(b, u, DASH)].filter(([, t]) => !mineFor(b, u, t.c, t.r))) : new Map();
// Defender: ships that can take a hit for t, strongest first. Each can do it once between its own turns
export const coverers = (b, t) => alive(b, t.team).filter(u => u.id !== t.id && u.role === 'defender' && !u.covered && dist(u, t) === 1).sort((x, y) => y.hp - x.hp);
// Bombard: extra hit on its own turn if it stays where it is
export const steady = (b, a, from = a) => a.role === 'bombard' && b.phase === a.team && !a.moved && from.c === a.c && from.r === a.r ? STEADY : 0;
// High ground: extra hit for shots fired from a ridge
export const height = (b, from) => b.terrain[key(from.c, from.r)] === 'ridge' ? HIGH : 0;
// Support: the ship that helps a aim from this tile, if any
export const helper = (b, a, from = a) => alive(b, a.team).find(u => u.aura && u.id !== a.id && dist(u, from) <= AURA_RANGE) ?? null;

// Fuel tanks hide a ship a little, but a shot that misses it there blows them up. Like a mine, that never destroys a ship
export const blastRisk = (b, t) => b.terrain[key(t.c, t.r)] === 'fuel' ? Math.max(0, Math.min(spared(t, FUEL_BLAST), t.hp - 10)) : 0;

// An energy barrier stops a hit of up to `block` damage completely, for energy. A stronger one breaks through with all its damage and costs no energy.
// Guarding halves the damage first, so it helps the barrier; a critical hit may be too strong for it
export const barred = t => !!t.barrier && t.en >= t.barrier.en;
const critical = n => Math.round(n * 1.5 / 10) * 10;
export function forecast(b, a, w, t, stance = 'counter', from = a) {
  const m = match(w, t);
  let hit = 75 + a.aim + w.hit - t.evade - 3 * (dist(from, t) - 1) + m.hit - cover(b, w, t, from) + steady(b, a, from) + height(b, from) + (helper(b, a, from)?.aura ?? 0) + gradeEdge(b, a, t);
  hit = Math.min(100, Math.max(10, hit)); if (stance === 'evade') hit = Math.max(5, Math.round(hit / 2));
  let dmg = Math.max(w.power * .1, (w.power - t.armor) * m.dmg * (hunts(a, t) ? HUNT : 1) * plate(from, t) * (t.open ? HANGAR : 1) * (fielded(b, t)?.field.cut ?? 1));
  if (stance === 'guard') dmg /= 2; const full = Math.round(dmg / 10) * 10, crit = critical(full), stops = n => barred(t) && n <= t.barrier.block, blocked = stops(full);
  // full: the damage without a barrier. most: what a critical hit does. gain: what the shot is worth to a computer player, because it also wears the barrier down
  return { hit, dmg: blocked ? 0 : full, crit: 5 + Math.max(0, Math.round(a.aim / 2)), full, most: stops(crit) ? 0 : crit, gain: blocked ? full * .25 : full, blocked };
}
const worth = (b, a, w, t, from) => { const f = forecast(b, a, w, t, 'counter', from); return f.hit / 100 * Math.min(f.gain, t.hp); };
export const counterWeapon = (b, t, a, from = a) => t.weapons.filter(w => !blocked(t, w, false) && !jammed(b, w, t) && inRange(t, w, from)).sort((x, y) => worth(b, t, y, a) - worth(b, t, x, a))[0] ?? null;

// One attack and, if the target lives and chose to, its counter. With 'cover' a defender takes the hit instead, guarding,
// and nobody counters. Returns what happened, in order.
export function attack(b, a, w, t, stance = 'counter') {
  const log = [], shoot = (from, weapon, to, how) => {
    const f = forecast(b, from, weapon, to, how), hit = roll(b) < f.hit, crit = hit && roll(b) < f.crit, dmg = !hit ? 0 : crit ? f.most : f.dmg, up = hit && barred(to), stopped = up && !dmg;
    from.en -= weapon.en; from.dir = toward(from, to); to.hp = Math.max(0, to.hp - dmg); log.push({ from: from.id, to: to.id, weapon, stance: how, hit, crit, dmg, hp: to.hp, dead: to.hp === 0 }); if (stopped) { to.en -= to.barrier.en; log.at(-1).barred = to.barrier.en; } else if (up) log.at(-1).broke = true; if (hit && !stopped && weapon.drain && to.hp) { const lost = Math.min(to.en, weapon.drain); to.en -= lost; log.at(-1).drain = lost; }   // some weapons also take energy
    if (!hit && amongBuildings(b, to)) { b.harm++; b.fires[key(to.c, to.r)] = true; log.at(-1).harm = true; }
    if (!hit && b.panes && b.terrain[key(to.c, to.r)] === 'window') { b.terrain[key(to.c, to.r)] = 'breach'; log.at(-1).pane = key(to.c, to.r); }
    if (!hit && b.terrain[key(to.c, to.r)] === 'fuel') { const hurt = blastRisk(b, to); to.hp -= hurt; b.terrain[key(to.c, to.r)] = 'burnt'; b.fires[key(to.c, to.r)] = true; log.at(-1).blast = hurt; }
    if (!to.hp) for (const k in b.mines) if (b.mines[k].by === to.id) delete b.mines[k];   // its mines switch off with it
  };
  const shield = stance === 'cover' && coverers(b, t)[0];
  if (shield) { shield.covered = true; shield.hold = false; shoot(a, w, shield, 'guard'); log[0].cover = t.name; a.done = true; a.hold = t.hold = false; judge(b); return log; }
  const back = stance === 'counter' ? counterWeapon(b, t, a) : null;
  shoot(a, w, t, stance); if (back && t.hp > 0) shoot(t, back, a, 'none');
  a.done = true; a.hold = t.hold = false; judge(b); return log;
}
export function repair(b, u, t) { const hp = Math.min(u.repair, t.maxHp - t.hp); t.hp += hp; u.done = true; return hp; }
// Emergency repair: once a battle, on the ship's own turn, without using it up. The computer keeps it until none of it would be wasted
export const canRescue = u => !!u.rescue && !u.rescued && u.hp > 0 && u.hp < u.maxHp;
export const needsRescue = u => canRescue(u) && u.hp <= u.maxHp * (1 - u.rescue);
export function rescue(u) { if (!canRescue(u)) return 0; const hp = Math.min(Math.round(u.maxHp * u.rescue / 10) * 10, u.maxHp - u.hp); u.hp += hp; u.rescued = true; return hp; }
export function judge(b) {
  const lost = id => id && b.units.filter(u => u.ship === id).every(u => u.hp === 0);
  if (b.base?.hp === 0 || (b.panes && breaches(b).length >= b.panes) || lost(b.lose?.lost) || !alive(b, 'player').length) b.result = 'lost'; else if (lost(b.win?.destroy) || (!alive(b, 'enemy').length && !b.hidden?.length)) b.result = 'won';
  return b.result;
}
// Hand over to the other side: its ships are ready again, regain energy, and refill on supply buoys
export function endPhase(b) {
  const fed = b.phase === 'enemy' ? batteries(b) : []; b.phase = b.phase === 'player' ? 'enemy' : 'player'; if (b.phase === 'player' && ++b.turn > (b.turns ?? Infinity)) b.result = 'lost';   // some battles must be won in a number of turns
  if (b.phase === 'player') fed.push(...burst(b));
  for (const u of alive(b)) u.moved = u.done = false;
  for (const u of alive(b, b.phase).sort((x, y) => y.c - x.c)) { const from = [u.c, u.r], to = b.panes ? drag(b, u) : fall(b, u); if (to.c !== u.c || to.r !== u.r) { u.c = to.c; u.r = to.r; fed.push({ id: u.id, from }); } }   // the lowest ships fall first, which makes room
  for (const u of alive(b, b.phase)) {
    u.covered = false; const at = b.terrain[key(u.c, u.r)]; u.en = Math.max(0, Math.min(u.maxEn, u.en + (at === 'mist' ? -EN_PER_TURN : EN_PER_TURN) + (u.charge ?? 0)));   // freezing mist takes energy instead
    const supply = at === 'supply', hp = Math.min(u.maxHp - u.hp, Math.round(u.maxHp * ((supply ? SUPPLY : 0) + (u.regen ?? 0)) / 10) * 10);
    if (supply) u.en = Math.min(u.maxEn, u.en + 50); if (hp) { u.hp += hp; fed.push({ id: u.id, hp }); }
    if (at === 'breach') { const hurt = Math.max(0, Math.min(spared(u, TEAR), u.hp - 10)); u.hp -= hurt; if (hurt) fed.push({ id: u.id, hp: -hurt, torn: true }); }
    if (at === 'vent' || at === 'heat') { const burn = Math.max(0, Math.min(spared(u, BURN), u.hp - 10)); u.hp -= burn; if (burn) fed.push({ id: u.id, hp: -burn }); }   // hurts, but never destroys
  }
  if (b.phase === 'enemy') spring(b, POUNCE, b.turn >= PATIENCE || !alive(b, 'enemy').length);
  return fed;
}

// ---------- Computer player ----------
const vital = (b, team) => team === 'enemy' ? b.win?.destroy : b.lose?.lost;   // the ship this side must not lose
export function stanceFor(b, t, a, w) {
  const f = forecast(b, a, w, t), d = coverers(b, t)[0];
  if (d) {   // cover a ship that would be lost, or that would suffer much more than the defender
    const g = forecast(b, a, w, d, 'guard'), share = (x, u) => x.hit / 100 * Math.min(x.dmg, u.hp) / u.hp;
    if (g.dmg < d.hp && (f.dmg >= t.hp || share(f, t) * (t.ship === vital(b, t.team) ? 2 : 1) > share(g, d) * 1.8)) return 'cover';
  }
  if (barred(t) && !f.blocked && !counterWeapon(b, t, a) && forecast(b, a, w, t, 'guard').blocked) return 'guard';   // nothing to lose by it, and the barrier holds
  if (f.dmg < t.hp) return 'counter';
  return f.dmg / 2 < t.hp ? 'guard' : 'evade';
}
// The most useful repair in reach
function mend(b, u, tiles) { let r = null; for (const at of tiles) for (const t of alive(b, u.team)) { const need = Math.min(u.repair, t.maxHp - t.hp); if (t !== u && need > 800 && dist(at, t) === 1 && (!r || need > r.need)) r = { to: at, repair: t, need }; } return r; }
// Where a striker goes after attacking: the tile where the other side can hurt it least, and away from them
export function retreat(b, u) {
  const tiles = [...dash(b, u).values()]; if (!tiles.length || !foes(b, u).length) return null; return safest(b, u, tiles);
}
function safest(b, u, tiles, more = () => 0) {
  const others = foes(b, u), danger = at => others.reduce((n, f) => n + Math.max(0, ...f.weapons.map(w => { const d = dist(f, at); if (d > w.range[1] + (w.heavy ? 0 : moveOf(b, f)) || (w.heavy && d < w.range[0])) return 0; const x = forecast(b, f, w, { ...u, c: at.c, r: at.r }, 'counter', { c: at.c, r: at.r + w.range[0] }); return x.hit / 100 * x.dmg; })), 0) - (b.terrain[key(at.c, at.r)] === 'supply' && u.hp < u.maxHp * .8 ? 900 : 0) + (scorched(b, u, at) ? BURN : 0) + (exposed(b, at) ? FLARE.hp : 0) + drafty(b, u, at) + (b.panes && u.team === 'player' && b.terrain[key(at.c, at.r)] === 'window' ? 200 : 0) - 80 * Math.min(...others.map(f => dist(f, at))) + at.cost;
  return tiles.map(at => [danger(at) + more(at), at]).sort((x, y) => x[0] - y[0])[0][1];
}
// One whole turn for a ship, without any pictures (for tests)
export function auto(b, u) {
  if (needsRescue(u)) rescue(u); const p = plan(b, u); moveTo(b, u, p.to.c, p.to.r, p.to.path); if (p.dock) return dock(b, u);
  if (p.target) { attack(b, u, p.weapon, p.target, stanceFor(b, p.target, u, p.weapon)); const to = !b.result && retreat(b, u); if (to) moveTo(b, u, to.c, to.r, to.path); } else if (p.base) strikeBase(b, u, p.weapon); else if (p.work) strikeWork(b, u, p.weapon, p.work); else if (p.repair) repair(b, u, p.repair);
  if (!b.result) { lay(b, u); launch(b, u); }
}
// The best move and action for a ship. One that has already moved (the player can hand over at any time) acts from where it is
export function plan(b, u) {
  let tiles = [...reach(b, u, u.moved ? 0 : moveOf(b, u)).values()], best = null; const port = docksOpen(b) && u.team === 'player' && u.ship === b.dock.ship && tiles.find(t => b.terrain[key(t.c, t.r)] === 'dock'); if (port) return { to: port, dock: true };
  if (b.dock && u.team === 'player' && u.ship === b.dock.ship && foes(b, u).length) {   // the ship that must dock keeps out of harm, and closes in once the ports are about to open
    const ports = Object.keys(b.terrain).filter(k => b.terrain[k] === 'dock').map(k => { const [c, r] = k.split(',').map(Number); return { c, r }; }), pull = b.turn >= b.dock.opens - 1 ? 260 : 40, to = safest(b, u, tiles, at => pull * Math.min(...ports.map(p => dist(p, at)))), fix = u.repair && mend(b, u, [to]); return fix || { to };
  } const ward = u.guard && alive(b, u.team).find(x => x.ship === u.guard);
  if (ward) { const near = tiles.filter(at => dist(at, ward) === 1); if (near.length) tiles = near; }   // a guard stays beside its ship
  for (const at of tiles) for (const w of u.weapons) {
    if (blocked(u, w, u.moved || at.cost > 0) || jammed(b, w, at)) continue;
    if (b.base && u.team === 'enemy' && baseInRange(b, w, at)) { const score = baseDamage(w) * .8 + (baseDamage(w) >= b.base.hp ? 5000 : 0) - w.en * 4 - at.cost * 5 + (SLOW[b.terrain[key(at.c, at.r)]] ? 120 : 0); if (!best || score > best.score) best = { score, to: at, weapon: w, base: true }; }
    for (const t of foes(b, u)) {
      if (!inRange(at, w, t)) continue;
      const f = forecast(b, u, w, t, 'counter', at), deal = f.hit / 100 * Math.min(f.gain, t.hp) + (1 - f.hit / 100) * blastRisk(b, t), back = counterWeapon(b, t, u, at), hurt = back ? forecast(b, t, back, { ...u, c: at.c, r: at.r }) : null;
      let score = deal + (f.dmg >= t.hp ? 900 * f.hit / 100 : 0) - (hurt ? hurt.hit / 100 * hurt.dmg * .35 : 0) - w.en * 4 - at.cost * 5;
      if (SLOW[b.terrain[key(at.c, at.r)]]) score += b.terrain[key(at.c, at.r)] === 'fuel' ? -150 : b.terrain[key(at.c, at.r)] === 'vent' ? -400 : 120; if (scorched(b, u, at)) score -= 400; if (exposed(b, at)) score -= 300; score -= drafty(b, u, at); if (b.panes && u.team === 'player') { if (b.terrain[key(at.c, at.r)] === 'window') score -= 200; if (b.terrain[key(t.c, t.r)] === 'window') score -= (1 - f.hit / 100) * 900; } if (t.ship === vital(b, t.team)) score += 250; score -= (u.mineproof ? 0 : mineFor(b, u, at.c, at.r)?.power ?? 0) * .7;
      if (coverers(b, t).length) score *= .85; if (u.role === 'defender') score += 60 * alive(b, u.team).filter(x => x !== u && dist(x, at) === 1).length; if (u.aura) score += 60 * alive(b, u.team).filter(x => x !== u && dist(x, at) <= AURA_RANGE).length;
      if (!best || score > best.score) best = { score, to: at, weapon: w, target: t };
    }
  }
  if (u.team === 'player') for (const t of standing(b)) for (const at of tiles) { const w = breakers(b, u, t.k, at, u.moved || at.cost > 0)[0]; if (!w) continue; const d = Math.min(t.hp, workDamage(w)), score = d * (t.kind === 'generator' ? 1.1 : .6) + (d >= t.hp ? 500 : 0) - w.en * 4 - at.cost * 5; if (!best || score > best.score) best = { score, to: at, weapon: w, work: t.k }; }
  const fix = u.repair ? mend(b, u, tiles) : null; if (fix && (!best || fix.need * .9 > best.score)) return fix;
  if (best) return best;
  if (u.hold || ward) return { to: tiles[0] };
  // nothing in range (a jump gate with an enemy ship on either end is no way through): take the way that leaves the shortest trip to an enemy, or to the base they came for
  const far = new Map(), open = b.base && u.team === 'enemy' ? b.base.tiles.map(([c, r]) => [c, r, 0]) : foes(b, u).map(t => [t.c, t.r, 0]);   // raiders make for the base
  open.forEach(([c, r]) => far.set(key(c, r), 0));
  while (open.length) { open.sort((x, y) => x[2] - y[2]); const [c, r, d] = open.shift(); for (const [dc, dr] of steps(b, c, r)) { const x = c + dc, y = r + dr, k = key(x, y); if (x < 0 || y < 0 || x >= b.cols || y >= b.rows || b.terrain[k] === 'rock' || (Math.abs(dc) + Math.abs(dr) > 1 && [[c, r], [x, y]].some(p => { const who = unitAt(b, ...p); return who && who.team !== u.team; }))) continue; const n = d + toll(b, k, -dc) + (mineFor(b, u, x, y) ? 4 : 0); if (!far.has(k) || far.get(k) > n) { far.set(k, n); open.push([x, y, n]); } } }
  const trip = t => (far.get(key(t.c, t.r)) ?? 99) + (mineFor(b, u, t.c, t.r) ? 4 : 0) + (scorched(b, u, t) ? 4 : 0) + (exposed(b, t) ? 2 : 0) + (drafty(b, u, t) ? 3 : 0);
  return { to: tiles.sort((x, y) => trip(x) - trip(y) || x.cost - y.cost)[0] };
}
// Returns the damage if the ship set off a mine. A player's ship may also find hidden enemies, which join b.units
export function moveTo(b, u, c, r, path) {
  if (u.c === c && u.r === r) return 0; const [x, y] = path?.at(-2) ?? [u.c, u.r]; u.dir = toward({ c: x, r: y }, { c, r }); u.c = c; u.r = r; u.moved = true;
  const m = mineFor(b, u, c, r), hurt = m ? mineHurt(u, m) : 0; if (m) { u.hp -= hurt; delete b.mines[key(c, r)]; } if (u.team === 'player') spring(b, SEARCH); return hurt;
}
