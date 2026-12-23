/* Lights Out — random cave generator and lantern rules. Basic movement comes from tower-engine.js.
   A cave is a row of puzzle rooms from left to right. There is one lantern, always carried by one of the two boxes:
     light crystals hold you only while they are lit        moonstones hold you only while they are in the dark
     shades catch anyone in the dark                        sun crystals open their gate while they are lit */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.LightsEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T;
  // How far the lantern reaches, in tiles. Both limits lean in the players' favour: crystals and shades count as lit out to
  // the faint edge of the light, but moonstones only vanish when they are well inside it.
  const LIGHT = 3.9; const DIM = 0.6; /* how much smaller the light gets by level 15 */ const BRIGHT = 3.2;
  const SUN = 2; // how close the lantern must be to wake a sun crystal

  // Each room is drawn from its own left edge at floor height f, and returns nothing; `w` is its width.
  const ROOMS = {
    // Cross light crystals together: whoever has no lantern must stay close to the one who does.
    light: {
      tip: 'Yellow crystals only hold you while they’re lit. Cross together and stay close to the lantern!',
      w: () => 13,
      make(b, f, r) {
        b.floor(0, 2.5); b.pit(2.5, 9); b.floor(11.5, 1.5);
        if (r.chance(0.5)) for (let i = 0; i < 4; i++) b.slab(3.2 + i * 2.05, f + 0.8 + r.int(3) * 0.4, 1.4, { kind: 'light' });
        else { b.slab(3, f + 1, 2.2, { kind: 'light' }); b.slab(6.2, f + 1.2 + r.int(3) * 0.4, 1.8, { kind: 'light' }); b.slab(8.9, f + 0.8, 2, { kind: 'light' }); }
      },
    },
    // Moonstones vanish in the light: the lantern must stay back while the other one crosses, then hits the switch.
    shadow: {
      tip: 'Moonstones vanish in the light. The lantern stays well back while the other one crosses to the switch.',
      w: () => 15,
      make(b, f, r, colour) {
        b.floor(0, 4.8); b.pit(4.8, 7); b.floor(11.8, 3.2);
        for (let i = 0; i < 3; i++) b.slab(5.5 + i * 2.2, f + 0.8 + r.int(3) * 0.4, 1.4, { kind: 'dark', who: colour });
        b.slab(4.8, f + 0.9, 7, { need: 's' });
        b.button(13, f, 's');
      },
    },
    // Shades: the lantern escorts the other one through, step by step.
    shade: {
      tip: 'Shades grab anyone in the dark. Walk through side by side.',
      w: (r) => 9 + r.int(3),
      make(b, f, r, colour, w) {
        b.floor(0, w); b.shade(2, w - 4);
        const x = 3 + r.next() * (w - 7); b.solid(x, f, 1, 1 + r.int(2) * 0.5);
      },
    },
    // Lighting the sun crystal opens a gate the lantern can't reach in time.
    sun: {
      tip: 'Hold the lantern by the sun crystal to open the gate. Your partner then stands on the plate for you.',
      w: () => 10,
      make(b, f) {
        b.floor(0, 10); b.sun(1.4, 'g'); b.gate(5.8, 7, 'g'); b.plate(7.4, f, 'g');
      },
    },
    // A wall for two.
    wall: {
      tip: 'Too high alone: jump from your partner’s head, then press the switch to drop some steps.',
      w: () => 9,
      make(b, f) {
        b.floor(0, 9); b.solid(4, f, 1, 3); b.spot(3.1, f);
        b.slab(2.2, f + 1.5, 1.6, { need: 's' }); b.slab(5.2, f + 1.5, 1, {}); b.button(6.6, f, 's');
      },
    },
    // Two roads: moonstones high in the dark, light crystals down below.
    twins: {
      tip: 'Split up! The lantern takes the low road, the other one takes the dark road high above.',
      w: () => 17,
      make(b, f, r, colour) {
        b.floor(0, 4.6); b.pit(4.6, 8.4); b.floor(13, 4);
        b.slab(3.6, f + 1.8, 1.2, { kind: 'dark', who: colour }); b.slab(5.3, f + 3.5, 1.2, { kind: 'dark', who: colour });
        b.slab(7.2, f + 5.1, 2.2, { kind: 'dark', who: colour }); b.slab(10.6, f + 5.1, 2.2, { kind: 'dark', who: colour });
        for (let i = 0; i < 4; i++) b.slab(5.1 + i * 2, f + 0.8, 1.4, { kind: 'light' });
      },
    },
    // A pillar of crystals: climb it together, then drop down the far side.
    tower: {
      tip: 'Climb the crystals together. They go out as soon as the lantern gets too far away.',
      w: () => 11,
      make(b, f, r) {
        const h = 3.6 + r.next(); b.floor(0, 11); b.solid(6, f, 1.2, h);
        b.slab(2.6 + r.next() * 0.6, f + 1.5, 1.8, { kind: 'light' }); b.slab(4.4, f + 2.9, 1.5, { kind: 'light' });
        b.slab(7.4, f + 1.7, 1.8, {}); b.slab(7.2, f + 3.2, 1, {});
      },
    },
    // Shades between stepping stones: keep the lantern close while you both jump.
    marsh: {
      tip: 'Shades live in this marsh. Hop from stone to stone, and never leave your partner in the dark.',
      w: () => 12,
      make(b, f, r) {
        b.floor(0, 2.6); b.pit(2.6, 1.8); b.floor(4.4, 2.4 + r.next() * 0.4); b.pit(7.2, 1.8); b.floor(9, 3);
        b.shade(2, 8);
      },
    },
    // The switch is on a dark ledge that only holds you while the lantern is far away.
    perch: {
      tip: 'The way up only exists in the dark. The lantern waits far back while the other one gets the switch.',
      w: () => 14,
      make(b, f, r, colour) {
        b.floor(0, 14); b.slab(6, f + 1.6, 1.5, { kind: 'dark', who: colour }); b.slab(7.8, f + 3.1, 1.6, { kind: 'dark', who: colour });
        b.slab(9.6, f + 3.6, 1.4, {}); b.button(9.9, f + 3.6, 's'); b.gate(12, 7, 's');
      },
    },
  };
  // A bounce pad throws you over a wall, into a dark place full of shades.
  ROOMS.bounce = {
    tip: 'Bounce over the wall! Shades wait on the other side, so whoever has the lantern goes first.',
    w: () => 12,
    make(b, f, r) { b.floor(0, 12); b.spring(2.4 + r.next() * 0.4, f, 4.2); b.solid(4.6, f, 1, 3.2 + r.next() * 0.3); b.shade(6.6, 3.4); },
  };
  // Conveyor belts through the dark.
  ROOMS.slide = {
    tip: 'The floor moves, and shades grab anyone in the dark. Keep walking, side by side!',
    w: () => 12.4,
    make(b, f, r) { b.floor(0, 12.4); for (const x of [2.2, 6.2]) b.belt(x, f, 2.6, r.chance(0.6) ? -1 : 1); b.shade(2, 7.6); },
  };
  const BLOCKERS = ['shadow', 'sun', 'wall', 'perch']; // rooms the lantern can't cross without help
  const EASY = ['light', 'shadow', 'shade', 'wall', 'sun', 'tower', 'marsh', 'bounce', 'slide'];
  const roomsFor = (level) => Math.min(8, 2 + Math.ceil(level / 2));

  function build(seed, level = 1, forced = null) {
    const r = T.random(seed); const hard = T.heat(level);
    const L = { seed, level, light: LIGHT - DIM * hard, hue: r.int(12) * 30, solids: [], slabs: [], gates: [], lifts: [], springs: [], winds: [], belts: [], plates: [], buttons: [], spikes: [], shades: [], suns: [], spots: [], rooms: [], floors: [], door: null, starts: [] };
    const names = level <= 1 ? EASY : Object.keys(ROOMS);
    let list = forced;
    if (!list) {
      const n = roomsFor(level); list = [];
      while (list.length < n) { const c = names[r.int(names.length)]; if (!list.slice(-2).includes(c)) list.push(c); }
      if (!list.some((c) => BLOCKERS.includes(c))) list[r.int(n)] = BLOCKERS[r.int(BLOCKERS.length)];
    }
    let x = 0; let f = 6; let n = 0;
    const ground = (x0, w, y) => { L.solids.push({ x: x0, y: y - 20, w, h: 20 }); L.floors.push({ x: x0, w, y }); };
    ground(-3, 7.5, f); x = 4.5;
    L.solids.push({ x: -4, y: f - 20, w: 5, h: 60 });
    L.starts = [{ x: 3.3, y: f }, { x: 1.5, y: f }]; // pink has the lantern first, so pink stands in front
    list.forEach((name, k) => {
      // Between two rooms the cave floor wanders: steps, humps and dips of every size
      const steps = k ? 1 + r.int(3) : 0;
      for (let j = 0; j < steps; j++) { const dw = r.range(1.6, 3); f = Math.max(3, Math.min(11, f + r.range(-1.6, 1.6))); ground(x, dw, f); x += dw; }
      f = Math.max(3, Math.min(11, f + r.range(-1, 1)));
      const room = ROOMS[name]; const w = room.w(r); const x0 = x; const fy = f; const id = (s) => `${s}${k}`;
      const b = {
        floor: (dx, dw) => ground(x0 + dx, dw, fy),
        pit: (dx, dw) => { ground(x0 + dx, dw, fy); L.floors.pop(); L.spikes.push({ x: x0 + dx, y: fy, w: dw }); },
        solid: (dx, y, dw, h) => L.solids.push({ x: x0 + dx, y, w: dw, h }),
        slab: (dx, y, dw, o) => {
          const slim = o.kind && dw < 2 ? dw * 0.2 * hard : 0; const s = { x: x0 + dx + slim / 2, y, w: dw - slim, who: o.who ?? null, kind: o.kind || null, need: o.need ? id(o.need) : null };
          if (s.kind) s.need = `slab${n++}`;
          L.slabs.push(s);
        },
        spring: (dx, y, up) => L.springs.push({ x: x0 + dx, y, w: 0.9, power: T.bounce(up) }),
        belt: (dx, y, dw, dir) => L.belts.push({ x: x0 + dx, y, w: dw, dir }),
        gate: (dx, h, g) => L.gates.push({ x: x0 + dx, y: fy, w: 0.6, h, id: id(g), dir: 1 }),
        plate: (dx, y, g) => L.plates.push({ x: x0 + dx, y, w: 1, id: id(g), who: null }),
        button: (dx, y, g) => L.buttons.push({ x: x0 + dx, y, w: 0.8, id: id(g) }),
        sun: (dx, g) => L.suns.push({ x: x0 + dx, y: fy + 0.4, id: id(g) }),
        shade: (dx, dw) => L.shades.push({ x: x0 + dx, y: fy, w: dw }),
        spot: (dx, y) => L.spots.push({ x: x0 + dx, y }),
      };
      // From level 3 some moonstones only hold one colour, so the lantern has to change hands.
      room.make(b, fy, r, level >= 3 && r.chance(0.4 + 0.5 * hard) ? r.int(2) : null, w);
      L.rooms.push({ name, x: x0, w, y: fy, tip: room.tip });
      x += w;
    });
    ground(x, 5, f);
    L.door = { x: x + 2, y: f, w: 2, h: 2.4 };
    L.solids.push({ x: x + 4.5, y: f - 20, w: 5, h: 60 });
    L.end = x + 4.5;
    return L;
  }

  // ---------------------------------------------------------------- Light
  const mid = (p) => ({ x: p.x + SIZE / 2, y: p.y + SIZE / 2 });
  const toSlab = (l, s) => Math.hypot(l.x - Math.max(s.x, Math.min(s.x + s.w, l.x)), l.y - s.y);
  /* Everything that is switched on right now. lantern = centre of the box carrying it; held = ids of pressed plates;
     latched = switches pressed for good. */
  function activeSet(L, lantern, held, latched) {
    const on = new Set(latched);
    for (const id of held) on.add(id);
    for (const s of L.suns) if (Math.hypot(lantern.x - s.x, lantern.y - s.y) < SUN) on.add(s.id);
    for (const s of L.slabs) {
      if (s.kind === 'light' ? toSlab(lantern, s) < L.light : s.kind === 'dark' && toSlab(lantern, s) >= BRIGHT) on.add(s.need);
    }
    return on;
  }
  const inShade = (L, p, lantern) => {
    const m = mid(p);
    return Math.hypot(m.x - lantern.x, m.y - lantern.y) > L.light && L.shades.some((s) => m.x > s.x && m.x < s.x + s.w && m.y < s.y + 6);
  };
  // Walking into your partner hands over the lantern. You must step apart before it can change hands again.
  const touching = (a, b) => Math.abs(a.x - b.x) < 0.85 && Math.abs(a.y - b.y) < 0.5;
  const apart = (a, b) => Math.abs(a.x - b.x) > 1.2 || Math.abs(a.y - b.y) > 0.9;

  return { SIZE, LIGHT, SUN, ROOMS: Object.keys(ROOMS), BLOCKERS, build, roomsFor, activeSet, inShade, mid, toSlab, touching, apart };
});
