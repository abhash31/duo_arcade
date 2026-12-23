// Picks the next random level so that it feels different from the last few: it draws a handful of seeds and keeps the one
// that shares the least with what you just played (its puzzles, its shapes and its colour).
const ALWAYS = ['boost', 'airlock']; // in every Flood Escape level (and the lever in every Rooftop Run)
const parts = (map) => (map.pieces || (map.rooms ? map.rooms.map((r) => r.name) : [map.name])).filter((p) => p !== 'lever' && (!ALWAYS.includes(p) || !map.speed));

module.exports = function fresh(s, build, { tries = 10 } = {}) {
  s.recent = s.recent || [];
  let best = null;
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
