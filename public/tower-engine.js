/* Starlight Climb — physics + random stage generator. Shared by the browser and the tests.
   Units are tiles, y points UP. A stage is 14 wide x 19 tall: three puzzle floors stacked in a zig-zag,
   with the star door at the top. Everything is built from a seed, so both players get the same stage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TowerEngine = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const W = 14; const H = 19; const SIZE = 0.8;
  const FLOORS = [1, 7, 13]; // surface height of each puzzle floor
  // Tuning the puzzles rely on: one box alone clears a 2-tile ledge but not 3; from a partner's head it clears 3.
  // A flat jump crosses about 4 tiles, so 5 tiles of spikes can't be jumped.
  const GRAV = 40; const JUMP = 14; const SPEED = 5.2; const ACCEL = 60; const LIFT_SPEED = 2.6;
  const PINK = 0; const BLUE = 1;

  function rng(seed) { // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------------------------------------------------------------- Puzzle pieces
  // Each is drawn left-to-right (enter left, leave right) at floor height f; the builder mirrors it.
  // Free area for the puzzle is x = 3 .. 9.5.
  const PIECES = {
    // One holds a plate so the other can pass, then returns the favour from the far side.
    gate(b, f, r) {
      const c = 6 + r.int(2);
      const who = r.chance(0.5) ? r.int(2) : null;
      b.gate(c, f, 0.6, 5, 'g');
      b.plate(3.7, f, 'g', who);
      b.plate(c + 1.4, f, 'g', null); // far plates work for anyone, so whoever is ahead can always help
      b.star(c + 1.9, f + 2.4, r);
      b.tip('Stand on the plate to hold the gate open for your partner.');
    },
    // Too tall for one box: stand on your partner's head, then press the switch to drop some steps.
    boost(b, f, r) {
      const c = 5.4 + r.int(3) * 0.6;
      b.solid(c, f, 1, 3);
      b.spot(c - 0.85, f);
      b.slab(c - 1.8, f + 1.5, 1.6, { need: 's' });
      b.slab(c + 1.2, f + 1.5, 1, {}); // a way back over, to help a partner who died
      b.button(c + 1.9, f, 's');
      b.star(c + 0.5, f + 3.6, r);
      b.tip('Too high alone! Jump from your partner’s head, then press the switch.');
    },
    // Spikes with platforms only one colour can stand on.
    hop(b, f, r) {
      b.spikes(4.4, f, 5);
      const first = r.int(2);
      for (const p of [0, 1]) {
        const o = p === first ? 0 : 0.7;
        b.slab(4.9 + o, f + 1 + r.int(2) * 0.6, 1.3, { who: p });
        b.slab(7.3 + o, f + 1 + r.int(3) * 0.5, 1.3, { who: p });
      }
      b.star(7 + r.next() * 0.6, f + 3, r);
      b.tip('You can only stand on platforms of your own colour.');
    },
    // A plate lifts your partner over a wall that is far too tall to jump.
    lift(b, f, r) {
      b.solid(7, f, 0.9, 4);
      b.backStep();
      b.lift(5.1, f, 1.8, 4, 'l');
      b.plate(3.6, f, 'l', null);
      b.plate(8.4, f, 'l', null);
      b.star(r.chance(0.5) ? 6 : 8.8, f + 2.2, r);
      b.tip('Stand on the plate to raise the lift for your partner.');
    },
    // The bridge only exists while someone holds a plate. Don't let go!
    bridge(b, f, r) {
      const who = r.chance(0.5) ? r.int(2) : null;
      b.spikes(4.5, f, 5);
      b.slab(4.5, f + 0.9, 5, { need: 'b' });
      b.plate(3.1, f, 'b', who);
      b.plate(9.8, f, 'b', null);
      b.slab(4.6, f + 3.6, 3.8, {}); // high ledge: a way back that is out of reach from the near side
      b.backStep();
      b.star(5.5 + r.next() * 3, f + 3, r);
      b.tip('The bridge vanishes when nobody holds a plate. Don’t step off!');
    },
    // Only one colour can take the high road, and it holds the key to the low road.
    split(b, f, r) {
      const up = r.int(2);
      b.gate(8, f, 0.6, 5, 'c');
      b.slab(3.2, f + 1.5, 1.2, { who: up });
      b.slab(4.7, f + 3, 2.4, {});
      b.plate(5.4, f + 3, 'c', up);
      b.plate(9.1, f, 'c', null);
      b.star(7.4, f + 1.6, r);
      b.tip('One of you takes the high road and opens the low road.');
    },
    // Each player can only tell which of the PARTNER's platforms are real.
    trust(b, f, r) {
      b.spikes(4.2, f, 5.4);
      for (let i = 0; i < 3; i++) {
        for (const p of [0, 1]) {
          const real = r.int(2);
          for (const k of [0, 1]) {
            b.slab(4.4 + i * 1.7, f + (k ? 2 : 0.8), 1.6, { who: p, trust: true, fake: k !== real });
          }
        }
      }
      b.star(3.7, f + 2.4, r);
      b.tip('You see which platforms are safe for your partner. Tell each other!');
    },
  };
  const EASY = ['gate', 'boost', 'hop', 'lift', 'bridge'];
  const ALL = [...EASY, 'split', 'trust'];

  function build(seed, stage = 1, forced = null) {
    const next = rng(seed);
    const r = { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p };
    const L = {
      seed, stage, W, H, floors: FLOORS, solids: [], slabs: [], gates: [], lifts: [],
      plates: [], buttons: [], spikes: [], stars: [], spots: [], entries: [], tips: [], pieces: [], door: null, starts: [],
    };
    let flip = r.chance(0.5);

    // Pick three different puzzles; from stage 2 at least one is a trickier one.
    const pool = [...(stage <= 1 ? EASY : ALL)];
    const chosen = forced ? [...forced] : [];
    while (chosen.length < 3) chosen.push(pool.splice(r.int(pool.length), 1)[0]);
    if (!forced && stage >= 2 && !chosen.some((c) => c === 'split' || c === 'trust')) chosen[r.int(3)] = r.chance(0.5) ? 'split' : 'trust';

    const mx = (x, w) => (flip ? W - x - w : x);
    // Outer walls, ground and roof.
    L.solids.push({ x: 0, y: 0, w: 1, h: H }, { x: W - 1, y: 0, w: 1, h: H }, { x: 1, y: 0, w: W - 2, h: 1 }, { x: 1, y: H - 1, w: W - 2, h: 1 });

    FLOORS.forEach((f, k) => {
      const id = (s) => `${s}${k}`;
      if (k > 0) L.solids.push({ x: mx(3, W - 4), y: f - 1, w: W - 4, h: 1 }); // floor with a gap at the entry side
      const b = {
        solid: (x, y, w, h) => L.solids.push({ x: mx(x, w), y, w, h }),
        gate: (x, y, w, h, g) => L.gates.push({ x: mx(x, w), y, w, h, id: id(g), dir: flip ? -1 : 1 }),
        // The lower floors already have this step as part of their stairs up.
        backStep: () => { if (k === 2) L.slabs.push({ x: mx(9.6, 1.1), y: f + 2, w: 1.1, who: null, need: null }); },
        slab: (x, y, w, o) => L.slabs.push({ x: mx(x, w), y, w, who: o.who ?? null, need: o.need ? id(o.need) : null, trust: !!o.trust, fake: !!o.fake }),
        lift: (x, y, w, h, g) => L.lifts.push({ x: mx(x, w), w, y0: y, y1: y + h, id: id(g) }),
        plate: (x, y, g, who) => L.plates.push({ x: mx(x, 1), y, w: 1, id: id(g), who }),
        button: (x, y, g) => L.buttons.push({ x: mx(x, 0.8), y, w: 0.8, id: id(g) }),
        spikes: (x, y, w) => L.spikes.push({ x: mx(x, w), y, w }),
        spot: (x, y) => L.spots.push({ x: mx(x, SIZE), y }),
        star: (cx, cy, rr) => L.stars.push({ x: mx(cx, 0), y: cy, who: [0, 1, null][rr.int(3)] }),
        tip: (t) => L.tips.push(t),
      };
      PIECES[chosen[k]](b, f, r);
      L.pieces.push(chosen[k]);
      L.entries.push({ x: mx(3.2, SIZE), y: f });
      if (k === 0) L.starts = [{ x: mx(1.3, SIZE), y: f }, { x: mx(2.3, SIZE), y: f }];
      if (k < 2) { // two steps up through the gap in the next floor
        L.slabs.push({ x: mx(9.6, 1.4), y: f + 2, w: 1.4, who: null, need: null });
        L.slabs.push({ x: mx(11.3, 1.7), y: f + 4, w: 1.7, who: null, need: null });
        flip = !flip; // the next floor is entered from the side we just climbed
      } else {
        L.door = { x: mx(10.9, 2), y: f, w: 2, h: 2.4 };
      }
    });
    return L;
  }

  // ---------------------------------------------------------------- Rules shared with the page
  const overlap = (a0, a1, b0, b1) => a0 < b1 && a1 > b0;
  const onPad = (p, pad) => p.ground && Math.abs(p.y - pad.y) < 0.15 && overlap(p.x + 0.1, p.x + SIZE - 0.1, pad.x, pad.x + pad.w);
  const pressing = (p, who, plate) => (plate.who === null || plate.who === who) && onPad(p, plate);
  const touchingButton = (p, btn) => onPad(p, btn);
  const inDoor = (p, L) => p.x + SIZE / 2 > L.door.x && p.x + SIZE / 2 < L.door.x + L.door.w && p.y >= L.door.y - 0.1 && p.y < L.door.y + L.door.h;
  const touchingStar = (p, who, s) => (s.who === null || s.who === who) && Math.hypot(p.x + SIZE / 2 - s.x, p.y + SIZE / 2 - s.y) < 0.75;

  const newPlayer = (at) => ({ x: at.x, y: at.y, vx: 0, vy: 0, ground: true, on: null, coyote: 0, buffer: 0, dead: false });

  // How high a box at x can go from y towards `to` before it meets a ceiling.
  const rise = (walls, x, y, to) => walls.reduce((a, s) => (s.y >= y + SIZE - 0.05 && s.y < a + SIZE && overlap(x + 0.001, x + SIZE - 0.001, s.x, s.x + s.w) ? s.y - SIZE : a), to);
  const under = (L, x, y, to) => rise(L.solids, x, y, to);

  /* Advance one box by dt. input = { dir: -1|0|1, jump: pressed-this-tick }.
     env = { active: Set of ids held/latched, lifts: current heights, partner: {x,y,ground,riding}|null, partnerDx }
     partner.riding = they are standing on you, so you can't stand on them too. */
  function step(L, p, who, input, dt, env) {
    if (p.dead) return p;
    const x0 = p.x; const y0 = p.y;
    // A closed gate stops you going forward. Going back is always allowed (your partner may need you),
    // and that also means it never traps someone standing inside it.
    const walls = [];
    for (const s of L.solids) walls.push(s);
    for (const g of L.gates) {
      const before = g.dir > 0 ? x0 + SIZE <= g.x + 0.01 : x0 >= g.x + g.w - 0.01;
      if (!env.active.has(g.id) && before) walls.push(g);
    }


    p.buffer = input.jump ? 0.12 : p.buffer - dt;
    // On your partner's head you jump from firm ground only: not again while they are in the air themselves.
    const firm = p.ground && !(p.on === 'partner' && env.partner && env.partner.ground === false);
    p.coyote = firm ? 0.08 : p.coyote - dt;
    if (p.buffer > 0 && p.coyote > 0) { p.vy = JUMP; p.ground = false; p.on = null; p.coyote = 0; p.buffer = 0; }

    // Sideways (carried along when standing on a moving partner)
    const want = input.dir * SPEED;
    const dv = ACCEL * dt;
    if (env.swing) p.vx += input.dir * env.swing * dt; // hanging from a rope: momentum, with a gentle push
    else p.vx = Math.abs(want - p.vx) <= dv ? want : p.vx + Math.sign(want - p.vx) * dv;
    p.x += p.vx * dt + (p.on === 'partner' && Math.abs(env.partnerDx) < 0.5 ? env.partnerDx : 0);
    for (const s of walls) {
      if (overlap(p.y + 0.02, p.y + SIZE - 0.02, s.y, s.y + s.h) && overlap(p.x, p.x + SIZE, s.x, s.x + s.w)) {
        p.x = x0 + SIZE / 2 < s.x + s.w / 2 ? s.x - SIZE : s.x + s.w;
        p.vx = 0;
      }
    }

    // Up / down
    p.vy = Math.max(-(env.maxFall || 16), p.vy - GRAV * dt);
    p.y += p.vy * dt;
    p.ground = false;
    const wasOn = p.on;
    p.on = null;
    const land = (y, on) => { p.y = y; p.vy = 0; p.ground = true; p.on = on; };
    for (const s of walls) {
      if (overlap(p.x + 0.001, p.x + SIZE - 0.001, s.x, s.x + s.w) && overlap(p.y, p.y + SIZE, s.y, s.y + s.h)) {
        if (p.vy <= 0 && y0 >= s.y + s.h - 0.05) land(s.y + s.h, null);
        else if (p.vy > 0) { p.y = s.y - SIZE; p.vy = 0; }
      }
    }
    if (p.vy <= 0) {
      for (const s of L.slabs) {
        if (s.fake || (s.who !== null && s.who !== who) || (s.need && !env.active.has(s.need))) continue;
        if (overlap(p.x, p.x + SIZE, s.x, s.x + s.w) && y0 >= s.y - 0.001 && p.y <= s.y) land(s.y, null);
      }
      L.lifts.forEach((l, i) => {
        const top = env.lifts[i];
        const slack = wasOn === `lift${i}` ? 0.4 : 0.12;
        if (overlap(p.x, p.x + SIZE, l.x, l.x + l.w) && y0 >= top - slack && p.y <= top + (wasOn === `lift${i}` ? slack : 0)) land(top, `lift${i}`);
      });
      const q = env.partner;
      if (q && !q.riding && overlap(p.x + 0.05, p.x + SIZE - 0.05, q.x, q.x + SIZE)) {
        const top = q.y + SIZE;
        if (wasOn === 'partner') { // carried up and down with them, but never through a ceiling or a ledge
          if (Math.abs(top - y0) < 3 && !(p.ground && top <= p.y + 0.02)) {
            const ledges = L.slabs.filter((s) => !(s.fake || (s.who !== null && s.who !== who) || (s.need && !env.active.has(s.need)))).map((s) => ({ x: s.x, w: s.w, y: s.y, h: 0 }));
            const stop = [...walls, ...ledges].filter((s) => overlap(p.x + 0.001, p.x + SIZE - 0.001, s.x, s.x + s.w) && s.y + s.h <= y0 + 0.001 && s.y + s.h > top).reduce((a, s) => Math.max(a, s.y + s.h), -Infinity);
            if (stop > top) land(stop, null); else land(rise(walls, p.x, y0, top), 'partner');
          }
        } else if (q.ground !== false && y0 >= top - 0.1 && p.y <= top && rise(walls, p.x, y0, top) === top) land(top, 'partner');
      }
    }

    for (const s of L.spikes) {
      if (overlap(p.x + 0.15, p.x + SIZE - 0.15, s.x, s.x + s.w) && p.y < s.y + 0.4 && p.y > s.y - (s.top ? 0.05 : 0.5)) p.dead = true;
    }
    return p;
  }

  function moveLifts(L, heights, active, dt) {
    return L.lifts.map((l, i) => {
      const goal = active.has(l.id) ? l.y1 : l.y0;
      const d = goal - heights[i];
      return Math.abs(d) <= LIFT_SPEED * dt ? goal : heights[i] + Math.sign(d) * LIFT_SPEED * dt;
    });
  }

  return {
    W, H, SIZE, GRAV, FLOORS, PINK, BLUE, PIECES: Object.keys(PIECES), EASY, build, step, moveLifts, newPlayer,
    under, pressing, touchingButton, inDoor, touchingStar, overlap, rng,
  };
});
