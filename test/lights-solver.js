// Proves a Lights Out cave can be finished, with the real movement and light rules. One box moves at a time while the
// other waits; a best-first search over (pink, blue, who has the lantern, switches) looks for a way to the exit.
const T = require('../public/tower-engine.js');
const E = require('../public/lights-engine.js');

const DT = 1 / 60; const PLANS = [];
for (const d of [-1, 1]) {
  for (const t of [4, 10, 20]) PLANS.push([[d, t, 0], [0, 40, 0]]);
  for (const t of [6, 13, 20, 28]) PLANS.push([[d, t, 1], [0, 70, 0]]);
  for (const wait of [8, 14]) PLANS.push([[0, wait, 1], [d, 60, 0]]);
  PLANS.push([[d, 80, 1]]);
}
PLANS.push([[0, 60, 1]]);
const FLY = []; for (const d of [-1, 1]) for (const t of [30, 45, 60, 120]) FLY.push([[d, t, 0], [0, 60, 0]]); // over a bounce pad
const key = (p) => `${Math.round(p.x * 4)},${Math.round(p.y * 10)}`;

// frozen: 0 or 1 = that box isn't there and the other has the lantern (the cave must then be impossible)
// room: only cross room k, from its left edge to the next room's; lamp = who carries the lantern at the start
function solve(L, { frozen = null, limit = 30000, room = null, lamp: first = 0 } = {}) {
  const goalX = room === null ? null : L.rooms[room].x + L.rooms[room].w - 0.6;
  const seen = new Set(); const heap = [];
  const put = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const q = (i - 1) >> 1; if (heap[q].score >= heap[i].score) break; [heap[q], heap[i]] = [heap[i], heap[q]]; i = q; } };
  const take = () => {
    const top = heap[0]; const e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].score > heap[c].score) c++; if (heap[i].score >= heap[c].score) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } } return top;
  };
  const push = (p, lamp, loose, latched) => {
    const k = `${key(p[0])}|${key(p[1])}|${lamp}${loose ? 1 : 0}|${latched.join()}`;
    if (seen.has(k)) return; seen.add(k);
    const score = frozen === null ? Math.min(p[0].x, p[1].x) * 2 + Math.max(p[0].x, p[1].x) + latched.length * 12 : p[1 - frozen].x + latched.length * 12;
    put({ p, lamp, loose, latched, score });
  };
  const press = (p, who) => L.plates.filter((q) => T.pressing({ ...p, ground: true }, who, q)).map((q) => q.id);
  const start = [L.starts[0], L.starts[1]];
  if (room !== null) { // side by side at the end of the previous room; the one with the lantern in front
    const x = L.rooms[room].x - 0.9; const { y } = L.floors.find((q) => x - 0.4 >= q.x - 0.01 && x < q.x + q.w);
    start[first] = { x, y }; start[1 - first] = { x: x - 0.4, y };
  }
  if (frozen !== null) start[frozen] = { x: -50, y: 0 };
  push(start, frozen === null ? first : 1 - frozen, room === null, []);
  let tried = 0; let far = 0;
  while (heap.length && tried < limit) {
    const s = take(); tried++; far = Math.max(far, Math.min(s.p[0].x, s.p[1].x));
    const done = (i) => (room === null ? T.inDoor(s.p[i], L) : s.p[i].x >= goalX);
    if (frozen === null ? done(0) && done(1) : done(1 - frozen)) return { ok: true, tried };
    for (const who of [0, 1]) {
      if (who === frozen) continue;
      const mate = s.p[1 - who]; if (mate.riding) continue; // never step out from under your partner
      const heldByMate = press(mate, 1 - who);
      for (const plan of L.springs.some((q) => Math.abs(q.x - s.p[who].x) < 4) ? [...PLANS, ...FLY] : PLANS) {
        const p = T.newPlayer(s.p[who]); let lamp = s.lamp; let loose = s.loose; let air = false; let ok = true; let first = true;
        run: for (const [dir, n, jump] of plan) for (let k = 0; k < n; k++) {
          const lantern = E.mid(lamp === who ? p : mate);
          const on = E.activeSet(L, lantern, [...heldByMate, ...press(p, who).filter(() => p.ground)], s.latched);
          if (mate.on && !on.has(mate.on)) { ok = false; break run; } // the ledge under your partner is gone
          T.step(L, p, who, { dir, jump: jump && first }, DT, { active: on, lifts: [], partner: mate, partnerDx: 0 }); first = false;
          if (p.dead || E.inShade(L, p, lantern) || E.inShade(L, mate, lantern)) { ok = false; break run; }
          if (E.apart(p, mate)) loose = true; else if (loose && E.touching(p, mate)) { lamp = 1 - lamp; loose = false; }
          if (!p.ground) air = true; else if (air) break run;
        }
        if (!ok || !p.ground || (goalX !== null && p.x > goalX + 1)) continue; // don't wander off into the next room
        const latched = [...s.latched];
        for (const b of L.buttons) if (T.touchingButton(p, b) && !latched.includes(b.id)) latched.push(b.id);
        // What am I standing on? Needed to notice when the light takes it away.
        const lit = E.activeSet(L, E.mid(lamp === who ? p : mate), heldByMate, latched);
        if (mate.on && !lit.has(mate.on)) continue;
        const slab = L.slabs.find((q) => q.need && lit.has(q.need) && (q.who === null || q.who === who) && Math.abs(q.y - p.y) < 0.02 && T.overlap(p.x, p.x + 0.8, q.x, q.x + q.w));
        const firm = L.solids.some((q) => Math.abs(q.y + q.h - p.y) < 0.02 && T.overlap(p.x, p.x + 0.8, q.x, q.x + q.w));
        const mine = { x: p.x, y: p.y, riding: p.on === 'partner', on: slab && !firm ? slab.need : null };
        const next = [...s.p]; next[who] = mine;
        push(next, lamp, loose, latched.sort());
      }
    }
  }
  return { ok: false, tried, far: +far.toFixed(1) };
}
// Steps between rooms have to be low enough to jump, both ways.
const walkable = (L) => L.floors.every((q, i) => !i || Math.abs(q.y - L.floors[i - 1].y) < 2.1 || Math.abs(q.x - L.floors[i - 1].x - L.floors[i - 1].w) > 0.01);
// The whole cave, room by room, with either player holding the lantern at each one.
function solveRooms(L) {
  let tried = 0; if (!walkable(L)) return { ok: false, tried, room: 'steps' };
  for (let k = 0; k < L.rooms.length; k++) for (const lamp of [0, 1]) {
    const r = solve(L, { room: k, lamp, limit: 12000 }); tried = Math.max(tried, r.tried);
    if (!r.ok) return { ok: false, tried, room: `${k}:${L.rooms[k].name}`, lamp };
  }
  return { ok: true, tried };
}
module.exports = { solve, solveRooms };

if (require.main === module) { // node test/lights-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {}; let most = 0;
  for (let i = from; i < from + n; i++) {
    const L = E.build(700 + i * 3571, 1 + ((i * 7) % 20)); const r = solveRooms(L);
    const alone = [0, 1].some((k) => solve(L, { frozen: k, limit: 1500 }).ok);
    L.rooms.forEach((q) => { seen[q.name] = (seen[q.name] || 0) + 1; }); most = Math.max(most, r.tried);
    if (!r.ok || alone) { bad++; console.log('✗', L.seed, L.level, L.rooms.map((q) => `${q.name}@${q.x}`).join('+'), JSON.stringify({ ...r, alone })); }
  }
  console.log(`${n - bad}/${n} caves OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, up to ${most} states ${JSON.stringify(seen)}`);
}
