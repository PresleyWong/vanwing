// What the captains and pilots say in an attack scene. voices.json has the lines, by ship. No page elements here, so the tests can read it
export const CHANCE = .5;   // how often somebody speaks when no ship is destroyed
const said = new Map();   // the last line of each kind for each person, so nobody repeats it at once

const voice = (voices, u) => u && u.form !== 'last' ? voices[u.ship] : undefined;   // in the last battle, nobody is left aboard Andromeda
export const speakers = (voices, units) => [...new Set(units.map(u => voice(voices, u)?.who).filter(Boolean))];

// One line for a scene, or nothing. log: the shots from R.attack; units: by id; brief: a short scene, with time only for the first shot and the end of a ship.
// It gives the shot it belongs to, and if it is said when that shot is fired or when it lands
export function pick(voices, log, units, { brief = false, chance = CHANCE, random = Math.random } = {}) {
  const all = [], end = [], add = (list, e, id, kind) => { const v = voice(voices, units[id]); if (v?.lines[kind]) list.push({ e, v, kind }); };
  for (const e of log) {
    if (e.dead) { add(end, e, e.to, 'lost'); add(end, e, e.from, 'kill'); continue; }
    add(all, e, e.from, 'fire'); if (!brief) add(all, e, e.to, !e.hit ? 'dodge' : e.barred ? 'block' : 'hurt');
  }
  const one = list => list[Math.min(list.length - 1, Math.floor(random() * list.length))], got = end[0] ?? (all.length && random() < chance ? one(all) : null); if (!got) return null;   // the crew of a lost ship speaks before the one that hit it
  const { e, v, kind } = got, key = v.who + kind, lines = v.lines[kind], text = one(lines.length > 1 ? lines.filter(l => l !== said.get(key)) : lines); said.set(key, text);
  return { e, at: kind === 'fire' ? 'fire' : 'hit', kind, who: v.who, name: v.name, enemy: !!v.enemy, text };
}
