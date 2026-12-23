// Proves a Starlight Climb stage can be finished, by moving two boxes with the REAL game physics.
// 1. For every combination of held plates / pressed switches, find every resting spot a box can jump to.
// 2. Search the joint (pink, blue, switches) states: only one box moves at a time while the other waits.
// 3. At any moment either box may die: back to the start of the stage, with all switches reset.
// Also reports soft-locks: states you can get into (deaths included) that can no longer reach the door.
const E = require('../public/tower-engine.js');

const DT = 1 / 60;
const MOVES = [];
for (const d of [-1, 1]) {
  for (const t of [3, 9]) MOVES.push([[d, t, false], [0, 60, false]]);
  for (const t of [4, 10, 16, 23, 32, 60]) MOVES.push([[d, t, true], [0, 60, false]]);
  for (const wait of [8, 14, 20]) MOVES.push([[0, wait, true], [d, 60, false]]);
  for (const t of [10, 16]) MOVES.push([[d, t, true], [-d, 60, false]]);
}
MOVES.push([[0, 60, true]]);

const FLY = []; // for pads, jets and belts
for (const d of [-1, 1]) {
  for (const t of [8, 16, 26, 40, 90]) FLY.push([[d, t, false], [0, 60, false]]);
  for (const t of [8, 16, 26]) for (const wait of [0, 20, 45, 75, 110]) for (const e of [-1, 1]) FLY.push([[d, t, false], [0, wait, false], [e, 90, false]]);
}
const key = (p) => `${Math.round(p.x * 5)},${Math.round(p.y * 20)}`;

// Resting spots directly reachable from `from`.
function hops(L, who, from, env) {
  const out = []; const stars = new Set();
  const tricky = L.springs && L.springs.length + L.winds.length > 0 && [...L.springs, ...L.winds].some((q) => Math.abs(q.y - from.y) < 0.1 && Math.abs(q.x + q.w / 2 - from.x) < 5);
  for (const plan of tricky ? [...MOVES, ...FLY] : MOVES) {
    const p = E.newPlayer(from);
    let first = true; let air = false;
    outer: for (const [dir, ticks, jump] of plan) {
      for (let i = 0; i < ticks; i++) {
        E.step(L, p, who, { dir, jump: jump && first }, DT, env);
        first = false;
        if (env.deadly && env.deadly(p, who)) p.dead = true;
        if (p.dead) break outer;
        L.stars.forEach((s, k) => { if (E.touchingStar(p, who, s)) stars.add(k); });
        if (!p.ground) air = true;
        else if (air) break outer; // landed
      }
    }
    if (!p.dead && p.ground) out.push({ x: p.x, y: p.y });
  }
  return { out, stars };
}

/* opts (used by Prison Break):
   always  ids that count as active all the time     deadly(p, who, active)  extra ways to be caught
   worlds  [level as box 0 sees it, as box 1 sees it]
   respawn false = no 'back to the start alone' rule  cards / syncs are read from the level itself */
