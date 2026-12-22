/* Prison Break — random level generator and stealth rules. Movement comes from tower-engine.js.
   A level is a stack of 3-5 cell-block floors climbed in a zig-zag, from the cell at the bottom to the
   getaway hatch at the top. Both keycards are needed to open the hatch. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.PrisonEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { W, SIZE } = T;
  const VIEW_H = 19; // rows on screen; taller levels scroll
  const LIGHT_LEN = 3; const LIGHT_TOP = 1.6; const BEAM = 0.8; const COVER = 0.35;

  /* Drawn left-to-right at floor height f; the builder mirrors them. Free area: x = 3 .. 9.5.
     Rule for every piece: going forward may need a partner, coming back never does. */
  const PIECES = {
    // Cell door held open by a floor plate, first from one side, then from the other.
    cell(b, f, r) {
      const c = 6 + r.int(2);
      b.gate(c, f, 0.6, 5, 'g');
      b.plate(3.7, f, 'g', r.chance(0.5) ? r.int(2) : null);
      b.plate(c + 1.4, f, 'g', null);
      b.card(c + 1.9, f);
      b.tip('Stand on the plate to hold the cell door open for your partner.');
    },
    // A wall for two: climb off your partner's head, then kick the ladder down.
    wall(b, f, r) {
      const c = 5.4 + r.int(3) * 0.6;
      b.solid(c, f, 1, 3);
      b.spot(c - 0.85, f);
      b.slab(c - 1.8, f + 1.5, 1.6, { need: 's' });
      b.slab(c + 1.2, f + 1.5, 1, {});
      b.button(c + 1.9, f, 's');
      b.card(c + 0.1, f + 3);
      b.tip('Climb over from your partner’s head, then hit the red switch to drop a ladder.');
    },
    // A guard with a torch. Ring the phone and he goes into his booth to answer it.
    guard(b, f, r) {
      b.crate(4.2, f); b.crate(8.8, f);
      b.guard(4.8, 8.8, f, 6.2 + r.next() * 1.2, 'p');
      b.plate(3.1, f, 'p', r.chance(0.4) ? r.int(2) : null);
      b.plate(9.6, f, 'p', null);
      b.slab(4.6, f + 3.6, 4, {}); // pipe along the ceiling: a way back only
      b.backStep();
      b.card(6.2, f + 3.6);
      b.tip('Stand on the ☎ plate: the guard answers the phone while your partner sneaks past.');
    },
    // Two lanes, each guarded by a laser that ignores only one colour. Then both turn the keys together.
    lanes(b, f, r) {
      const up = r.int(2);
      b.slab(3.2, f + 1.2, 1.2, {});
      b.solid(4.6, f + 1.95, 3.6, 0.25); // solid, so nobody can hop into the wrong lane
      b.backStep();
      b.laser(6.2, f + 2.2, 2.8, up);
      b.laser(6.2, f, 1.95, 1 - up);
      b.plate(7, f + 2.2, 'a', null);
      b.plate(7, f, 'b', null);
      b.sync('a', 'b', 'v');
      b.gate(8.4, f, 0.6, 5, 'v');
      b.card(9.4, f);
      b.tip('Lasers ignore their own colour. Take your own lane, then both stand on the 🔑 plates at once.');
    },
    // Laundry lift over a very high wall.
    lift(b, f) {
      b.solid(7, f, 0.9, 4);
      b.lift(5.1, f, 1.8, 4, 'l');
      b.plate(3.6, f, 'l', null);
      b.plate(8.4, f, 'l', null);
      b.backStep();
      b.card(7.05, f + 4);
      b.tip('One of you runs the laundry lift, the other rides it over the wall.');
    },
    // A sweeping searchlight with pillars to hide behind.
    light(b, f, r) {
      b.light(4.4, 9.2, f, [6, 7.7], r.next());
      b.card(7.3, f);
      b.tip('Dash between the pillars when the searchlight has passed. Behind a pillar you’re hidden.');
    },
    // Electric floor under planks that give way.
    planks(b, f, r) {
      b.spikes(4.4, f, 5);
      for (let i = 0; i < 3; i++) b.slab(4.7 + i * 1.6, f + 0.9 + r.int(3) * 0.4, 1.2, { weak: true });
      b.card(9.7, f);
      b.tip('Electric floor! The planks give way soon after you land, so keep moving.');
    },
  };
  const SOLO = ['light', 'planks']; // can be crossed alone, so never too many per level
  const EASY = ['cell', 'wall', 'guard', ...SOLO];
  const floorsFor = (level) => (level <= 2 ? 3 : level <= 5 ? 4 : 5);

  function build(seed, level = 1, forced = null) {
    const next = T.rng(seed);
    const r = { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p };
    const n = forced ? forced.length : floorsFor(level);
    const H = n * 6 + 1;
    const L = {
      seed, level, W, H, floors: [], solids: [], crates: [], slabs: [], gates: [], lifts: [], plates: [], buttons: [], spikes: [],
      guards: [], lights: [], lasers: [], syncs: [], cards: [], weak: [], spots: [], entries: [], tips: [], pieces: [], stars: [], door: null, starts: [],
    };
    const pool = [...(level <= 1 ? EASY : Object.keys(PIECES))];
    const chosen = forced ? [...forced] : [];
    let solo = 0; const maxSolo = n >= 5 ? 2 : 1;
    while (chosen.length < n) {
      const c = pool.splice(r.int(pool.length), 1)[0];
      if (SOLO.includes(c) && ++solo > maxSolo) continue;
      chosen.push(c);
    }
    let flip = r.chance(0.5);
    const mx = (x, w) => (flip ? W - x - w : x);
    L.solids.push({ x: 0, y: 0, w: 1, h: H }, { x: W - 1, y: 0, w: 1, h: H }, { x: 1, y: 0, w: W - 2, h: 1 }, { x: 1, y: H - 1, w: W - 2, h: 1 });
    const cardSpots = [];

    chosen.forEach((piece, k) => {
      const f = k * 6 + 1; const last = k === n - 1;
      const id = (s) => `${s}${k}`;
      L.floors.push(f);
      if (k > 0) L.solids.push({ x: mx(3, W - 4), y: f - 1, w: W - 4, h: 1 });
      const step = (x, y, w) => L.slabs.push({ x: mx(x, w), y, w, who: null, need: null });
      const b = {
        solid: (x, y, w, h) => L.solids.push({ x: mx(x, w), y, w, h }),
        crate: (x, y) => { const c = { x: mx(x, 0.6), y, w: 0.6, h: 1 }; L.solids.push(c); L.crates.push(c); },
        gate: (x, y, w, h, g) => L.gates.push({ x: mx(x, w), y, w, h, id: id(g), dir: flip ? -1 : 1 }),
        slab: (x, y, w, o) => {
          let need = o.need ? id(o.need) : null;
          if (o.weak) { need = `weak${L.weak.length}`; L.weak.push(need); }
          L.slabs.push({ x: mx(x, w), y, w, who: null, need, weak: !!o.weak });
        },
        lift: (x, y, w, h, g) => L.lifts.push({ x: mx(x, w), w, y0: y, y1: y + h, id: id(g) }),
        plate: (x, y, g, who) => L.plates.push({ x: mx(x, 1), y, w: 1, id: id(g), who }),
        button: (x, y, g) => L.buttons.push({ x: mx(x, 0.8), y, w: 0.8, id: id(g) }),
        spikes: (x, y, w) => L.spikes.push({ x: mx(x, w), y, w }),
        spot: (x, y) => L.spots.push({ x: mx(x, SIZE), y }),
        guard: (x0, x1, y, booth, g) => { const a = mx(x0, x1 - x0); L.guards.push({ x0: a, x1: a + x1 - x0, y, booth: mx(booth, 0), id: id(g), speed: Math.min(2.4, 1.5 + level * 0.1) }); },
        light: (x0, x1, y, covers, phase) => { const a = mx(x0, x1 - x0); L.lights.push({ x0: a, x1: a + x1 - x0, y, covers: covers.map((c) => mx(c, 0)), phase, speed: Math.min(3, 1.8 + level * 0.12) }); },
        laser: (x, y, h, who) => L.lasers.push({ x: mx(x, 0), y, h, who }),
        sync: (a, c, g) => L.syncs.push({ a: id(a), b: id(c), id: id(g) }),
        card: (x, y) => { cardSpots[k] = { x: mx(x, SIZE), y }; },
        backStep: () => { if (last) step(9.6, f + 2, 1.1); },
        tip: (t) => L.tips.push(t),
      };
      PIECES[piece](b, f, r);
      L.pieces.push(piece);
      L.entries.push({ x: mx(3.2, SIZE), y: f });
      if (k === 0) L.starts = [{ x: mx(1.2, SIZE), y: f }, { x: mx(2.1, SIZE), y: f }];
      if (!last) { step(9.6, f + 2, 1.4); step(11.3, f + 4, 1.7); flip = !flip; }
      else L.door = { x: mx(10.9, 2), y: f, w: 2, h: 2.4 };
    });
    // One pink and one blue keycard, on two different floors.
    const a = r.int(n); const c = (a + 1 + r.int(n - 1)) % n;
    L.cards = [{ ...cardSpots[a], who: 0 }, { ...cardSpots[c], who: 1 }];
    return L;
  }

  // ---------------------------------------------------------------- Stealth
  const mid = (p) => p.x + SIZE / 2;
  // Back-and-forth position at time t (seconds), the same on both screens.
  function sweep(x0, x1, speed, t, phase = 0) {
    const span = x1 - x0; const d = (t * speed + phase * 2 * span) % (2 * span);
    return d < span ? { x: x0 + d, dir: 1 } : { x: x1 - (d - span), dir: -1 };
  }
  const newGuards = (L, t) => L.guards.map((g) => { const s = sweep(g.x0 + 0.4, g.x1 - 0.4, g.speed, t); return { x: s.x, dir: s.dir, away: false }; });
  // Guards follow their patrol unless their phone rings; then they walk to the booth and stay there.
  function moveGuards(L, list, active, t, dt) {
    L.guards.forEach((g, i) => {
      const s = list[i]; const patrol = sweep(g.x0 + 0.4, g.x1 - 0.4, g.speed, t);
      const ringing = active.has(g.id);
      const goal = ringing ? g.booth : patrol.x;
      const d = goal - s.x; const max = 3.6 * dt;
      if (Math.abs(d) <= max) { s.x = goal; if (!ringing) s.dir = patrol.dir; } else { s.x += Math.sign(d) * max; s.dir = Math.sign(d); }
      s.away = ringing && s.x === g.booth;
    });
  }
  const torch = (g, s) => (s.dir > 0 ? [s.x, Math.min(g.x1, s.x + LIGHT_LEN)] : [Math.max(g.x0, s.x - LIGHT_LEN), s.x]);
  function guardSees(g, s, p) {
    if (s.away || p.y < g.y - 0.1 || p.y >= g.y + LIGHT_TOP) return false;
    const [a, b] = torch(g, s); const m = mid(p);
    return (m > a && m < b) || Math.abs(m - s.x) < 0.5;
  }
  const lightAt = (l, t) => sweep(l.x0, l.x1, l.speed, t, l.phase).x;
  function lightSees(l, x, p) {
    const m = mid(p);
    const half = 0.15 + (BEAM - 0.15) * Math.min(1, 1 - (p.y - l.y) / 5); // a cone: narrow at the lamp, wide on the floor
    return p.y >= l.y - 0.1 && p.y < l.y + 5 && m > l.x0 && m < l.x1 && Math.abs(m - x) < half && !l.covers.some((c) => Math.abs(m - c) < COVER);
  }
  const laserHits = (z, who, p) => z.who !== who && p.x + 0.08 < z.x + 0.05 && p.x + SIZE - 0.08 > z.x - 0.05 && p.y < z.y + z.h && p.y + SIZE > z.y;
  const touchingCard = (p, c) => Math.abs(p.x - c.x) < 0.7 && Math.abs(p.y - c.y) < 0.7;

  return {
    W, SIZE, VIEW_H, BEAM, COVER, LIGHT_TOP, PIECES: Object.keys(PIECES), SOLO, build, floorsFor, sweep, newGuards, moveGuards, torch,
    guardSees, lightAt, lightSees, laserHits, touchingCard,
  };
});
