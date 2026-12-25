// Money, ship upgrades and modules: plain rules, no page, so they can be tested with `npm test`.
// The player's fleet is { credits, levels: { paladin: { hull: 2, aim: 1 }, ... }, modules: { scope: 2 }, fit: { lancer: ['scope', null] } }:
// levels bought, modules owned, and what is in each ship's slots.
import { HARM } from './rules.js';
export const COST = [300, 500, 800, 1200, 1700];   // credits for level 1 to 5
export const MAX = COST.length;
export const TRACKS = {   // what level n does to a copy of the ship's stats
  hull: { name: 'Hull', add: (s, n) => { s.hp = Math.round(s.hp * (1 + .06 * n) / 10) * 10; } },
  armor: { name: 'Armor', add: (s, n) => { s.armor += 40 * n; } },
  engine: { name: 'Engine', add: (s, n) => { s.evade += 2 * n; if (n >= MAX) s.move += 1; } },
  aim: { name: 'Aim', add: (s, n) => { s.aim += 2 * n; } },
  weapons: { name: 'Weapons', add: (s, n) => { for (const w of s.weapons) w.power = Math.round(w.power * (1 + .03 * n) / 10) * 10; } },
};
export const SLOTS = { fighter: 2, corvette: 3, frigate: 4, capital: 4 };   // module slots by ship class
export const room = stats => SLOTS[stats.class];
const light = s => s.class === 'fighter' || s.class === 'corvette', surer = (s, n) => { for (const w of s.weapons) w.hit += n; };
const barrier = (tier, name, block, en) => s => { s.barrier = { block, en, tier, name }; };   // tier sets the look of its shield (shield.js)
export const MODULES = {   // price in credits. A ship can hold one of each kind; `only` limits which ships can use it. One without a price is not for sale: `from` says how to get it. `limit` is the most the player can own, and a ship can hold only one of a `group`
  kit: { name: 'Repair kit', price: 1500, says: 'Restores 8% hull at the start of each turn', add: s => { s.regen = .08; } },
  scope: { name: 'Long scope', price: 3000, says: '+1 range for weapons that reach 2 tiles or more', add: s => { for (const w of s.weapons) if (w.range[1] > 1) w.range[1] += 1; } },
  booster: { name: 'Booster', price: 1500, says: '+1 movement', add: s => { s.move += 1; } },
  plating: { name: 'Heavy plating', price: 1200, says: '+150 armor, but −1 movement', add: s => { s.armor += 150; s.move = Math.max(1, s.move - 1); } },
  gyro: { name: 'Gyro mount', price: 2500, says: 'Heavy weapons can fire after moving', only: s => s.weapons.some(w => w.heavy), add: s => { for (const w of s.weapons) delete w.heavy; } },
  sensor: { name: 'Nebula sensor', price: 1000, says: '+5% to hit, and nebula does not hide ships from it', add: s => { surer(s, 5); for (const w of s.weapons) w.sees = true; } },
  cell: { name: 'Energy cell', price: 800, says: '+60 energy', add: s => { s.en += 60; } },
  shield: { name: 'Mine shield', price: 800, says: 'Mines do no damage. Flares, vents, fuel explosions and breaches do half', add: s => { s.mineproof = s.hardy = true; } },
  targeting: { name: 'Targeting computer', price: 2000, says: '+10% to hit and +5% critical', add: s => { s.aim += 10; } },
  thrusters: { name: 'Side thrusters', price: 1500, says: '+10 evade. Fighters and corvettes only', only: light, add: s => { s.evade += 10; } },
  afterburner: { name: 'Afterburner', price: 2500, says: '+2 movement, but −100 armor. Fighters and corvettes only', only: light, add: s => { s.move += 2; s.armor = Math.max(0, s.armor - 100); } },
  barrier: { name: 'Energy barrier', price: 2000, says: 'Blocks a hit of up to 1,000 damage completely for 20 energy (600 on Easy, where enemies hit less hard). A stronger hit breaks through', group: 'barrier', add: barrier(1, 'Energy barrier', 1000, 20) },
  heavy: { name: 'Heavy barrier', price: 4000, says: 'Blocks a hit of up to 2,000 damage completely for 40 energy (1,200 on Easy). One barrier per ship. You can own 2', group: 'barrier', limit: 2, add: barrier(2, 'Heavy barrier', 2000, 40) },
  fortress: { name: 'Fortress barrier', price: 7000, says: 'Blocks a hit of up to 4,000 damage completely for 80 energy (2,400 on Easy). One barrier per ship. You can own 1', group: 'barrier', limit: 1, add: barrier(3, 'Fortress barrier', 4000, 80) },
  composite: { name: 'Composite armor', price: 2000, says: '+10% hull and +60 armor', add: s => { s.hp = Math.round(s.hp * 1.1 / 10) * 10; s.armor += 60; } },
  solar: { name: 'Solar panel', price: 800, says: '+20 energy at the start of each turn', add: s => { s.charge = 20; } },
  adapter: { name: 'Terrain adapter', price: 2500, says: 'Grade A in both space and air', add: s => { s.grades = { space: 'A', air: 'A' }; } },
  rescue: { name: 'Emergency repair', price: 3000, says: 'Once per battle, restores 40% hull without using the ship’s turn', add: s => { s.rescue = .4; } },
  ace: { name: 'Ace core', from: 'Won in the last battle, The Quiet', says: '+1 movement, +10% to hit and +10 evade', add: s => { s.move += 1; surer(s, 10); s.evade += 10; } },
};
export const fits = (m, stats) => MODULES[m].only?.(stats) ?? true;
export const rival = (list, m) => MODULES[m].group ? list.find(x => x && x !== m && MODULES[x]?.group === MODULES[m].group) : undefined;   // a module that can't be on the same ship as m
const clamp = n => Math.min(MAX, Math.max(0, Math.floor(n) || 0));
export const levelOf = (fleet, ship, track) => clamp(fleet.levels[ship]?.[track]);
export const totalOf = (fleet, ship) => Object.keys(TRACKS).reduce((n, t) => n + levelOf(fleet, ship, t), 0);
// levels may also hold modules: ['scope'], as loadout() gives them
export function upgrade(stats, levels = {}) {
  const s = structuredClone(stats); for (const t in TRACKS) TRACKS[t].add(s, clamp(levels?.[t]));
  const fitted = [...new Set(levels?.modules ?? [])].filter(m => MODULES[m] && fits(m, stats)).filter((m, i, all) => !rival(all.slice(0, i), m)).slice(0, room(stats)); for (const m of fitted) MODULES[m].add(s); if (fitted.length) s.modules = fitted; return s;
}
export const price = (fleet, ship, track) => COST[levelOf(fleet, ship, track)] ?? null;   // null at the top level
export function buy(fleet, ship, track) {
  const cost = price(fleet, ship, track); if (cost === null || cost > fleet.credits) return false;
  fleet.credits -= cost; (fleet.levels[ship] ??= {})[track] = levelOf(fleet, ship, track) + 1; return true;
}

