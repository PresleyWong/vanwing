import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, readFileSync } from 'node:fs';
import * as R from './rules.js'; import * as U from './upgrades.js'; import * as T from './team.js'; import * as L from './layouts.js'; import * as M from './music.js'; import { Guide } from './guide.js'; import * as C from './campaign.js'; import * as Radio from './radio.js';
const read = f => JSON.parse(readFileSync(new URL(f, import.meta.url))), stats = read('ship-stats.json'), ids = read('levels/index.json');
// Three ships that left the game stay here as stand-ins for the tests of the rules, with their last numbers, so tuning a real ship does not disturb those tests
const cast = { ...stats,
  gunship: {"role": "bombard", "class": "fighter", "grades": {"space": "B", "air": "A"}, "hp": 4400, "en": 130, "move": 5, "armor": 600, "evade": 14, "aim": 5, "weapons": [{"name": "Rocket pods", "kind": "missile", "mount": ["rockets"], "power": 2500, "range": [2, 4], "en": 20, "hit": -5}, {"name": "Barrel guns", "kind": "shell", "mount": ["gun"], "power": 2050, "range": [1, 2], "en": 0, "hit": 5}]},
  nave: {"role": "support", "class": "fighter", "grades": {"space": "B", "air": "B"}, "hp": 4200, "en": 140, "move": 5, "armor": 550, "evade": 14, "aim": 0, "repair": 2500, "weapons": [{"name": "Pulse emitters", "kind": "beam", "mount": ["assumed"], "power": 1750, "range": [1, 2], "en": 5, "hit": 5}]},
  mirage: {"role": "striker", "class": "fighter", "grades": {"space": "B", "air": "B"}, "hp": 4700, "en": 150, "move": 6, "armor": 550, "evade": 22, "aim": 10, "weapons": [{"name": "Chin guns", "kind": "shell", "mount": ["gun"], "power": 2150, "range": [1, 3], "en": 5, "hit": 5}, {"name": "Overcharge", "kind": "beam", "mount": ["gun"], "power": 3300, "range": [1, 1], "en": 45, "hit": 5}]}
};
const names = Object.fromEntries(read('shared/ships/ships.json').filter(s => !s.enemy || stats[s.id]).map(s => [s.id, s.name]));
const small = (map, player, enemy, extra) => R.createBattle('t', { map, player, enemy, ...extra }, cast, names, 1), S = (ship, c, r) => ({ ship, at: [c, r] });
// The player picks the ships, so the battles are tested with a different random team each time, as large as allowed
const fleet = T.pool(read('shared/ships/ships.json'), stats), level = (id, seed = 1, layout = '0') => { const l = L.arrange(read(`levels/${id}.json`), layout); let s = seed; const mix = fleet.map(x => [s = (s * 48271 + 11) % 2147483647, x]).sort((x, y) => x[0] - y[0]).map(x => x[1]); return T.deploy(l, T.tidy(l, fleet, mix)); };
const play = (id, seed, layout) => { const b = R.createBattle(id, level(id, seed, layout), stats, names, seed); while (!b.result && b.turn < 40) { for (const u of R.alive(b, b.phase)) { if (u.hp <= 0 || b.result) continue; R.auto(b, u); } if (!b.result) R.endPhase(b); } return b; };

