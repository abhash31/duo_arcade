// Two bots play Monster Maze in the dark: each knows only what it has felt itself, what the other shouts, and the monster when it's close.
// Real movement and real server rules, in made-up time. node test/maze-solver.js [mazes per level] [first level] [last level]
const E = require('../public/maze-engine'); const G = require('../games/maze');
const DT = 1 / 30;

/* One maze. Returns { ok, secs, lost (hearts), shouts }. quiet = they never shout. */
function play(level, { max = 300, quiet = false, build = null } = {}) {
  let now = 1000; const real = E.build; if (build) E.build = () => real(build, level); const s = G.create(0, now); if (level > 1) { s.level = level - 1; s.keys = []; s.out = [true, true]; s.dirty = true; G.changed(s, now); } E.build = real;
  s.hearts = 1e6; const L = s.map; const { seed } = s; const size = L.w * L.h;
  const bots = [0, 1].map((i) => ({ i, p: E.newPlayer(L, L.starts[i]), felt: new Set(), known: new Set(), gone: 0, safe: 0, heard: null, next: 5 + 3 * i, goal: null })); let lost = 0; let shouts = 0; let met = 0; let said = 0;
  const ends = (q) => (q.s === 0 ? [[q.c, 0]] : [[q.c, q.s / 2], [E.near(L, q.c, q.d), (E.CELL - q.s) / 2]]);
  // Steps to every cell a bot can walk to over places it has been (and the edges of them)
  const field = (from, felt) => {
    const dist = new Array(size).fill(Infinity); const list = []; for (const [c, d] of from) { dist[c] = d; list.push(c); } list.sort((a, b) => dist[a] - dist[b]);
    for (const c of list) if (!felt || felt.has(c)) for (const d of E.exits(L, c)) { let n = E.near(L, c, d); const h = L.holes.indexOf(n); if (h >= 0) { if (!felt) continue; if (felt.has(n)) n = L.holes[1 - h]; } if (dist[c] + 1 < dist[n]) { dist[n] = dist[c] + 1; list.push(n); } }
    return dist;
  };
  while ((now - 1000) / 1000 < max && s.seed === seed) {
    now += DT * 1000; const secs = (now - 1000) / 1000; const beasts = s.monsters.map((m) => ({ ...E.monsterAt(L, m.steps, now - 1000), to: m.steps[m.steps.length - 1].to }));
    if (s.shout && s.shout.n !== said) { said = s.shout.n; const b = bots[1 - s.shout.by]; b.heard = s.shout.c; b.goal = null; if (s.shout.say === 'exit') b.exit = s.shout.c; }
    if (Math.hypot(bots[0].p.x - bots[1].p.x, bots[0].p.y - bots[1].p.y) < 2.2 && E.feel(L, E.cellAt(L, bots[0].p.x, bots[0].p.y)).includes(E.cellAt(L, bots[1].p.x, bots[1].p.y))) { if (!met) met = secs; const f = new Set([...bots[0].felt, ...bots[1].felt]); const k = new Set([...bots[0].known, ...bots[1].known]); for (const b of bots) { b.felt = new Set(f); b.known = new Set(k); b.heard = null; } }
    for (const b of bots) {
      const q = b.p; if (b.gone > 0) { b.gone -= DT; if (b.gone <= 0) { b.p = E.newPlayer(L, L.starts[b.i]); b.safe = 2; b.goal = null; } continue; } b.safe = Math.max(0, b.safe - DT);
      const cell = E.cellAt(L, q.x, q.y); b.felt.add(cell); for (const c of E.feel(L, cell)) b.known.add(c);
      const by = beasts.filter((m) => m.mode !== 'sleep' && Math.hypot(m.x - q.x, m.y - q.y) < 9); const threat = by.length ? field(by.map((m) => [m.to, 0]), null) : null; const danger = threat ? threat[cell] : 99; const rush = by.some((m) => m.mode === 'rush' || m.mode === 'hunt');
      const mine = field(ends(q), b.felt); const flee = danger < (rush ? 3.2 : 2.2) && !b.safe; let goal;
      const exit = b.known.has(L.exit); const key = L.keys.findIndex((k, i) => !s.keys[i] && b.known.has(k)); const unlocked = s.keys.every(Boolean);
      if (flee) { let best = -1e9; for (let c = 0; c < size; c++) { if (mine[c] === Infinity || mine[c] > 8) continue; const spare = threat[c] / 0.92 - mine[c]; const v = Math.min(spare, 3) * 3 + threat[c] - mine[c] * 0.2; if (spare > 0.3 && v > best) { best = v; goal = c; } } b.goal = null; }
      else if (key >= 0) goal = L.keys[key]; else if (exit && unlocked) goal = L.exit; else {
        const aim = unlocked && b.exit !== undefined ? b.exit : exit ? null : b.heard; // towards what the other one shouted
        if (b.goal === null || b.felt.has(b.goal) || mine[b.goal] === Infinity || (threat && threat[b.goal] < 2)) { let best = Infinity; b.goal = null; for (const c of b.known) { if (b.felt.has(c) || mine[c] === Infinity) continue; const v = mine[c] + (aim !== null && aim !== undefined ? E.span(L, c, aim) * 2 : 0) + (threat && threat[c] < 4 ? 12 : 0); if (v < best) { best = v; b.goal = c; } } if (b.goal === null) { b.heard = null; } }
        goal = b.goal ?? (exit ? L.exit : undefined);
      }
      let dirs = [];
      if (goal !== undefined && goal !== null) { // walk back from the goal over known ground
        const cost = new Array(size).fill(Infinity); cost[goal] = 0; const list = [goal];
        while (list.length) { const c = list.shift(); for (const d of E.exits(L, c)) { const n = E.near(L, c, d); if (!b.felt.has(n) && n !== goal && n !== cell) continue; const add = (from, extra) => { const w = cost[c] + 1 + extra; if (w < cost[from] - 1e-9) { cost[from] = w; list.push(from); } }; const extra = threat && threat[c] < 4 && !b.safe ? (4 - threat[c]) * 3 : 0; if (L.holes.includes(c) && c !== goal) continue; add(n, extra); } const h = L.holes.indexOf(c); if (h >= 0 && c !== goal && b.felt.has(c)) { const o = L.holes[1 - h]; for (const d of E.exits(L, o)) { const n = E.near(L, o, d); if (b.felt.has(n) && cost[c] + 1 < cost[n]) { cost[n] = cost[c] + 1; list.push(n); } } } }
        const to = (c, d) => { const n = E.near(L, c, d); const h = L.holes.indexOf(n); return h >= 0 && n !== goal && b.felt.has(n) ? cost[L.holes[1 - h]] + 0.5 : cost[n]; };
        const next = (c) => (c === goal ? undefined : E.exits(L, c).filter((d) => to(c, d) < Infinity).sort((x, y) => to(c, x) - to(c, y))[0]);
        if (q.s === 0) { const d = next(q.c); if (d !== undefined) dirs = [d]; } else { const n = E.near(L, q.c, q.d); const fwd = to(q.c, q.d) + (E.CELL - q.s) / 2 <= cost[q.c] + q.s / 2; const d = fwd ? q.d : E.back(q.d); const t = next(fwd ? n : q.c); const left = fwd ? E.CELL - q.s : q.s; dirs = t !== undefined && t !== E.back(d) && left < 0.3 ? [t, d] : [d]; }
      }
      // Shout: when they found the exit, and now and then to be found. Never with the monster close by.
      const apart = Math.hypot(bots[0].p.x - bots[1].p.x, bots[0].p.y - bots[1].p.y) > 6; const news = exit && unlocked;
      if (!quiet && apart && danger > 5 && secs > b.next && (news ? cell === L.exit : true)) { b.next = secs + (news ? 7 : 14); shouts++; G.act(s, b.i, { type: 'shout', say: news ? 'exit' : 'here', seed }, now); }
      E.step(L, q, { dirs, run: flee }, DT);
      if (!b.safe && beasts.some((m) => E.caught(q, m))) { b.gone = 0.7; const h = s.hearts; G.act(s, b.i, { type: 'caught', seed }, now); lost += h - s.hearts; continue; }
      G.cleanLive(s, { p: [q.x, q.y, q.run ? 5 : 1, 0, 0, 0, 0], seed }, b.i, now);
    }
    G.changed(s, now); if (s.seed === seed) { for (const b of bots) s.who[b.i].seen = now; G.beat(s, now); }
  }
  return { ok: s.seed !== seed, secs: (now - 1000) / 1000, lost, shouts, met, seed, level, at: bots.map((b) => [b.p.c, b.goal, b.known.has(L.exit)]), exit: L.exit, keys: s.seed === seed ? s.keys : null };
}
module.exports = { play };

if (require.main === module) {
  const n = Number(process.argv[2]) || 20; const a = Number(process.argv[3]) || 1; const b = Number(process.argv[4]) || 20; const quiet = process.argv[5] === 'quiet'; const t0 = Date.now();
  for (let level = a; level <= b; level++) {
    const r = Array.from({ length: n }, () => play(level, { quiet })); const avg = (f) => (r.reduce((t, q) => t + f(q), 0) / n).toFixed(1); const bad = r.filter((q) => !q.ok);
    console.log(`maze ${level}: ${n - bad.length}/${n} escaped, ${avg((q) => q.secs)}s, hearts lost ${avg((q) => q.lost)}, 5+ lost ${r.filter((q) => q.lost > 4).length}, shouts ${avg((q) => q.shouts)}${bad.length ? ` STUCK ${JSON.stringify(bad.slice(0, 2))}` : ''}`);
    if (Date.now() - t0 > 45000) break;
  }
}