// ---------- Modules ----------
// What is in each slot. size is how many the ship has, room(stats); without it only the slots used so far
export const slotsOf = (fleet, ship, size = 0) => Array.from({ length: Math.max(size, fleet.fit[ship]?.length ?? 0) }, (_, i) => fleet.fit[ship]?.[i] ?? null);
export const holders = (fleet, m) => Object.keys(fleet.fit).filter(s => fleet.fit[s].includes(m));   // ships that carry one
export const spare = (fleet, m) => (fleet.modules[m] ?? 0) - holders(fleet, m).length;
export const gain = (fleet, m) => { fleet.modules[m] = (fleet.modules[m] ?? 0) + 1; };
export const full = (fleet, m) => (fleet.modules[m] ?? 0) >= (MODULES[m].limit ?? Infinity);   // the player owns as many as allowed
export function buyModule(fleet, m) { if (!MODULES[m].price || full(fleet, m) || MODULES[m].price > fleet.credits) return false; fleet.credits -= MODULES[m].price; gain(fleet, m); return true; }
// A spare module sells for its full price, also one that was won. One without a price can't be sold
export function sellModule(fleet, m) { if (!MODULES[m].price || spare(fleet, m) < 1) return false; fleet.credits += MODULES[m].price; fleet.modules[m]--; return true; }
// Put a spare module in a slot, or null to empty it. What was there becomes spare
export function fit(fleet, ship, slot, m) { const now = slotsOf(fleet, ship, slot + 1); if (m && (now.includes(m) || rival(now.filter((_, i) => i !== slot), m) || spare(fleet, m) < 1)) return false; now[slot] = m; fleet.fit[ship] = now; return true; }
export function unfit(fleet, ship, m) { fleet.fit[ship] = slotsOf(fleet, ship).map(x => x === m ? null : x); }
// Ships the player no longer commands (taken out of the game, or gone over to the enemy): ships lists those that stay. The credits spent on their upgrades come back, and their modules are free again. True if there was anything to do
export function retire(fleet, ships) {
  const gone = [...new Set([...Object.keys(fleet.levels), ...Object.keys(fleet.fit)])].filter(s => !ships.includes(s));
  for (const s of gone) { for (const t in TRACKS) for (let n = levelOf(fleet, s, t); n > 0; n--) fleet.credits += COST[n - 1]; delete fleet.levels[s]; delete fleet.fit[s]; } return gone.length > 0;
}
// Modules a ship can no longer use, because its numbers changed, become spare again. True if there were any
export function refit(fleet, stats) { let any = false; for (const s in fleet.fit) if (stats[s]) for (const m of slotsOf(fleet, s)) if (m && MODULES[m] && !fits(m, stats[s])) { unfit(fleet, s, m); any = true; } return any; }
// What a battle needs to know: { lancer: { hull: 1, modules: ['scope'] } }
export function loadout(fleet) { const out = {}; for (const ship of new Set([...Object.keys(fleet.levels), ...Object.keys(fleet.fit)])) { const modules = slotsOf(fleet, ship).filter(Boolean); out[ship] = { ...fleet.levels[ship], ...(modules.length && { modules }) }; } return out; }

