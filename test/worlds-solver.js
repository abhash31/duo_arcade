// Proves Two Worlds levels can be finished: tower-solver's search, with each box moving through its own world.
// A code counts as solved when the box in the other world can stand under all of its blocks and jump into them.
const T = require('../public/tower-engine.js');
const E = require('../public/worlds-engine.js');
const { solve } = require('./tower-solver');

// Can this box jump up from the floor and bump the block, and only this one?
function canHit(L, code, block) {
  const q = L.worlds[1 - code.reader]; const p = T.newPlayer({ x: block.x + 0.1, y: code.y });
  for (let i = 0; i < 60; i++) {
    T.step(q, p, 1 - code.reader, { dir: 0, jump: i === 0 }, 1 / 60, { active: new Set(), lifts: [], partner: null, partnerDx: 0 });
    const hit = E.bumped(q, p); if (hit) return hit.sym === block.sym && hit.id === code.id;
    if (p.dead) return false;
  }
  return false;
}
function check(L) {
  const hits = L.codes.every((c) => c.blocks.every((b) => canHit(L, c, b)));
  // For the search, a code is one button per block that all count as the answer.
  const buttons = [...L.worlds.flatMap((w) => w.buttons), ...L.codes.flatMap((c) => c.blocks.map((b) => ({ x: b.x + 0.1, y: c.y, w: 0.8, id: c.id, who: 1 - c.reader })))];
  const flat = { ...L.worlds[0], ...L, plates: [], buttons, lifts: [], spots: [], slabs: [], stars: [] };
  return { ...solve(flat, { respawn: false, worlds: L.worlds }), hits };
}
module.exports = { check };

if (require.main === module) { // node test/worlds-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {};
  for (let i = from; i < from + n; i++) {
    const L = E.build(400 + i * 5381, 1 + ((i * 7) % 20)); const r = check(L);
    L.pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.solvable || r.stuck.length || r.solo || !r.hits) { bad++; console.log('✗', L.seed, L.level, L.pieces.join('+'), JSON.stringify({ solvable: r.solvable, stuck: r.stuck.length, eg: r.stuck.slice(0, 2), solo: r.solo, hits: r.hits })); }
  }
  console.log(`${n - bad}/${n} levels OK in ${((Date.now() - t0) / 1000).toFixed(1)}s ${JSON.stringify(seen)}`);
}
