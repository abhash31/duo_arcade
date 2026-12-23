/* Museum Heist — random museum generator, security and carrying. Movement comes from tower-engine.js.
   A museum is a row of rooms. You sneak in from the van on the left to the painting on the right (phase 0),
   then carry it all the way back together (phase 1). All security runs on a shared clock. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.HeistEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T;
  const REACH = 2.9; // how far apart you can be while carrying
  const HEAVY = 0.65; // walking speed while carrying
  const COVER = 0.45; const TORCH = 3; const BEAM = 0.8;

  /* Rooms are drawn from their own left edge. `stops` are the places where you can safely wait, a short walk apart,
     so every room also works for two people holding one painting. */
  const ROOMS = {
    camera: { // a sweeping camera, with statues to hide behind
      w: 11, stops: [0.8, 3.3, 5.5, 7.7, 10.2],
      tip: 'A camera sweeps the room. Dash from statue to statue when it looks away.',
      make(b, r) { b.camera(1.5, 9.5, [3.3, 5.5, 7.7], r.next()); },
    },
    beams: { // laser curtains that blink on and off
      w: 9, stops: [0.8, 3.15, 5.45, 7.9],
      tip: 'The laser curtains blink. Step through while they’re off, one at a time.',
      make(b, r) { [2, 4.3, 6.6].forEach((x) => b.laser(x, null, r.next())); },
    },
    guard: { // a guard walking up and down, with curtains to slip behind
      w: 11, stops: [0.8, 3.3, 5.5, 7.7, 10.2],
      tip: 'Slip behind the curtains when the guard comes past. His torch only shines the way he walks.',
      make(b, r) { b.guard(1.5, 9.5, [3.3, 5.5, 7.7], r.next()); },
    },
    keys: { // a vault door with a pink and a blue lock: each of you fetches the key of your own colour
      w: 11.5, stops: [0.8, 2.9, 4.9, 7.6, 9.9],
      tip: 'Each of you grabs the key of your own colour, then takes it to the vault door.',
      make(b, r) { // one key at walking height, one that takes a jump
        const who = r.int(2); b.key(1.9, r.chance(0.5) ? 2.5 : 0.8, who); b.key(3.9, 2.5, 1 - who); b.door(6.1);
      },
    },
    hold: { // a laser that stays off only while someone holds a plate
      w: 6.4, stops: [0.8, 2, 4.4, 5.6], pads: [[1.5], [3.9]],
      tip: 'The laser is off only while someone stands on a plate. Hold it for each other.',
      make(b) { b.plate(1.5, 'h'); b.plate(3.9, 'h'); b.laser(3.2, 'h', 0); },
    },
    relay: { // two held lasers in a row: whoever is ahead keeps the way open
      w: 8.8, stops: [0.8, 2, 4.4, 6.8, 8], pads: [[1.5], [3.9], [6.3]],
      tip: 'Two lasers, three plates. Leapfrog: one holds, the other goes.',
      make(b) { b.plate(1.5, 'h'); b.plate(3.9, 'h'); b.plate(3.9, 'i'); b.plate(6.3, 'i'); b.laser(3.2, 'h', 0); b.laser(5.6, 'i', 0); },
    },
    patrol: { // a guard and a camera sharing one long room
      w: 13.4, stops: [0.8, 3, 5, 6.8, 8.6, 10.6, 12.6],
      tip: 'First the guard, then the camera. Hide in between!',
      make(b, r) { b.guard(1.4, 6.4, [3, 5], r.next()); b.camera(7.2, 12, [8.6, 10.6], r.next()); },
    },
    alarm: { // one curtain, then a short camera
      w: 9.6, stops: [0.8, 3.2, 5.2, 7, 8.8],
      tip: 'Through the blinking curtain, then past the camera.',
      make(b, r) { b.laser(2, null, r.next()); b.camera(4, 8, [5.2, 7], r.next()); },
    },
    double: { // two curtains close together
      w: 6.8, stops: [0.8, 3.4, 6],
      tip: 'Two curtains, each with its own rhythm. Wait for the right moment.',
      make(b, r) { b.laser(2.1, null, r.next()); b.laser(4.7, null, r.next()); },
    },
  };
  ROOMS.slide = { // moving walkways under blinking curtains
    w: 6.8, stops: [0.8, 3.4, 6],
    tip: 'Moving walkways! They push you along, or back, right where the curtains blink.',
    make(b, r) { [2.1, 4.7].forEach((x) => { b.laser(x, null, r.next()); b.belt(x - 0.7, 1.4, r.chance(0.5) ? 1 : -1); }); },
  };
  ROOMS.wires = { // tripwires at ankle height
    w: 8.8, stops: [0.8, 3.2, 5.6, 8],
    tip: 'Tripwires! Jump over them, one at a time. Yes, with the painting too.',
    make(b) { [2, 4.4, 6.8].forEach((x) => b.wire(x)); },
  };
  const TEAM = ['keys', 'hold', 'relay']; // rooms nobody can cross alone
  const roomsFor = (level) => Math.min(7, 2 + Math.ceil(level / 2));

  function build(seed, level = 1, forced = null) {
    const r = T.random(seed);
    const L = { seed, level, hue: r.int(12) * 30, solids: [], slabs: [], gates: [], lifts: [], springs: [], winds: [], belts: [], spikes: [], buttons: [], plates: [], keys: [], doors: [], lasers: [], cameras: [], guards: [], floors: [], rooms: [], starts: [] };
    const names = Object.keys(ROOMS); let list = forced;
    if (!list) {
      const n = roomsFor(level); list = [];
      while (list.length < n) { const c = names[r.int(names.length)]; if (!list.slice(-2).includes(c)) list.push(c); }
      if (!list.some((c) => TEAM.includes(c))) { // swap one in, without making two of the same neighbours
        const at = r.int(n); const c = TEAM[r.int(TEAM.length)]; list[at] = c;
      }
    }
    let x = 5; let f = 6;
    const ground = (x0, w, y) => { L.solids.push({ x: x0, y: y - 20, w, h: 20 }); L.floors.push({ x: x0, w, y }); };
    ground(-4, 9, f); L.solids.push({ x: -4, y: f - 20, w: 5, h: 60 });
    L.starts = [{ x: 3.2, y: f }, { x: 1.9, y: f }];
    L.van = { x: 1.2, y: f, w: 3.2 };
    list.forEach((name, k) => {
      const hall = [];
      if (k) for (let j = r.int(4); j > 0; j--) { // a hallway with steps up and down, low enough to carry a painting over
        const dw = r.range(2.4, 3.6); f = Math.max(4, Math.min(9, f + r.pick([-1, -0.6, 0.6, 1]))); ground(x, dw, f); hall.push(x + dw * 0.3, x + dw * 0.7); x += dw;
      }
      const room = ROOMS[name]; const x0 = x; const id = (s) => `${s}${k}`;
      f = Math.max(5, Math.min(8, f + r.int(3) - 1)); const y = f;
      ground(x0, room.w, y);
      const b = {
        camera: (a, c, covers, phase) => L.cameras.push({ x0: x0 + a, x1: x0 + c, y, covers: covers.map((q) => x0 + q), phase, speed: Math.min(2.8, 1.7 + level * 0.1) }),
        guard: (a, c, covers, phase) => L.guards.push({ x0: x0 + a, x1: x0 + c, y, covers: covers.map((q) => x0 + q), phase, speed: Math.min(2.2, 1.4 + level * 0.07) }),
        laser: (a, plate, phase) => L.lasers.push({ x: x0 + a, y, h: 6, id: plate && id(plate), phase, period: Math.max(2.6, 3.4 - level * 0.07) }),
        wire: (a) => L.lasers.push({ x: x0 + a, y, h: 0.45, id: null, wire: true, phase: 0, period: 1 }),
        belt: (a, w, dir) => L.belts.push({ x: x0 + a, y, w, dir }),
        plate: (a, g) => L.plates.push({ x: x0 + a, y, w: 1, id: id(g), who: null }),
        key: (a, up, who) => L.keys.push({ x: x0 + a, y: y + up, floor: y, who, door: id('d') }), // the middle of the key
        door: (a) => { L.doors.push({ x: x0 + a, y, w: 0.6, h: 7, id: id('d') }); for (const dir of [1, -1]) L.gates.push({ x: x0 + a, y, w: 0.6, h: 7, id: id('d'), dir }); }, // solid from both sides
      };
      room.make(b, r);
      L.rooms.push({ name, hall, x: x0, w: room.w, y, tip: room.tip, stops: room.stops.map((q) => x0 + q), pads: (room.pads || []).map((s) => s.map((q) => x0 + q)) });
      x += room.w;
    });
    ground(x, 5, f);
    L.painting = { x: x + 2, y: f, w: 2 };
    L.solids.push({ x: x + 4.6, y: f - 20, w: 5, h: 60 });
    L.end = x + 4.6;
    return L;
  }

  // ---------------------------------------------------------------- Security (t = seconds on the shared clock)
  const mid = (p) => p.x + SIZE / 2;
  function sweep(q, t) { // back and forth
    const span = q.x1 - q.x0; const d = (t * q.speed + q.phase * 2 * span) % (2 * span);
    return d < span ? { x: q.x0 + d, dir: 1 } : { x: q.x1 - (d - span), dir: -1 };
  }
  const hidden = (q, m) => q.covers.some((c) => Math.abs(m - c) < COVER);
  const laserOn = (z, t, held) => z.wire || (z.id ? !held.has(z.id) : (t / z.period + z.phase) % 1 < 0.52);
  // What notices this box right now: 'laser', 'camera', 'guard' or null. held = ids of plates being pressed.
  function spotted(L, p, t, held) {
    const m = mid(p);
    for (const z of L.lasers) if (p.x + 0.08 < z.x + 0.05 && p.x + SIZE - 0.08 > z.x - 0.05 && p.y < z.y + z.h && laserOn(z, t, held)) return 'laser';
    for (const c of L.cameras) if (m > c.x0 && m < c.x1 && Math.abs(m - sweep(c, t).x) < BEAM && !hidden(c, m)) return 'camera';
    for (const g of L.guards) {
      if (m < g.x0 || m > g.x1 || hidden(g, m)) continue;
      const s = sweep(g, t); const ahead = (m - s.x) * s.dir;
      if (Math.abs(m - s.x) < 0.5 || (ahead > 0 && ahead < TORCH && p.y < g.y + 1.8)) return 'guard';
    }
    return null;
  }

  /* One step for one box. env.carrying: the painting is heavy, so you walk slower and can't get further than
     REACH from your partner. */
  function step(L, p, who, input, dt, env) {
    const x0 = p.x; const dir = input.dir * (env.carrying ? HEAVY : 1);
    T.step(L, p, who, { dir, jump: input.jump }, dt, { active: env.active, lifts: [], partner: null, partnerDx: 0 });
    if (env.carrying) {
      const before = Math.abs(x0 - env.partner.x); const now = Math.abs(p.x - env.partner.x);
      if (now > REACH && now > before) { p.x = x0; p.vx = 0; p.held = true; } else p.held = false;
    }
    return p;
  }

  const touchingKey = (p, who, k) => k.who === who && Math.hypot(p.x + SIZE / 2 - k.x, p.y + SIZE / 2 - k.y) < 0.75;
  const atDoor = (p, d) => p.x + SIZE > d.x - 0.7 && p.x < d.x + d.w + 0.7 && p.y < d.y + 2.5; // close enough to use your key

  // Every museum has one one-of-a-kind painting.
  const HOW = ['Grumpy', 'Sleepy', 'Dancing', 'Lonely', 'Golden', 'Suspicious', 'Flying', 'Tiny', 'Royal', 'Confused', 'Midnight', 'Dramatic', 'Invisible', 'Spicy', 'Forgotten'];
  const WHAT = ['Teapot', 'Mango', 'Pigeon', 'Samosa', 'Umbrella', 'Cactus', 'Moustache', 'Rickshaw', 'Goldfish', 'Pillow', 'Cow', 'Sock', 'Volcano', 'Cloud', 'Potato'];
  function art(seed) {
    const next = T.rng(seed ^ 0x5bd1e995); const pick = (a) => a[Math.floor(next() * a.length)];
    const title = `The ${pick(HOW)} ${pick(WHAT)}`; const hue = Math.floor(next() * 360);
    const shapes = Array.from({ length: 6 }, () => ({ kind: Math.floor(next() * 3), x: next(), y: next(), s: 0.15 + next() * 0.3, hue: (hue + 60 + Math.floor(next() * 220)) % 360 }));
    return { title, hue, shapes };
  }

  return { SIZE, REACH, HEAVY, COVER, TORCH, BEAM, ROOMS: Object.keys(ROOMS), TEAM, build, roomsFor, sweep, laserOn, spotted, step, touchingKey, atDoor, art };
});