function solve(L, opts = {}) {
  const seenBy = (who) => (opts.worlds ? opts.worlds[who] : L); // Two Worlds: each box has its own version of the level
  const cards = L.cards || []; const syncs = L.syncs || [];
  const ids = [...new Set([...L.plates, ...L.buttons].map((p) => p.id))];
  // Places that matter: starts, plates, switches, boost spots, each floor's entry and the door.
  const goals = [
    ...L.starts.map((s) => ({ ...s, kind: 'start' })),
    ...L.entries.map((s) => ({ ...s, kind: 'entry' })),
    ...L.spots.map((s) => ({ ...s, kind: 'boost' })),
    ...L.plates.map((p) => ({ x: p.x + 0.1, y: p.y, kind: 'plate', plate: p })),
    ...L.buttons.map((b) => ({ x: b.x, y: b.y, w: b.w, kind: 'button', id: b.id, who: b.who })),
    ...cards.map((c, i) => ({ x: c.x, y: c.y, kind: 'card', who: c.who, id: `card${i}` })),
    { x: L.door.x + 0.6, y: L.door.y, kind: 'door' },
  ];
  const graphs = new Map(); const gotStars = new Set();

  const memo = new Map();
  function reach(who, start, active, partner) {
    const act = new Set([...active].filter((id) => !id.startsWith('card')).concat(opts.always || []));
    const gk = `${who}|${[...act].sort()}|${partner ? key(partner) : ''}`;
    if (!graphs.has(gk)) graphs.set(gk, new Map());
    const mk = `${gk}|${key(start)}`;
    if (memo.has(mk)) return memo.get(mk);
    const graph = graphs.get(gk);
    const env = { deadly: opts.deadly && ((p, w) => opts.deadly(p, w, act)), active: act, partner, partnerDx: 0, lifts: L.lifts.map((l) => (act.has(l.id) ? l.y1 : l.y0)) };
    const seen = new Map([[key(start), start]]); const queue = [start];
    while (queue.length) {
      const at = queue.pop();
      const k = key(at);
      if (!graph.has(k)) {
        const res = hops(seenBy(who), who, at, env);
        L.lifts.forEach((l, i) => { // a lift carries whoever stands on it to its current end
          const idle = act.has(l.id) ? l.y0 : l.y1;
          if (Math.abs(at.y - idle) < 0.05 && at.x + 0.4 > l.x && at.x + 0.4 < l.x + l.w) res.out.push({ x: at.x, y: env.lifts[i] });
        });
        for (const l of L.glides || []) if (at.x + 0.7 > l.x && at.x + 0.1 < l.x + l.w) { // a gliding platform takes you to its other end
          if (Math.abs(at.y - l.y0) < 0.05) res.out.push({ x: at.x, y: l.y1 }); else if (Math.abs(at.y - l.y1) < 0.05) res.out.push({ x: at.x, y: l.y0 });
        }
        graph.set(k, res);
      }
      const { out, stars } = graph.get(k);
      stars.forEach((s) => gotStars.add(s));
      for (const n of out) if (!seen.has(key(n))) { seen.set(key(n), n); queue.push(n); }
    }
    memo.set(mk, [...seen.values()]);
    return memo.get(mk);
  }
  const arrived = (spots, g) => spots.some((s) => Math.abs(s.y - g.y) < 0.06 && (g.kind === 'door' ? E.inDoor({ ...s }, L)
    : g.kind === 'plate' || g.kind === 'button' ? E.touchingButton({ ...s, ground: true }, { ...g, x: g.plate ? g.plate.x : g.x, w: g.plate ? 1 : g.w || 0.8 }) : Math.abs(s.x - g.x) < 0.35));

  const door = goals.length - 1;
  const states = new Map(); const edges = [];
  const add = (a, b, latched) => {
    const k = `${a}|${b}|${[...latched].sort()}`;
    if (!states.has(k)) { states.set(k, { at: [a, b], latched }); queue.push(k); }
    return k;
  };
  const queue = [];
  add(0, 1, new Set());
  while (queue.length) {
    const k = queue.shift();
    const st = states.get(k);
    for (const who of [0, 1]) {
      if (opts.respawn !== false) {
        const dead = [...st.at]; dead[who] = who; // goals 0 and 1 are the two starting spots
        edges.push([k, add(dead[0], dead[1], new Set())]);
      }
      const other = goals[st.at[1 - who]];
      const active = new Set(st.latched);
      if (other.plate && E.pressing({ ...other, ground: true }, 1 - who, other.plate)) active.add(other.plate.id);
      const spots = reach(who, goals[st.at[who]], active, other.kind === 'boost' ? { x: other.x, y: other.y } : null);
      goals.forEach((g, gi) => {
        if (gi === st.at[who] || (g.who !== undefined && g.who !== who) || !arrived(spots, g)) return;
        const latched = new Set(st.latched);
        if (g.kind === 'button' || g.kind === 'card') latched.add(g.id);
        const at = [...st.at]; at[who] = gi;
        const held = at.map((i) => goals[i].plate?.id); // two plates pressed at the same moment
        for (const y of syncs) if (held.includes(y.a) && held.includes(y.b)) latched.add(y.id);
        edges.push([k, add(at[0], at[1], latched)]);
      });
    }
  }
  // Walk backwards from "both in the door" to find states that can't finish any more.
  const back = new Map();
  edges.forEach(([a, b]) => { if (!back.has(b)) back.set(b, []); back.get(b).push(a); });
  const good = new Set([...states].filter(([, s]) => s.at[0] === door && s.at[1] === door && cards.every((_, i) => s.latched.has(`card${i}`))).map(([k]) => k));
  const stack = [...good];
  while (stack.length) for (const a of back.get(stack.pop()) || []) if (!good.has(a)) { good.add(a); stack.push(a); }
  // Skipping co-operation: can one box reach the door while the other never leaves the start?
  const solo = [0, 1].some((who) => arrived(reach(who, goals[who], new Set(), null), goals[door]));
  return { solvable: good.has([...states.keys()][0]), stuck: [...states.keys()].filter((k) => !good.has(k)), solo, stars: gotStars.size, ids, states: states.size };
}
module.exports = { solve };

if (require.main === module) { // node test/tower-solver.js [count] [first]
  const n = Number(process.argv[2]) || 40; const from = Number(process.argv[3]) || 0; const t0 = Date.now();
  let bad = 0; const seen = {};
  for (let i = from; i < from + n; i++) {
    const L = E.build(1000 + i * 7919, 1 + ((i * 7) % 20));
    const r = solve(L);
    L.pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.solvable || r.stuck.length || r.solo || r.stars < 2) {
      bad++; console.log('✗', L.seed, L.pieces.join('+'), JSON.stringify({ ...r, stuck: r.stuck.slice(0, 3) }));
    }
  }
  console.log(`${n - bad}/${n} stages OK in ${((Date.now() - t0) / 1000).toFixed(1)}s`, seen);
}
