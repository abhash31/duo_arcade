/* Rooftop Run — random chase levels, their obstacles and the police. Basic movement comes from tower-engine.js.
   A level runs from left to right over the roofs: a chain of rooms and a getaway van at the end. It is built from a seed, so
   both players get the same level. Units are tiles, y points up. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.ChaseEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T; const VIEW_W = 14; const VIEW_H = 19;
  const LEAD = 2.6; // flat roof at the start of every room; also the checkpoint
  const STALL = 5; // seconds the police need to get past a barricade
  const BARREL = 0.42; const BEAM = 0.8; const COVER = 0.5; const TUMBLE = 0.55; // radius, half width, half width, seconds
  const RUN = 4.4; // tiles per second that a room's time is based on

  /* Every room starts with both boxes on flat ground at (x, f) and returns where the next one starts. `at` keeps the spots
     that matter, for the drawing and the tests. More time for rooms that take teamwork: see EXTRA. */
  const ROOMS = {
    // Plain parkour: crates to vault and gaps between the roofs.
    run(b, x, f) {
      const { r } = b; let after = 'ground';
      for (let k = 0; k < 3 + (b.hard > 0.5 ? 1 : 0); k++) {
        if (after === 'ground' && r.chance(0.55)) { const w = r.range(2.2, 2.8 + 0.7 * b.hard); b.pit(x, w, f); x += w; f += r.range(-1, 0.7); b.ground(x, 2.6, f); x += 2.6; after = 'pit'; } else { const w = r.range(3, 3.8); b.ground(x, w, f); b.crate(x + 1, f, r.range(0.7, 0.9), r.range(0.8, 1.3 + 0.6 * b.hard)); x += w; after = 'ground'; }
      }
      b.tip('Run! Jump the gaps and vault over the crates.');
      return [x, f];
    },
    // Three high: boost your partner, then they kick the ladder down.
    wall(b, x, f) {
      const { r } = b; b.ground(x, 2, f); x += 2; const id = b.id('ladder'); b.slab(x - 1.6, f + 1.5, 1.5, null, id); const w = r.range(3.4, 4.4);
      b.ground(x, w, f + 3); b.button(x + r.range(1.2, 1.8), f + 3, id); b.at = { wall: x };
      b.tip('Too high for one! Jump from your partner’s head, then hit the red switch to drop the ladder.');
      return [x + w, f + 3];
    },
    // A steel door that only opens while somebody stands on a plate. Later on there are two in a row.
    gate(b, x, f) {
      const two = b.hard > 0.3 && b.r.chance(0.4 + 0.5 * b.hard); const a = b.id('door'); const c = b.id('door'); const w = two ? 11 : 7; b.ground(x, w, f);
      b.plate(x + 0.4, f, a); b.gate(x + 2.8, f, 9, a); b.plate(x + 4.2, f, a); b.at = { plates: [x + 0.5, x + 4.3], doors: [x + 2.8] };
      if (two) { b.plate(x + 4.2, f, c); b.gate(x + 6.6, f, 9, c); b.plate(x + 8, f, c); b.at.plates.push(x + 8.1); b.at.doors.push(x + 6.6); }
      b.tip('Stand on the plate to hold the door for your partner. Then they hold it for you.');
      return [x + w, f];
    },
    // A bridge between two roofs that is only there while somebody stands on a plate.
    bridge(b, x, f) {
      const { r } = b; b.ground(x, 1.4, f); const id = b.id('bridge'); const w = r.range(5.8, 6.4 + b.hard); b.plate(x + 0.1, f, id); x += 1.4; b.pit(x, w, f); b.slab(x, f, w, null, id);
      b.ground(x + w, 2.6, f); b.plate(x + w + 0.4, f, id); b.at = { plates: [x - 1.2, x + w + 0.5], doors: [x + w - 0.6] };
      b.tip('The bridge is only there while somebody stands on a plate. Don’t step off too early!');
      return [x + w + 2.6, f];
    },
    // Neon signs over an alley. Pink ones hold pink, blue ones hold blue.
    signs(b, x, f) {
      const { r } = b; const n = 2 + (b.hard > 0.3 ? 1 : 0); const gap = r.range(2.5, 2.8) + 0.25 * b.hard; const sw = 1.3 - 0.3 * b.hard; const w = n * gap + 2.1; b.ground(x, 0.4, f); x += 0.4; b.pit(x, w, f); const up = r.int(2);
      for (let k = 0; k < n; k++) for (const who of [0, 1]) b.slab(x + 1.5 + k * gap + (who === up ? 0.3 : -0.3), f + (who === up ? 1.1 : -0.3) + r.range(-0.2, 0.3), sw, who);
      b.ground(x + w, 1.6, f); b.tip('Pink signs hold pink, blue signs hold blue.');
      return [x + w + 1.6, f];
    },
    // Barrels rolling towards you.
    barrels(b, x, f) {
      const { r } = b; const w = 11; b.ground(x, w + 1.4, f); b.barrel({ x0: x, x1: x + w, y: f, speed: 2.8 + 1.4 * b.hard, period: r.range(2.2, 2.6) - 0.7 * b.hard, phase: r.next() });
      b.tip('Barrels! Jump over them, or they knock you back.');
      return [x + w + 1.4, f];
    },
    // An awning throws you up onto the next roof.
    awning(b, x, f) {
      const { r } = b; const n = b.hard > 0.6 ? 2 : 1; const at = [];
      for (let k = 0; k < n; k++) { const up = r.range(3.4, 4.2); const w = r.range(3.6, 4.4); b.ground(x, w, f); const pad = x + w - r.range(1.9, 2.3); b.spring(pad, f, up + 1); x += w; f += up; at.push({ pad, wall: x, top: f }); }
      b.at = at;
      b.ground(x, 2.4, f); b.tip('Bounce up on the awning and steer onto the roof.');
      return [x + 2.4, f];
    },
    // A helicopter searchlight, with water tanks to hide under.
    light(b, x, f) {
      const { r } = b; b.ground(x, 9.4, f); b.light({ x0: x + 0.4, x1: x + 8.6, y: f, covers: [x + 2.4, x + 4.6, x + 6.8], speed: 1.9 + 1.2 * b.hard, phase: r.next() });
      b.tip('A helicopter! Hide under the water tanks. If the light finds you, the police speed up.');
      return [x + 9.4, f];
    },
    // One over, one under: whoever stands on a plate lets the other one through.
    split(b, x, f) {
      const { r } = b; b.ground(x, 11.4, f); x += 2; const len = 7.4; b.solid(x, f + 2, len, 1); b.slab(x - 2, f + 3, 2, null); /* a ledge to jump up through */ const up = f + 3; const p = [b.id('split'), b.id('split'), b.id('split')]; const s = r.range(-0.1, 0.3);
      b.plate(x + 1 + s, up, p[0]); b.gate(x + 2.5 + s, f, 2, p[0]); b.plate(x + 3.6 + s, f, p[1]); b.gate(x + 3.3 + s, up, 9, p[1]); b.plate(x + 5 + s, up, p[2]); b.gate(x + 5.4 + s, f, 2, p[2]);
      b.at = { wall: x, plates: [x + 1.1 + s, x + 3.7 + s, x + 5.1 + s], doors: [x + 2.5 + s, x + 3.3 + s, x + 5.4 + s], out: x + len };
      b.tip('Split up! One goes over the top, one goes underneath. Open the bars for each other.');
      return [x + 9.4, f];
    },
    // Old planks that give way.
    planks(b, x, f) {
      const { r } = b; const n = 3 + (b.hard > 0.7 ? 1 : 0); const gap = r.range(1.9, 2.1) + 0.2 * b.hard; const w = n * gap + 0.9; b.ground(x, 0.4, f); x += 0.4; b.pit(x, w, f);
      for (let k = 0; k < n; k++) b.plank(x + 0.9 + k * gap, f + r.range(-0.3, 0.5), 1.3 - 0.2 * b.hard);
      b.ground(x + w, 1.6, f); b.tip('Rotten planks! They break soon after you land on them. Keep moving.');
      return [x + w + 1.6, f];
    },
    // A factory roof with conveyor belts that run the wrong way.
    belts(b, x, f) {
      const { r } = b; const w = 8.4; b.ground(x, w, f); b.belt(x + 0.3, f, w - 1); for (const k of [2.2, 5.2]) b.crate(x + k + r.range(-0.3, 0.3), f, 0.8, r.range(0.8, 1.2 + 0.5 * b.hard));
      b.tip('This belt runs back towards the police. Keep running!');
      return [x + w, f];
    },
    // Not needed to get on, but worth it: a lever that drops a barricade in front of the police.
    lever(b, x, f) {
      const { r } = b; b.ground(x, 7, f); const s = x + r.range(1.4, 2.2); b.slab(s, f + 3, 1.9, null); b.button(s + 0.55, f + 3, b.id('drop'), true); b.crate(x + 5, f, 0.8, r.range(0.8, 1.4)); b.at = { shelf: s };
      b.tip(`Optional: boost your partner up to the yellow lever. A barricade drops and holds the police up for ${STALL} seconds!`);
      return [x + 7, f];
    },
  };
  const TEAM = ['wall', 'gate', 'bridge', 'split']; // nobody gets through these alone
  // What a room takes on top of just running through it, in seconds, for two people who have to look, talk and wait
  const EXTRA = { run: 1.5, wall: 6, gate: 5, bridge: 5.5, signs: 2.5, barrels: 2.5, awning: 2, light: 4, split: 9, planks: 2, belts: 4, lever: 1.5 };
  // A new obstacle on nearly every level
  const NEW = [['run', 'wall', 'gate', 'lever', 'signs'], ['bridge', 'planks'], ['barrels'], ['awning'], ['light'], ['split'], ['belts']];
  const NAMES = { bridge: 'bridges', signs: 'neon signs', barrels: 'barrels', awning: 'awnings', light: 'the helicopter', split: 'over and under', planks: 'rotten planks', belts: 'conveyor belts' };
  const known = (level) => NEW.slice(0, level).flat();
  const newest = (level) => (level > 1 && NEW[level - 1] ? NEW[level - 1][0] : null);
  const roomsFor = (level) => Math.min(10, 4 + Math.floor(level / 3));

  function build(seed, level = 1, forced = null) {
    const r = T.random(seed); const hard = T.heat(level);
    const L = { seed, level, hue: r.int(12) * 30, hold: 0.75 - 0.2 * hard, solids: [], slabs: [], gates: [], lifts: [], spikes: [], springs: [], winds: [], belts: [], plates: [], buttons: [], crates: [], weak: [], barrels: [], lights: [], rooms: [], pieces: [], floors: [] };
    // The police: how much longer than a decent pair they take, how far behind they start, and how far you can ever shake them off (seconds)
    L.slack = 1.8 - 0.65 * hard; L.grace = 4 - 1.2 * hard; L.lead = 9 - 3.5 * hard; L.alarm = 1.5 + hard;
    let n = 0; let tip = '';
    const b = {
      r, level, hard, at: null, id: (k) => `${k}${n++}`, tip: (t) => { tip = t; },
      solid: (x, y, w, h) => L.solids.push({ x, y, w, h }),
      ground: (x, w, y) => { L.solids.push({ x, y: y - 40, w, h: 40, roof: true }); L.floors.push({ x, y, w }); },
      crate: (x, y, w, h) => { L.solids.push({ x, y, w, h, crate: true }); },
      pit: (x, w, f) => { L.solids.push({ x, y: f - 47, w, h: 40, street: true }); L.spikes.push({ x, y: f - 7, w }); },
      slab: (x, y, w, who, need = null) => L.slabs.push({ x, y, w, who, need }),
      plank: (x, y, w) => { const need = `weak${n++}`; L.weak.push(need); L.slabs.push({ x, y, w, who: null, need, weak: true }); },
      gate: (x, y, h, id) => L.gates.push({ id, x, y, w: 0.4, h, dir: 1 }),
      plate: (x, y, id) => L.plates.push({ id, x, y, w: 1, who: null }),
      button: (x, y, id, drop = false) => L.buttons.push({ id, x, y, w: 0.8, drop }),
      spring: (x, y, up) => L.springs.push({ x, y, w: 0.9, power: T.bounce(up) }),
      belt: (x, y, w) => L.belts.push({ x, y, w, dir: -1 }),
      barrel: (q) => L.barrels.push(q), light: (q) => L.lights.push(q),
    };

    // Which rooms: never the same twice in a row, about half of them take two, and what is new on this level is always there
    let list = forced;
    if (!list) {
      const pool = known(level); const solo = pool.filter((k) => !TEAM.includes(k) && k !== 'lever'); const team = pool.filter((k) => TEAM.includes(k)); const count = roomsFor(level); list = [];
      const must = newest(level); const pick = (from) => { const free = from.filter((k) => !list.slice(-2).includes(k)); return r.pick(free.length ? free : from.filter((k) => k !== list[list.length - 1])); };
      let turn = r.int(2); while (list.length < count) list.push(pick(turn++ % 2 && solo.some((k) => k !== list[list.length - 1]) ? solo : team));
      if (must && !list.includes(must)) { const spots = [...list.keys()].filter((i) => TEAM.includes(list[i]) === TEAM.includes(must)); list[r.pick(spots)] = must; }
      list.splice(1 + r.int(list.length - 1), 0, 'lever'); if (level > 7) list.splice(1 + r.int(list.length - 1), 0, 'run');
    }
    b.solid(-6, -40, 6, 100);
    let x = 0; let f = 0;
    list.forEach((name, i) => {
      if (i) { // the next roof is a bit higher or lower
        if (f > 6 && r.chance(0.7)) { f -= r.range(2, 3.4); } else f += r.range(-1.6, 1.6);
        const w = r.range(1.4, 2.2); b.ground(x, w, f); x += w;
      }
      const at = x; b.ground(x, LEAD, f); const y = f; b.at = null;
      const [nx, nf] = ROOMS[name](b, x + LEAD, f);
      L.rooms.push({ name, x: at, y, tip, at: b.at, par: (nx - at) / RUN + EXTRA[name], drop: name === 'lever' ? L.buttons[L.buttons.length - 1].id : null }); L.pieces.push(name); x = nx; f = nf;
    });
    b.ground(x, 9, f); L.van = { x: x + 3.6, y: f, w: 3.4 }; L.end = x + 9; b.solid(L.end, f - 40, 6, 100);
    L.last = x; // where the final sprint to the van begins
    L.rooms.forEach((q, i) => { q.to = i + 1 < L.rooms.length ? L.rooms[i + 1].x : L.last; q.secs = q.par * L.slack; });
    return L;
  }
  const starts = (L, room) => { const q = L.rooms[room]; return [{ x: q.x + 1.6, y: q.y }, { x: q.x + 0.6, y: q.y }]; };

  // ---------------------------------------------------------------- The police
  /* Chase time 0 is when the police reach the first room. They take a fixed time for every room, and STALL more where a
     barricade was dropped, so both screens always agree on where they are. */
  function frontAt(L, tau, latched = []) {
    if (tau < 0) return L.rooms[0].x + tau * 3;
    let t = tau;
    for (const q of L.rooms) {
      if (q.drop && latched.includes(q.drop)) { if (t < STALL) return q.x; t -= STALL; }
      if (t < q.secs) return q.x + (q.to - q.x) * (t / q.secs);
      t -= q.secs;
    }
    return L.last + t * 1.6;
  }
  function timeAt(L, room, latched = []) { // when they get to this room
    let t = 0; for (let i = 0; i < room; i++) { const q = L.rooms[i]; t += q.secs + (q.drop && latched.includes(q.drop) ? STALL : 0); }
    return t;
  }
  const caught = (p, front) => p.x + SIZE / 2 < front;
  // The height of the roof at x, for drawing the police running over it
  function roofAt(L, x) {
    let y = null; for (const q of L.floors) if (x >= q.x - 0.01 && x <= q.x + q.w + 0.01) y = Math.max(y ?? -Infinity, q.y);
    if (y !== null) { for (const c of L.solids) if (c.crate && x > c.x - 0.7 && x < c.x + c.w + 0.7) y = Math.max(y, c.y + c.h * Math.min(1, (0.7 + c.w / 2 - Math.abs(x - c.x - c.w / 2)) / 0.5)); return y; }
    let a = null; let c = null; for (const q of L.floors) { if (q.x + q.w <= x && (!a || q.x + q.w > a.x + a.w)) a = q; if (q.x >= x && (!c || q.x < c.x)) c = q; }
    if (!a || !c) return (a || c || { y: 0 }).y;
    const k = (x - a.x - a.w) / (c.x - a.x - a.w); return a.y + (c.y - a.y) * k + Math.sin(k * Math.PI) * 1.2;
  }

  // ---------------------------------------------------------------- Moving things (t = seconds on the shared level clock)
  function barrelsAt(q, t) {
    const out = []; const span = q.x1 - q.x0; const first = ((t / q.period + q.phase) % 1 + 1) % 1 * q.period;
    for (let d = first * q.speed; d < span; d += q.period * q.speed) out.push(q.x1 - d);
    return out;
  }
  function sweep(q, t) { const span = q.x1 - q.x0; const d = (((t * q.speed + q.phase * 2 * span) % (2 * span)) + 2 * span) % (2 * span); return d < span ? q.x0 + d : q.x1 - (d - span); }
  const bumped = (L, p, t) => L.barrels.some((q) => p.x > q.x0 - 2 && p.x < q.x1 + 1 && p.y < q.y + 2 * BARREL && barrelsAt(q, t).some((x) => Math.hypot(Math.max(p.x - x, 0, x - p.x - SIZE), Math.max(p.y - q.y - BARREL, 0, q.y + BARREL - p.y - SIZE)) < BARREL - 0.08));
  const spotted = (L, p, t) => L.lights.some((q) => { const m = p.x + SIZE / 2; return m > q.x0 && m < q.x1 && Math.abs(m - sweep(q, t)) < BEAM && !q.covers.some((c) => Math.abs(m - c) < COVER); });

  // Rotten planks: they hold for a moment after somebody lands, then grow back. state = { id: seconds since }
  function crumble(L, state, boxes, dt) {
    const on = [];
    for (const id of L.weak) { if (state[id] !== undefined) { state[id] += dt; if (state[id] > 2) delete state[id]; } if (!(state[id] > L.hold)) on.push(id); }
    for (const s of L.slabs) if (s.weak && state[s.need] === undefined && boxes.some((p) => p.ground && Math.abs(p.y - s.y) < 0.03 && T.overlap(p.x, p.x + SIZE, s.x, s.x + s.w))) state[s.need] = 0;
    return on;
  }

  const newPlayer = (at) => ({ ...T.newPlayer(at), stun: 0, safe: 0 });
  // One step for one box. env.time = the level clock. Sets p.hit for the tick in which a barrel knocks you over.
  function step(L, p, who, input, dt, env) {
    if (p.dead) return p;
    p.stun = Math.max(0, p.stun - dt); p.safe = Math.max(0, p.safe - dt); p.hit = false;
    T.step(L, p, who, p.stun ? { dir: p.stun > TUMBLE - 0.3 ? -0.7 : 0, jump: false } : input, dt, env);
    if (!p.safe && !p.dead && bumped(L, p, env.time)) { p.stun = TUMBLE; p.safe = 1.1; p.vy = 6; p.vx = -4; p.ground = false; p.on = null; p.buffer = 0; p.hit = true; }
    return p;
  }
  const pressed = (L, p, who) => L.plates.filter((q) => T.pressing(p, who, q)).map((q) => q.id);
  // Ladder switches also work when you fly over them: jumping past one would leave your partner behind.
  const touching = (p, q) => T.overlap(p.x, p.x + SIZE, q.x, q.x + q.w) && p.y > q.y - 0.4 && p.y < q.y + (q.drop ? 0.4 : 4);
  const inVan = (p, L) => p.ground && p.x > L.van.x && p.x + SIZE < L.van.x + L.van.w + 0.6;

  return {
    SIZE, VIEW_W, VIEW_H, STALL, BARREL, BEAM, LEAD, ROOMS: Object.keys(ROOMS), TEAM, NAMES, known, newest, roomsFor, build, starts, frontAt, timeAt, caught, roofAt,
    barrelsAt, sweep, bumped, spotted, crumble, newPlayer, step, pressed, touching, inVan,
  };
});
