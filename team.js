// Which ships the player brings to a battle: plain rules, no page, so they can be tested with `npm test`.
// The player picks every ship: nothing is chosen for them, except a ship the battle is lost without. As many can come as there are
// enemies on the map. `starts` in a level file lists the starting tiles; ships take them in the order they were picked.
export const pool = (ships, stats) => ships.filter(s => !s.enemy && stats[s.id]).map(s => s.id);   // every ship the player commands: all in ships.json that are not enemies and have battle stats
// Each ship is one of a kind, so one that fights for the enemy here cannot come
export const choices = (level, ships) => ships.filter(s => !level.enemy.some(e => e.ship === s));
export const required = level => level.lose?.lost ? [level.lose.lost] : [];
export const foes = level => level.enemy.length + (level.ambush?.length ?? 0);   // hidden ones count too; ships launched during the battle do not
export const limit = level => Math.min(foes(level), level.starts.length);   // how many ships can come
// A saved choice made safe: no unknown or repeated ships, not too many, and the required ones in it
export function tidy(level, ships, saved) {
  const can = choices(level, ships), must = required(level), rest = [...new Set(Array.isArray(saved) ? saved : [])].filter(s => can.includes(s) && !must.includes(s));
  return [...must, ...rest].slice(0, limit(level));
}
// Add or remove a ship. Returns the same team if that is not allowed
export function toggle(level, team, ship) { if (team.includes(ship)) return required(level).includes(ship) ? team : team.filter(s => s !== ship); return team.length < limit(level) ? [...team, ship] : team; }
// The level with this team in it
export const deploy = (level, team) => ({ ...level, player: team.map((ship, i) => ({ ship, at: level.starts[i] })) });