// What a finished battle pays. Destroyed ships pay even if you lose. Ships launched during the battle pay nothing, so
// there is no point in letting a carrier live to collect more. A battle you have already won pays half its reward and bonus.
// Normal pays more than Easy, for winning and for each destroyed ship (not for the city bonus, which depends on the player's own care).
export const NORMAL_PAY = 1.5;
const rate = easy => easy ? 1 : NORMAL_PAY;
export const bounty = (u, easy) => u.launched ? 0 : Math.round((u.full ?? u.maxHp) / 1000) * 50 * rate(easy);
// The enemy ships destroyed so far that pay, by kind: [{ ship, count, pay }], and their total
export function spoils(b) {
  const kinds = {}; for (const u of b.units) if (u.team === 'enemy' && u.hp <= 0 && bounty(u, b.easy)) { const k = kinds[u.ship] ??= { ship: u.ship, count: 0, pay: 0 }; k.count++; k.pay += bounty(u, b.easy); }
  const list = Object.values(kinds).sort((x, y) => y.pay - x.pay); return { list, count: list.reduce((n, k) => n + k.count, 0), total: list.reduce((n, k) => n + k.pay, 0) };
}
export const reward = (level, wonBefore, easy) => level.reward * rate(easy) / (wonBefore ? 2 : 1);
// What is left of the bonus for keeping a city safe
export const cityBonus = b => Math.max(0, (b.bonus ?? 0) - HARM * (b.harm ?? 0));
export function earnings(b, level, wonBefore) {
  const down = spoils(b), win = b.result === 'won' ? reward(level, wonBefore, b.easy) : 0, kills = down.total, city = b.result === 'won' ? cityBonus(b) / (wonBefore ? 2 : 1) : 0;
  return { win, kills, city, ships: down.count, total: win + kills + city };
}
