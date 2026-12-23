// Plays Rooftop Run levels with two careful bots that use the real movement, against the real police.
const E = require('../public/chase-engine'); const { SIZE } = E; const DT = 1 / 60;

function play(L, { alone = null, max = 30, rooms = null, lever = false } = {}) {
  const S = { t: 3, latched: [], planks: {}, seen: 0, hits: 0 }; const list = rooms || L.rooms.map((_, i) => i); const p = E.starts(L, list[0]).map(E.newPlayer); const plan = [null, null]; const secs = [];
  let M = L; let apart = alone !== null; // in rooms without teamwork the bots keep out of each other's way, as two people would
  const near = (lo, hi) => { const f = (a) => a.filter((s) => s.x + (s.w || 0) > lo && s.x < hi); M = { ...L, solids: f(L.solids), slabs: f(L.slabs), gates: f(L.gates), spikes: f(L.spikes), springs: f(L.springs), belts: f(L.belts), plates: f(L.plates), barrels: L.barrels.filter((q) => q.x1 > lo && q.x0 < hi), lights: L.lights.filter((q) => q.x1 > lo && q.x0 < hi) }; };
  const active = (planks) => new Set([...S.latched, ...planks, ...E.pressed(M, p[0], 0), ...E.pressed(M, p[1], 1)]);

  // Tries many ways to run and jump, and takes the one that ends up closest to the goal without getting hurt.
  function think(who, goal) {
    const me = p[who]; const d = Math.sign(goal.x - me.x); let best = null; const on = active(E.crumble(M, { ...S.planks }, [], 0));
    const tryIt = (delay, hold, go, still = 0) => {
      const q = { ...me }; const pl = { ...S.planks }; let t = S.t; let bad = 0; let k = 0; let air = false; let turned = 0;
      const jumpAt = delay < 0 ? -1 : delay; const end = delay < 0 ? hold : delay + hold;
      for (; k < 170; k++) {
        const act = new Set(on); for (const id of L.weak) act.delete(id); for (const id of E.crumble(M, pl, [q], DT)) act.add(id);
        const dir = k < still ? 0 : k < end + still ? (Math.abs(goal.x - q.x) < 0.06 || (goal.x - q.x) * d < 0 ? 0 : d) : 0; t += DT;
        E.step(M, q, who, { dir, jump: k === jumpAt + still && delay >= 0 }, DT, { active: act, lifts: [], partner: apart ? null : { ...p[1 - who] }, partnerDx: 0, time: t });
        if (q.dead) return; if (q.hit) bad += 40; if (E.spotted(M, q, t)) bad += 1; if (!q.ground) air = true; else if (air) turned++;
        if (k >= end + still && q.ground && Math.abs(q.vx) < 0.1 && k > 12) break;
      }
      if (!q.ground) return;
      if (go && !air && k > 40) k = 40;
      const score = -Math.abs(goal.x - q.x) - bad * 2 - (goal.y !== undefined && q.y < goal.y - 0.05 ? 20 : 0) - (goal.on && q.on !== 'partner' ? 20 : 0) - k * 0.004;
      if (!best || score > best.score + 1e-6) best = { score, delay, hold, still, d, goal, air, len: air ? k + 1 : Math.min(k + 1, 12), k: 0, was: me.x };
    };
    tryIt(-1, 0, false); for (const h of [6, 14, 26, 40, 60]) tryIt(-1, h, true);
    for (const delay of [0, 4, 9, 14, 20, 27, 35, 44]) for (const hold of [4, 10, 16, 22, 28, 34, 46]) tryIt(delay, hold, false);
    if (best && best.score < -20 + 0) for (const still of [15, 30]) for (const h of [26, 40]) tryIt(-1, h, false, still);
    return best || { delay: -1, hold: 0, still: 0, d, goal, len: 3, k: 0 };
  }
  function drive(who, goal) {
    const me = p[who]; const now = plan[who]; const same = now && now.goal.x === goal.x && now.goal.y === goal.y && now.goal.on === goal.on;
    if (!now || now.k >= now.len || (!same && me.ground && !now.air)) { if (!me.ground && (!now || now.k >= now.len)) return { dir: 0, jump: false }; plan[who] = think(who, goal); }
    const q = plan[who]; const k = q.k++; const end = q.delay < 0 ? q.hold : q.delay + q.hold;
    return { dir: k < q.still ? 0 : k < end + q.still ? (Math.abs(q.goal.x - me.x) < 0.06 || (q.goal.x - me.x) * q.d < 0 ? 0 : q.d) : 0, jump: q.delay >= 0 && k === q.delay + q.still };
  }

  const settled = (q, x) => q.ground && q.on !== 'partner' && Math.abs(q.x - x) < 0.12 && Math.abs(q.vx) < 0.1;
  const boost = (q, wall, y, done, to = wall + 0.7) => { // pink climbs from blue's head
    const [a, b] = p; const base = wall - SIZE - 0.05;
    const up = a.y >= y - 0.05 && a.ground; if (up || done || a.x > wall - 0.1) return null;
    return [a.on === 'partner' ? { x: to, y } : settled(b, base) ? { x: base, on: true } : { x: wall - 3 }, { x: base }];
  };
  const scripts = {
    wall(q, end) { const f = q.y; const w = q.at.wall; const btn = L.buttons.find((b) => b.x > w && b.x < w + 5); const open = S.latched.includes(btn.id); const go = boost(q, w, f + 3, false); if (go) return go;
      return [open ? { x: end } : { x: btn.x }, !open ? { x: w - 0.85 } : p[1].y >= f + 2.95 ? { x: end } : p[1].y >= f + 1.45 ? { x: w + 0.7, y: f + 3 } : { x: w - 0.95, y: f + 1.5 }]; },
    gate(q, end) { const { plates, doors } = q.at; const n = plates.length - 1; const [a, b] = p; // pink leads
      let i = 0; while (i < n && b.x > doors[i] + 0.4) i++; // how many doors blue is through
      return [{ x: i >= n ? end : a.x > doors[i] + 0.4 || settled(b, plates[i]) || (i && b.ground && Math.abs(b.x - plates[i]) < 0.12) ? plates[i + 1] : i ? plates[i] : plates[0] - 1.3 }, { x: i >= n ? end : settled(a, plates[i + 1]) ? plates[i + 1] : plates[i] }]; },
    split(q, end) { const f = q.y; const { wall, plates, doors, out } = q.at; const [a, b] = p; if (a.x < out - 0.5 && a.y < f + 2.95) { if (b.y > f + 2.9 && b.ground) return [{ x: wall - 4 }, { x: wall - 3.3 }]; if (a.ground && a.x > wall - 0.1) return [{ x: wall - 2.6 }, { x: b.x > wall ? wall - 1.2 : wall - 0.85 }]; const go = boost(q, wall, f + 3, false, wall - 0.9); if (go) return go; }
      return [{ x: b.x > doors[2] + 0.4 ? end : a.x > doors[1] + 0.4 ? plates[2] : b.x > doors[0] + 0.4 && settled(b, plates[1]) ? plates[2] : plates[0] }, { x: b.x > doors[2] + 0.4 ? end : b.x > doors[0] + 0.4 ? (settled(a, plates[2]) ? end : plates[1]) : settled(a, plates[0]) ? plates[1] : wall - 0.85 }]; },
  };
  scripts.awning = (q, end) => p.map((m) => { const w = q.at.find((k) => m.x < k.wall - 0.3 && m.y < k.top - 0.1); return !w ? { x: end } : m.x > w.pad + 0.7 || m.x < w.pad - 1.6 ? { x: w.pad - 1.3 } : { x: w.wall + 0.6, y: w.top }; });
  scripts.bridge = scripts.gate;
  scripts.lever = (q, end) => { if (!lever || S.latched.includes(q.drop)) return [{ x: end }, { x: end }]; const s = q.at.shelf; const [a, b] = p; const base = s + 0.5; if (a.y >= q.y + 2.95 && a.ground) return [{ x: L.buttons.find((k) => k.id === q.drop).x }, { x: base }]; return [a.on === 'partner' ? { x: s + 0.5, y: q.y + 3 } : settled(b, base) ? { x: base, on: true } : { x: s - 1.6 }, { x: base }]; };

  for (const i of list) {
    const q = L.rooms[i]; const next = i + 1 < L.rooms.length ? L.rooms[i + 1] : null; const end = (next ? next.x : L.last) + 0.7; near(q.x - 6, end + 8); apart = alone !== null || !(E.TEAM.includes(q.name) || (lever && q.name === 'lever')); const t0 = S.t; const who = alone === null ? [0, 1] : [alone];
    for (;;) {
      if (who.every((k) => p[k].ground && p[k].x > end - 0.4)) break;
      if (S.t - t0 > max) return { ok: false, room: q.name, i, why: 'time', p: p.map((k) => [+k.x.toFixed(2), +k.y.toFixed(2)]), at: q.at, x: q.x, secs };
      const goals = (alone === null || q.name === 'awning') && scripts[q.name] ? scripts[q.name](q, end) : [{ x: end }, { x: end }];
      const moves = who.map((k) => drive(k, goals[k])); S.t += DT; const planks = E.crumble(M, S.planks, who.map((k) => p[k]), DT); const on = active(planks); const was = p.map((k) => ({ ...k }));
      who.forEach((k, j) => {
        E.step(M, p[k], k, moves[j], DT, { active: on, lifts: [], partner: apart ? null : was[1 - k], partnerDx: 0, time: S.t });
        if (p[k].hit) S.hits++; if (E.spotted(M, p[k], S.t)) S.seen++;
        for (const b of L.buttons) if (!S.latched.includes(b.id) && E.touching(p[k], b)) S.latched.push(b.id);
      });
      if (who.some((k) => p[k].dead)) return { ok: false, room: q.name, i, why: 'fell', p: p.map((k) => [+k.x.toFixed(2), +k.y.toFixed(2)]), x: q.x, secs };
    }
    secs.push([q.name, +(S.t - t0).toFixed(1), +q.par.toFixed(1)]);
  }
  return { ok: true, secs, seen: S.seen, hits: S.hits, latched: S.latched };
}
// Do these times beat the police? The closest they get, in seconds, with a pair that needs `slow` times as long as the bots.
function lead(L, secs, slow = 1) {
  let gap = L.grace; let least = gap;
  secs.forEach(([, took], i) => { gap = Math.min(L.lead, gap + L.rooms[i].secs - took * slow); least = Math.min(least, gap); });
  return least;
}
module.exports = { play, lead };

