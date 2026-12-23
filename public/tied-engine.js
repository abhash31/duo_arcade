/* Tied Together — rope puzzle levels and rope physics. Basic movement comes from tower-engine.js.
   A level runs from left to right: a chain of rooms, a pink key and a blue key hidden in two of them, and one door at the end.
   It is built from a seed, so both players get the same level. Units are tiles, y points up. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.TiedEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T; const VIEW_W = 14; const VIEW_H = 19;
  const ROPE = 5; // tiles
  const SLACK = 1; // how much further you can walk while your partner dangles: that's what hauls them up
  const CLIMB = 4.2; const GRAB = 1; const VAULT = 13.5; const SWING = 16;
  const DEEP = 8.5; // from the floor down to the thorns at the bottom of a pit
  const LEAD = 3.2; // flat ground at the start of every room; also the checkpoint
  const BLADE = 0.5; // radius

  /* Every room starts with both boxes on flat ground at (x, f) and returns where the next one starts.
     who = the colour of the key hidden here, or null. A key room has bars that only open once its key is taken. */
  const ROOMS = {
    // The key hangs too high for one box: jump from your partner's head.
    stack(b, x, f, who) {
      const { r } = b; const w = 6.6; b.ground(x, w, f); b.key(who, x + r.range(2, 3.6), f + r.range(3.95, 4.2)); b.bars(x + 5, f, who);
      b.tip('Too high for one. Jump up from your partner’s head!');
      return [x + w, f];
    },
    // The key hangs down in the pit: one stands at the edge, the other steps off and dangles.
    dangle(b, x, f, who) {
      const { r } = b; const w = r.range(3, 3.6); b.ground(x, 0.6, f); x += 0.6; b.pit(x, w, f);
      b.key(who, x + r.range(0.8, w - 0.8), f - r.range(3.6, 4.3)); b.ground(x + w, 4.4, f); b.bars(x + w + 2.6, f, who);
      if (b.level > 2 && r.chance(0.5 + 0.5 * b.hard)) b.blade([x + 0.7, f - 2], [x + w - 0.7, f - 2], r.range(3.2, 4.2));
      b.tip('One stands still at the edge, the other steps off and hangs from the rope. Hold JUMP to climb back up.');
      return [x + w + 4.4, f];
    },
    // The key lies in a cave in the cliff. Hang over the edge above it and swing in. Its floor only holds the key's colour,
    // so there is always somebody left upstairs.
    cave(b, x, f, who) {
      const { r } = b; const w = r.range(2.6, 3.2); const floor = f - r.range(3.3, 3.7); const right = r.chance(0.5); const deep = 2.6;
      if (right) {
        b.ground(x, 0.6, f); x += 0.6; const far = x + w; b.pit(x, w + deep, f); b.solid(far, floor + 1.5, deep, f - floor - 1.5); b.spot(far, deep, f); b.slab(far, floor, deep, who); b.key(who, far + r.range(1, 1.8), floor + 0.55);
        b.ground(far + deep, 3, f); b.bars(far + deep + 1, f, who); b.tip('There’s a cave under the far side. Get across, hang from the edge and swing in.');
        return [far + deep + 3, f];
      }
      b.pit(x, w + deep, f); b.solid(x, floor + 1.5, deep, f - floor - 1.5); b.spot(x, deep, f); b.slab(x, floor, deep, who); b.key(who, x + deep - r.range(1, 1.8), floor + 0.55); const far = x + deep + w;
      b.ground(far, 4.4, f); b.bars(far + 2.6, f, who); b.tip('There’s a cave under your feet! Hang from the edge and swing in.');
      return [far + 4.4, f];
    },
    // Only one colour can walk the bridge. The other hangs below and gets carried across, like luggage.
    tow(b, x, f, who) {
      const { r } = b; const walker = who === null ? r.int(2) : 1 - who; const w = r.range(6.4, Math.min(9, 7 + b.level * 0.3)); b.ground(x, 0.6, f); x += 0.6;
      b.pit(x, w, f); b.slab(x, f, w, walker); b.solid(x + 0.5, f + 1.25, w - 1, 4.2); // low roof: no riding on your partner's head
      if (who !== null) b.key(who, x + w * r.range(0.4, 0.65), f - r.range(4.1, 4.5));
      if (b.level > 1 && (who === null || b.level > 4)) { const c = x + w * (who === null ? r.range(0.4, 0.65) : 0.8); b.blade([c, f - 8.6], [c, f - 3.6], r.range(3.4, 4.4)); }
      b.ground(x + w, who === null ? 1.4 : 4.4, f); if (who !== null) b.bars(x + w + 2.6, f, who);
      b.tip(`Only ${walker ? 'blue' : 'pink'} can walk this bridge. ${walker ? 'Pink' : 'Blue'} hangs below and gets carried! Keep walking on the other side to haul them up.`);
      return [x + w + (who === null ? 1.4 : 4.4), f];
    },
    // Three high: boost your partner, then climb the rope or let them haul you up. Sometimes twice.
    wall(b, x, f) {
      const { r } = b; b.ground(x, 1.2, f); x += 1.2;
      for (let k = 0; k < (b.level > 8 && r.chance(0.6) ? 3 : b.level > 3 && r.chance(0.6) ? 2 : 1); k++) { f += 3; const w = r.range(2.2, 3.2 - 0.6 * b.hard); b.ground(x, w, f); x += w; }
      b.tip('Boost your partner up from your head. Then they walk on and haul you up, or you hold JUMP to climb the rope.');
      return [x, f];
    },
    // Wider than one box can jump. Jump from your partner's head; they follow, fall short, and the rope catches them.
    leap(b, x, f) {
      const { r } = b; b.ground(x, 0.6, f); x += 0.6; const w = r.range(4.6 + 0.35 * b.hard, 5.1); b.pit(x, w, f); b.ground(x + w, 1.6, f);
      b.tip('Too wide for one. Leap from your partner’s head! They jump after you, and the rope catches them.');
      return [x + w + 1.6, f];
    },
    // A bridge that only comes out once somebody dangles down to the button.
    button(b, x, f) {
      const { r } = b; b.ground(x, 0.6, f); x += 0.6; const w = r.range(6.8, 8); b.pit(x, w, f); const id = b.button(x + r.range(0.7, 1.8), f - r.range(3.7, 4.3)); b.slab(x, f, w, null, id);
      b.ground(x + w, 1.2, f); b.tip('The bridge button is down in the pit. Somebody has to hang down there and touch it.');
      return [x + w + 1.2, f];
    },
    // A peg in the middle that only holds one colour. The other one swings from it.
    swing(b, x, f) {
      const { r } = b; b.ground(x, 0.6, f); x += 0.6; const a = r.range(2.2, 2.7); const c = r.range(2.2, 2.7); const w = a + 0.9 + c; b.pit(x, w, f);
      const who = r.int(2); b.slab(x + a, f + r.range(1.2, 1.9), 0.9 - 0.15 * b.hard, who); b.ground(x + w, 1.4, f);
      b.tip(`Only ${who ? 'blue' : 'pink'} can stand on the peg. The other one jumps, hangs from it and swings across.`);
      return [x + w + 1.4, f];
    },
    // Two floors with bars: whoever stands on a plate lets the other one through.
    split(b, x, f) {
      const { r } = b; b.ground(x, 11.6, f); x += 1.4; const len = 8; b.solid(x, f + 2, len, 1); const up = f + 3; const p = []; for (let k = 0; k < 3; k++) p.push(b.id('plate')); const s = r.range(-0.2, 0.3);
      b.plate(x + 1 + s, up, p[0]); b.gate(x + 2.5 + s, f, 2, p[0]); b.plate(x + 3.6 + s, f, p[1]); b.gate(x + 3.3 + s, up, 7, p[1]); b.plate(x + 5 + s, up, p[2]); b.gate(x + 5.4 + s, f, 2, p[2]);
      b.tip('One goes over, one goes under. Stand on a plate to open the bars for your partner, and stay close: the rope is short!');
      return [x + 10.2, f];
    },
    // Stepping stones in pink and blue. Whoever slips dangles from the other.
    stones(b, x, f) {
      const { r } = b; b.ground(x, 0.6, f); x += 0.6; const n = 4 + r.int(b.level > 3 ? 3 : 2) + (b.level > 9 ? 1 : 0); const gap = r.range(1.5, 1.75) + 0.2 * b.hard; const w = 0.7 + n * gap; b.pit(x, w, f); const first = r.int(2);
      for (let k = 0; k < n; k++) b.slab(x + 0.9 + k * gap, f + r.range(-0.4, 0.5), 1 - 0.2 * b.hard, (k + first) % 2);
      b.ground(x + w, 1.4, f); b.tip('Everyone has their own stones. Go one at a time: whoever stands still can catch the other.');
      return [x + w + 1.4, f];
    },
    // Gaps with a blade going up and down in them.
    chop(b, x, f) {
      const { r } = b; b.ground(x, 0.6, f); x += 0.6;
      for (let k = 0; k < (b.level > 10 ? 3 : b.level > 4 ? 2 : 1); k++) { const w = r.range(2.6, 3.2); b.pit(x, w, f); b.blade([x + w / 2, f - 3], [x + w / 2, f + 3.2], r.range(2.8, 3.8)); b.ground(x + w, 2.6, f); x += w + 2.6; }
      b.tip('Watch the blade, then jump one at a time.');
      return [x, f];
    },
  };
  const KEYED = ['stack', 'dangle', 'cave', 'tow']; const HANG = ['dangle', 'cave', 'tow'];
  const PLAIN = ['wall', 'leap', 'button', 'swing', 'split', 'stones', 'chop', 'tow']; const EASY = ['wall', 'button', 'stones', 'leap'];
  const roomsFor = (level) => Math.min(8, 3 + Math.floor((level - 1) / 2));

  // forced = [[room, key colour or null], ...], for the tests
  function build(seed, level = 1, forced = null) {
    const r = T.random(seed); const hard = T.heat(level);
    const L = { seed, level, hue: r.int(12) * 30, solids: [], slabs: [], gates: [], lifts: [], spikes: [], plates: [], buttons: [], blades: [], keys: [], rooms: [], pieces: [], floors: [] };
    let n = 0; let tip = '';
    const b = {
      r, level, hard, id: (k) => `${k}${n++}`, tip: (t) => { tip = t; },
      solid: (x, y, w, h) => L.solids.push({ x, y, w, h }),
      spot: (x, w, y) => L.floors.push({ x, y, w }), // just for drawing the top edge
      ground: (x, w, y) => { L.solids.push({ x, y: y - 26, w, h: 26 }); L.floors.push({ x, y, w }); },
      pit: (x, w, f) => { L.solids.push({ x, y: f - DEEP - 18, w, h: 18 }); L.spikes.push({ x, y: f - DEEP, w }); },
      slab: (x, y, w, who, need = null) => L.slabs.push({ x, y, w, who, need }),
      gate: (x, y, h, id) => L.gates.push({ id, x, y, w: 0.4, h, dir: 1, key: null }),
      bars: (x, f, who) => L.gates.push({ id: `key${who}`, x, y: f, w: 0.4, h: 9, dir: 1, key: who }),
      plate: (x, y, id) => L.plates.push({ id, x, y, w: 1, who: null }),
      button: (x, y) => { const id = `button${n++}`; L.buttons.push({ id, x, y }); return id; },
      key: (who, x, y) => { L.keys[who] = { who, x, y }; },
      blade: (from, to, period) => L.blades.push({ from, to, period: period * (1.05 - 0.3 * hard), phase: r.next() }),
    };

    // Which rooms, and where the two keys are. At least one key has to be fished out by somebody on the rope.
    let list = forced;
    if (!list) {
      const count = roomsFor(level); const keyed = [r.pick(HANG.slice(0, level < 2 ? 2 : 3))]; const rest = KEYED.filter((k) => k !== keyed[0] && (level > 1 || k !== 'tow')); keyed.push(r.pick(rest)); if (r.chance(0.5)) keyed.reverse();
      const pool = (level < 2 ? EASY : PLAIN).filter((k) => !keyed.includes(k)); const plain = []; while (plain.length < count - 2) plain.push(pool.splice(r.int(pool.length), 1)[0]);
      const first = r.int(2); const spots = [...Array(count).keys()]; while (spots.length > 2) spots.splice(r.int(spots.length), 1);
      list = [...Array(count).keys()].map((k) => (spots.includes(k) ? [keyed[spots.indexOf(k)], spots.indexOf(k) ? 1 - first : first] : [plain.pop(), null]));
    }
    b.solid(-4, -20, 4, 60);
    let x = 0; let f = 0;
    list.forEach(([name, who], i) => {
      if (i && r.chance(0.6)) { // a step or two, so it isn't all flat
        for (let k = 0; k < 1 + r.int(2); k++) { const up = r.chance(f > 4 ? 0.25 : f < -4 ? 0.75 : 0.5); f += (up ? 1 : -1) * r.range(0.7, 1.7); const w = r.range(1.6, 2.4); b.ground(x, w, f); x += w; }
      }
      const at = x; b.ground(x, LEAD, f); const y = f;
      const [nx, nf] = ROOMS[name](b, x + LEAD, f, who);
      L.rooms.push({ name, who, x: at, y, w: nx - at, tip }); L.pieces.push(name); x = nx; f = nf;
    });
    b.ground(x, 6, f); L.door = { x: x + 2.4, y: f, w: 2, h: 2.4 }; L.end = x + 6; b.solid(L.end, f - 20, 4, 60);
    return L;
  }
  const starts = (L, room) => { const q = L.rooms[room]; return [{ x: q.x + 0.6, y: q.y }, { x: q.x + 1.8, y: q.y }]; };

  // Where a blade is at time t, and whether it touches you (it is a little smaller than it looks)
  function bladeAt(q, t) { const k = 0.5 - 0.5 * Math.cos((t / q.period + q.phase) * 2 * Math.PI); return { x: q.from[0] + (q.to[0] - q.from[0]) * k, y: q.from[1] + (q.to[1] - q.from[1]) * k }; }
  function cut(L, p, t) {
    return L.blades.some((q) => { if (Math.abs(q.from[0] - p.x) > 8) return false; const c = bladeAt(q, t); return Math.hypot(Math.max(p.x - c.x, 0, c.x - p.x - SIZE), Math.max(p.y - c.y, 0, c.y - p.y - SIZE)) < BLADE - 0.12; });
  }

  // The rope moves you, but never into a wall. Against a cliff it bends over the edge, so then it pulls you straight up.
  function drag(L, p, dx, dy, active, q) {
    const walls = [...L.solids, ...L.gates.filter((g) => !active.has(g.id) && p.x + SIZE <= g.x + 0.01)]; const hit = (x, y, s) => x + SIZE > s.x + 0.001 && x < s.x + s.w - 0.001 && y + SIZE > s.y + 0.001 && y < s.y + s.h - 0.001;
    const cap = (v) => Math.max(-0.4, Math.min(0.4, v)); const x = p.x + cap(dx); let y = p.y + cap(dy);
    const wall = walls.find((s) => hit(x, p.y, s)); if (!wall) p.x = x;
    else if (q.ground && !q.riding && wall.y + wall.h > p.y && wall.y + wall.h < q.y + 2.2 && Math.abs(dx) > 0.001) { y = p.y + Math.min(0.4, Math.hypot(dx, dy)); dy = y - p.y; p.vy = Math.max(0, p.vy); }
    if (!walls.some((s) => hit(p.x, y, s))) p.y = y; else if (dy > 0) p.vy = Math.min(p.vy, 0);
  }

  /* One step for one box on the rope. env.partner = { x, y, ground }. input.hold = JUMP is being held.
     Whoever stands on something is a firm anchor; whoever is in the air hangs from them. Each browser only
     ever moves its own box, so a slow connection can't make the rope fight itself. */
  function step(L, p, who, input, dt, env) {
    const q = env.partner;
    if (p.dead) return p;
    const firm = q.ground && !q.riding; // someone standing on your own head can't hold you up
    let dx = p.x - q.x; let dy = p.y - q.y; const d = Math.hypot(dx, dy) || 0.001;
    p.rest = Math.max(0, (p.rest || 0) - dt);
    p.climbing = !!input.hold && !p.ground && firm && dy < -0.3 && p.vy < 3 && !p.rest;
    if (p.climbing) {
      p.len = Math.max(GRAB, Math.min(p.len ?? ROPE, d, ROPE) - CLIMB * dt);
      if (d <= GRAB + 0.15) { p.len = ROPE; p.vy = VAULT; p.rest = 0.5; p.climbing = false; } // hop up beside (or onto) your partner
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
      if (p.ground) { if (now > d && !p.on && now > (q.ground ? ROPE : ROPE + SLACK)) { p.x = x0; p.vx = 0; } } // the rope is tight: can't walk any further
      else if (!p.rest || now > ROPE) {
        const pull = firm ? now - p.len : (now - p.len) * 0.5; // both falling: share it
        drag(L, p, -(dx / now) * pull, -(dy / now) * pull, env.active, q);
      }
    }
    return p;
  }
  const newPlayer = (at) => ({ ...T.newPlayer(at), len: ROPE, rest: 0, taut: false, climbing: false });
  const touching = (p, k) => Math.hypot(p.x + SIZE / 2 - k.x, p.y + SIZE / 2 - k.y) < 0.8; // a key or a button
  const pressed = (L, p, who) => L.plates.filter((q) => T.pressing(p, who, q)).map((q) => q.id);
  // Everything that is open right now: keys taken, buttons touched, plates held
  const openSet = (keys, latched, held) => new Set([...held, ...latched, ...(keys[0] ? ['key0'] : []), ...(keys[1] ? ['key1'] : [])]);
  const atDoor = (p, L) => p.ground && T.inDoor(p, L);

  return { SIZE, VIEW_W, VIEW_H, ROPE, SLACK, BLADE, ROOMS: Object.keys(ROOMS), KEYED, PLAIN, roomsFor, build, starts, bladeAt, cut, step, newPlayer, touching, pressed, openSet, atDoor };
});
