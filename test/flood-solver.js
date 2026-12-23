// Proves Flood Escape levels can be escaped, using tower-solver's search with the real movement.
// Drowning restarts the level for both, so nobody can be stranded for good; dead ends are still counted, to keep them out.
// Gliding platforms are searched as a ledge at each end of their track. The water is judged by L.par (see flood-engine).
const E = require('../public/flood-engine.js');
const { solve } = require('./tower-solver');
function check(L) {
  const ends = L.lifts.flatMap((l) => [l.y0, l.y1].map((y) => ({ x: l.x, y, w: l.w, who: null, need: null })));
  const r = solve({ ...L, slabs: [...L.slabs, ...ends], lifts: [], glides: L.lifts }, { respawn: false, always: L.weak });
  let late = 0; while (E.waterAt(L, late) < L.floors[L.floors.length - 1]) late += 0.1; // when the water reaches the airlock floor
  return { ...r, spare: +(late / L.par).toFixed(2), wet: +late.toFixed(0) };
}
module.exports = { check };

if (require.main === module) { // node test/flood-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {}; let least = 99;
  for (let i = from; i < from + n; i++) {
    const L = E.build(300 + i * 7001, 1 + ((i * 7) % 20)); const r = check(L); least = Math.min(least, r.spare);
    L.pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.solvable || r.stuck.length || r.solo || r.spare < 1.2) { bad++; console.log('✗', L.seed, L.level, L.pieces.join('+'), JSON.stringify({ solvable: r.solvable, stuck: r.stuck.length, eg: r.stuck.slice(0, 2), solo: r.solo, spare: r.spare })); }
  }
  console.log(`${n - bad}/${n} levels OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, water leaves at least ${least}x a quick climb ${JSON.stringify(seen)}`);
}
