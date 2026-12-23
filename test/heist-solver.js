// Proves a museum can be robbed by actually doing it: two boxes go in, take the painting and carry it out, with the
// real movement and security. Each waits at a safe spot, looks ahead, and goes when the way is clear.
const T = require('../public/tower-engine.js');
const E = require('../public/heist-engine.js');

const DT = 1 / 60;
function rob(L, { alone = false, patience = 40 } = {}) {
  const held = (ps) => new Set(ps.flatMap((p, i) => L.plates.filter((q) => T.pressing(p, i, q)).map((q) => q.id)));
  const s = { p: L.starts.map((q) => T.newPlayer(q)), t: 0, open: new Set(), carrying: false };
  if (alone) s.p[1].x = -30;
  const copy = (q) => ({ p: q.p.map((x) => ({ ...x })), t: q.t, open: new Set(q.open), carrying: q.carrying });
  // Advance everyone by one tick; dirs = what each box presses. False = somebody was noticed.
  function tick(q, dirs) {
    const h = held(q.p);
    const active = new Set([...q.open, ...h]);
    q.p.forEach((p, i) => {
      if (alone && i === 1) return;
      const want = dirs[i]; const stuck = want && Math.abs(p.vx) < 0.5 && p.ground && q.stuck?.[i] > 6;
      E.step(L, p, i, { dir: want, jump: !!stuck || (!!want && p.ground && L.lasers.some((z) => z.wire && (z.x - p.x - 0.4) * want > 0 && (z.x - p.x - 0.4) * want < 1.35)) }, DT, { active, carrying: q.carrying, partner: q.p[1 - i] });
      q.stuck = q.stuck || [0, 0]; q.stuck[i] = want && Math.abs(p.vx) < 0.5 ? q.stuck[i] + 1 : 0; // a step in the floor: jump
    });
    q.t += DT;
    const h2 = held(q.p);
    return q.p.every((p, i) => (alone && i === 1) || !E.spotted(L, p, q.t, h2));
  }
  // Walk box i to x (its centre) without being noticed, waiting first if needed. Changes s.
  function go(i, x) {
    let now = s;
    for (let w = 0; w < patience * 10; w++) {
      const q = copy(now); q.stuck = [0, 0]; let fine = true;
      for (let k = 0; k < 220; k++) {
        const d = x - (q.p[i].x + 0.4); const there = Math.abs(d) < 0.12;
        if (there && Math.abs(q.p[i].vx) < 0.1 && q.p[i].ground) { Object.assign(s, q); return true; }
        const dirs = [0, 0]; dirs[i] = there ? 0 : Math.sign(d);
        if (!tick(q, dirs)) { fine = false; break; }
      }
      if (fine) return false; // blocked for good: waiting won't help
      if (now === s) now = copy(s);
      for (let k = 0; k < 6; k++) if (!tick(now, [0, 0])) return false; // noticed while waiting
    }
    return false;
  }
  // Fetch your own key: walk under it, and jump if it hangs high. Then take it to the door.
  function fetch(i, k) {
    if (!go(i, k.x)) return false;
    for (let n = 0; n < 60; n++) {
      if (E.touchingKey(s.p[i], i, k)) { while (!s.p[i].ground) if (!tick(s, [0, 0])) return false; return true; }
      if (n === 0) s.p[i].buffer = 0.1; // press JUMP
      if (!tick(s, [0, 0])) return false;
    }
    return false;
  }
  const both = alone ? [0] : [0, 1];
  const trip = (rooms, back) => {
    for (const room of rooms) {
      const hall = back ? [] : room.hall; // the steps in front of this room
      for (const x of hall) for (const i of alone ? [0] : [0, 1]) if (!go(i, x)) return `hallway before ${room.name}`;
      const stops = back ? [...room.stops].reverse() : room.stops; const pads = back ? [...room.pads].reverse() : room.pads;
      const lead = back ? [1, 0] : [0, 1]; // whoever is in front goes first
      const crew = alone ? [0] : lead;
      if (room.name === 'keys' && !back) {
        const door = L.doors.find((d) => d.x > room.x && d.x < room.x + room.w); const inside = [];
        for (const i of crew) {
          if (!fetch(i, L.keys.find((k) => k.who === i && k.door === door.id))) return `${room.name}: ${i} can't get the key`;
          if (!go(i, door.x - 0.6 - (i ? 0.3 : 0)) || !E.atDoor(s.p[i], door)) return `${room.name}: ${i} can't reach the lock`;
          inside.push(i);
        }
        if (inside.length === 2) s.open.add(door.id);
        for (const i of crew) for (const x of room.stops.slice(3)) if (!go(i, x)) return `${room.name}: door`;
      } else if (room.name === 'hold' || room.name === 'relay') {
        const end = stops[stops.length - 1]; const spots = pads.map((q) => q[0] + 0.5);
        if (crew[1] === undefined) { for (const x of [...spots, end]) if (!go(crew[0], x)) return `${room.name}: alone`; continue; }
        for (const [i, x] of [stops[0], ...spots, end].flatMap((q) => [[crew[0], q], [crew[1], q]])) if (!go(i, x)) return `${room.name}: ${i} to ${(x - room.x).toFixed(1)}`;
      } else for (const x of stops) for (const i of crew) if (!go(i, x)) return `${room.name}: stop ${(x - room.x).toFixed(1)}${back ? ' back' : ''}`;
      if (back) for (const x of [...room.hall].reverse()) for (const i of [1, 0]) if (!go(i, x)) return `hallway before ${room.name}, back`;
    }
    return null;
  };
  let bad = trip(L.rooms, false);
  if (bad) return { ok: false, at: `in, ${bad}` };
  for (const i of both) if (!go(i, L.painting.x + (i ? 0.4 : 1.6))) return { ok: false, at: 'painting' };
  if (alone) return { ok: true };
  s.carrying = true; const half = s.t;
  for (const x of [1, -0.3]) for (const i of [1, 0]) if (!go(i, L.painting.x + x - 1)) return { ok: false, at: 'leaving the painting' };
  bad = trip([...L.rooms].reverse(), true);
  if (bad) return { ok: false, at: `out, ${bad}` };
  for (const [i, x] of [[1, 3], [0, 3.1], [1, 0.8], [0, 2]]) if (!go(i, L.van.x + x)) return { ok: false, at: 'van' };
  return { ok: true, secs: Math.round(s.t), inside: Math.round(half) };
}
module.exports = { rob };

if (require.main === module) { // node test/heist-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; const seen = {}; let long = 0;
  for (let i = from; i < from + n; i++) {
    const L = E.build(600 + i * 4289, 1 + ((i * 7) % 20)); const r = rob(L); const alone = rob(L, { alone: true, patience: 8 }).ok; long = Math.max(long, r.secs || 0);
    L.rooms.forEach((q) => { seen[q.name] = (seen[q.name] || 0) + 1; });
    if (!r.ok || alone) { bad++; console.log('✗', L.seed, L.level, L.rooms.map((q) => q.name).join('+'), JSON.stringify({ ...r, alone })); }
  }
  console.log(`${n - bad}/${n} museums OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, longest heist ${long}s ${JSON.stringify(seen)}`);
}
