// Each battle has several layouts, so a map is not the same every time: plain rules, no page, so they can be tested with `npm test`.
// A level file holds its first layout itself (`map`, `starts`, and where each enemy is). `layouts` lists the others: each has its own `map` and `starts`, and
// `enemy`, `ambush` and `mines` as lists of tiles, in the order of the level's own lists. The ships, the goal and the pay never change.
// A layout's name is its number, with an m if it is mirrored left to right: '0', '0m', '1', '1m'... `"flip": false` in a level file: never mirrored, because
// something there works in one direction only (Earth pulls to the right, sunlight comes from the left).
export const count = level => 1 + (level.layouts?.length ?? 0);
export const names = level => Array.from({ length: count(level) }, (_, i) => level.flip === false ? [`${i}`] : [`${i}`, `${i}m`]).flat();
export const number = name => parseInt(name ?? 0) || 0;
export const mirrored = name => `${name ?? ''}`.endsWith('m');
// The level as it is in one layout
export function arrange(level, name) {
  if (!names(level).includes(name)) name = '0'; const x = level.layouts?.[number(name) - 1], w = level.map[0].length, side = ([c, r]) => mirrored(name) ? [w - 1 - c, r] : [c, r], put = (list, tiles) => list?.map((p, i) => ({ ...p, at: side(tiles?.[i] ?? p.at) }));
  const out = { ...level, layout: name, map: (x?.map ?? level.map).map(row => mirrored(name) ? [...row].reverse().join('') : row), starts: (x?.starts ?? level.starts).map(side), enemy: put(level.enemy, x?.enemy) };
  if (level.ambush) out.ambush = put(level.ambush, x?.ambush); if (level.mines) out.mines = (x?.mines ?? level.mines).map(side); return out;
}
// A random layout, not the number this map had last. After a defeat (`last.lost`) the same one comes back, so what the player learned still helps
export function pick(level, last, random = Math.random) {
  const all = names(level); if (last?.lost && all.includes(last.name)) return last.name; const can = all.filter(n => !last || number(n) !== number(last.name)), from = can.length ? can : all; return from[Math.floor(random() * from.length)];
}
