// Two simulated cooks work random shifts through the real server rules, at human speed: `pace` ms per tap (looking,
// deciding, tapping, lag) and faster taps for chopping. Used to prove shifts are winnable, and to set the difficulty.
const K = require('../games/kitchen.js');

// Which open order each piece of food is for, the most finished food first.
function plan(s, now) {
  const foods = [];
  s.hands.forEach((it, i) => it && foods.push({ it, at: 'hand', i }));
  s.boards.forEach((b, i) => b && foods.push({ it: b.item, at: 'board', i, cuts: b.cuts }));
  s.pans.forEach((p, i) => { if (p) { const st = K.panState(s, p, now); foods.push({ it: { ...p.item, cooked: st !== 'burnt', burnt: st === 'burnt' }, at: 'pan', i, st }); } });
  s.counter.forEach((it, i) => it && foods.push({ it, at: 'counter', i }));
  const free = new Set(foods); const need = [];
  const steps = (it) => (it.cooked ? 2 : 0) + (it.chopped ? 1 : 0);
  for (const o of s.orders) for (const w of o.items) {
    if (w.done) continue;
    const can = [...free].filter(({ it }) => it.f === w.f && !it.burnt && (!it.chopped || w.chop) && (!it.cooked || (w.cook && it.chopped === w.chop))).sort((a, b) => steps(b.it) - steps(a.it))[0];
    if (can) { free.delete(can); can.want = w; can.order = o; } else need.push(w);
  }
  return { foods, need };
}

function decide(s, me, now) {
  const { foods, need } = plan(s, now); const cook = me !== s.chopper;
  const empty = (l) => l.findIndex((q) => !q); const counter = empty(s.counter);
  const next = (q) => (!q.want ? 'bin' : q.want.chop && !q.it.chopped ? 'chop' : q.want.cook && !q.it.cooked ? 'cook' : 'plate');
  const held = foods.find((q) => q.at === 'hand' && q.i === me);
  if (held) {
    const n = next(held);
    if (n === 'bin') return { type: 'bin' };
    if (n === 'plate') return { type: 'order', id: held.order.id };
    const spot = n === 'chop' ? !cook && empty(s.boards) : cook && empty(s.pans);
    if (spot !== false) return spot >= 0 ? { type: n === 'chop' ? 'board' : 'pan', i: spot } : counter >= 0 ? { type: 'counter', i: counter } : null;
    return counter >= 0 ? { type: 'counter', i: counter } : null;
  }
  if (cook) { const p = foods.find((q) => q.at === 'pan' && q.st !== 'cooking'); if (p) return { type: 'pan', i: p.i }; }
  else { const b = foods.find((q) => q.at === 'board'); if (b) return { type: 'board', i: b.i }; }
  for (const q of foods) {
    if (q.at !== 'counter') continue;
    const n = next(q);
    if (n === 'plate' || n === 'bin' || (n === 'chop' && !cook && empty(s.boards) >= 0) || (n === 'cook' && cook && empty(s.pans) >= 0)) return { type: 'counter', i: q.i };
  }
  if (foods.length < 6 && foods.filter((q) => q.at === 'counter').length < 3) { const w = need.find((q) => s.pantry[me].includes(q.f)); if (w) return { type: 'pantry', f: w.f }; }
  return null;
}

function work(level, seed, { pace = 1100, chop = 280, alone = null } = {}) {
  const s = K.create(0); s.level = level; s.twist = null; K.newShift(s, seed);
  let now = 1e6; const free = [now, now]; let ended = null; let errors = 0;
  for (const i of [0, 1]) K.act(s, i, { type: 'ready', level }, now);
  const twist = s.twist; const t0 = now;
  while (now - t0 < 15 * 60000 && !ended) {
    now += 50;
    if ((now - t0) % 500 === 0) K.tick(s, now);
    if (s.over) ended = 'closed';
    for (const i of [0, 1]) {
      if (ended || alone === 1 - i || now < free[i]) continue;
      const a = decide(s, i, now); if (!a) { free[i] = now + 150; continue; }
      const cutting = a.type === 'board' && s.boards[a.i] && s.boards[a.i].cuts > 0 && s.boards[a.i].cuts < K.chopsNeeded(s);
      const before = s.hearts; const e = K.act(s, i, { ...a, level }, now);
      if (e) errors++;
      free[i] = now + (cutting ? chop : pace * (twist === 'secret' ? 1.25 : 1)); // telling each other takes time
      if (s.level !== level) ended = { lost: 5 - before, secs: Math.round((now - t0) / 1000) };
    }
  }
  const won = ended && ended !== 'closed';
  return { won, twist, lost: won ? ended.lost : 5, secs: won ? ended.secs : Math.round((now - t0) / 1000), stuck: !ended, errors, done: s.done };
}
module.exports = { work };

if (require.main === module) { // node test/kitchen-solver.js [shifts per level] [pace ms]
  const n = Number(process.argv[2]) || 40; const pace = Number(process.argv[3]) || 1100;
  for (const level of [1, 2, 3, 4, 5, 7, 9, 12, 16, 25, 60]) {
    const r = Array.from({ length: n }, (_, i) => work(level, 1 + i * 7919 + level * 104729, { pace }));
    const solo = r.slice(0, 5).some((_, i) => [0, 1].some((alone) => work(level, 1 + i * 7919 + level * 104729, { pace, alone }).won));
    const avg = (f) => (r.reduce((t, q) => t + f(q), 0) / n).toFixed(1);
    console.log(`shift ${String(level).padEnd(3)} won ${r.filter((q) => q.won).length}/${n}, hearts lost ${avg((q) => q.lost)}, ${avg((q) => q.secs)}s, stuck ${r.filter((q) => q.stuck).length}, rejected taps ${avg((q) => q.errors)}, alone ${solo}`);
  }
}
