// Checks Detective Duo's cases the slow and certain way: by trying every possible story against all the clues.
const C = require('../games/detective-cases');
function check(c) {
  const q = c.puzzle; const every = [...Array(q.n).keys()];
  const both = C.stories(q.n, q.liars, q.fits, q.said, q.facts); // the traces together point at `fits`
  const alone = [0, 1].map((p) => C.stories(q.n, q.liars, every, q.said.map((f, i) => (q.half[p].includes(i) ? f : null)), q.ev[p].map((k) => q.facts[k]), q.n < 5 ? 2 : 3).thieves.size);
  return { one: both.answers.size === 1 && both.answers.has([c.answer.who, c.answer.place, c.answer.item].join()), alone, clues: c.hands.map((h) => h.clues.length) };
}
module.exports = { check };
if (require.main === module) { // node test/detective-solver.js [cases per level] [levels]
  const n = Number(process.argv[2]) || 20;
  for (const level of (process.argv[3] || '1,3,6,8,11,13,15,18,20,30').split(',').map(Number)) {
    let bad = 0; let ms = 0; let worst = 0; let clues = 0; let tries = 0;
    for (let i = 0; i < n; i++) { const t = performance.now(); const c = C.build(1 + i * 7907 + level * 31, level); const d = performance.now() - t; ms += d; worst = Math.max(worst, d); tries += c.tries; const k = check(c); clues += k.clues[0] + k.clues[1]; if (!k.one || Math.min(...k.alone) < (c.puzzle.n < 5 ? 2 : 3)) { bad++; console.log('✗', c.seed, level, JSON.stringify(k)); } }
    console.log(`level ${level}: ${n - bad}/${n} fair, ${(clues / n).toFixed(1)} clues, ${(tries / n).toFixed(1)} tries, built in ${(ms / n).toFixed(0)} ms (worst ${worst.toFixed(0)})`);
  }
}
