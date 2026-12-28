// Picks the next random level so that it feels different from the last few: it draws a handful of seeds and keeps the one
// that shares the least with what you just played (its puzzles, its shapes and its colour).
const ALWAYS = ['boost', 'airlock']; // in every Flood Escape level (and the lever in every Rooftop Run)
const parts = (map) => (map.pieces || (map.rooms ? map.rooms.map((r) => r.name) : [map.name])).filter((p) => p !== 'lever' && (!ALWAYS.includes(p) || !map.speed));

module.exports = function fresh(s, build, { tries = 10 } = {}) {
  s.recent = s.recent || [];
  let best = null;
  if (s.keep) { best = { seed: s.keep.seed, map: build(s.keep.seed) }; s.keep = null; tries = 0; } // carry on with a level you haven't beaten yet
  for (let i = 0; i < tries; i++) {
    const seed = 1 + Math.floor(Math.random() * 2 ** 31); const map = build(seed); const list = parts(map);
    let same = 0;
    s.recent.forEach((old, age) => { same += list.filter((p) => old.list.includes(p)).length / list.length / (age + 1); if (old.hue !== undefined && old.hue === map.hue) same += 0.4 / (age + 1); });
    same += (list.length - new Set(list).size) * 0.1; // variety within the level counts too
    if (!best || same < best.same) best = { seed, map, same };
    if (!s.recent.length) break;
  }
  s.recent = [{ list: parts(best.map), hue: best.map.hue }, ...s.recent].slice(0, 4);
  s.seed = best.seed;
  return best.map;
};
module.exports.parts = parts;

// A level stays the same until it's beaten. save = what it takes to build this very level again (extra: wild rooms in Portal Pals,
// who chops and the twist in Tiny Kitchen); clean = the same from a player's phone, checked.
const whole = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
module.exports.save = (s) => ({ level: s.stage ?? s.cave ?? s.level, seed: s.seed, wild: s.wild || 0, first: s.first || 0, before: s.before || 'none' });
module.exports.clean = (q, now = Date.now()) => (!q || !whole(q.level, 1, 500) || !whole(q.seed, 1, 2 ** 31) || !whole(q.at, 0, now) ? null
  : { level: q.level, seed: q.seed, wild: whole(q.wild, 1, 2 ** 31) ? q.wild : 0, first: q.first === 1 ? 1 : 0, before: String(q.before || 'none').slice(0, 12), at: q.at });
