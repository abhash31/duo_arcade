// Proves sections of the Tied Together mountain can be climbed, with the real rope physics.
// One box moves while the other stands still as its anchor; a best-first search looks for a way to get both
// boxes from one camp to the next. There are no dead ends to look for: you can always drop back down, and
// falling into the mist returns you both to the camp.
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
}
PLANS.push([[0, 170, 1, 1]], [[0, 60, 1, 0]]);
const key = (p) => `${Math.round(p.x * 4)},${Math.round(p.y * 20)}`;

/* solo: one box without a rope, camp already open (must fail)
   locked: the keys never count (must fail: no way round a locked camp) */
function climb(m, i, { solo = false, locked = false, limit = solo ? 4000 : 40000 } = {}) {
  const KEYS = m.get(i).keys;
  const L = E.slice(m, i - 1, i); const top = m.get(i).top; const floor = m.get(i).y - 1;
  const seen = new Set(); const heap = []; let tried = 0; const memo = new Map();
  const push = (a, b, got) => { // got: bit 1 = pink's key, bit 2 = blue's
    const k = `${key(a)}${a.riding ? '^' : ''}|${key(b)}${b.riding ? '^' : ''}|${got}`; if (seen.has(k)) return; seen.add(k);
    heap.push({ a, b, got, score: solo ? a.y : Math.min(a.y, b.y) * 2 + Math.max(a.y, b.y) + ((got & 1) + (got >> 1)) * 9 }); // help whoever is lower
  };
  const [sa, sb] = E.campStarts(m, i); push(sa, sb, 0);
  const moves = (who, from, mate, open) => {
    const active = E.openCamps(i, [open, open]);
    const mk = `${open}|${who}|${key(from)}|${solo ? '' : key(mate)}`; if (memo.has(mk)) return memo.get(mk);
    const out = new Map();
    for (const plan of PLANS) {
      const p = E.newPlayer(from); let air = false; let found = false; const env = { active, lifts: [], partner: solo ? null : { ...mate, ground: true }, partnerDx: 0 };
      run: for (const [dir, n, jump, hold] of plan) for (let k = 0; k < n; k++) {
        if (solo) T.step(L, p, who, { dir, jump: jump && k === 0 }, DT, env); else E.step(L, p, who, { dir, jump: jump && k === 0, hold }, DT, env);
        if (p.dead || p.y < floor) break run;
        if (E.touchingKey(p, KEYS[who])) found = true;
        if (!p.ground) air = true; else if (air) break run;
      }
      if (!p.dead && p.ground && p.y >= floor) out.set(`${key(p)}|${found}|${p.on}`, { x: p.x, y: p.y, found, riding: p.on === 'partner' });
    }
    memo.set(mk, [...out.values()]); return memo.get(mk);
  };
  while (heap.length && tried < limit) {
    let bi = 0; for (let k = 1; k < heap.length; k++) if (heap[k].score > heap[bi].score) bi = k;
    const s = heap[bi]; heap[bi] = heap[heap.length - 1]; heap.pop(); tried++;
    const open = solo || (!locked && s.got === 3);
    if (locked ? Math.max(s.a.y, s.b.y) >= top - 0.05 : s.a.y >= top - 0.05 && (solo || s.b.y >= top - 0.05)) return { ok: true, tried };
    // A box with its partner standing on its head stays put, or the partner would be left floating.
    if (!s.b.riding) for (const n of moves(0, s.a, s.b, open)) push(n, s.b, s.got | (n.found ? 1 : 0));
    if (!solo && !s.a.riding) for (const n of moves(1, s.b, s.a, open)) push(s.a, n, s.got | (n.found ? 2 : 0));
  }
  return { ok: false, tried };
}
module.exports = { climb };

if (require.main === module) { // node test/tied-solver.js [count] [first]
  const n = Number(process.argv[2]) || 20; const from = Number(process.argv[3]) || 0; const t0 = Date.now(); let bad = 0; let tried = 0; const seen = {};
  for (let k = from; k < from + n; k++) {
    const m = E.mountain(900 + k * 4663); const i = k % 32;
    const r = climb(m, i); const alone = climb(m, i, { solo: true }).ok; const sneak = climb(m, i, { locked: true, limit: 250 }).ok; tried += r.tried;
    m.get(i).pieces.forEach((p) => { seen[p] = (seen[p] || 0) + 1; });
    if (!r.ok || alone || sneak) { bad++; console.log('✗', m.seed, i, m.get(i).pieces.join('+'), JSON.stringify({ ...r, alone, sneak })); }
  }
  console.log(`${n - bad}/${n} sections OK in ${((Date.now() - t0) / 1000).toFixed(1)}s, ${Math.round(tried / n)} states each ${JSON.stringify(seen)}`);
}