test('every ship has stats, and every weapon can be fired', () => { for (const id in names) { const s = stats[id]; assert.ok(s, id); const guns = read(`shared/ships/${id}/ship.json`).guns.map(g => g.kind); for (const w of s.weapons) { assert.ok(w.range[0] <= w.range[1] && w.en <= s.en, `${id} ${w.name}`); assert.ok(w.mount.some(m => guns.includes(m)), `${id} ${w.name}: no such gun`); } } });
test('levels load and both sides can reach each other', () => { for (const id of ids) { const l = level(id), b = R.createBattle(id, { ...l, player: l.starts.map((at, i) => ({ ship: fleet[i], at })) }, stats, names, 1); assert.ok(l.map.every(r => r.length === b.cols)); b.units.forEach(u => { u.hidden = u.hp; }); const u = b.units[0], n = R.reach({ ...b, mines: {}, units: [u] }, u, 999); b.units.forEach(t => assert.ok(n.has(R.key(t.c, t.r)), t.ship)); } });
test('movement: rocks and enemies block, nebula costs 2, friends can be passed but not stopped on', () => {
  const b = small(['.~..', '.#..', '....'], [S('talon', 0, 0), S('nave', 0, 1)], [S('gunship', 3, 2)]), m = R.reach(b, b.units[0]);
  assert.ok(m.has('1,0')); assert.equal(m.get('1,0').cost, 2); assert.ok(!m.has('2,0')); assert.ok(!m.has('1,1')); assert.ok(!m.has('0,1')); assert.ok(m.has('0,2'));
  const c = small(['...'], [S('harrier', 0, 0)], [S('gunship', 1, 0)]); assert.deepEqual([...R.reach(c, c.units[0]).keys()], ['0,0']);
});
test('heavy weapons and energy', () => { const b = small(['.......'], [S('lancer', 0, 0)], [S('gunship', 4, 0)]), u = b.units[0], w = u.weapons[0]; assert.equal(R.targets(b, u, w).length, 1); u.moved = true; assert.match(R.blocked(u, w), /moving/); u.moved = false; u.en = 10; assert.match(R.blocked(u, w), /energy/); });
test('evade halves the hit chance, guard halves damage, nebula hides', () => { const b = small(['..~'], [S('harrier', 0, 0)], [S('talon', 1, 0)]), [a, t] = b.units, w = a.weapons[0], f = s => R.forecast(b, a, w, t, s); assert.equal(f('guard').dmg, f().dmg / 2); assert.ok(Math.abs(f('evade').hit * 2 - f().hit) <= 1); const h = f().hit; t.c = 2; assert.equal(f().hit, h - 3 - R.NEBULA_COVER); });
test('guns suit fighters, beams suit capital ships, missiles suit corvettes, and frigates are even', () => {
  const b = small(['....'], [S('paladin', 0, 0)], [S('vulture', 2, 0), S('corsair', 1, 0), S('lancer', 3, 0)]), [a, sm, md, lg] = b.units, [beam, gun] = a.weapons, plain = { ...gun, kind: 'none' }, plainBeam = { ...beam, kind: 'none' }, f = (w, t) => R.forecast(b, a, w, t);
  assert.equal(f(gun, sm).hit, f(plain, sm).hit + 10); assert.equal(f(gun, sm).dmg, f(plain, sm).dmg); assert.equal(f(gun, lg).dmg, f(plain, lg).dmg * .8); assert.deepEqual(f(gun, md), f(plain, md));
  assert.equal(f(beam, sm).hit, f(plainBeam, sm).hit - 15); assert.equal(f(beam, lg).dmg, f(plainBeam, lg).dmg * 1.2); assert.deepEqual(f(beam, md), f(plainBeam, md));
  assert.equal(f({ ...gun, kind: 'missile', hit: -20 }, md).hit, f({ ...plain, hit: -20 }, md).hit + 10); md.class = 'frigate'; for (const kind of ['shell', 'beam', 'missile']) assert.deepEqual(f({ ...gun, kind }, md), f(plain, md));
});
test('nebula does not hide a ship from missiles', () => { const b = small(['....~'], [S('gunship', 0, 0)], [S('harrier', 4, 0)]), [a, t] = b.units, hid = R.forecast(b, a, a.weapons[0], t).hit; b.terrain = {}; assert.equal(R.forecast(b, a, a.weapons[0], t).hit, hid); });
test('every ship has a class and every weapon a known kind', () => { for (const id in names) { assert.ok(R.PREY[stats[id].class], id); assert.equal(stats[id].size, undefined); for (const w of stats[id].weapons) assert.ok(['shell', 'beam', 'missile'].includes(w.kind), `${id} ${w.name}`); } });
test('each class does more damage to the one it hunts, and to no other', () => {
  const b = small(['..'], [S('paladin', 0, 0)], [S('gunship', 1, 0)]), [a, t] = b.units, w = { ...a.weapons[1], kind: 'none' }; for (const c in R.PREY) for (const d in R.PREY) { a.class = c; t.class = d; const base = w.power - t.armor; assert.equal(R.forecast(b, a, w, t).dmg, Math.round(base * (R.PREY[c] === d ? R.HUNT : 1) / 10) * 10, `${c} at ${d}`); }
});
test('base hull follows class first and length second, for both sides together', () => {
  const rank = Object.keys(R.PREY), long = id => { if (stats[id].extent) return 1000 + stats[id].extent; const { length, size } = read(`shared/ships/${id}/ship.json`); return size[0] > 2 * length ? size[0] : length; }, all = Object.keys(names).filter(id => stats[id]).sort((x, y) => rank.indexOf(stats[x].class) - rank.indexOf(stats[y].class) || long(x) - long(y));
  for (let i = 1; i < all.length; i++) { const [x, y] = [all[i - 1], all[i]]; assert.ok(stats[x].class === stats[y].class && long(x) === long(y) || stats[x].hp < stats[y].hp, `${x} ${stats[x].hp}, ${y} ${stats[y].hp}`); }
  for (const id of all) if (!stats[id].extent) { const l = long(id); assert.equal(stats[id].class, l <= 40 ? 'fighter' : l <= 60 ? 'corvette' : l <= 86 ? 'frigate' : 'capital', id); }
  assert.ok(stats.andromeda.forms.last.hp >= stats.andromeda.hp);
});
test('a module its ship can no longer use becomes spare', () => { const f = { credits: 0, levels: {}, modules: { gyro: 1, kit: 1 }, fit: { democles: ['gyro', 'kit'] } }; assert.ok(U.refit(f, stats)); assert.equal(U.spare(f, 'gyro'), 1); assert.equal(U.spare(f, 'kit'), 0); assert.ok(!U.refit(f, stats)); });
test('every support ship helps the others, and Siren stays near them, helps their aim and drains energy', () => {
  for (const id in names) if (stats[id].role === 'support') assert.ok(stats[id].repair || stats[id].aura || stats[id].lays || stats[id].launches, id);
  const b = small(['.........', '.........'], [S('siren', 0, 0), S('harrier', 2, 0), S('paladin', 1, 1)], [S('talon', 4, 0)]), [s, h, p, m] = b.units, w = h.weapons[0], near = (h.aim -= 40, R.forecast(b, h, w, m).hit); assert.equal(R.helper(b, h), s); assert.equal(R.helper(b, s), null); s.c = 8; assert.equal(near - R.forecast(b, h, w, m).hit, stats.siren.aura);
  s.c = 0; const at = R.plan(b, s); assert.ok(at.target); assert.ok(R.dist(at.to, h) <= R.AURA_RANGE || R.dist(at.to, p) <= R.AURA_RANGE); s.aim = 200; const was = m.en, log = R.attack(b, s, { ...s.weapons[0], range: [1, 9] }, m, 'guard'); assert.equal(log[0].drain, stats.siren.weapons[0].drain); assert.equal(m.en, was - log[0].drain);
});
test('every ship has one of the four roles', () => { for (const id in names) assert.ok(['striker', 'defender', 'bombard', 'support'].includes(stats[id].role), id); });
test('strikers can move 2 after attacking, others cannot', () => { const b = small(['.....', '.#...'], [S('harrier', 1, 0), S('paladin', 0, 1)], [S('gunship', 3, 0)]), [h, p, m] = b.units; m.hp = 9000; R.attack(b, h, h.weapons[0], m, 'guard'); assert.deepEqual([...R.dash(b, h).keys()].sort(), ['0,0', '1,0', '2,0', '2,1'].sort()); assert.equal(R.dash(b, p).size, 0); h.hp = 0; assert.equal(R.dash(b, h).size, 0); });
test('a defender takes the hit for a neighbour, at half damage, once a turn', () => {
  const b = small(['....'], [S('harrier', 1, 0), S('paladin', 0, 0)], [S('gunship', 3, 0)]), [h, p, m] = b.units, w = m.weapons[1], half = R.forecast(b, m, w, p, 'guard').dmg; b.phase = 'enemy';
  assert.deepEqual(R.coverers(b, h), [p]); assert.deepEqual(R.coverers(b, p), []); const log = R.attack(b, m, w, h, 'cover'); assert.equal(log.length, 1); assert.equal(log[0].to, p.id); assert.equal(log[0].cover, 'Harrier'); assert.equal(h.hp, h.maxHp);
  if (log[0].hit && !log[0].crit) assert.equal(p.hp, p.maxHp - half); assert.deepEqual(R.coverers(b, h), []); R.endPhase(b); assert.deepEqual(R.coverers(b, h), [p]);
});
test('a ship that has already moved acts from where it is when the computer takes over', () => { const b = small(['.......'], [S('lancer', 0, 0)], [S('gunship', 6, 0)]), u = b.units[0]; u.moved = true; assert.equal(R.plan(b, u).to.cost, 0); b.units[1].c = 4; const p = R.plan(b, u); assert.equal(p.to.cost, 0); assert.ok(!p.weapon?.heavy); });
test('a guard stays beside the ship it protects', () => { const b = small(['........', '........'], [S('harrier', 5, 0)], [S('lancer', 0, 0), { ...S('warship', 1, 0), guard: 'lancer' }]), [h, a, w] = b.units; b.phase = 'enemy'; for (let i = 0; i < 3; i++) { const p = R.plan(b, w); R.moveTo(b, w, p.to.c, p.to.r); assert.equal(R.dist(w, a), 1); } a.hp = 0; assert.ok(R.plan(b, w).to); });
test('bombards aim better if they stay put, on their own turn only', () => { const b = small(['......'], [S('gunship', 0, 0)], [S('corsair', 3, 0)]), [g, c] = b.units, w = g.weapons[0], hit = () => R.forecast(b, g, w, c).hit, still = hit(); assert.equal(R.forecast(b, g, w, c, 'counter', { c: 1, r: 0 }).hit, still - R.STEADY + 3); g.moved = true; assert.equal(hit(), still - R.STEADY); g.moved = false; b.phase = 'enemy'; assert.equal(hit(), still - R.STEADY); });
test('a ship with an aim bonus helps ships within 2 tiles, but not itself', () => { const b = small(['.......'], [S('harrier', 2, 0), S('paladin', 0, 0)], [S('gunship', 4, 0)]), [h, s, m] = b.units; s.aura = 10; const near = R.forecast(b, h, h.weapons[0], m).hit; assert.equal(R.helper(b, h), s); assert.equal(R.helper(b, s), null); s.hp = 0; assert.equal(R.forecast(b, h, h.weapons[0], m).hit, near - 10); });
test('an attack is countered unless the target dies, and spends energy', () => { let killed = 0, countered = 0; for (let s = 0; s < 60; s++) { const b = small(['..'], [S('harrier', 0, 0)], [S('gunship', 1, 0)]); b.seed = s; const [a, t] = b.units; if (s % 2) t.hp = 10; const log = R.attack(b, a, a.weapons[0], t); assert.ok(a.done); assert.equal(a.en, 125); if (log[0].dead) { killed++; assert.equal(log.length, 1); assert.equal(b.result, 'won'); } else { countered++; assert.equal(log[1].from, t.id); } } assert.ok(killed && countered); });
test('win and loss by a named ship', () => { const b = small(['....'], [S('paladin', 0, 0)], [S('warship', 3, 0), S('gunship', 2, 0)], { win: { destroy: 'warship' }, lose: { lost: 'paladin' } }); b.units.find(u => u.ship === 'warship').hp = 0; assert.equal(R.judge(b), 'won'); b.result = null; b.units.find(u => u.ship === 'paladin').hp = 0; assert.equal(R.judge(b), 'lost'); });
test('supply buoys heal, repairs stop at full', () => { const b = small(['+..'], [S('nave', 0, 0), S('harrier', 1, 0)], [S('gunship', 2, 0)]), [n, h] = b.units; n.hp = 1000; h.hp = h.maxHp - 100; assert.equal(R.patients(b, n)[0], h); assert.equal(R.repair(b, n, h), 100); R.endPhase(b); R.endPhase(b); assert.equal(n.hp, 1840); assert.equal(b.turn, 2); });
test('front plates: less damage from the front, more from behind, and only a shot or a move turns the ship', () => {
  const b = small(['.....', '.....', '.....', '.....', '.....'], [S('corsair', 2, 4), S('gunship', 2, 0), S('harrier', 4, 2)], [S('shrike', 2, 2)]), [front, behind, flank, s] = b.units, bare = { ...s, plates: null }, f = (a, t) => R.forecast(b, a, a.weapons[0], t).dmg;
  assert.deepEqual(['front', 'rear', 'side'], [front, behind, flank].map(a => R.side(a, s))); assert.equal(R.side({ c: 3, r: 1 }, s), 'rear'); assert.equal(R.side({ c: 3, r: 3 }, s), 'front');
  assert.equal(f(flank, s), f(flank, bare)); assert.ok(Math.abs(f(front, s) - f(front, bare) * .5) <= 10); assert.ok(Math.abs(f(behind, s) - f(behind, bare) * 1.5) <= 10);
  R.attack(b, front, front.weapons[0], s, 'guard'); assert.deepEqual(s.dir, [0, 1]); s.hp = s.maxHp; R.attack(b, behind, behind.weapons[1], s); assert.deepEqual(s.dir, [0, -1]); assert.equal(R.side(front, s), 'rear');
});
test('a mine stops a ship, hurts it once and never destroys it; its own side passes freely', () => {
  const b = small(['......'], [S('harrier', 0, 0)], [S('talon', 5, 0)], { mines: [[2, 0]] }), [h, m] = b.units, way = R.reach(b, h); assert.ok(way.has('2,0')); assert.ok(!way.has('3,0')); assert.ok(R.reach(b, m, 9).has('1,0'));
  assert.equal(R.moveTo(b, h, 2, 0, way.get('2,0').path), 1200); assert.equal(h.hp, h.maxHp - 1200); assert.deepEqual(b.mines, {}); h.hp = 500; b.mines['1,0'] = { team: 'enemy', by: m.id, power: 1200 }; R.moveTo(b, h, 1, 0); assert.equal(h.hp, 10);
});
test('mines can be shot, which uses the ship’s turn', () => { const b = small(['.......'], [S('gunship', 0, 0)], [S('talon', 6, 0)], { mines: [[1, 0], [5, 0]] }), g = b.units[0]; assert.deepEqual([...R.sweepable(b, g).keys()], ['1,0']); assert.equal(R.sweep(b, g, '5,0'), null); assert.ok(R.sweep(b, g, '1,0')); assert.ok(g.done); assert.ok(!b.mines['1,0']); });
test('Talon drops 2 mines a turn up to its limit, and they switch off when it is destroyed', () => {
  const b = small(['.........', '.........', '.........'], [S('harrier', 0, 1)], [S('talon', 5, 1), S('scythe', 8, 0)]), [h, m] = b.units, n = () => Object.keys(b.mines).length; assert.equal(R.lay(b, m).length, 2); assert.equal(n(), 2); for (let i = 0; i < 5; i++) R.lay(b, m); assert.equal(n(), 6); for (const k in b.mines) assert.ok(!R.unitAt(b, ...k.split(',').map(Number)));
  m.hp = 10; h.c = 4; h.aim = 200; for (let i = 0; i < 9 && m.hp; i++) R.attack(b, h, h.weapons[0], m, 'guard'); assert.equal(m.hp, 0); assert.equal(n(), 0); assert.equal(b.result, null);
});
test('Andromeda launches Scythes every other turn, within its limits, and its open hangar takes more damage', () => {
  const b = small(['.........', '.........', '.........'], [S('harrier', 0, 1)], [S('andromeda', 6, 1), S('scythe', 8, 0)]), [h, d, j] = b.units, w = h.weapons[1], dmg = () => R.forecast(b, h, w, d).dmg, shut = dmg(); assert.equal(j.name, 'Scythe 1');
  const out = R.launch(b, d); assert.deepEqual(out.map(u => u.name), ['Scythe 2', 'Scythe 3', 'Scythe 4']); assert.ok(out.every(u => u.hp === u.maxHp && R.dist(u, d) <= 2 && b.units[u.id] === u)); assert.ok(d.open); assert.ok(Math.abs(dmg() - shut * 1.5) <= 10);
  b.turn = 2; assert.equal(R.launch(b, d).length, 0); assert.ok(!d.open); b.turn = 3; assert.equal(R.launch(b, d).length, 2); b.turn = 5; assert.equal(R.launch(b, d).length, 0);   // 6 at once
  for (let t = 7; t < 30; t += 2) { b.turn = t; b.units.forEach(u => { if (u.ship === 'scythe') u.hp = 0; }); R.launch(b, d); } assert.equal(d.sent, 12); assert.ok(d.open); assert.equal(b.units.length, 15);
});
test('a saved carrier battle still launches', () => { const b = JSON.parse(JSON.stringify(small(['.....'], [S('harrier', 0, 0)], [S('andromeda', 3, 0)]))); assert.equal(R.launch(b, b.units[1])[0].name, 'Scythe 1'); });
test('ships of the same kind are numbered', () => { const b = small(['....'], [S('harrier', 0, 0)], [S('scythe', 2, 0), S('scythe', 3, 0)]); assert.deepEqual(b.units.map(u => u.name), ['Harrier', 'Scythe 1', 'Scythe 2']); });
test('a saved battle goes on exactly the same', () => { const b = small(['...'], [S('harrier', 0, 0)], [S('gunship', 1, 0)]), c = JSON.parse(JSON.stringify(b)); assert.deepEqual(R.attack(b, b.units[0], b.units[0].weapons[0], b.units[1]), R.attack(c, c.units[0], c.units[0].weapons[0], c.units[1])); });
// LEVELS=the-den,city-watch plays only those battles, so this slow test can run in several processes at once
test('levels finish when the computer plays both sides', () => { for (const id of process.env.LEVELS?.split(',') ?? ids) { let won = 0, turns = 0; for (let s = 1; s <= 60; s++) { const b = play(id, s * 7919); assert.ok(b.result, `${id} never ended`); won += b.result === 'won'; turns += b.turn; } console.log(`${id}: player side won ${won} of 60, ${(turns / 60).toFixed(1)} turns`); assert.ok(won > 6, `${id} is too hard`); } });
test('upgrades: each level costs more, stops at 5, and needs the credits', () => {
  const f = { credits: 1000, levels: {} }; assert.ok(U.buy(f, 'harrier', 'hull')); assert.ok(U.buy(f, 'harrier', 'hull')); assert.equal(f.credits, 200); assert.ok(!U.buy(f, 'harrier', 'hull')); assert.ok(!U.buy(f, 'harrier', 'aim')); assert.deepEqual([f.credits, f.levels], [200, { harrier: { hull: 2 } }]);
  f.credits = 1e6; while (U.buy(f, 'harrier', 'hull')); assert.equal(U.levelOf(f, 'harrier', 'hull'), 5); assert.equal(U.price(f, 'harrier', 'hull'), null); assert.equal(U.totalOf(f, 'harrier'), 5);
});
test('a ship taken out of the game: its upgrades are paid back and its modules are free again, once', () => {
  const f = { credits: 100, levels: { gone: { hull: 2, aim: 1 }, lancer: { hull: 1 } }, modules: { scope: 1 }, fit: { gone: ['scope', null] } }; assert.equal(U.spare(f, 'scope'), 0); assert.equal(U.retire(f, ['lancer']), true);
  assert.equal(f.credits, 100 + 300 + 500 + 300); assert.deepEqual(f.levels, { lancer: { hull: 1 } }); assert.equal(U.spare(f, 'scope'), 1); assert.equal(U.retire(f, ['lancer']), false);
});
test('ships that went over to the enemy: paid back like ones that are gone', () => {
  const mine = T.pool(read('shared/ships/ships.json'), stats), f = { credits: 0, levels: { manta: { hull: 1 }, corsair: { aim: 2 }, poseidon: { armor: 1 }, wiarus: { hull: 3 }, nave: { hull: 1 }, gunship: { hull: 1 }, mirage: { hull: 1 }, vulture: { hull: 1 }, outrider: { hull: 1 }, siren: { hull: 1 }, pegasus: { hull: 1 } }, modules: { kit: 1 }, fit: { manta: ['kit'] } }; assert.ok(U.retire(f, mine)); assert.equal(f.credits, 300 + 800 + 300 + 1600 + 6 * 300); assert.deepEqual(f.levels, { pegasus: { hull: 1 } }); assert.equal(U.spare(f, 'kit'), 1);
});
test('every upgrade level improves every ship, and the ship list itself is not changed', () => {
  const was = JSON.stringify(stats), sum = s => s.hp + s.armor + s.evade + s.aim + s.move + s.weapons.reduce((n, w) => n + w.power, 0);
  for (const id in names) for (const t in U.TRACKS) for (let n = 0; n < 5; n++) assert.ok(sum(U.upgrade(stats[id], { [t]: n + 1 })) > sum(U.upgrade(stats[id], { [t]: n })), `${id} ${t} ${n}`);
  assert.deepEqual(U.upgrade(stats.pegasus), stats.pegasus); assert.deepEqual(U.upgrade(stats.pegasus, { hull: 'x', aim: -3 }), stats.pegasus); assert.equal(JSON.stringify(stats), was);
});
test('only the player’s ships are upgraded, and the battle remembers with what', () => {
  const l = { map: ['...'], player: [S('gunship', 0, 0)], enemy: [S('gunship', 2, 0)] }, b = R.createBattle('t', l, cast, names, 1, { gunship: { hull: 5, armor: 1 } }), [p, e] = b.units;
  assert.equal(p.maxHp, 5720); assert.equal(p.hp, 5720); assert.equal(p.armor, 640); assert.equal(e.maxHp, 4400); assert.deepEqual(b.fleet, { gunship: { hull: 5, armor: 1 } });
});
test('pay on Easy: destroyed ships pay even after a defeat, launched ones never, and a repeat win pays half', () => {
  const b = small(['.........', '.........', '.........'], [S('harrier', 0, 1)], [S('andromeda', 6, 1), S('scythe', 8, 0)]), l = { reward: 4000 }, [, d, j] = b.units; b.easy = true; R.launch(b, d); b.units.forEach(u => { if (u.ship === 'scythe') u.hp = 0; });
  b.result = 'lost'; assert.deepEqual(U.earnings(b, l, false), { win: 0, kills: 150, city: 0, ships: 1, total: 150 }); d.hp = 0; b.result = 'won'; assert.equal(U.earnings(b, l, false).total, 5250); assert.equal(U.earnings(b, l, true).total, 3250);
  b.easy = false; assert.equal(U.earnings(b, l, false).total, 7875); assert.equal(U.earnings(b, l, true).total, 4875); b.bonus = 1500; assert.equal(U.earnings(b, l, false).city, 1500);
});
test('spoils: destroyed ships are listed by kind, launched ones pay nothing, and Normal pays 50% more than Easy', () => {
  const l = { map: ['.........'], player: [S('harrier', 0, 0)], enemy: [S('scythe', 4, 0), S('scythe', 5, 0), S('shrike', 6, 0), S('talon', 8, 0)] };
  for (const easy of [false, true]) {
    const k = easy ? 1 : 1.5, b = R.createBattle('t', { ...l, easy }, stats, names, 1); assert.deepEqual(U.spoils(b), { list: [], count: 0, total: 0 });
    b.units.slice(0, 4).forEach(u => { u.hp = 0; }); assert.deepEqual(U.spoils(b), { list: [{ ship: 'scythe', count: 2, pay: 300 * k }, { ship: 'shrike', count: 1, pay: 250 * k }], count: 3, total: 550 * k });
    b.units[1].launched = true; assert.equal(U.bounty(b.units[1], easy), 0); assert.equal(U.spoils(b).total, 400 * k);
  }
});
test('every level has a reward', () => { for (const id of ids) assert.ok(read(`levels/${id}.json`).reward > 0, id); });
const garage = (o = {}) => ({ credits: 0, levels: {}, modules: {}, fit: {}, ...o });
test('modules: buy, fit, move and remove, never more than you own', () => {
  const f = garage({ credits: 3500 }); assert.ok(U.buyModule(f, 'scope')); assert.equal(f.credits, 500); assert.ok(!U.buyModule(f, 'scope')); assert.ok(U.fit(f, 'lancer', 1, 'scope')); assert.deepEqual(U.slotsOf(f, 'lancer'), [null, 'scope']);
  assert.ok(!U.fit(f, 'lancer', 0, 'scope')); assert.ok(!U.fit(f, 'gunship', 0, 'scope')); assert.deepEqual(U.holders(f, 'scope'), ['lancer']); U.unfit(f, 'lancer', 'scope'); assert.equal(U.spare(f, 'scope'), 1); assert.ok(U.fit(f, 'gunship', 0, 'scope'));
  U.gain(f, 'cell'); assert.ok(U.fit(f, 'gunship', 0, 'cell')); assert.equal(U.spare(f, 'scope'), 1); assert.ok(U.fit(f, 'gunship', 0, null)); assert.equal(U.spare(f, 'cell'), 1); assert.deepEqual(U.loadout(garage({ levels: { gunship: { hull: 1 } }, fit: { gunship: ['cell', null] } })), { gunship: { hull: 1, modules: ['cell'] } });
});
test('modules change the ship as they say, one of a kind, and more on higher classes', () => {
  const up = (id, ...modules) => U.upgrade(cast[id], { modules }), s = stats.lancer; assert.deepEqual(up('lancer', 'scope').weapons.map(w => w.range), [[3, 7], [1, 4]]); assert.deepEqual(up('mirage', 'scope').weapons.map(w => w.range), [[1, 4], [1, 1]]);
  assert.equal(up('lancer', 'booster', 'booster').move, s.move + 1); assert.equal(up('lancer', 'plating').armor, s.armor + 150); assert.equal(up('lancer', 'plating').move, s.move - 1); assert.equal(up('lancer', 'cell').en, s.en + 60); assert.ok(!up('lancer', 'gyro').weapons.some(w => w.heavy));
  assert.deepEqual(up('harrier', 'gyro', 'nothing'), stats.harrier); const five = ['cell', 'kit', 'scope', 'solar', 'barrier']; for (const [id, n] of [['harrier', 2], ['corsair', 3], ['lancer', 4]]) { assert.equal(U.room(stats[id]), n); assert.deepEqual(up(id, ...five).modules, five.slice(0, n)); }
  const h = stats.harrier, x = up('harrier', 'thrusters', 'afterburner'); assert.deepEqual([x.evade, x.move, x.armor], [h.evade + 10, h.move + 2, h.armor - 100]); assert.deepEqual(up('lancer', 'thrusters', 'afterburner'), s); assert.deepEqual(up('lancer', 'adapter').grades, { space: 'A', air: 'A' }); assert.deepEqual([up('lancer', 'composite').hp, up('lancer', 'composite').armor], [Math.round(s.hp * .11) * 10, s.armor + 60]);
  const c = up('harrier', 'ace'); assert.deepEqual([c.move, c.evade, c.weapons[0].hit], [h.move + 1, h.evade + 10, h.weapons[0].hit + 10]); assert.ok(!U.buyModule(garage({ credits: 1e6 }), 'ace')); assert.equal(h.weapons[0].hit, stats.harrier.weapons[0].hit);
});
test('repair kit, nebula sensor and mine shield work in battle', () => {
  const l = { map: ['.....~'], player: [S('harrier', 2, 0)], enemy: [S('talon', 5, 0)], mines: [[1, 0]] }, go = (...modules) => R.createBattle('t', l, stats, names, 1, { harrier: { modules } });
  let b = go('kit'), h = b.units[0]; h.hp = 1000; R.endPhase(b); assert.equal(h.hp, 1000); assert.deepEqual(R.endPhase(b), [{ id: 0, hp: 320 }]); assert.equal(h.hp, 1320); h.hp = h.maxHp; R.endPhase(b); assert.deepEqual(R.endPhase(b), []);
  const hit = x => R.forecast(x, x.units[0], x.units[0].weapons[1], x.units[1]).hit; assert.equal(hit(go('sensor')), hit(go()) + 20);
  b = go('shield'); h = b.units[0]; assert.equal(R.moveTo(b, h, 1, 0), 0); assert.equal(h.hp, h.maxHp); assert.deepEqual(b.mines, {});
});
test('slots: an old save with 2 slots gains empty ones, and a gap stays a gap', () => {
  const f = garage({ modules: { scope: 1, kit: 1, cell: 1 }, fit: { lancer: ['scope', 'kit'] } }); assert.deepEqual(U.slotsOf(f, 'lancer', 4), ['scope', 'kit', null, null]); assert.ok(U.fit(f, 'lancer', 3, 'cell')); assert.deepEqual(U.slotsOf(f, 'lancer', 4), ['scope', 'kit', null, 'cell']); U.unfit(f, 'lancer', 'kit'); assert.deepEqual(U.loadout(f).lancer.modules, ['scope', 'cell']); assert.equal(U.spare(f, 'kit'), 1);
});
test('energy barrier: blocks weak hits completely for energy, strong ones break through, and guarding helps it', () => {
  const go = (easy, ...modules) => R.createBattle('t', { map: ['....'], player: [S('corsair', 0, 0)], enemy: [S('poseidon', 3, 0)], easy }, stats, names, 1, { corsair: { modules } }), b = go(false, 'barrier'), p = go(false), [c, d] = b.units, w = d.weapons[1], f = (x, s) => R.forecast(x, x.units[1], w, x.units[0], s), full = f(p).dmg, { block, en } = c.barrier;
  const hit = s => { for (;;) { c.hp = c.maxHp; const e = R.attack(b, d, { ...w, range: [1, 9], en: 0, drain: 30 }, c, s)[0]; if (e.hit) return e; } }; d.aim = 500;
  c.barrier.block = full; assert.ok(f(b).blocked); assert.equal(f(b).dmg, 0); assert.equal(f(b).full, full); assert.ok(f(b).most > full);
  c.barrier.block = full * 2; let was = c.en, e = hit('guard'); assert.equal(e.barred, en); assert.equal(e.dmg, 0); assert.equal(e.drain, undefined); assert.equal(c.hp, c.maxHp); assert.equal(c.en, was - en);
  c.barrier.block = full - 10; assert.equal(f(b).dmg, full); assert.ok(f(b, 'guard').blocked); assert.ok(!f(p, 'guard').blocked);
  was = c.en; c.barrier.block = 10; e = hit('guard'); assert.ok(e.broke && !e.barred && e.dmg > 0); assert.equal(c.en, was - 30);
  c.barrier.block = 1e4; c.en = en - 1; assert.equal(f(b).dmg, full); e = hit('guard'); assert.ok(!e.barred && !e.broke && e.dmg > 0); assert.equal(go(true, 'barrier').units[0].barrier.block, block * R.EASY.power);
});
test('solar panel, emergency repair and the wider mine shield work in battle', () => {
  const go = (map, extra, ...modules) => R.createBattle('t', { map, player: [S('harrier', 0, 0)], enemy: [S('talon', 4, 0)], ...extra }, stats, names, 1, { harrier: { modules } }), round = b => { R.endPhase(b); return R.endPhase(b); };
  let b = go(['.....'], {}, 'solar', 'rescue'), h = b.units[0]; h.en = 20; round(b); assert.equal(h.en, 55); assert.ok(!R.canRescue(h)); h.hp = 2401; assert.ok(!R.needsRescue(h)); h.hp = 1000; assert.ok(R.needsRescue(h)); assert.equal(R.rescue(h), 1600); assert.ok(!h.done); assert.equal(R.rescue(h), 0); assert.equal(h.hp, 2600);
  b = go(['v....'], {}, 'shield'); round(b); assert.equal(b.units[0].hp, 4000 - R.BURN / 2); b = go(['.....'], { flare: 2 }, 'shield'); round(b); assert.equal(b.units[0].hp, 4000 - R.FLARE.hp / 2); b = go(['o....'], {}, 'shield'); assert.equal(R.blastRisk(b, b.units[0]), R.FUEL_BLAST / 2);
});
test('modules sell for their full price, only spare ones, and never the ace core', () => {
  const f = garage({ credits: 1500 }); assert.ok(U.buyModule(f, 'barrier')); assert.ok(U.fit(f, 'paladin', 0, 'barrier')); assert.ok(!U.sellModule(f, 'barrier')); U.unfit(f, 'paladin', 'barrier'); assert.ok(U.sellModule(f, 'barrier')); assert.equal(f.credits, 1500); assert.equal(U.spare(f, 'barrier'), 0); assert.ok(!U.sellModule(f, 'barrier')); assert.ok(!U.sellModule(f, 'kit'));
  U.gain(f, 'ace'); assert.ok(!U.sellModule(f, 'ace')); assert.equal(f.credits, 1500); f.credits = 6000; assert.ok(U.buyModule(f, 'fortress') && U.sellModule(f, 'fortress') && U.buyModule(f, 'fortress')); assert.equal(f.credits, 0);
});
test('barrier tiers: each blocks more, Fortress for the same energy as Heavy, one on a ship, and only so many to own', () => {
  const up = (...modules) => U.upgrade(stats.paladin, { modules }), ids = ['barrier', 'heavy', 'fortress']; assert.deepEqual(ids.map(m => [up(m).barrier.block, up(m).barrier.en, up(m).barrier.tier]), [[1000, 15, 1], [2000, 35, 2], [3000, 35, 3]]);
  assert.deepEqual(up('heavy', 'fortress', 'kit').modules, ['heavy', 'kit']); assert.equal(up('heavy', 'fortress').barrier.block, 2000); assert.deepEqual(ids.map(m => R.own(stats.paladin, { modules: [m] }, true).barrier.block), [600, 1200, 1800]);
  const f = garage({ credits: 30000 }); assert.ok(U.buyModule(f, 'heavy') && U.buyModule(f, 'heavy') && U.buyModule(f, 'fortress')); const left = f.credits; assert.ok(!U.buyModule(f, 'heavy') && !U.buyModule(f, 'fortress')); assert.equal(f.credits, left); assert.equal(left, 16000);
  assert.ok(U.fit(f, 'paladin', 0, 'heavy')); assert.ok(!U.fit(f, 'paladin', 1, 'fortress')); assert.ok(U.fit(f, 'paladin', 0, 'fortress')); assert.equal(U.spare(f, 'heavy'), 2); assert.equal(U.spare(f, 'fortress'), 0);
});
test('every battle gives a module that any ship can use', () => { for (const id of ids) { const m = U.MODULES[read(`levels/${id}.json`).module]; assert.ok(m && !m.only, id); } });
test('city blocks: slow to cross, cover from every weapon, and no mines in them', () => {
  const b = small(['..b..'], [S('gunship', 0, 0)], [S('harrier', 4, 0)]), [m, h] = b.units, hits = () => m.weapons.map(w => R.forecast(b, m, w, h).hit); assert.equal(R.reach(b, m).get('2,0').cost, 3);
  h.c = 2; const hid = hits(); b.terrain = {}; assert.deepEqual(hits(), hid.map(x => x + 15)); const c = small(['bbbbb'], [S('harrier', 0, 0)], [S('talon', 3, 0)]); assert.deepEqual(R.lay(c, c.units[1]), []);
});
test('a shot that misses a ship among buildings costs city bonus, others do not', () => {
  const level = { map: ['.b.'], player: [S('harrier', 0, 0)], enemy: [S('talon', 1, 0)], bonus: 400 }; let missed = 0;
  for (let s = 0; s < 40; s++) { const b = R.createBattle('t', level, stats, names, s), [h, m] = b.units; h.aim = -30; const log = R.attack(b, h, h.weapons[0], m), out = log.filter(e => e.to === m.id && !e.hit).length; missed += out; assert.equal(b.harm, out); assert.equal(log.filter(e => e.harm).length, out); }
  assert.ok(missed > 5); const b = R.createBattle('t', level, stats, names, 1); b.harm = 1; b.result = 'won'; assert.equal(U.earnings(b, { reward: 1000 }, false).city, 250); assert.equal(U.earnings(b, { reward: 1000 }, true).city, 125); b.harm = 9; assert.equal(U.cityBonus(b), 0); b.harm = 0; b.result = 'lost'; assert.equal(U.earnings(b, { reward: 1000 }, false).city, 0);
});
test('grades: only the one for this place counts, for both ships, and a C is slower', () => {
  for (const [id, s] of Object.entries(stats)) if (s.hp) for (const p of ['space', 'air']) assert.ok(s.grades?.[p] in R.GRADES, id);
  const at = place => R.createBattle('t', { map: ['......'], place, player: [S('lancer', 0, 0)], enemy: [S('harrier', 4, 0)] }, stats, names, 1), hit = (b, i) => R.forecast(b, b.units[i], b.units[i].weapons[0], b.units[1 - i]).hit, space = at(), city = at('city');
  assert.equal(R.gradeEdge(space, ...space.units), 5); assert.equal(R.gradeEdge(city, ...city.units), -10); assert.equal(hit(space, 0) - hit(city, 0), 15); assert.equal(R.moveOf(space, space.units[0]), stats.lancer.move); assert.equal(R.moveOf(city, city.units[0]), stats.lancer.move - 1);
  assert.equal(Math.max(...[...R.reach(city, city.units[0]).values()].map(t => t.cost)), stats.lancer.move - 1); delete space.place; delete space.units[0].grades; assert.equal(R.gradeEdge(space, ...space.units), 0);   // an older saved battle
});
test('teams: enemy ships cannot come, the ship you must keep always does, as many as there are enemies, and none chosen for the player', () => {
  const levels = ids.map(id => ({ id, ...read(`levels/${id}.json`) })), all = fleet, of = id => levels.find(l => l.id === id); assert.equal(all.length, 12); for (const s of ['tina', 'andromeda', 'scythe', 'siren', 'outrider', 'vulture']) assert.ok(!all.includes(s), s);
  for (const l of levels) { const n = l.enemy.length + (l.ambush?.length ?? 0), can = T.choices(l, all); assert.equal(can.length, 12, l.id); assert.equal(T.limit(l), n, l.id); assert.equal(l.starts.length, 10, l.id); assert.equal(l.player, undefined, l.id); assert.deepEqual(T.tidy(l, all), T.required(l), `${l.id}: nothing is chosen for the player`);
    for (const pick of [can, [...can].reverse(), [can.at(-1)]]) { const team = T.tidy(l, all, pick), b = R.createBattle(l.id, T.deploy(l, team), stats, names, 1); assert.equal(team.length, Math.min(n, new Set([...T.required(l), ...pick]).size), l.id); assert.equal(R.alive(b, 'player').length, team.length); assert.ok(R.alive(b, 'player').length <= R.alive(b, 'enemy').length + b.hidden.length, l.id); } }
  const tiles = [[0, 0], [1, 0]], siege = { lose: { lost: 'paladin' }, starts: tiles, enemy: [S('mundi', 3, 0), S('talon', 4, 0), S('talon', 5, 0)] }; assert.deepEqual(T.tidy(siege, all, ['harrier', 'harrier', 'mundi', 'nothing']), ['paladin', 'harrier']); assert.deepEqual(T.toggle(siege, ['paladin'], 'paladin'), ['paladin']); assert.equal(T.limit(siege), 2);
  const city = of('city-watch'), full = T.tidy(city, all, all), left = all.find(s => !full.includes(s)); assert.deepEqual(T.toggle(city, [], 'mundi'), ['mundi']); assert.deepEqual(T.toggle(city, ['mundi'], 'mundi'), []); assert.deepEqual(T.toggle(city, full, left), full); assert.deepEqual(T.deploy(city, ['mundi', 'harrier']).player, [{ ship: 'mundi', at: city.starts[0] }, { ship: 'harrier', at: city.starts[1] }]);
});
test('easy weakens every enemy, launched ones and mines too, but not your ships or your pay', () => {
  const go = (id, easy) => R.createBattle(id, { ...level(id), easy }, stats, names, 1), mine = b => JSON.stringify(b.units.filter(u => u.team === 'player')), foes = b => b.units.filter(u => u.team === 'enemy');
  for (const id of ids) { const e = go(id, true), n = go(id, false); assert.equal(mine(e), mine(n)); foes(e).forEach((u, i) => { const v = foes(n)[i]; assert.ok(u.hp < v.hp && u.maxHp === u.hp && u.aim < v.aim && u.weapons.every((w, k) => w.power < v.weapons[k].power)); assert.equal(U.bounty(u), U.bounty(v)); }); }
  assert.ok(go('the-den', true).types.scythe.hp < stats.scythe.hp); assert.ok(Object.values(go('raiders-nest', true).mines).every(m => m.power < stats.talon.lays.power)); assert.equal(stats.scythe.full, undefined);
});
test('canopy, mist and sandstorm: slow to cross, no mines in them, and each hides ships in its own way', () => {
  for (const ch of 'fis') { const b = small([`..${ch}..`], [S('gunship', 0, 0)], [S('harrier', 4, 0)]); assert.equal(R.reach(b, b.units[0]).get('2,0').cost, 3); const c = small([ch.repeat(5)], [S('harrier', 0, 0)], [S('talon', 3, 0)]); assert.deepEqual(R.lay(c, c.units[1]), []); }
  const loss = (ch, kind, from) => { const b = small(['...' + ch], [S('gunship', from, 0)], [S('talon', 3, 0)]), [m, t] = b.units, w = { ...m.weapons[0], kind }, hid = R.forecast(b, m, w, t).hit; b.terrain = {}; return R.forecast(b, m, w, t).hit - hid; };
  for (const k of ['shell', 'beam', 'missile']) { assert.equal(loss('f', k, 1), 20); assert.equal(loss('f', k, 2), 0); assert.equal(loss('i', k, 1), 20); assert.equal(loss('i', k, 2), 20); assert.equal(loss('s', k, 1), k === 'beam' ? 30 : 0); }
});
test('freezing mist takes energy at the start of a turn, but never below zero', () => {
  const b = small(['i....'], [S('harrier', 0, 0)], [S('talon', 4, 0)]), h = b.units[0]; h.en = 50; R.endPhase(b); R.endPhase(b); assert.equal(h.en, 35); h.en = 5; R.endPhase(b); R.endPhase(b); assert.equal(h.en, 0); b.terrain = {}; R.endPhase(b); R.endPhase(b); assert.equal(h.en, 15);
});
test('fuel depot: cover from every weapon, and a miss blows it up once, without destroying the ship', () => {
  let missed = 0; for (let s = 0; s < 40; s++) {
    const b = R.createBattle('t', { map: ['.o.'], player: [S('harrier', 0, 0)], enemy: [S('talon', 1, 0)] }, stats, names, s), [h, m] = b.units; h.aim = -30; m.hp = s % 2 ? 900 : m.hp; const was = m.hp, [e] = R.attack(b, h, h.weapons[0], m, 'guard');
    if (e.hit) { assert.equal(e.blast, undefined); assert.equal(b.terrain['1,0'], 'fuel'); } else { missed++; assert.equal(e.blast, Math.min(R.FUEL_BLAST, was - 10)); assert.equal(m.hp, was - e.blast); assert.ok(m.hp > 0 && !b.result); assert.equal(b.terrain['1,0'], 'burnt'); assert.equal(R.blastRisk(b, m), 0); assert.equal(R.cover(b, h.weapons[0], m, h), 0); }
  } assert.ok(missed > 5);
  const b = small(['.o.'], [S('harrier', 0, 0)], [S('talon', 1, 0)]), [h, m] = b.units, hid = R.forecast(b, h, h.weapons[0], m).hit; b.terrain = {}; assert.equal(R.forecast(b, h, h.weapons[0], m).hit - hid, R.FUEL_COVER);
});
test('time of day: random on planets, never twice in a row, none in space, and it changes no rules', () => {
  assert.equal(R.pickTime({}, null), null); const l = { place: 'city' }; for (const last of [undefined, ...R.TIMES]) { const seen = new Set(Array.from({ length: 40 }, (_, i) => R.pickTime(l, last, () => i / 40))); assert.equal(seen.size, last ? 3 : 4); assert.ok(!seen.has(last)); }
  const go = time => R.createBattle('t', { ...level('city-watch'), time }, stats, names, 1), { time: a, ...day } = go('afternoon'), { time: n, ...night } = go('night'); assert.equal(n, 'night'); assert.deepEqual(day, night);
});
test('ridge, vent and squall: slow to cross, no mines, and each has its own effect', () => {
  for (const ch of 'hvr') { const b = small([`..${ch}..`], [S('gunship', 0, 0)], [S('harrier', 4, 0)]); assert.equal(R.reach(b, b.units[0]).get('2,0').cost, 3); const c = small([ch.repeat(5)], [S('harrier', 0, 0)], [S('talon', 3, 0)]); assert.deepEqual(R.lay(c, c.units[1]), []); }
  const gain = (map, kind) => { const b = small([map], [S('gunship', 0, 0)], [S('talon', 3, 0)]), [m, t] = b.units, w = { ...m.weapons[0], kind }; m.aim -= 40; const x = R.forecast(b, m, w, t).hit; b.terrain = {}; return x - R.forecast(b, m, w, t).hit; };
  for (const k of ['shell', 'beam', 'missile']) { assert.equal(gain('h...', k), 15); assert.equal(gain('...h', k), 0); assert.equal(gain('...v', k), -20); assert.equal(gain('...r', k), k === 'beam' ? 0 : -25); }
  const b = small(['v....'], [S('harrier', 0, 0)], [S('talon', 4, 0)]), h = b.units[0]; R.endPhase(b); assert.deepEqual(R.endPhase(b), [{ id: 0, hp: -R.BURN }]); assert.equal(h.hp, h.maxHp - R.BURN); h.hp = 300; R.endPhase(b); R.endPhase(b); assert.equal(h.hp, 10); R.endPhase(b); assert.deepEqual(R.endPhase(b), []);
});
test('a turn limit: the last turn can be played, then the battle is lost', () => {
  const b = small(['.....'], [S('harrier', 0, 0)], [S('talon', 4, 0)], { turns: 2 }), round = () => { R.endPhase(b); R.endPhase(b); }; round(); assert.equal(b.turn, 2); assert.equal(b.result, null); round(); assert.equal(b.result, 'lost'); const c = small(['.....'], [S('harrier', 0, 0)], [S('talon', 4, 0)]); for (let i = 0; i < 30; i++) { R.endPhase(c); R.endPhase(c); } assert.equal(c.result, null);
});
test('wreckage: slow to cross, no mines, 20% cover from every weapon', () => {
  const b = small(['..w..'], [S('gunship', 0, 0)], [S('harrier', 4, 0)]); assert.equal(R.reach(b, b.units[0]).get('2,0').cost, 3); const c = small(['wwwww'], [S('harrier', 0, 0)], [S('talon', 3, 0)]); assert.deepEqual(R.lay(c, c.units[1]), []);
  for (const kind of ['shell', 'beam', 'missile']) { const b = small(['...w'], [S('gunship', 0, 0)], [S('talon', 3, 0)]), [m, t] = b.units, w = { ...m.weapons[0], kind }; m.aim -= 20; const x = R.forecast(b, m, w, t).hit; b.terrain = {}; assert.equal(R.forecast(b, m, w, t).hit - x, R.WRECK_COVER); }
});
test('ambush: hidden enemies are found up close, or come out on the enemy turn', () => {
  const make = (extra = {}) => small(['..........w'], [S('harrier', 0, 0)], [S('scythe', 9, 0)], { ambush: [S('scythe', 10, 0)], ...extra }), wide = () => small(['...........', '......w....'], [S('harrier', 0, 0)], [S('talon', 10, 0)], { ambush: [S('scythe', 6, 1)] });
  let b = make(); assert.equal(b.units[1].name, 'Scythe 1'); assert.equal(b.units.length, 2); b.units[1].hp = 0; R.judge(b); assert.equal(b.result, null); R.endPhase(b); assert.equal(b.units[2].name, 'Scythe 2'); assert.equal(b.hidden.length, 0); assert.ok(!b.units[2].launched); b.units[2].hp = 0; R.judge(b); assert.equal(b.result, 'won');
  b = wide(); R.moveTo(b, b.units[0], 3, 0); assert.equal(b.units.length, 2); R.moveTo(b, b.units[0], 5, 1); assert.equal(b.units.length, 3); assert.deepEqual([b.units[2].c, b.units[2].r], [6, 1]);
  b = wide(); R.moveTo(b, b.units[0], 6, 1); assert.equal(R.dist(b.units[0], b.units[2]), 1);   // on the wreck itself: it comes out beside the ship
  b = wide(); R.moveTo(b, b.units[0], 3, 0); R.endPhase(b); assert.equal(b.units.length, 3);   // 4 tiles away
  b = wide(); for (let i = 0; i < 8; i++) R.endPhase(b); assert.equal(b.turn, 5); assert.equal(b.units.length, 2); R.endPhase(b); assert.equal(b.units.length, 3);   // turn 5
  b = JSON.parse(JSON.stringify(wide())); b.units[1].hp = 0; R.endPhase(b); assert.equal(b.units.length, 3); assert.throws(() => small(['...'], [S('harrier', 0, 0)], [], { ambush: [S('scythe', 2, 0)] }), /no wreck/);
});
test('gravity: climbing costs 2, falling costs 1, and it pulls ships one tile each turn', () => {
  const b = small(['.gggga'], [S('harrier', 2, 0)], [S('talon', 0, 0)]), [h, m] = b.units, way = R.reach(b, h); assert.equal(way.get('1,0').cost, 2); assert.equal(way.get('4,0').cost, 2); assert.equal(way.get('5,0').cost, 3);
  assert.deepEqual(R.endPhase(b), []); assert.equal(h.c, 2); assert.deepEqual(R.endPhase(b), [{ id: 0, from: [2, 0] }]); assert.equal(h.c, 3); assert.equal(h.moved, false); assert.equal(m.c, 0);
  h.c = 4; R.endPhase(b); assert.deepEqual(R.endPhase(b), [{ id: 0, from: [4, 0] }, { id: 0, hp: -R.BURN }]); assert.equal(h.c, 5); R.endPhase(b); assert.deepEqual(R.endPhase(b), [{ id: 0, hp: -R.BURN }]);
});
test('gravity: rocks, mines and ships hold a ship up, and a row of ships falls together', () => {
  const turn = b => { R.endPhase(b); R.endPhase(b); return b.units.filter(u => u.team === 'player').map(u => u.c); }, foe = [S('talon', 0, 1)];
  assert.deepEqual(turn(small(['.gg#', '....'], [S('harrier', 2, 0)], foe)), [2]); assert.deepEqual(turn(small(['.ggg', '....'], [S('harrier', 1, 0), S('nave', 2, 0)], foe)), [2, 3]); assert.deepEqual(turn(small(['.gg+', '....'], [S('harrier', 2, 0), S('nave', 3, 0)], foe)), [2, 3]);
  const b = small(['.ggg', '....'], [S('harrier', 1, 0)], foe); b.mines['2,0'] = { team: 'enemy', by: 1, power: 1200 }; assert.deepEqual(turn(b), [1]);
});

