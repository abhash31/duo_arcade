// Two bots play Monster Maze with the real movement and the real server rules, in made-up time.
// node test/maze-solver.js [mazes per level] [first level] [last level] prints how hard each level is for them.
const E = require('../public/maze-engine'); const G = require('../games/maze');
const DT = 1 / 30;

/* One maze. Returns { ok, secs, lost (hearts), pulled (shouts), stuck }. still = that bot never moves (nobody should get out alone). */
function play(level, { max = 240, still = null, build = null, log = null } = {}) {
  let now = 1000; const real = E.build; if (build) E.build = () => real(build, level); const s = G.create(0, now); if (level > 1) { s.level = level - 1; s.keys = [true, true]; for (const i of [0, 1]) G.act(s, i, { type: 'exit', on: true, seed: s.seed }, now); }
  E.build = real; s.hearts = 1e6; const L = s.map; const seed = s.seed; const p = [0, 1].map((i) => E.newPlayer(L, L.starts[i])); const gone = [0, 0]; const safe = [0, 0]; const on = [false, false]; let lost = 0; let pulled = 0;
  const say = (i, a) => G.act(s, i, { ...a, seed }, now);
  const env = () => ({ held: [E.onPlate(L, 0, p[0]), E.onPlate(L, 1, p[1])], taken: s.keys, time: (now - 1000) / 1000 });
  const ends = (q) => (q.s === 0 ? [[q.c, 0]] : [[q.c, q.s], [E.near(L, q.c, q.d), E.CELL - q.s]]);
  // How far every cell is, for a player (through shutters never, through cages only when open) or a monster
  const field = (from, open) => {
    const dist = new Array(L.w * L.h).fill(Infinity); const list = []; for (const [c, d] of from) { dist[c] = d / E.CELL; list.push(c); } list.sort((a, b) => dist[a] - dist[b]);
    for (const c of list) for (let d = 0; d < 4; d++) if (open(c, d)) { let n = E.near(L, c, d); const h = L.holes.indexOf(n); if (h >= 0 && open !== wild) n = L.holes[1 - h]; if (dist[c] + 1 < dist[n]) { dist[n] = dist[c] + 1; list.push(n); } }
    return dist;
  };
  const wild = (c, d) => E.isOpen(L, c, d) && !E.inCage(L, E.near(L, c, d));

  while ((now - 1000) / 1000 < max && s.seed === seed) {
    now += DT * 1000;
    const ms = now - 1000; const beasts = s.monsters.map((m) => ({ ...E.monsterAt(L, m.steps, ms), to: m.steps[m.steps.length - 1].to })); const e = env();
    const awake = beasts.filter((m) => m.mode !== 'sleep'); const threat = awake.length ? field(awake.map((m) => [m.to, 0]), wild) : null;
    const key = [0, 1].map((i) => L.keys[i]); const job = [0, 1].map((i) => {
      if (s.keys[0] && s.keys[1]) return L.exit;
      const caged = key.find((k) => k.caged && !s.keys[k.who]);
      if (!s.keys[i] && !key[i].caged) return key[i].c;
      if (!caged) return p[i].c === key[1 - i].c ? key[i].c : L.exit;
      return caged.who === i ? (e.held[1 - i] ? caged.c : E.near(L, caged.c, caged.door)) : caged.plate;
    });
    for (const i of [0, 1]) {
      const q = p[i];
      if (gone[i] > 0) { gone[i] -= DT; if (gone[i] <= 0) { p[i] = E.newPlayer(L, L.starts[i]); safe[i] = 2; } continue; }
      safe[i] = Math.max(0, safe[i] - DT);
      let dirs = []; let run = false;
      if (still !== i) {
        const open = (c, d) => E.can(L, c, d, { ...e, time: -1e9 }) && E.isOpen(L, c, d); const mine = field(ends(q), open); const cell = E.cellAt(L, q.x, q.y); const danger = threat ? threat[cell] : 99;
        const rush = awake.some((m) => m.mode === 'rush'); let goal = job[i]; const flee = !E.inCage(L, cell) && danger < (rush ? 3.2 : 2.2) && !safe[i];
        if (flee) { let best = -1e9; for (let c = 0; c < mine.length; c++) { if (mine[c] === Infinity || mine[c] > 9) continue; const spare = threat[c] / 0.92 - mine[c]; const value = Math.min(spare, 3) * 3 + threat[c] - mine[c] * 0.2 + (E.exits(L, c).length > 1 ? 0 : -4); if (spare > 0.3 && value > best) { best = value; goal = c; } } }
        // Walk back from the goal along the shortest way that keeps clear of the monster
        const cost = new Array(mine.length).fill(Infinity); cost[goal] = 0; const list = [goal];
        while (list.length) { const c = list.shift(); for (let d = 0; d < 4; d++) { const n = E.isOpen(L, c, d) ? E.near(L, c, d) : -1; if (n < 0 || !open(n, E.back(d))) continue; if (L.holes.includes(n) || (L.holes.includes(c) && c !== goal)) continue; const w = cost[c] + 1 + (threat && threat[c] < 4 && !safe[i] ? (4 - threat[c]) * 3 : 0) + (L.creaks.includes(c) ? 1 : 0); if (w < cost[n] - 1e-9) { cost[n] = w; list.push(n); } } }
        if (goal !== cell || q.s !== 0) { // holding the next turn early, as people do
          const next = (c) => (c === goal ? undefined : [0, 1, 2, 3].filter((k) => open(c, k)).sort((a, b) => cost[E.near(L, c, a)] - cost[E.near(L, c, b)])[0]);
          if (q.s === 0) { const d = next(q.c); if (d !== undefined) dirs = [d]; } else { const n = E.near(L, q.c, q.d); const fwd = cost[n] + (E.CELL - q.s) / 2 <= cost[q.c] + q.s / 2; const d = fwd ? q.d : E.back(q.d); const t = next(fwd ? n : q.c); const left = fwd ? E.CELL - q.s : q.s; dirs = t !== undefined && t !== E.back(d) && left < 0.3 ? [t, d] : [d]; }
        }
        run = flee || !awake.length || danger > L.hears + 3;
        const mate = p[1 - i]; const mc = E.cellAt(L, mate.x, mate.y); if (rush && !on[i] && threat[mc] < 3 && danger >= 5 && !E.inCage(L, mc) && now - s.shoutAt[i] > 5000) { say(i, { type: 'shout' }); pulled++; }
      }
      E.step(L, q, { dirs, run }, DT, e);
      if (!safe[i] && !E.inCage(L, E.cellAt(L, q.x, q.y)) && beasts.some((m) => E.caught(q, m))) { gone[i] = 0.7; on[i] = false; const h = s.hearts; if (log) log(i, now, L, s, p, job); say(i, { type: 'caught' }); lost += h - s.hearts; continue; }
      const k = E.at(L, key[i].c); if (!s.keys[i] && Math.hypot(q.x - k.x, q.y - k.y) < 0.6) say(i, { type: 'key' });
      const x = E.at(L, L.exit); const there = s.keys[0] && s.keys[1] && Math.hypot(q.x - x.x, q.y - x.y) < 0.6; if (there !== on[i]) { on[i] = there; say(i, { type: 'exit', on: there }); if (s.seed !== seed) break; }
    }
    if (s.seed !== seed) break;
    p.forEach((q, i) => G.cleanLive(s, { p: [q.x, q.y, q.run ? 5 : 1, 0, 0, 0, 0], seed }, i, now));
    G.beat(s, now);
  }
  return { ok: s.seed !== seed, secs: (now - 1000) / 1000, lost, pulled, keys: s.keys, seed, at: p.map((q) => [q.c, +q.s.toFixed(2), q.d]), beasts: s.monsters.map((m) => [m.steps.at(-1).mode, m.steps.at(-1).to]), exit: L.exit, on, out: s.out, level };
}
module.exports = { play };

if (require.main === module) {
  const n = Number(process.argv[2]) || 20; const a = Number(process.argv[3]) || 1; const b = Number(process.argv[4]) || 20; const t0 = Date.now();
  for (let level = a; level <= b; level++) {
    const r = Array.from({ length: n }, () => play(level)); const avg = (f) => (r.reduce((t, q) => t + f(q), 0) / n).toFixed(1); const bad = r.filter((q) => !q.ok);
    console.log(`maze ${level}: ${n - bad.length}/${n} escaped, ${avg((q) => q.secs)}s, hearts lost ${avg((q) => q.lost)}, 5+ lost ${r.filter((q) => q.lost > 4).length}, shouts ${avg((q) => q.pulled)}${bad.length ? ` STUCK ${JSON.stringify(bad.slice(0, 2))}` : ''}`);
    if (Date.now() - t0 > 50000) break;
  }
}
