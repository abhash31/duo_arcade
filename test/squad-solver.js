// Plays Jungle Squad levels with two bots that use the real movement, bullets and server rules.
// They look a second ahead. care = how often they watch out for danger (1 = always, people are more like 0.5). alone: only this one plays (the other stands still, unhurt).
const E = require('../public/squad-engine'); const G = require('../games/squad'); const { SIZE } = E; const DT = 1 / 60;

function play(level, { seed = null, max = 300, think = 9, alone = null, forced = null, slack = 0.05, care = 1, solo = false } = {}) {
  let now = 1000; const s = G.create(0, now); s.level = level; const build = (sd) => { s.map = E.build(sd, level, forced || {}); s.seed = sd; }; build(seed || 1 + Math.floor(Math.random() * 2 ** 31)); s.extra = []; G.reset(s, now);
  const L = s.map; const bots = []; let attempt = null; const hurts = { shot: 0, touch: 0, fell: 0 }; let downs = 0; let saved = 0; let lost = 0; const start = now; const times = []; let bossAt = 0; let roomAt = now; let room = 0;
  const reset = () => { attempt = s.attempt; const at = E.starts(L, s.room); for (const i of [0, 1]) bots[i] = { p: E.newPlayer(at[i]), i, face: 1, safe: 2, cool: 0, shots: [], plan: { dir: 0, jump: -1 }, tick: i * 4, spot: at[i], put: s.put[i] ? s.put[i].n : 0, dealt: [] }; };
  const envOf = (t) => { const act = new Set(); for (let i = 0; i < s.room; i++) act.add(`g${i}`); return { active: act, lifts: E.glide(L, t / 1000), partner: null, partnerDx: 0 }; };
  const foesAt = (t) => { const out = []; for (const f of s.foes) { if (f.dead || f.wake === null) continue; const e = L.foes[f.id]; const q = E.foeAt(e, (t - f.wake) / 1000); if (q) out.push({ e, q, sh: f.sh, turned: faceAt(t) }); } return out; };
  const faceAt = (t) => { let k = s.turn[0].face; for (const q of s.turn) if (t >= q.at) k = q.face; return k; };
  const alive = (q) => { const f = s.foes[q.id]; return !f || !f.dead || f.dead > q.at; };
  function near(x) { const f = (a) => a.filter((q) => q.x + q.w > x - 9 && q.x < x + 9); return { ...L, solids: f(L.solids), slabs: f(L.slabs), gates: f(L.gates), spikes: f(L.spikes) }; }

  function goalOf(b, t) {
    const { p, i } = b; const mate = bots[1 - i]; const r = L.rooms[s.room]; if (s.clearAt) return { x: p.x };
    if (alone === null && s.health[1 - i] <= 0) return { x: mate.p.x, y: mate.p.y, close: true };
    const boss = s.foes.find((f) => L.foes[f.id].kind === 'boss' && f.wake !== null && !f.dead);
    if (boss && p.x > r.ax - 0.5) {
      const q = E.foeAt(L.foes[boss.id], Math.max(0, (t - boss.wake) / 1000)); const c = q.x + 1.4; const side = i ? 1 : -1; const on = p.x + 0.4 < c ? -1 : 1; const f = r.ay;
      if (on === side || alone !== null) return { x: Math.max(r.ax + 0.2, Math.min(r.ax + E.ARENA - 1.2, c - 0.4 + side * (i ? 5 : 3.6))) }; // pink stays close and draws its fire
      if (p.y < f + 1.9) return { x: r.ax + (on < 0 ? 2 : 10.4), y: f + 2 }; if (p.y < f + 3.8) return { x: r.ax + (on < 0 ? 4.9 : 7.3), y: f + 4 }; return { x: r.ax + (side < 0 ? 1.8 : 10.6), y: f + 2 };
    }
    const crate = L.crates.findIndex((c, k) => c.room === s.room && !s.taken.includes(k)); const all = [0, 1].every((k) => alone !== null || E.inArena(L, s.room, bots[k].p.x));
    if (s.wave < 0) return { x: r.ax + (i ? 2.4 : 0.9) };
    if (crate >= 0 && all && (s.room + i) % 2 === 0 && !foesAt(t).some((k) => Math.abs(k.q.x - p.x) < 3)) return { x: L.crates[crate].x - 0.3, y: L.crates[crate].y, crate: true };
    const mine = foesAt(t).filter((k) => !(k.sh > 0 && k.e.who !== i)).sort((a, c) => Math.abs(a.q.x - p.x) - Math.abs(c.q.x - p.x))[0]; // keep some distance
    if (!mine) return { x: r.ax + (i ? 8 : 4) };
    const d = p.x - mine.q.x; const seesIt = Array.from({ length: 12 }, (_, k) => (k + 1) / 13).every((k) => !E.inSolid(L, p.x + 0.4 + (mine.q.x + 0.4 - p.x - 0.4) * k, p.y + 0.42 + (mine.q.y + 0.5 - p.y - 0.42) * k)); if (!seesIt || Math.abs(mine.q.y - p.y) > Math.abs(d) * 2 + 2) return { x: mine.q.x + (Math.sign(d) || 1) * 2 }; const x = Math.abs(d) > 7 || Math.abs(d) < 3.5 ? mine.q.x + (Math.sign(d) || 1) * 5 : p.x; const lo = r.ax + 0.1; const hi = r.ax + E.ARENA - 1; return { x: x < lo ? mine.q.x + 5 : x > hi ? mine.q.x - 5 : x };
  }
  function choose(b, t, goal) {
    const M = near(b.p.x); const watch = Math.random() < care; const shots = !watch ? [] : s.shots.filter((q) => alive(q) && q.at < t + 350); let best = null; const list = watch ? foesAt(t).map((k) => k.e) : []; const wake = Object.fromEntries(s.foes.map((f) => [f.id, f.wake]));
    for (const dir of [Math.sign(goal.x - b.p.x) || 1, 0, -(Math.sign(goal.x - b.p.x) || 1)]) for (const jump of [-1, 0, 7, 14]) for (const len of dir ? [60, 38, 26, 14] : [60]) {
      const q = { ...b.p }; let cost = 0; let air = 0; let k = 0; let close = 99;
      for (; k < 60; k++) {
        const tt = t + k * 1000 * DT; E.step(M, q, b.i, { dir: k < len ? (Math.abs(goal.x - q.x) < 0.08 && dir === Math.sign(goal.x - b.p.x) ? 0 : dir) : 0, jump: k === jump }, DT, envOf(tt)); if (!q.ground) air++;
        if (goal.crate) close = Math.min(close, Math.hypot(goal.x + 0.3 - q.x - 0.4, goal.y - q.y)); if (q.dead) { cost += 400; break; }
        if (k * DT > b.safe && k % 2 === 0) { if (shots.some((z) => E.shotHits(L, z, (tt - z.at) / 1000, q))) { cost += 90 - k; break; } if (list.some((e) => { const w = E.foeAt(e, (tt - wake[e.id]) / 1000); return w && w.ready && E.touches(q, w, e, -0.1); })) { cost += 110 - k; break; } }
      }
      if (!q.dead && !q.ground) { const z = { ...q }; for (let j = 0; j < 70 && !z.ground && !z.dead; j++) E.step(M, z, b.i, { dir: j + k < len ? dir : 0, jump: false }, DT, envOf(t + (k + j) * 1000 * DT)); if (z.dead) cost += 300; }
      cost += Math.abs(goal.x - q.x) * 4 + (goal.crate ? close * 8 : goal.y !== undefined ? Math.abs(goal.y - q.y) * 5 : 0) + (jump >= 0 ? 0.6 : 0) + Math.random() * 0.4; if (!best || cost < best.cost) best = { cost, dir, jump, len, goal: goal.x };
    }
    return best;
  }

  reset(); let beat = 0;
  while ((now - start) / 1000 < max) {
    now += 1000 * DT; const t = now - s.startedAt;
    if (attempt !== s.attempt) reset();
    if (room !== s.room) { times.push(Math.round((now - roomAt) / 1000)); room = s.room; roomAt = now; if (L.rooms[room].boss) bossAt = now; }
    const list = foesAt(t);
    for (const b of bots) {
      const { i, p } = b; const awake = s.health[i] > 0; const idle = alone !== null && alone !== i; b.safe = Math.max(0, b.safe - DT); b.cool -= DT;
      if (s.put[i] && s.put[i].n !== b.put) { b.put = s.put[i].n; b.p = E.newPlayer(s.put[i]); b.safe = 2; continue; }
      if (idle) { const m = bots[alone].p; Object.assign(p, { x: m.x, y: m.y, ground: true }); G.cleanLive(s, { p: [p.x, p.y, 1], seed: s.seed, attempt: s.attempt }, i, now); continue; }
      if (awake && b.tick++ % think === 0) { b.goal = goalOf(b, t); b.plan = { ...choose(b, t, b.goal), at: 0 }; }
      const g = b.goal || { x: p.x }; const dir = !awake ? 0 : b.plan.at < b.plan.len ? (Math.abs(g.x - p.x) < 0.08 ? 0 : b.plan.dir) : 0; const jump = awake && b.plan.at === b.plan.jump; b.plan.at++;
      E.step(near(p.x), p, i, { dir, jump }, DT, envOf(t));
      if (p.ground && !p.on && !p.dead && L.floors.some((q) => Math.abs(q.y - p.y) < 0.05 && p.x > q.x + 0.3 && p.x + SIZE < q.x + q.w - 0.3)) b.spot = { x: p.x, y: p.y }; if (solo && s.health[i]) s.health = [3, 3]; // (only testing whether one can do it at all)
      let hit = null; if (p.dead) { hit = 'fell'; b.p = E.newPlayer(b.spot); } else if (awake && !b.safe) { if (s.shots.some((q) => alive(q) && E.shotHits(L, q, (t - q.at) / 1000, p))) hit = 'shot'; else if (list.some((k) => k.q.ready && E.touches(p, k.q, k.e))) hit = 'touch'; }
      if (hit && awake) { hurts[hit]++; b.safe = 1.3; if (s.health[i] === 1) downs++; const h = s.hearts; G.act(s, i, { type: 'hurt', seed: s.seed, attempt: s.attempt }, now); if (s.hearts < h) lost++; if (s.over || attempt !== s.attempt) break; }
      const target = list.filter((k) => !(k.sh > 0 && k.e.who !== i)).sort((a, c) => Math.abs(a.q.x - p.x) - Math.abs(c.q.x - p.x))[0]; if (target) b.face = target.q.x + target.e.w / 2 > p.x + 0.4 ? 1 : -1;
      if (awake && list.length && b.cool <= 0) { b.cool = 1 / E.WEAPONS[s.weapon[i]].rate; b.shots.push(...E.fire(s.weapon[i], p, b.face, E.aim(L, p, i, b.face, list) + (Math.random() - 0.5) * slack * 2)); }
      const hits = []; b.shots = b.shots.filter((z) => { hits.push(...E.fly(L, z, i, list, DT)); return z.far > 0; }); if (hits.length) G.act(s, i, { type: 'hits', l: hits.map((h) => [h.id, h.dmg]), seed: s.seed, attempt: s.attempt }, now);
      const c = L.crates.findIndex((q, k) => !s.taken.includes(k) && Math.hypot(q.x - p.x - 0.4, q.y + 0.4 - p.y - 0.4) < 0.9); if (c >= 0) G.act(s, i, { type: 'take', i: c, seed: s.seed, attempt: s.attempt }, now);
      G.cleanLive(s, { p: [b.p.x, b.p.y, 1], seed: s.seed, attempt: s.attempt }, i, now);
    }
    if (s.over) return { ok: false, why: 'hearts', level, seed: s.seed, room: s.room, of: L.rooms.length - 1, secs: Math.round((now - start) / 1000), hurts, downs, lost };
    if (now >= beat) { beat = now + 60; const down = s.health.filter((h) => !h).length; const h = s.hearts; G.beat(s, now); G.changed(s, now); if (s.map !== L || s.clearAt) return { ok: true, level, seed: s.seed, secs: Math.round((now - start) / 1000), boss: Math.round((now - bossAt) / 1000), times, hurts, downs, lost, hearts: s.hearts }; if (s.hearts < h) lost++; else if (s.health.filter((k) => !k).length < down) saved++; }
  }
  return { ok: false, why: 'time', level, seed: s.seed, room: s.room, of: L.rooms.length - 1, wave: s.wave, at: bots.map((b) => [+(b.p.x - L.rooms[s.room].ax).toFixed(1), +(b.p.y - L.rooms[s.room].ay).toFixed(1), b.goal && +(b.goal.x - L.rooms[s.room].ax).toFixed(1)]), left: foesAt(now - s.startedAt).map((k) => [k.e.kind, +(k.q.x - L.rooms[s.room].ax).toFixed(1), k.sh]), pieces: L.pieces, hurts, downs, lost };
}
module.exports = { play };

if (require.main === module) { // node test/squad-solver.js [per level] [levels...]
  const care = Number(process.env.CARE) || 1; const n = Number(process.argv[2]) || 6; const t0 = Date.now(); for (const level of process.argv.slice(3).map(Number)) {
    const r = []; for (let k = 0; k < n && Date.now() - t0 < 26000; k++) r.push(play(level, { care })); const won = r.filter((q) => q.ok); const mean = (f) => (r.reduce((a, q) => a + f(q), 0) / r.length).toFixed(1);
    console.log(`level ${level}: ${won.length}/${r.length} won, ${(won.reduce((a, q) => a + q.secs, 0) / (won.length || 1)).toFixed(0)}s, boss ${(won.reduce((a, q) => a + q.boss, 0) / (won.length || 1)).toFixed(0)}s, shot ${mean((q) => q.hurts.shot)} touched ${mean((q) => q.hurts.touch)} fell ${mean((q) => q.hurts.fell)}, downs ${mean((q) => q.downs)}, hearts lost ${mean((q) => q.lost)} (${((Date.now() - t0) / 1000).toFixed(0)}s)`); for (const q of r.filter((k) => !k.ok).slice(0, 2)) console.log('   ✗', JSON.stringify(q).slice(0, 420));
  }
}
