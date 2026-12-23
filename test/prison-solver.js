// Proves a Prison Break level can be escaped, using tower-solver's search with the stealth rules added.
// Moving dangers are judged strictly: a guard's whole beat is off limits unless his phone is ringing.
// Searchlights are only about timing, so crossing one is simulated separately (crossLight).
const T = require('../public/tower-engine.js');
const E = require('../public/prison-engine.js');
const { solve } = require('./tower-solver');

const check = (L) => solve(L, {
  respawn: false, // being caught resets the whole level for both, so it can't strand anyone
  always: L.weak,
  deadly: (p, who, active) => L.lasers.some((z) => E.laserHits(z, who, p))
    || L.guards.some((g) => !active.has(g.id) && p.y >= g.y - 0.1 && p.y < g.y + E.LIGHT_TOP && p.x + 0.4 > g.x0 && p.x + 0.4 < g.x1),
});

// Can a box cross this searchlight, pillar to pillar, without ever being lit? Tries it from several moments.
function crossLight(L, l, back = false) {
  const stops = [l.x0 - 0.3, ...[...l.covers].sort((a, b) => a - b), l.x1 + 0.3];
  if (back) stops.reverse();
  const run = (from, to, t0) => {
    const p = T.newPlayer({ x: from - 0.4, y: l.y }); let t = t0;
    const env = { active: new Set(L.weak), lifts: L.lifts.map((x) => x.y0), partner: null };
    for (let i = 0; i < 90; i++) {
      const d = to - (p.x + 0.4);
      T.step(L, p, 0, { dir: Math.abs(d) < 0.12 ? 0 : Math.sign(d), jump: false }, 1 / 60, env); t += 1 / 60;
      if (E.lightSees(l, E.lightAt(l, t), p)) return null;
      if (Math.abs(d) < 0.12 && Math.abs(p.vx) < 0.1) return t;
    }
    return null;
  };
  for (let s = 0; s < 6; s++) {
    let t = s * 1.7;
    for (let i = 0; i < stops.length - 1; i++) {
      let done = null;
      for (let w = 0; w < 80 && done === null; w++) done = run(stops[i], stops[i + 1], t + w * 0.1);
      if (done === null) return false;
      t = done;
    }
  }
  return true;
}
module.exports = { check, crossLight };

if (require.main === module) { // node test/prison-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now();
  let bad = 0; const seen = {};
  for (let i = from; i < from + n; i++) {
    const L = E.build(500 + i * 6151, 1 + ((i * 7) % 20));
    const r = check(L);
    const dark = L.lights.every((l) => crossLight(L, l) && crossLight(L, l, true));
    L.pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.solvable || r.stuck.length || r.solo || !dark) { bad++; console.log('✗', L.seed, L.level, L.pieces.join('+'), JSON.stringify({ solvable: r.solvable, stuck: r.stuck.length, eg: r.stuck.slice(0, 2), solo: r.solo, dark, states: r.states })); }
  }
  console.log(`${n - bad}/${n} levels OK in ${((Date.now() - t0) / 1000).toFixed(1)}s ${JSON.stringify(seen)}`);
}