test('Remora repairs a damaged ship next to it, less on Easy', () => {
  const make = easy => small(['..........', '..........'], [S('harrier', 0, 0)], [S('tina', 8, 0), S('shrike', 9, 1)], { easy }), b = make(false), [, t, s] = b.units; b.phase = 'enemy'; s.hp = 1000; const p = R.plan(b, t); assert.equal(p.repair, s); assert.equal(R.dist(p.to, s), 1); R.auto(b, t); assert.equal(s.hp, 1000 + stats.tina.repair); assert.ok(t.done); assert.ok(make(true).units[1].repair < stats.tina.repair);
});
test('a base: enemies fire on it when it is in range, it cannot be entered, and the battle is lost with it', () => {
  const b = small(['mm.......'], [S('harrier', 8, 0)], [S('scythe', 4, 0)], { base: 3000 }), [h, j] = b.units; h.c = 99; b.phase = 'enemy'; assert.deepEqual(b.base.tiles, [[0, 0], [1, 0]]); assert.ok(!R.reach(b, j, 9).has('1,0'));
  const p = R.plan(b, j); assert.ok(p.base); R.moveTo(b, j, p.to.c, p.to.r, p.to.path); const { hurt } = R.strikeBase(b, j, p.weapon); assert.equal(hurt, R.baseDamage(p.weapon)); assert.equal(b.base.hp, 3000 - hurt); assert.ok(j.done); assert.equal(b.result, null);
  b.base.hp = 50; assert.equal(R.strikeBase(b, j, p.weapon).hurt, 50); assert.equal(b.result, 'lost');
  assert.ok(!R.plan(small(['mm....'], [S('scythe', 3, 0)], [S('gunship', 5, 0)], { base: 3000 }), { ...j, team: 'player', c: 3 }).base); assert.equal(small(['...'], [S('harrier', 0, 0)], [S('scythe', 2, 0)]).base, null);
});
test('a raider with nothing in range makes for the base, not for the ships', () => { const b = small(['m...................', '....................'], [S('harrier', 19, 0)], [S('scythe', 12, 1)], { base: 3000 }), j = b.units[1]; j.move = 2; b.units[0].c = 19; assert.ok(R.plan(b, j).to.c < 12); });
test('a crater hides a ship from far away only', () => { const b = small(['.....c'], [S('lancer', 0, 0)], [S('scythe', 5, 0)]), [l, j] = b.units, w = l.weapons[0]; assert.equal(R.cover(b, w, j, { c: 2, r: 0 }), R.CRATER_COVER); assert.equal(R.cover(b, w, j, { c: 3, r: 0 }), 0); });

