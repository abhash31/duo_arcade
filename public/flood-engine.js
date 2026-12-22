/* Flood Escape — random level generator and rising water. Movement comes from tower-engine.js.
   A level is a flooding shaft of 3-6 decks climbed in a zig-zag, with an airlock at the top.
   Puzzles are short on purpose: the water never stops for long. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.FloodEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { W, SIZE } = T;
  const VIEW_H = 19;
  const START = -6; // where the water begins, below the first deck
  const CALM = 4; // seconds before it starts to rise
  const DRAIN = 4; // how far one pair of valves pushes it back

  /* Drawn left-to-right at deck height f; the builder mirrors them. Free area: x = 3 .. 9.5.
     Going up may need a partner, coming back never does. */
  const PIECES = {
    hatch(b, f, r) { // hold the hatch for each other
      const c = 6 + r.int(2);
      b.gate(c, f, 0.6, 5, 'g'); b.plate(3.7, f, 'g', r.chance(0.4) ? r.int(2) : null); b.plate(c + 1.4, f, 'g', null);
      b.tip('Hold the plate so your partner can get through the hatch.');
    },
    wall(b, f, r) { // boost, then drop a ladder
      const c = 5.4 + r.int(3) * 0.6;
      b.solid(c, f, 1, 3); b.spot(c - 0.85, f);
      b.slab(c - 1.8, f + 1.5, 1.6, { need: 's' }); b.slab(c + 1.2, f + 1.5, 1, {}); b.button(c + 1.9, f, 's');
      b.tip('Quick, boost! Jump from your partner’s head, then hit the switch.');
    },
    valves(b, f, r) { // both at once: opens the door and pumps the water back down
      const up = r.chance(0.5);
      b.slab(3.4, f + 1.8, 1.4, {});
      b.plate(up ? 3.6 : 5, f + (up ? 1.8 : 0), 'a', null); b.plate(6.6, f + 2.4, 'b', null); b.slab(6.3, f + 2.4, 1.6, {});
      b.gate(8.6, f, 0.6, 5, 'v'); b.sync('a', 'b', 'v', DRAIN);
      b.tip('Stand on both valves at the same time to open the door and pump the water back!');
    },
    lift(b, f) { // take turns running the lift
      b.solid(7, f, 0.9, 4); b.lift(5.1, f, 1.8, 4, 'l'); b.plate(3.6, f, 'l', null); b.plate(8.4, f, 'l', null); b.backStep();
      b.tip('One of you holds the plate, the other rides the lift.');
    },
    buddy(b, f) { // a lift that only starts with both on board
      b.solid(7.2, f, 0.9, 4); b.lift(4.8, f, 2.3, 4, 'k');
      b.pad(4.9, f, 'a'); b.pad(6.1, f, 'b'); b.sync('a', 'b', 'k', 0);
      b.slab(3.2, f + 2, 1.3, { need: 'k' }); b.backStep();
      b.tip('This lift only starts with both of you on board. Stand on both ends!');
    },
    bars(b, f, r) { // each colour has its own way up
      const p = r.int(2);
      b.solid(7, f, 0.9, 4); b.backStep();
      b.slab(3.3, f + 1.4 + r.next() * 0.3, 1.3, { who: p }); b.slab(5.7, f + 1.1 + r.next() * 0.4, 1.2, { who: 1 - p });
      b.slab(5.2, f + 2.9, 1.7, {});
      b.tip('Every box for itself: climb the bars in your own colour.');
    },
    gap(b, f, r) { // a hole in the deck, bridged only while someone holds a plate
      b.hole(4.5, 5); b.slab(4.4, f, 5.2, { need: 'b' });
      b.plate(3.1, f, 'b', r.chance(0.4) ? r.int(2) : null); b.plate(9.8, f, 'b', null);
      b.slab(4.6, f + 3.6, 3.8, {}); b.backStep();
      b.tip('Hold the plate to keep the bridge up. Step off and your partner drops a deck!');
    },
  };
  const EASY = ['hatch', 'wall', 'valves', 'buddy', 'bars'];
  const decksFor = (level) => Math.min(6, 3 + Math.floor((level - 1) / 2));
  const speedFor = (level) => Math.min(0.34, 0.2 + level * 0.015); // tiles per second

  function build(seed, level = 1, forced = null) {
    const next = T.rng(seed);
    const r = { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p };
    const n = forced ? forced.length : decksFor(level); const H = n * 6 + 1;
    const L = { seed, level, W, H, floors: [], solids: [], slabs: [], gates: [], lifts: [], plates: [], buttons: [], spikes: [], syncs: [], stars: [], spots: [], entries: [], tips: [], pieces: [], door: null, starts: [], speed: speedFor(level) };
    const pool = level <= 1 ? [...EASY] : Object.keys(PIECES); const list = forced ? [...forced] : [];
    while (list.length < n) {
      const i = r.int(pool.length); const c = pool[i]; const under = list[list.length - 1];
      if (c === 'gap' && (!under || ['lift', 'buddy', 'bars'].includes(under))) { if (pool.length === 1) pool.push('hatch'); continue; } // a tall wall below would be a way round it
      pool.splice(i, 1); list.push(c);
    }
    let flip = r.chance(0.5);
    L.solids.push({ x: 0, y: 0, w: 1, h: H }, { x: W - 1, y: 0, w: 1, h: H }, { x: 1, y: 0, w: W - 2, h: 1 }, { x: 1, y: H - 1, w: W - 2, h: 1 });
    list.forEach((name, k) => {
      const f = k * 6 + 1; const last = k === n - 1; const id = (s) => `${s}${k}`; const fl = flip;
      const mx = (x, w) => (fl ? W - x - w : x);
      L.floors.push(f);
      let hole = null;
      const step = (x, y, w) => L.slabs.push({ x: mx(x, w), y, w, who: null, need: null });
      const plate = (x, y, g, who, w) => L.plates.push({ x: mx(x, w), y, w, id: id(g), who });
      const b = {
        solid: (x, y, w, h) => L.solids.push({ x: mx(x, w), y, w, h }),
        gate: (x, y, w, h, g) => L.gates.push({ x: mx(x, w), y, w, h, id: id(g), dir: fl ? -1 : 1 }),
        slab: (x, y, w, o) => L.slabs.push({ x: mx(x, w), y, w, who: o.who ?? null, need: o.need ? id(o.need) : null }),
        lift: (x, y, w, h, g) => L.lifts.push({ x: mx(x, w), w, y0: y, y1: y + h, id: id(g) }),
        plate: (x, y, g, who) => plate(x, y, g, who, 1),
        pad: (x, y, g) => plate(x, y, g, null, 0.9),
        button: (x, y, g) => L.buttons.push({ x: mx(x, 0.8), y, w: 0.8, id: id(g) }),
        spot: (x, y) => L.spots.push({ x: mx(x, SIZE), y }),
        sync: (a, c, g, drain) => L.syncs.push({ a: id(a), b: id(c), id: id(g), drain }),
        hole: (x, w) => { hole = { x, w }; },
        backStep: () => { if (last) step(9.6, f + 2, 1.1); },
        tip: (t) => L.tips.push(t),
      };
      PIECES[name](b, f, r);
      if (k > 0) { // this deck, with a gap on the side you climb in from
        const part = (x0, x1) => L.solids.push({ x: mx(x0, x1 - x0), y: f - 1, w: x1 - x0, h: 1 });
        if (hole) { part(3, hole.x); part(hole.x + hole.w, W - 1); } else part(3, W - 1);
      }
      L.pieces.push(name);
      L.entries.push({ x: mx(3.2, SIZE), y: f });
      if (k === 0) L.starts = [{ x: mx(1.2, SIZE), y: f }, { x: mx(2.1, SIZE), y: f }];
      if (!last) { step(9.6, f + 2, 1.4); step(11.3, f + 4, 1.7); flip = !flip; } else L.door = { x: mx(10.9, 2), y: f, w: 2, h: 2.4 };
    });
    return L;
  }

  // Which plates a box is pressing, and whether a pair is held by two different boxes (one box can straddle both ends).
  const pressedBy = (L, p, who) => new Set(L.plates.filter((q) => T.pressing(p, who, q)).map((q) => q.id));
  const pairHeld = (y, one, two) => (one.has(y.a) && two.has(y.b)) || (one.has(y.b) && two.has(y.a));

  // Water height after `t` seconds, with everything that was pumped out so far.
  const waterAt = (L, t, drained) => START + L.speed * Math.max(0, t - CALM) - drained;
  const drainedBy = (L, latched) => L.syncs.reduce((sum, y) => sum + (latched.includes(y.id) ? y.drain : 0), 0);
  return { W, SIZE, VIEW_H, START, CALM, DRAIN, PIECES: Object.keys(PIECES), build, decksFor, speedFor, waterAt, drainedBy, pressedBy, pairHeld };
});
