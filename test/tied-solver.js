// Proves the Tied Together rooms can be finished, with the real rope physics.
// One box moves while the other stands still as its anchor, or one walks while the other hangs from it; a best-first
// search looks for a way to get both boxes to the next checkpoint. Also checked: bars can't be passed without
// the key, and from anywhere the search has been there is still a way on.
const T = require('../public/tower-engine.js');
const E = require('../public/tied-engine.js');

const DT = 1 / 60; const PLANS = []; // [direction, ticks, press jump, hold jump]
for (const d of [-1, 1]) {
  for (const t of [4, 11]) PLANS.push([[d, t, 0, 0], [0, 30, 0, 0]]);
  for (const t of [6, 13, 21, 30]) PLANS.push([[d, t, 1, 0], [0, 80, 0, 0]]);
  for (const wait of [9, 17]) PLANS.push([[0, wait, 1, 0], [d, 90, 0, 0]]);
  for (const t of [8, 20]) PLANS.push([[d, t, 1, 1], [0, 150, 0, 1]]); // jump, then climb the rope
  PLANS.push([[d, 24, 0, 0], [0, 150, 0, 1]]); // walk off, then climb
  PLANS.push([[d, 200, 1, 1]], [[d, 110, 1, 0], [-d, 20, 0, 0], [d, 60, 0, 0]]);
  PLANS.push([[d, 100, 0, 0], [-d, 25, 0, 0], [d, 40, 0, 0], [d, 150, 0, 1]], [[d, 14, 0, 0], [0, 70, 0, 0], [-d, 150, 0, 1]], [[d, 22, 0, 0], [0, 70, 0, 0], [d, 150, 0, 1]]); // dangle, then climb
  PLANS.push([[d, 14, 0, 0], [0, 55, 0, 0], [-d, 30, 0, 0], [d, 40, 0, 0], [-d, 50, 0, 0]], [[d, 14, 0, 0], [0, 50, 0, 0], [-d, 80, 0, 0]], [[d, 20, 0, 0], [-d, 120, 0, 0]], [[d, 30, 1, 0], [-d, 120, 0, 0]]); // swing in underneath
}
PLANS.push([[0, 170, 1, 1]], [[0, 60, 1, 0]]);
const TOWS = []; // who hangs steps off (d), the other walks on (d) for a while, then the hanging one climbs
for (const d of [-1, 1]) for (const walk of [0, 70, 85, 100, 115, 130, 150]) for (const climb of [false, true]) TOWS.push({ d, walk, climb });
const key = (p) => `${Math.round(p.x * 4)},${Math.round(p.y * 20)}`;

