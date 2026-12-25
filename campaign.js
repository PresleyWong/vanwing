// The campaign: the battles of levels/index.json as a route in chapters, with what the crew says (story.json). Nothing is locked, and no rules change.
// No page elements in here, so rules.test.js can test it; main.js draws the page and the speech box
export const route = story => story.chapters.flatMap((c, chapter) => c.battles.map(id => ({ id, chapter })));
// The first battle of the route that is not won yet, or nothing
export const next = (story, won) => route(story).find(x => !won.includes(x.id))?.id;
export const count = (story, won) => route(story).filter(x => won.includes(x.id)).length;
export function progress(story, won) {
  const all = route(story), now = all.find(x => !won.includes(x.id)); return `${now ? `Chapter ${now.chapter + 1} of ${story.chapters.length}. ` : ''}${count(story, won)} of ${all.length} battles won`;
}
// What is said about a battle on the campaign page. A battle that is won also has what was said after it
export const lines = (story, id, won) => ['before', ...(won.includes(id) ? ['after'] : [])].flatMap(when => story.battles[id][when].map(([who, text]) => ({ who, text, when })));
// Where everything stands on a page this wide: from left to right in two rows, or from top to bottom on a narrow page.
// The names stand outside the two rows, so the line between the battles never runs through them
export function place(story, width) {
  const all = route(story), wide = width >= 1060, stops = [], heads = []; let y = 0, was = -1;
  const GAP = .6, step = (width - 116) / (all.length - 1 + GAP * (story.chapters.length - 1));
  all.forEach(({ id, chapter }, i) => {
    if (wide) { const x = 58 + step * (i + GAP * chapter); if (chapter !== was) heads.push({ chapter, x: Math.min(x - 38, width - 172), y: 0 }); stops.push({ id, x, y: i % 2 ? 268 : 156, side: i % 2 ? 'under' : 'over' }); }
    else { if (chapter !== was) { heads.push({ chapter, x: i ? 124 : 0, y: y + (i ? 14 : 0) }); y += i ? 74 : 60; } stops.push({ id, x: 44 + (i % 2) * 64, y: y + 44, side: 'beside' }); y += 98; }
    was = chapter;
  });
  const lead = stops.slice(1).map((b, i) => { const a = stops[i], d = wide ? (b.x - a.x) / 2 : 0, e = wide ? 0 : (b.y - a.y) / 2; return `M${[a.x, a.y].map(Math.round)}C${[a.x + d, a.y + e, b.x - d, b.y - e, b.x, b.y].map(Math.round)}`; });
  return { wide, stops, heads, lead, height: wide ? 366 : y };
}