test('a fortress: generators power the energy field, and it falls with the last one', () => {
  const b = small(['n........', 'n........'], [S('lancer', 1, 0)], [S('poseidon', 6, 0), S('scythe', 8, 0), S('scythe', 8, 1)]), [l, p, near, off] = b.units, w = l.weapons[0], dmg = t => R.forecast(b, l, w, t).dmg, half = dmg(p); assert.equal(R.fielded(b, near), p); assert.equal(R.fielded(b, off), null); assert.ok(!R.reach(b, l, 9).has('0,0'));
  l.c = 4; assert.equal(R.breakers(b, l, '0,0')[0], w); const { hurt } = R.strikeWork(b, l, w, '0,0'); assert.equal(hurt, R.workDamage(w)); assert.ok(l.done); b.works['0,0'].hp = 0; l.c = 1; assert.equal(dmg(p), half); b.works['0,1'].hp = 0; assert.equal(R.fielded(b, p), null); assert.ok(Math.abs(dmg(p) - half * 2) <= 10); assert.equal(R.standing(b).length, 0);
});
test('a turret hits the nearest ship in range at the end of the enemy turn, and never destroys it', () => {
  const b = small(['t.......'], [S('harrier', 2, 0), S('nave', 1, 0)], [S('scythe', 7, 0)]), [h, n] = b.units; assert.ok(!R.endPhase(b).length); const hit = R.endPhase(b); assert.deepEqual(hit, [{ id: n.id, hp: -700, turret: '0,0' }]); assert.equal(h.hp, h.maxHp);
  n.hp = 100; b.phase = 'enemy'; R.endPhase(b); assert.equal(n.hp, 10); b.works['0,0'].hp = 0; b.phase = 'enemy'; assert.ok(!R.endPhase(b).some(x => x.turret)); const e = small(['t...'], [S('harrier', 1, 0)], [S('scythe', 3, 0)], { easy: true }); assert.equal(e.works['0,0'].power, 420);
});

