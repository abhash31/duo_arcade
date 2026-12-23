/* Tied Together — endless climb generator and rope physics. Basic movement comes from tower-engine.js.
   The mountain is an endless chain of sections. Each starts on a camp (a checkpoint) and ends on the next one,
   and every section is built from the run's seed and its own number, so both players see the same mountain. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.TiedEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { W, SIZE } = T;
  const ROPE = 5; // tiles
  const CLIMB = 4.2; const GRAB = 1; const VAULT = 13.5; const SWING = 16;
  const MIST = 7; // how far below the last camp the mist lies

  /* Every piece starts with both boxes on `base` and ends with both on the ledge it returns.
     One box can jump 2 tiles, or 3 from its partner's head; the other then climbs the rope. */
  const TIPS = {
    camp: 'The next camp opens when you each have the key in your own colour. Missed one? Drop back down for it.',
    step: 'An easy hop, but mind the rope: it only stretches so far.',
    boost: 'Boost your partner up, then jump and HOLD JUMP to climb the rope to them.',
    leap: 'Colour ledges hold only their own colour. Climb the rope onto your partner’s head and jump on from there.',
    twins: 'A ledge each, side by side. Go up together, then meet on the white one.',
    roof: 'A wide roof. One of you goes up first, then waits while the other climbs the rope.',
    pebbles: 'Tiny ledges! Take turns, and keep the rope short.',
    zigzag: 'Left, right, left. Don’t pull your partner off.',
    swing: 'Only one colour can stand on the peg. The other swings from it, or climbs onto their partner’s head and leaps.',
  };

  function section(seed, i, y0) {
    const next = T.rng((seed ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
    const r = { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p, range: (a, b) => a + next() * (b - a) };
    const out = { i, y: y0, ledges: [], thorns: [], keys: [], tips: [], pieces: [] };
    let base = { x: 1, y: y0, w: 12 };
    const ledge = (x, y, w, who = null, camp = false) => { const l = { x, y, w, who, camp }; out.ledges.push(l); return l; };
    const clamp = (x, w) => Math.max(1, Math.min(W - 1 - w, x));
    // A ledge that overlaps the one below, so a boost from underneath works. Often pushed against a wall.
    const above = (b, w, overlap = 1.5) => {
      const lo = clamp(b.x - w + overlap, w); const hi = clamp(b.x + b.w - overlap, w);
      return r.chance(0.35) ? (r.chance(0.5) ? lo : hi) : r.range(lo, hi);
    };
    const tight = Math.min(1, i / 12); // ledges get smaller higher up
    const width = () => r.range(2.6 - tight * 0.5, 4 - tight);

    // A shelf from the wall, 3 up: wide enough to end within 0.8 of the ledge below it, or nobody could reach it.
    const near = (b, right, w) => Math.max(w, right ? W - 1 - (b.x + b.w + 0.8) : b.x - 0.8 - 1);
    const PIECES = {
      step: (b) => { const w = width(); return ledge(clamp(r.range(b.x - w - 1.2, b.x + b.w + 1.2), w), b.y + 2, w); },
      boost: (b) => { const w = width(); return ledge(above(b, w), b.y + 3, w); },
      leap: (b) => { // one or two colour ledges, then a white one
        let at = b; let who = r.int(2);
        for (let k = 0; k < (i >= 3 && r.chance(0.5) ? 2 : 1); k++) {
          const w = 1.7; at = ledge(above(at, w, 1.2), at.y + 3, w, who); who = 1 - who;
        }
        const w = width(); return ledge(above(at, w, 1.2), at.y + 3, w);
      },
      twins: (b) => { // one small ledge for each of you, then a white one above
        const w = 1.7; const gap = r.range(0.4, 1.2); const x = clamp(r.range(b.x - 1, b.x + b.w - w - gap - w + 1), w * 2 + gap); const who = r.int(2); const y = b.y + 2;
        ledge(x, y, w, who); ledge(x + w + gap, y, w, 1 - who);
        const ww = width(); return ledge(clamp(x + w + gap / 2 - ww / 2 + r.range(-0.8, 0.8), ww), y + 2, ww);
      },
      roof: (b) => { const right = r.chance(0.5); const w = near(b, right, r.range(6.5, 8.5)); return ledge(right ? W - 1 - w : 1, b.y + 3, w); },
      pebbles: (b) => { // small ones, close together, then a proper ledge
        let at = b; const go = b.x + b.w / 2 < W / 2 ? 1 : -1;
        for (let k = 0; k < 2; k++) { const w = 1.5; const c = k ? at.x + at.w / 2 + go * r.range(1.6, 2.4) : r.range(b.x + 0.8, b.x + b.w - 0.8); at = ledge(clamp(c - w / 2, w), at.y + 1.7, w); }
        const w = width(); return ledge(above(at, w, 1.2), at.y + 3, w);
      },
      zigzag: (b) => { // shelves from side to side
        let at = b; let side = b.x + b.w / 2 < W / 2 ? 1 : -1;
        for (let k = 0; k < 2; k++) { const w = k ? r.range(5.4, 6.4) : near(b, side > 0, r.range(5.4, 6.4)); at = ledge(side > 0 ? W - 1 - w : 1, at.y + (k ? 2 : 3), w); side = -side; }
        return at;
      },
      swing: (b) => { // only offered when the base is against a wall with a wide gap beside it
        const right = b.x < 2; const w = 13 - (b.x + b.w + 5.4); const ww = right ? w : b.x - 5.4 - 1;
        const peg = right ? b.x + b.w + 2.3 : b.x - 2.3 - 0.9;
        ledge(peg, b.y + 2, 0.9, r.int(2));
        const y = b.y + r.int(2);
        return right ? ledge(13 - ww, y, ww) : ledge(1, y, ww);
      },
    };
    const canSwing = (b) => (b.x < 1.01 && b.x + b.w + 5.4 <= 11) || (b.x + b.w > 12.99 && b.x - 5.4 >= 3);

    const count = 2 + r.int(2) + Math.min(2, Math.floor(i / 4));
    let last = null;
    for (let k = 0; k < count; k++) {
      const pool = ['boost', 'leap', 'leap', 'step', 'twins', 'roof', 'pebbles', 'zigzag'].filter((p) => !out.pieces.slice(-2).includes(p));
      // Never a swing just before the camp: from the peg, one box could hop up there alone.
      const kind = canSwing(base) && last !== 'swing' && k < count - 1 ? (r.chance(0.7) ? 'swing' : 'boost') : pool[r.int(pool.length)];
      out.tips.push({ y: base.y, text: k === 0 && i === 0 ? TIPS.boost : TIPS[kind] });
      out.pieces.push(kind);
      const from = base;
      base = PIECES[kind](base);
      last = kind;
      // Thorns on the far end of a roomy ledge, away from where you arrive.
      if (i >= 1 && kind !== 'swing' && base.w >= 2.9 && r.chance(0.3 + tight * 0.3)) {
        const mid = from.x + from.w / 2; const side = base.x + base.w / 2 > mid ? 1 : -1;
        out.thorns.push({ x: side > 0 ? base.x + base.w - 0.8 : base.x, y: base.y, w: 0.8, top: true });
      }
    }
    // A pink key and a blue key, on two different ledges their owner can stand on. Both unlock the next camp.
    const first = r.int(2);
    for (const who of [first, 1 - first]) {
      const spots = out.ledges.filter((l) => (l.who === null || l.who === who) && l.w > 1 && !out.keys.some((k) => k.on === l.y));
      const l = spots[r.int(spots.length)];
      out.keys[who] = { who, on: l.y, x: l.x + l.w / 2, y: l.y + r.range(1, 2) };
    }
    // The next camp: a wide ledge with a hole on the far side.
    out.tips.push({ y: base.y, text: TIPS.camp });
    const left = base.x + base.w / 2 < W / 2;
    ledge(left ? 1 : 3.5, base.y + 3, 9.5, null, true);
    out.top = base.y + 3;
    return out;
  }

  // Sections are created on demand and remembered.
  function mountain(seed) {
    const list = [];
    return {
      seed,
      get(i) {
        while (list.length <= i) list.push(section(seed, list.length, list.length ? list[list.length - 1].top : 1));
        return list[i];
      },
    };
  }
  // Collision shapes for the sections from..to.
  function slice(m, from, to) {
    const L = { solids: [{ x: -4, y: -20, w: 5, h: 1e5 }, { x: W - 1, y: -20, w: 5, h: 1e5 }], slabs: [], gates: [], lifts: [], spikes: [], plates: [], buttons: [], secs: [] };
    if (from <= 0) L.solids.push({ x: 1, y: 0, w: W - 2, h: 1 });
    for (let i = Math.max(0, from); i <= to; i++) {
      const s = m.get(i); L.secs.push(s);
      for (const l of s.ledges) L.slabs.push({ x: l.x, y: l.y, w: l.w, who: l.who, need: l.camp ? `camp${i}` : null, camp: l.camp });
      L.spikes.push(...s.thorns);
    }
    return L;
  }
  // Camps that hold you: every one behind you, and the next one once both keys are found.
  const openCamps = (camp, keys) => {
    const open = new Set();
    for (let i = Math.max(0, camp - 3); i < camp + (keys[0] && keys[1] ? 1 : 0); i++) open.add(`camp${i}`);
    return open;
  };
  const campY = (m, i) => m.get(i).y;
  function campStarts(m, i) { // two safe spots on camp i, away from its hole
    if (i === 0) return [{ x: 5.6, y: 1 }, { x: 7.6, y: 1 }];
    const l = m.get(i - 1).ledges.find((x) => x.camp);
    return [{ x: l.x + 3.6, y: l.y }, { x: l.x + 5.2, y: l.y }];
  }

  /* One step for one box on the rope. env.partner = { x, y, ground }. input.hold = JUMP is being held.
     Whoever stands on something is a firm anchor; whoever is in the air hangs from them. Each browser only
     ever moves its own box, so a slow connection can't make the rope fight itself. */
  function step(L, p, who, input, dt, env) {
    const q = env.partner;
    if (p.dead) return p;
    const firm = q.ground && !q.riding; // someone standing on your own head can't hold you up
    let dx = p.x - q.x; let dy = p.y - q.y; let d = Math.hypot(dx, dy) || 0.001;
    p.rest = Math.max(0, (p.rest || 0) - dt);
    p.climbing = !!input.hold && !p.ground && firm && dy < -0.3 && p.vy < 3 && !p.rest;
    if (p.climbing) {
      p.len = Math.min(p.len ?? ROPE, d, ROPE) - CLIMB * dt;
      if (p.len <= GRAB) { p.len = ROPE; p.vy = VAULT; p.rest = 0.5; p.climbing = false; } // hop up beside (or onto) your partner
    } else p.len = ROPE;

    const taut = !p.ground && firm && !p.rest && d >= p.len - 0.02;
    if (taut) { // cancel the part of the movement that would stretch the rope
      const nx = dx / d; const ny = dy / d;
      const out = p.vx * nx + (p.vy - T.GRAV * dt) * ny;
      if (out > 0) { p.vx -= out * nx; p.vy -= out * ny; }
    }
    p.taut = taut;
    const x0 = p.x;
    T.step(L, p, who, input, dt, { ...env, swing: taut ? SWING : 0 });

    dx = p.x - q.x; dy = p.y - q.y; const now = Math.hypot(dx, dy) || 0.001;
    if (now > p.len && !p.dead) {
      if (p.ground) { if (now > d && !p.on) { p.x = x0; p.vx = 0; } } // the rope is tight: can't walk any further
      else if (!p.rest || now > ROPE) {
        const pull = firm ? now - p.len : (now - p.len) * 0.5; // both falling: share it
        p.x = Math.max(1, Math.min(W - 1 - SIZE, p.x - (dx / now) * pull));
        p.y -= (dy / now) * pull;
      }
    }
    return p;
  }
  const newPlayer = (at) => ({ ...T.newPlayer(at), len: ROPE, rest: 0, taut: false, climbing: false });
  const touchingKey = (p, k) => Math.hypot(p.x + SIZE / 2 - k.x, p.y + SIZE / 2 - k.y) < 0.8;

  return { W, SIZE, ROPE, MIST, mountain, slice, section, campY, campStarts, step, newPlayer, touchingKey, openCamps };
});
