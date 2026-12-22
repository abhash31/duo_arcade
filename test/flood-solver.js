// Proves Flood Escape levels can be escaped, using tower-solver's search with the real movement.
// Drowning restarts the level for both, so nobody can be stranded for good; dead ends are still counted, to keep them out.
// The water itself isn't simulated: `spare` is how many seconds per deck it allows (a deck takes good players about 10).
const E = require('../public/flood-engine.js');
const { solve } = require('./tower-solver');
const check = (L) => ({ ...solve(L, { respawn: false }), spare: +((((L.floors.length - 1) * 6 + 1 - E.START) / L.speed + E.CALM) / L.floors.length).toFixed(1) });
module.exports = { check };

if (require.main === module) { // node test/flood-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {}; let least = 99;
  for (let i = from; i < from + n; i++) {
    const L = E.build(300 + i * 7001, 1 + (i % 8)); const r = check(L); least = Math.min(least, r.spare);
    L.pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.solvable || r.stuck.length || r.solo || r.spare < 15) { bad++; console.log('✗', L.seed, L.level, L.pieces.join('+'), JSON.stringify({ solvable: r.solvable, stuck: r.stuck.length, eg: r.stuck.slice(0, 2), solo: r.solo, spare: r.spare })); }
  }
  console.log(`${n - bad}/${n} levels OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, water allows at least ${least}s per deck ${JSON.stringify(seen)}`);
}