test('jump gates: one step takes a ship to the twin, unless an enemy is on it', () => {
  const b = small(['.1....1.'], [S('nave', 0, 0)], [S('scythe', 7, 0)]), [n, j] = b.units, way = R.reach(b, n); assert.equal(way.get('6,0').cost, 2); assert.deepEqual(way.get('6,0').path, [[0, 0], [1, 0], [6, 0]]); assert.equal(b.terrain['1,0'], 'gate');
  j.c = 6; const shut = R.reach(b, n); assert.ok(!shut.has('6,0')); assert.equal(shut.get('2,0').cost, 2); assert.throws(() => small(['.1..'], [S('nave', 0, 0)], [S('scythe', 3, 0)]), /needs two tiles/);
  const far = small(['.1...............1.'], [S('nave', 18, 0)], [S('talon', 0, 0)]); assert.equal(R.plan(far, far.units[1]).to.c >= 1, true); far.units[1].weapons = []; assert.ok(R.plan(far, far.units[1]).to.c >= 17);
});
test('an ion storm: 15% cover from every weapon, and no beam can be fired from inside it', () => {
  const b = small(['...z'], [S('lancer', 0, 0)], [S('gunship', 3, 0)]), [l, m] = b.units, beam = l.weapons.find(w => w.kind === 'beam'); for (const kind of ['shell', 'beam', 'missile']) assert.equal(R.cover(b, { ...beam, kind }, m, l), R.ION_COVER);
  assert.ok(R.targets(b, l, { ...beam, range: [1, 9] }).length); b.terrain['0,0'] = 'ion'; assert.equal(R.targets(b, l, { ...beam, range: [1, 9] }).length, 0); l.weapons = [{ ...beam, range: [1, 9] }]; assert.equal(R.counterWeapon(b, l, m), null); assert.ok(!R.plan(b, l).target || R.plan(b, l).to.cost > 0);
});
test('the last Andromeda is a form of its own: it launches Scythes, opens its hangar, and its beams drain energy', () => {
  const b = small(['.........', '.........', '.........'], [S('lancer', 8, 1)], [{ ...S('andromeda', 4, 1), form: 'last' }]), [l, m] = b.units, out = R.launch(b, m); assert.equal(out.length, stats.andromeda.forms.last.launches.count); assert.deepEqual([out[0].ship, out[0].name, out[0].launched, m.open], ['scythe', 'Scythe 1', true, true]);
  assert.equal(m.form, 'last'); assert.equal(m.maxHp, stats.andromeda.forms.last.hp); assert.equal(m.forms, undefined); assert.equal(m.class, 'capital'); assert.throws(() => small(['...'], [S('lancer', 0, 0)], [{ ...S('scythe', 2, 0), form: 'last' }]), /no form/);
  m.aim = 200; const was = l.en, log = R.attack(b, m, m.weapons[0], l, 'guard'); assert.equal(log[0].drain, 40); assert.equal(l.en, was - 40); l.en = 10; R.attack(b, m, m.weapons[0], l, 'guard'); assert.equal(l.en, 0);
});
test('the computer goes round a jump gate that is shut', () => { const b = small(['.1.................1.'], [S('nave', 19, 0)], [S('scythe', 1, 0)]); b.units[1].weapons = []; assert.ok(R.plan(b, b.units[1]).to.c > 1); });

