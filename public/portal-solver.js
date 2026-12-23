(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./portal-engine.js'), require('./tower-engine.js'));
  else root.PortalSolver = factory(root.PortalEngine, root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (E, T) => {
// Proves portal rooms by searching them with the real physics: both players can finish, one alone can't, and nothing
// you can do leaves you stuck. A "cell" is a spot where a box can stand still.
const DT = 1 / 60; const { SIZE } = E;

function solve(L, { max = 60000 } = {}) {
  const cells = new Map(); // key -> { x, y }
  const id = (p) => { const k = `${Math.round(p.x * 2)}|${Math.round(p.y * 10)}`; if (!cells.has(k)) cells.set(k, { x: p.x, y: p.y }); return k; };
  const links = new Map(); // which cells you can get to from a cell, for given portals and held plates
  function moves(k, portals, active, conf) {
    const at = `${conf}#${k}`; if (links.has(at)) return links.get(at);
    const out = new Set(); let died = false;
    const run = (dir, jump, hold, later, after, pause = 0) => {
      const p = E.newPlayer(cells.get(k)); let warped = 0;
      for (let n = 0; n < 260; n++) {
        if (p.warps && !warped) warped = n;
        const d = p.warps ? (after === null ? 0 : after) : n < hold ? dir : n < hold + pause ? 0 : later;
        E.step(L, p, 0, { dir: d, jump: jump && n === 0 }, DT, { active, portals });
        if (p.dead) { died = true; break; }
        if (n > Math.min(hold, 14) && p.ground && !(p.warps && after && n < warped + 12)) { // landed or stopped: let go and settle
          let still = 0; for (; still < 20 && Math.abs(p.vx) > 0.01; still++) E.step(L, p, 0, { dir: 0, jump: false }, DT, { active, portals });
          if (p.ground && Math.abs(p.vx) < 0.05 && !p.dead) { out.add(id(p)); break; }
        }
      }
      return p.warps > 0;
    };
    const go = (...a) => { if (run(...a, null)) for (const s of [-1, 1]) run(...a, s); };
    for (const d of [-1, 1]) { go(d, false, 6, 0); go(d, false, 999, 0); go(d, true, 999, 0); go(d, true, 9, 0); go(d, true, 18, 0); go(d, true, 12, -d); }
    go(0, true, 0, 0); go(0, false, 0, 0);
    if (L.winds.length) for (const d of [-1, 1]) for (const h of [8, 16, 26]) for (const e of [-1, 1]) for (const pause of [60, 110]) run(d, false, h, e, null, pause); // ride the air jet, then lean out
    if (L.springs.length) for (const d of [-1, 1]) for (const h of [10, 18, 26]) for (const e of [-1, 1]) for (const pause of [0, 12]) run(d, false, h, e, null, pause);
    links.set(at, out); if (died) out.died = true;
    return out;
  }
  function reach(k, portals, active) {
    const conf = `${portals}/${[...active]}`; const seen = new Set([k]); const list = [k];
    for (const c of list) for (const n of moves(c, portals, active, conf)) if (!seen.has(n)) { seen.add(n); list.push(n); }
    return list;
  }
  const box = (k) => ({ ...cells.get(k), ground: true });
  const held = (k) => new Set(E.heldBy(L, box(k), 0)); const home = (k) => E.inDoor(box(k), L);
  const memo = new Map(); // the places worth going to: one per plate, per panel you can shoot, the door, and the far ends
  function places(k, portals, active) {
    const at = `${k}/${portals}/${[...active]}`; if (memo.has(at)) return memo.get(at);
    const list = reach(k, portals, active); const pick = new Map();
    for (const c of list) {
      const p = box(c);
      for (const h of held(c)) if (!pick.has(`p${h}${Math.round(p.y)}`)) pick.set(`p${h}${Math.round(p.y)}`, c);
      if (home(c)) { if (!pick.has('door')) pick.set('door', c); }
      L.panels.forEach((q, i) => { const w = `s${i}${Math.round(p.y)}`; if (!held(c).size && E.sees(L, p, q) && !pick.has(w)) pick.set(w, c); });
    }
    const got = { list: [...new Set(pick.values())], door: list.some(home) }; memo.set(at, got); return got;
  }
  // Everything the two of you can do
  const start = { a: [id(L.starts[0]), id(L.starts[1])], p: [null, null] }; const name = (s) => `${s.a}/${s.p}`;
  const seen = new Map([[name(start), 0]]); const list = [start]; const back = [[]]; const goals = []; const shots = [0];
  for (let i = 0; i < list.length; i++) {
    if (i >= max) return { ok: false, big: true, states: i };
    const s = list[i]; if (home(s.a[0]) && home(s.a[1])) { goals.push(i); continue; }
    const add = (t) => { const n = name(t); if (!seen.has(n)) { seen.set(n, list.length); list.push(t); back.push([]); shots.push(shots[i] + (t.p === s.p ? 0 : 1)); } back[seen.get(n)].push(i); };
    for (const w of [0, 1]) {
      for (const c of places(s.a[w], s.p, held(s.a[1 - w])).list) if (c !== s.a[w]) { const a = [...s.a]; a[w] = c; add({ a, p: s.p }); }
      L.panels.forEach((q, k) => { if (k !== s.p[0] && k !== s.p[1] && E.sees(L, box(s.a[w]), q)) { const p = [...s.p]; p[w] = k; add({ a: s.a, p }); } });
    }
  }
  const good = new Set(goals); const line = [...goals];
  for (const i of line) for (const j of back[i]) if (!good.has(j)) { good.add(j); line.push(j); }
  const stuck = list.findIndex((_, i) => !good.has(i));
  const solo = [0, 1].some((w) => places(start.a[w], [null, null], new Set()).door);
  return { ok: good.has(0), stuck: stuck < 0 ? null : list[stuck], where: stuck < 0 ? null : list[stuck].a.map((k) => cells.get(k)), solo, states: list.length, shots: goals.length ? shots[goals[0]] : 0 };
}
// Random wild rooms, keeping the good ones: finishable, no way to get stuck, not alone, and at least three portal shots.
function hunt(from, count) {
  const good = [];
  for (let seed = from; seed < from + count; seed++) {
    const L = E.build(seed, 9, 'wild'); if (L.panels.length < 4) continue;
    const r = solve(L, { max: 4000 }); if (r.ok && !r.stuck && !r.solo && r.shots >= 3) good.push([seed, r.shots, r.states]);
  }
  return good;
}
return { solve, hunt };
});