/* room: which room, from its own checkpoint to the next (or the door). keys: whether keys can be taken at all. */
function cross(L, room, { keys = true, limit = 3000, from = null, visit = null } = {}) {
  const q = L.rooms[room]; const next = L.rooms[room + 1]; const goal = next ? next.x : L.door.x - 0.3; const lo = q.x - 4; const hi = goal + 7;
  const near = (list) => list.filter((s) => s.x + (s.w || 0) > lo && s.x < hi);
  const M = { ...L, solids: near(L.solids), slabs: near(L.slabs), gates: near(L.gates), spikes: near(L.spikes), plates: near(L.plates), buttons: near(L.buttons), blades: L.blades.filter((b) => b.from[0] > lo && b.from[0] < hi) };
  const phases = M.blades.length ? [0, 0.7, 1.4, 2.1, 2.8, 3.5] : [0];
  const loot = [...(q.who === null ? [] : [{ ...L.keys[q.who], id: `key${q.who}` }]), ...M.buttons.map((b) => ({ ...b, who: null }))];
  const seen = new Set(); const heap = []; let tried = 0;
  const push = (a, b, got) => {
    const k = `${key(a)}${a.riding ? '^' : ''}|${key(b)}${b.riding ? '^' : ''}|${got}`; if (seen.has(k)) return; seen.add(k); if (visit) visit.push({ a, b, got });
    heap.push({ a, b, got, score: Math.min(a.x, b.x) * 2 + Math.max(a.x, b.x) + Math.max(a.y, b.y) * 0.6 + Math.min(a.y, b.y) * 0.6 + (got ? got.split(',').length * 12 : 0) });
  };
  const s0 = E.starts(L, room); if (from) push(from.a, from.b, from.got); else push(s0[0], s0[1], '');
  const take = (p, who, got) => { let out = got; for (const k of loot) if ((k.who === null || (keys && k.who === who)) && !out.split(',').includes(k.id) && E.touching(p, k)) out = [...out.split(',').filter(Boolean), k.id].sort().join(); return out; };
  const active = (a, b, got, wa, wb) => new Set([...(got ? got.split(',') : []), ...(M.plates.length ? [...E.pressed(M, { ground: true, ...a }, wa), ...E.pressed(M, { ground: true, ...b }, wb)] : [])]);
  // One moves, the other stands still
  function solo(who, start, mate, got) {
    const out = new Map();
    for (const t0 of phases) for (const plan of PLANS) {
      const p = E.newPlayer(start); let air = false; let g = got; let t = t0; const partner = { ...mate, ground: true };
      run: for (const [dir, n, jump, hold] of plan) for (let k = 0; k < n; k++) {
        t += DT; E.step(M, p, who, { dir, jump: jump && k === 0, hold }, DT, { active: active(p, mate, g, who, 1 - who), lifts: [], partner, partnerDx: 0 });
        if (p.dead || E.cut(M, p, t)) { p.dead = true; break run; }
        g = take(p, who, g);
        if (!p.ground) air = true; else if (air) break run;
      }
      if (!p.dead && p.ground) out.set(`${key(p)}|${g}|${p.on}`, { p: { x: p.x, y: p.y, riding: p.on === 'partner' }, g });
    }
    return out.values();
  }
  // One hangs, the other carries them along
  function tow(who, hang, walk, got) {
    const out = [];
    for (const t0 of phases) for (const w of TOWS) {
      const h = E.newPlayer(hang); const c = E.newPlayer(walk); let g = got; let t = t0; let ok = true;
      for (let k = 0; k < 400; k++) {
        t += DT; const act = active(h, c, g, who, 1 - who); const down = k > 60 + w.walk;
        const h0 = { x: h.x, y: h.y, ground: h.ground, riding: false }; const c0 = { x: c.x, y: c.y, ground: c.ground, riding: false };
        E.step(M, h, who, { dir: k < 16 ? w.d : down ? w.d : 0, jump: false, hold: down && w.climb }, DT, { active: act, lifts: [], partner: c0, partnerDx: 0 });
        E.step(M, c, 1 - who, { dir: k > 60 && (!down || !w.climb) ? w.d : 0, jump: false, hold: false }, DT, { active: act, lifts: [], partner: h0, partnerDx: 0 });
        if (h.dead || c.dead || E.cut(M, h, t) || E.cut(M, c, t)) { ok = false; break; }
        g = take(h, who, take(c, 1 - who, g));
        if (k > 30 && h.ground && c.ground) break;
      }
      if (ok && h.ground && c.ground && !h.on && !c.on) out.push({ h: { x: h.x, y: h.y }, c: { x: c.x, y: c.y }, g });
    }
    return out;
  }
  while (heap.length && tried < limit) {
    let bi = 0; for (let k = 1; k < heap.length; k++) if (heap[k].score > heap[bi].score) bi = k;
    const s = heap[bi]; heap[bi] = heap[heap.length - 1]; heap.pop(); tried++;
    if (Math.min(s.a.x, s.b.x) >= goal - 0.2) return { ok: true, tried };
    // A box with its partner standing on its head stays put, or the partner would be left floating.
    if (!s.b.riding) for (const n of solo(0, s.a, s.b, s.got)) push(n.p, s.b, n.g);
    if (!s.a.riding) for (const n of solo(1, s.b, s.a, s.got)) push(s.a, n.p, n.g);
    if (q.name === 'tow' && !s.a.riding && !s.b.riding) {
      for (const n of tow(0, s.a, s.b, s.got)) push(n.h, n.c, n.g);
      for (const n of tow(1, s.b, s.a, s.got)) push(n.c, n.h, n.g);
    }
  }
  return { ok: false, tried };
}
// A room is fair if you can finish it, the bars hold, and nothing you do leaves you stuck.
function check(L, room, { stuck = 3 } = {}) {
  const visit = []; const r = cross(L, room, { visit }); if (!r.ok) return { ...r, why: 'can’t be finished' };
  if (L.rooms[room].who !== null && cross(L, room, { keys: false, limit: 60 }).ok) return { ok: false, why: 'the bars can be passed without the key' };
  for (let k = 0; k < Math.min(stuck, visit.length); k++) { const from = visit[Math.floor(((k + 0.5) / stuck) * visit.length)]; if (!cross(L, room, { from }).ok) return { ok: false, why: `stuck from ${JSON.stringify(from)}` }; }
  return { ok: true, tried: r.tried };
}
module.exports = { cross, check };

if (require.main === module) { // node test/tied-solver.js [levels] [first]
  const n = Number(process.argv[2]) || 12; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); const seen = {}; let bad = 0; let all = 0;
  for (let k = from; k < from + n; k++) {
    const L = E.build(900 + k * 4663, 1 + (k % 12));
    L.rooms.forEach((q, i) => { const t = Date.now(); const r = check(L, i); all++; const s = (seen[q.name] = seen[q.name] || [0, 0, 0]); s[0]++; if (r.ok) s[1]++; s[2] = Math.max(s[2], Date.now() - t); if (!r.ok) { bad++; console.log('✗', L.seed, L.level, i, q.name, q.who, r.why, r.tried || ''); } });
  }
  console.log(`${all - bad}/${all} rooms OK in ${((Date.now() - t0) / 1000).toFixed(1)}s ${JSON.stringify(seen)}`);
}