test('docking: only the named ship, only on a port, and only once the ports are open', () => {
  const b = small(['d....', '.....'], [S('nave', 1, 0), S('harrier', 1, 1)], [S('talon', 4, 0)], { dock: { ship: 'nave', opens: 3 } }), [n, h] = b.units; n.c = 0; assert.equal(R.canDock(b, n), false); b.turn = 3; assert.equal(R.canDock(b, n), true); h.c = 0; h.r = 0; n.c = 1; assert.equal(R.canDock(b, h), false); assert.equal(R.dock(b, h), false); assert.equal(b.result, null);
  h.c = 1; h.r = 1; assert.ok(R.plan(b, n).dock); R.auto(b, n); assert.equal(b.result, 'won');
});
test('a solar flare hits both sides every third turn, spares the shade and never destroys', () => {
  const b = small(['.y...'], [S('harrier', 0, 0), S('nave', 1, 0)], [S('talon', 4, 0)], { flare: 3 }), [h, n, m] = b.units, round = () => { R.endPhase(b); return R.endPhase(b); }; assert.equal(R.flareIn(b), 2); assert.ok(!round().some(x => x.flare)); assert.equal(R.flareIn(b), 1); h.hp = 100;
  const hit = round().filter(x => x.flare); assert.deepEqual(hit.map(x => x.id), [h.id, m.id]); assert.equal(h.hp, 10); assert.equal(m.hp, m.maxHp - R.FLARE.hp); assert.equal(n.hp, n.maxHp); assert.equal(R.flareIn(b), 3);
});