if (require.main === module) { // node test/chase-solver.js [count] [first]
  const n = Number(process.argv[2]) || 12; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let ok = 0; const took = {}; let close = 99; let slow = 9;
  for (let i = from; i < from + n; i++) {
    const L = E.build(100 + i * 4099, 1 + ((i * 7) % 20)); const r = play(L);
    if (!r.ok) { console.log('✗', L.seed, L.level, JSON.stringify(r)); continue; }
    const g = lead(L, r.secs); close = Math.min(close, g); if (g > 0) ok++; else console.log('✗ caught', L.seed, L.level, g);
    let k = 1; while (lead(L, r.secs, k + 0.05) > 0 && k < 5) k += 0.05; slow = Math.min(slow, k);
    r.secs.forEach(([name, s, par]) => { const q = took[name] = took[name] || [0, 0, 0, 0]; q[0]++; q[1] += s; q[2] = Math.max(q[2], s / par); q[3] += par; });
  }
  for (const q of Object.values(took)) { q[1] = +(q[1] / q[0]).toFixed(1); q[3] = +(q[3] / q[0]).toFixed(1); q[2] = +q[2].toFixed(2); }
  console.log(`${ok}/${n} levels escaped in ${((Date.now() - t0) / 1000).toFixed(0)}s, police at least ${close.toFixed(1)}s behind, still fine at ${slow.toFixed(2)}x the bots' time; [count, bot secs, worst/par, par] ${JSON.stringify(took)}`);
}
