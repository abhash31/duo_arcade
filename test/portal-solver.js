// Checks many Portal Pals rooms, or looks for wild ones. The search itself is in public/portal-solver.js, because the
// browser uses it too, to find new rooms while you play.
const E = require('../public/portal-engine.js'); const { solve, hunt } = require('../public/portal-solver.js');
module.exports = { solve };

if (require.main === module && process.argv[2] === 'wild') console.log(JSON.stringify(hunt(Number(process.argv[3]) || 1, Number(process.argv[4]) || 300)));
else if (require.main === module) { // node test/portal-solver.js [count] [first]
  const n = Number(process.argv[2]) || 14; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {}; let most = 0;
  for (let i = from; i < from + n; i++) {
    const L = E.build(77 + i * 7919, 1, E.ROOMS[i % E.ROOMS.length]); const r = solve(L); most = Math.max(most, r.states); const s = seen[L.name] = seen[L.name] || [0, 0]; s[1]++;
    if (!r.ok || r.stuck || r.solo) { bad++; if (bad < 9) console.log('✗', L.name, L.seed, JSON.stringify(r)); } else s[0]++;
  }
  console.log(`${n - bad}/${n} rooms OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, up to ${most} states ${JSON.stringify(seen)}`);
}