test('a window breaks when a shot misses a ship over it, and the battle is lost with the last one allowed', () => {
  const make = panes => small(['..x..', '.....'], [S('harrier', 0, 0)], [S('talon', 2, 0)], { panes }), b = make(2), [h, m] = b.units; h.aim = -500; m.weapons = []; let log; for (let i = 0; i < 40 && !log?.[0].pane; i++) { log = R.attack(b, h, h.weapons[0], m, 'guard'); h.done = false; if (log[0].hit) assert.equal(b.terrain['2,0'], 'window'); }
  assert.equal(log[0].pane, '2,0'); assert.equal(b.terrain['2,0'], 'breach'); assert.equal(R.breaches(b).length, 1); assert.equal(b.result, null); b.panes = 1; assert.equal(R.judge(b), 'lost');
});
test('a breach drags ships in, one tile a turn, and batters them without destroying them', () => {
  const b = small(['x......', '.......'], [S('harrier', 2, 0), S('nave', 3, 0)], [S('talon', 6, 1)], { panes: 3 }), [h, n] = b.units, round = () => { R.endPhase(b); return R.endPhase(b); }; b.terrain['0,0'] = 'breach'; assert.deepEqual(round(), [{ id: h.id, from: [2, 0] }]); assert.deepEqual([h.c, n.c], [1, 3]);
  h.hp = 300; assert.deepEqual(round(), [{ id: h.id, from: [1, 0] }, { id: h.id, hp: -290, torn: true }]); assert.equal(h.hp, 10); b.terrain['2,1'] = 'breach'; n.c = 3; n.r = 0; round(); assert.deepEqual([n.c, n.r], [2, 0]); assert.equal(R.sky({ air: true, place: 'space' }), 'air');
});

// ---------- Layouts ----------
const every = f => { for (const id of ids) { const l = read(`levels/${id}.json`); for (const name of L.names(l)) f(L.arrange(l, name), `${id} ${name}`, id, l, name); } };
test('every battle has several layouts, and each keeps the ships, the goal and the size of the first', () => {
  for (const id of ids) { const l = read(`levels/${id}.json`); assert.ok(L.count(l) >= 4, id); for (const x of l.layouts) { assert.equal(x.starts.length, 10, id); assert.equal(x.enemy.length, l.enemy.length, id); assert.equal(x.ambush?.length, l.ambush?.length, id); assert.equal(x.mines?.length, l.mines?.length, id); assert.notDeepEqual(x.map, l.map); } }
  every((l, says, id, first) => { assert.deepEqual(l.enemy.map(e => [e.ship, e.guard, e.hold, e.form]), first.enemy.map(e => [e.ship, e.guard, e.hold, e.form]), says); assert.deepEqual([l.map.length, l.map[0].length], [first.map.length, first.map[0].length], says); for (const ch of 'mntd') { const n = m => m.join('').split(ch).length; assert.equal(n(l.map), n(first.map), `${says}: ${ch}`); } });
});
test('in every layout all ships have a tile of their own and both sides can reach each other', () => every((l, says, id, _, name) => {
  const b = R.createBattle(id, { ...l, player: l.starts.map((at, i) => ({ ship: fleet[i], at })) }, stats, names, 1); assert.equal(b.layout, name); assert.ok(l.map.every(r => r.length === b.cols), says); const u = b.units[0], n = R.reach({ ...b, mines: {}, units: [u] }, u, 999); b.units.forEach(t => assert.ok(n.has(R.key(t.c, t.r)), `${says}: ${t.ship}`));
}));
test('layouts keep the rules that the scenery needs', () => every((l, says, id) => {
  const at = (c, r) => l.map[r]?.[c], tiles = f => l.map.forEach((row, r) => [...row].forEach((ch, c) => f(ch, c, r)));
  if (id === 'glass-sky') for (let c = 0; c < l.map[0].length; c++) { const n = l.map.filter(r => r[c] === 'x').length; assert.ok(n === 0 || n === l.map.length, `${says}: a window runs the whole length`); }
  if (id === 'low-orbit') for (const row of l.map) assert.ok(/a$/.test(row) && !/[ga].*\./.test(row), `${says}: Earth is on the right`);
  if (id === 'colony-run') tiles((ch, c, r) => { if (ch === '#' && r) assert.equal(l.map[r].slice(c, c + 3), '#yy', `${says}: shade lies to the right of a mirror`); if (ch === 'd') assert.equal(r, 0, says); });
  if (id === 'the-quiet') { const [x, y] = l.enemy[0].at; tiles((ch, c, r) => { if ('12'.includes(ch)) assert.ok(Math.max(Math.abs(c - x), Math.abs(r - y)) > 1, `${says}: Andromeda hides a jump gate`); }); }
  if (id === 'harbour-blockade') tiles((ch, c, r) => { if ('o+'.includes(ch)) assert.ok(r > 5, `${says}: depots and pads are on land`); });
}));
test('a mirrored layout is the same battle seen from the other side', () => { const l = read('levels/city-watch.json'), a = L.arrange(l, '1'), m = L.arrange(l, '1m'), w = a.map[0].length; assert.deepEqual(m.map, a.map.map(r => [...r].reverse().join(''))); assert.deepEqual(m.starts, a.starts.map(([c, r]) => [w - 1 - c, r])); assert.deepEqual(m.enemy.map(e => e.at), a.enemy.map(e => [w - 1 - e.at[0], e.at[1]])); assert.ok(!L.names(read('levels/low-orbit.json')).some(L.mirrored)); assert.equal(L.arrange(l, 'nonsense').layout, '0'); });
test('a map never has the same layout twice in a row, except after a defeat', () => { const l = read('levels/city-watch.json'); for (const name of L.names(l)) { const seen = new Set(Array.from({ length: 80 }, (_, i) => L.pick(l, { name }, () => i / 80))); assert.equal(seen.size, L.names(l).length - 2); assert.ok(![...seen].some(n => L.number(n) === L.number(name))); assert.equal(L.pick(l, { name, lost: true }), name); } assert.equal(new Set(Array.from({ length: 80 }, (_, i) => L.pick(l, undefined, () => i / 80))).size, L.names(l).length); assert.equal(L.pick({ map: ['.'] }, { name: '0' }, () => 0), '0'); });
test('the other layouts can be won and finish too', () => { for (const id of process.env.LEVELS?.split(',') ?? ids) for (const name of L.names(read(`levels/${id}.json`)).slice(1)) { let won = 0; for (let s = 1; s <= 10; s++) { const b = play(id, s * 7919, name); assert.ok(b.result, `${id} ${name} never ended`); won += b.result === 'won'; } assert.ok(won > 1, `${id} ${name} is too hard: ${won} of 10`); } });
test('weather suits the place, changes from battle to battle, and is never found in space', () => { assert.equal(R.pickWeather({}, null), null); assert.equal(R.pickWeather({ look: 'moon' }, null), null); for (const id of ids) { const l = read(`levels/${id}.json`); if (!l.place) continue; const all = R.WEATHERS[l.place]; assert.ok(all.includes('clear') && all.length > 1, id); for (const last of [undefined, ...all]) { const seen = new Set(Array.from({ length: 60 }, (_, i) => R.pickWeather(l, last, () => i / 60))); assert.equal(seen.size, all.length - (last ? 1 : 0)); assert.ok(!seen.has(last)); } } });
test('weather changes no rule', () => { const l = level('city-watch', 3), end = weather => { const b = R.createBattle('city-watch', { ...l, weather }, stats, names, 5); assert.equal(b.weather, weather); for (const u of R.alive(b, 'player')) if (!b.result) R.auto(b, u); return b.units.map(u => [u.c, u.r, u.hp]); }; assert.deepEqual(end('clear'), end('storm')); });
test('music: every battle has a theme, every pattern fills a bar, and no tune rubs against its chord', () => {
  for (const id of ids) assert.ok(M.THEMES[M.themeOf({ place: 'space', ...read(`levels/${id}.json`) })], id); const rub = (a, b) => [1, 11].includes(Math.abs(a - b) % 12);
  for (const [name, t] of Object.entries(M.THEMES)) {
    for (const k of ['bass', 'low', 'tap', 'hat', 'foe']) assert.equal(t[k].length, 16, `${name} ${k}`);
    for (const line of [...t.chords, ...t.dark]) { assert.equal(line.length, 4); for (const n of line) { const c = M.chordOf(t, n); assert.equal(M.pitchOf(t, n + 4) - M.pitchOf(t, n), 7, `${name} ${n}`); assert.ok(!c.some((a, i) => c.some((b, j) => i < j && rub(a, b))), `${name} ${n}`); for (const tune of t.tunes) for (const [, step] of tune) assert.ok(!c.some(x => rub(M.settle(M.pitchOf(t, step), c), x)), `${name} ${n} ${step}`); } }
  }
});

test('guide: the last lesson ends it, also when another lesson comes in the same moment', () => {
  const kept = { guide: ['move', 'wait', 'end', 'defend', 'mine'] }, g = Object.assign(Object.create(Guide.prototype), { on: true, store: { get: k => kept[k], set: (k, v) => { kept[k] = v; } }, look: () => ({ b: { turn: 2 } }), hide() {} });
  g.learn('fire'); g.learn('end'); g.learn('wait'); assert.equal(kept.guide, 'done'); assert.equal(g.on, false);
});

// ---------- Campaign ----------
const story = read('story.json');
test('the campaign has every battle once, in the order of the menu, and everyone who speaks has a face', () => {
  assert.deepEqual(C.route(story).map(x => x.id), ids); assert.deepEqual(Object.keys(story.battles), ids); const said = [...Object.values(story.battles).flatMap(x => { assert.ok(x.before.length && x.after.length); return [...x.before, ...x.after]; }), ...story.ending];
  for (const [who, text] of said) { assert.ok(story.cast[who], who); assert.ok(text.length > 0 && text.length < 160, text); } for (const who in story.cast) { assert.ok(existsSync(new URL(`faces/${who}.webp`, import.meta.url)), who); assert.ok(said.some(s => s[0] === who), who); }
});
test('battles count in any order, and the next one is the first that is not won', () => {
  assert.equal(C.next(story, []), ids[0]); assert.equal(C.next(story, [ids[0], ids[5]]), ids[1]); assert.equal(C.count(story, [ids[0], ids[5], 'picket-line']), 2); assert.equal(C.next(story, ids), undefined);
  assert.equal(C.progress(story, ids.slice(0, 3)), 'Chapter 2 of 4. 3 of 17 battles won'); assert.equal(C.progress(story, ids), '17 of 17 battles won');
  assert.ok(C.lines(story, ids[0], []).every(l => l.when === 'before')); assert.ok(C.lines(story, ids[0], [ids[0]]).some(l => l.when === 'after'));
});
test('the route fits its page at every width, and no two battles touch', () => {
  for (const width of [300, 366, 700, 1059, 1060, 1240, 1280]) { const { stops, height } = C.place(story, width); assert.equal(stops.length, ids.length); for (const s of stops) assert.ok(s.x >= 38 && s.x <= width - 38 && s.y >= 38 && s.y <= height - 38, `${s.id} at ${width}`);
    stops.forEach((a, i) => stops.slice(i + 1).forEach(b => assert.ok(Math.hypot(a.x - b.x, a.y - b.y) > 84, `${a.id} and ${b.id} at ${width}`))); }
});

// ---------- Crew lines ----------
const voices = read('voices.json');
test('crew lines: every ship of the player has a person with a face and lines for every moment', () => {
  const ships = read('shared/ships/ships.json').filter(s => !s.enemy && stats[s.id]).map(s => s.id); assert.deepEqual(Object.keys(voices).filter(s => !voices[s].enemy).sort(), ships.sort());
  for (const [ship, v] of Object.entries(voices)) { assert.ok(stats[ship], ship); assert.ok(existsSync(new URL(`faces/${v.who}.webp`, import.meta.url)), v.who); assert.equal(story.cast[v.who]?.name ?? v.name, v.name); for (const k of ['fire', 'kill', 'hurt', 'dodge', 'lost', ...(v.enemy ? [] : ['block'])]) assert.ok(v.lines[k]?.length, `${ship} ${k}`); }
});
test('crew lines: one line at most, at the right moment, and always when a ship is destroyed', () => {
  const units = [{ ship: 'paladin' }, { ship: 'shrike' }, { ship: 'andromeda' }, { ship: 'andromeda', form: 'last' }], pick = (e, o) => Radio.pick(voices, [].concat(e), units, { chance: 1, random: () => .99, ...o }), hit = { from: 1, to: 0, hit: true };
  assert.equal(pick(hit).kind, 'hurt'); assert.equal(pick({ ...hit, barred: 15 }).kind, 'block'); assert.equal(pick({ ...hit, hit: false }).kind, 'dodge'); assert.equal(pick(hit).at, 'hit'); assert.equal(pick(hit, { brief: true }), null); assert.equal(pick({ from: 0, to: 1, hit: true }).at, 'fire');
  assert.equal(pick(hit, { chance: 0 }), null); assert.equal(pick({ ...hit, dead: true }, { chance: 0 }).kind, 'lost'); assert.equal(pick({ from: 0, to: 1, hit: true, dead: true }, { chance: 0 }).kind, 'kill'); assert.equal(pick({ from: 0, to: 2, hit: true, dead: true }).who, 'varga');
  assert.equal(pick({ from: 0, to: 3, hit: true, dead: true }).who, 'moreau'); assert.deepEqual(Radio.speakers(voices, units), ['moreau', 'varga']); assert.deepEqual(Radio.speakers(voices, [units[3]]), []);
  const a = pick(hit).text; assert.notEqual(pick(hit).text, a);
});
