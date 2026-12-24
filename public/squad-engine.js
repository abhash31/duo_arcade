/* Jungle Squad — random levels, enemies, bullets and bosses. Basic movement comes from tower-engine.js.
   A level runs from left to right: a bit of jungle to cross, then an arena with waves of robots, and so on, with a boss at the end.
   Everything is built from a seed, and where an enemy is depends only on when it woke up, so both players see the same.
   Units are tiles, y points up, times are seconds unless they say ms. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.SquadEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T; const VIEW_W = 14; const VIEW_H = 19;
  const LEAD = 3.2; const ARENA = 13; const FALL = 9; // flat start of a room, width of an arena, gravity of grenades
  const WARN = 500; // ms between an enemy lighting up and its shot
  const FUSE = 1.3; const BLAST = 1.15; const WAVE = 4.6; // grenade: seconds in the air, size of the bang; speed of a shock wave
  const DROP = 0.8; // seconds to drop in

  const KINDS = { // w, h = size, hp = hits it takes, v = speed, cost = how much of a wave it uses up
    grunt: { w: 0.8, h: 1, hp: 3, v: 1.6, cost: 1, shoots: 'aim' },
    hopper: { w: 0.8, h: 0.8, hp: 3, v: 2.5, cost: 1.4 },
    guard: { w: 1, h: 1.2, hp: 4, v: 1.1, cost: 2.2, shield: 5 },
    turret: { w: 0.9, h: 0.8, hp: 8, v: 0, cost: 2, shoots: 'aim' },
    drone: { w: 0.9, h: 0.6, hp: 5, v: 1, cost: 2, shoots: 'aim' },
    bomber: { w: 0.9, h: 1, hp: 7, v: 0, cost: 2.4, shoots: 'nade' },
    boss: { w: 2.8, h: 2.8, hp: 40, v: 0, cost: 0 },
  };
  const NEW = { 2: 'hopper', 3: 'guard', 4: 'turret', 5: 'drone', 6: 'bomber', 7: 'lifts' };
  const NAMES = {
    hopper: ['Hoppers', 'They jump, so time your shots'], guard: ['Coloured shields', 'Pink breaks pink, blue breaks blue'], turret: ['Turrets', 'They light up just before they shoot'],
    drone: ['Drones', 'Watch the sky'], bomber: ['Grenades', 'Get out of the red ring'], lifts: ['Moving platforms', 'Wait, then hop on'],
  };
  const known = (level) => ['grunt', ...Object.keys(NEW).filter((l) => l <= level).map((l) => NEW[l])];
  const MOVES = { burst: 1, wave: 1, fan: 2, nades: 4, call: 6 }; // what a boss can do, and from which level
  const BOSSES = ['Iron Crab', 'Scrap King', 'Tin Titan', 'Rusty Rex', 'Mega Mole', 'Captain Clank'];
  /* rate = shots per second, dmg = hits per bullet, fan = bullets at once */
  const WEAPONS = { blaster: { rate: 5, dmg: 1, fan: 1, v: 15 }, rapid: { rate: 9, dmg: 1, fan: 1, v: 17 }, spread: { rate: 4, dmg: 1, fan: 3, v: 14 }, laser: { rate: 2.6, dmg: 3, fan: 1, v: 22, through: true } };
  const RANGE = 11;

  // ---------------------------------------------------------------- The jungle between the arenas: (x, f) in, (x, f) out
  const TRAVEL = {
    pits(b, x, f) { const { r } = b; for (let k = 0; k < 2 + r.int(2); k++) { const w = r.range(2, 2.6 + 0.7 * b.hard); b.pit(x, w, f); x += w; f += r.range(-1, 0.8); const g = r.range(2.4, 3.6); b.ground(x, g, f); if (g > 3) b.perch(x + g / 2, f); x += g; } return [x, f]; },
    crates(b, x, f) { const { r } = b; const n = 2 + r.int(2); const w = n * 3.2 + 1; b.ground(x, w, f); for (let k = 0; k < n; k++) { const h = r.range(0.8, 1.5 + 0.4 * b.hard); const at = x + 1 + k * 3.2 + r.range(0, 0.8); b.solid(at, f, r.range(0.9, 1.6), h); if (k === n - 1) b.perch(at + 0.5, f + h); } return [x + w, f]; },
    ruins(b, x, f) { const { r } = b; const n = 3 + r.int(2); const gap = r.range(2.4, 2.8); const w = n * gap + 0.8; b.pit(x, w, f); let y = f; for (let k = 0; k < n; k++) { y += r.range(-0.6, 1); const s = 1.7 - 0.4 * b.hard; b.slab(x + 0.9 + k * gap, y, s); if (k === n - 1) b.perch(x + 0.9 + k * gap + s / 2, y, true); } b.ground(x + w, 2, Math.min(y, f + 1)); return [x + w + 2, Math.min(y, f + 1)]; },
    climb(b, x, f) { const { r } = b; const n = 2 + r.int(2); for (let k = 0; k < n; k++) { const w = r.range(1.8, 2.8); f += r.range(1, 1.7); b.ground(x, w, f); x += w; } b.perch(x - 0.9, f); b.ground(x, 2, f); return [x + 2, f]; },
    drop(b, x, f) { const { r } = b; const n = 2 + r.int(2); for (let k = 0; k < n; k++) { const w = r.range(2, 3.2); f -= r.range(1, 2.2); b.ground(x, w, f); if (!k) b.perch(x + w / 2, f); x += w; } return [x, f]; },
    lifts(b, x, f) { const { r } = b; const n = 2; const w = n * 3 + 0.6; b.pit(x, w, f); for (let k = 0; k < n; k++) b.lift(x + 0.8 + k * 3, f - r.range(0.6, 1), f + r.range(0.6, 1.2), 1.9); b.ground(x + w, 2.4, f); return [x + w + 2.4, f]; },
  };
  /* Arenas, all ARENA wide. They return where enemies can walk (edge: they can come running in from that side) and spots to sit on. */
  const ARENAS = {
    field(b, x, f) { const { r } = b; b.ground(x, 13, f); const a = r.range(1.2, 2.4); const c = r.range(7.6, 8.8); b.slab(x + a, f + 2, 2.8); b.slab(x + c, f + 2, 2.8); return { floors: [{ x0: x, x1: x + 13, y: f, edge: [-1, 1] }], spots: [[x + a + 1.4, f + 2], [x + c + 1.4, f + 2]] }; },
    steps(b, x, f) { b.ground(x, 13, f); b.slab(x + 1.4, f + 2, 2.6); b.slab(x + 5, f + 3.9, 3); b.slab(x + 9, f + 2, 2.6); return { floors: [{ x0: x, x1: x + 13, y: f, edge: [-1, 1] }, { x0: x + 5, x1: x + 8, y: f + 3.9 }], spots: [[x + 2.7, f + 2], [x + 10.3, f + 2]] }; },
    trench(b, x, f) { const w = b.r.range(2.2, 2.9); const a = (13 - w) / 2; b.ground(x, a, f); b.pit(x + a, w, f); b.ground(x + a + w, 13 - a - w, f); b.slab(x + 5.2, f + 2, 2.6); return { floors: [{ x0: x, x1: x + a, y: f, edge: [-1] }, { x0: x + a + w, x1: x + 13, y: f, edge: [1] }], spots: [[x + 6.5, f + 2], [x + 11.4, f]] }; },
    bunker(b, x, f) { const h = b.r.range(1.1, 1.6); b.ground(x, 13, f); b.solid(x + 6, f, 1, h); b.slab(x + 1.8, f + 2, 2.4); b.slab(x + 8.8, f + 2, 2.4); return { floors: [{ x0: x, x1: x + 6, y: f, edge: [-1] }, { x0: x + 7, x1: x + 13, y: f, edge: [1] }], spots: [[x + 6.5, f + h], [x + 10, f + 2], [x + 3, f + 2]] }; },
    hill(b, x, f) { const h = b.r.range(1.2, 1.8); const w = b.r.range(3.6, 4.8); const a = (13 - w) / 2; b.ground(x, 13, f); b.solid(x + a, f, w, h); b.slab(x + 5, f + h + 2, 3); return { floors: [{ x0: x, x1: x + a, y: f, edge: [-1] }, { x0: x + a, x1: x + a + w, y: f + h }, { x0: x + a + w, x1: x + 13, y: f, edge: [1] }], spots: [[x + 6.5, f + h + 2], [x + 11.6, f]] }; },
    towers(b, x, f) { b.ground(x, 13, f); for (const k of [1.2, 9.4]) { b.slab(x + k, f + 2, 2.4); b.slab(x + k, f + 4, 2.4); } return { floors: [{ x0: x, x1: x + 13, y: f, edge: [-1, 1] }], spots: [[x + 2.4, f + 4], [x + 10.6, f + 4], [x + 10.6, f + 2]] }; },
  };
  const roomsFor = (level) => Math.min(6, 2 + Math.floor((level + 1) / 3));

  function build(seed, level = 1, forced = {}) {
    const r = T.random(seed); const hard = T.heat(level); const know = known(level);
    const L = { seed, level, hue: r.int(12) * 30, solids: [], slabs: [], gates: [], lifts: [], spikes: [], floors: [], foes: [], rooms: [], crates: [], pieces: [] };
    L.speed = 4 + 2.6 * hard; L.period = 2.6 - 1.2 * hard; L.quick = 1 + 0.45 * hard; // bullets, seconds between shots, how fast they walk
    let perches = [];
    const b = {
      r, hard, ground: (x, w, y) => { L.solids.push({ x, y: y - 40, w, h: 40, soil: true }); L.floors.push({ x, y, w }); }, solid: (x, y, w, h) => { L.solids.push({ x, y, w, h }); },
      pit: (x, w, f) => { L.solids.push({ x, y: f - 47, w, h: 40, soil: true }); L.spikes.push({ x, y: f - 7, w }); }, slab: (x, y, w) => L.slabs.push({ x, y, w, who: null, need: null }),
      lift: (x, y0, y1, w) => L.lifts.push({ x, w, y0, y1, id: `lift${L.lifts.length}`, period: r.range(3.4, 4.6), phase: r.next() }), perch: (x, y, air) => perches.push([x, y, air]),
    };
    const add = (kind, o) => { const k = KINDS[kind]; const e = { id: L.foes.length, kind, w: k.w, h: k.h, hp: Math.round(k.hp * (1 + 0.6 * hard)), sh: k.shield ? k.shield + Math.round(2 * hard) : 0, who: null, v: k.v * L.quick, late: 0, phase: r.next(), ...o }; L.foes.push(e); return e; };
    let side = r.chance(0.5) ? 1 : -1; let colour = r.int(2);
    const place = (kind, room, wave, a, late, taken) => { // puts one enemy in an arena
      const o = { room, wave, late };
      if (kind === 'drone') { side = -side; const w = r.range(2, 4); return add(kind, { ...o, x: a.x + 6.5 + side * r.range(1, 2.2), y: a.y + r.range(5, 6.8), span: w, dir: side }); }
      if (kind === 'turret' || kind === 'bomber') { const free = a.spots.filter((s) => !taken.includes(s)); if (free.length) { const s = r.pick(free); taken.push(s); return add(kind, { ...o, x: s[0] - KINDS[kind].w / 2, y: s[1], dir: -1, drop: true }); } kind = 'grunt'; }
      side = -side; const edge = a.floors.filter((q) => q.edge && q.edge.includes(side)); const inner = a.floors.filter((q) => !q.edge); const q = inner.length && r.chance(0.25) ? inner[0] : edge[0]; const { w } = KINDS[kind];
      const e = { ...o, y: q.y, x0: q.x0 + 0.1, x1: q.x1 - w - 0.1 }; if (q.edge) { e.dir = -side; e.x = side < 0 ? q.x0 - 1.8 : q.x1 + 1; } else { e.dir = side; e.x = r.range(e.x0, e.x1); e.drop = true; }
      if (kind === 'guard') { colour = 1 - colour; e.who = colour; }
      return add(kind, e);
    };

    const n = roomsFor(level); let x = 0; let f = 0; b.solid(-6, -40, 6, 100); const lands = Object.keys(TRAVEL).filter((k) => k !== 'lifts' || know.includes('lifts')); const last = { t: null, a: null }; const used = [];
    const pick = (from) => { const free = from.filter((k) => !used.includes(k)); const k = r.pick(free.length ? free : from.filter((q) => q !== last.t && q !== last.a)); used.push(k); return k; };
    const fresh = NEW[level]; const weapons = ['spread', 'laser', 'rapid']; let gun = r.int(3);
    for (let i = 0; i <= n; i++) {
      const boss = i === n; const room = { i, x, y: f, boss, waves: 0 }; b.ground(x, LEAD, f); x += LEAD; perches = [];
      if (i || !forced.arena) { const t = forced.travel || (i === 1 && fresh === 'lifts' ? 'lifts' : pick(lands)); last.t = t; L.pieces.push(t); [x, f] = TRAVEL[t](b, x, f); }
      if (level > 1) for (const [px, py, air] of perches.slice(0, 1 + Math.round(hard))) if (r.chance(0.45 + 0.4 * hard)) { const kinds = know.filter((k) => ['turret', 'drone', 'bomber'].includes(k)); const k = !kinds.length ? (air ? null : 'grunt') : r.pick(kinds); if (k === 'drone') add(k, { room: i, wave: -1, x: px, y: py + 3.6, span: 1.6, dir: 1 }); else if (k) add(k, { room: i, wave: -1, x: px - 0.45, y: py, dir: -1, x0: px - 0.45, x1: px + 0.1 }); }
      b.ground(x, 2.4, f); x += 2.4; room.ax = x; room.ay = f;
      if (!boss) {
        const name = forced.arena || pick(Object.keys(ARENAS)); last.a = name; L.pieces.push(name); room.name = name; const a = { x, y: f, ...ARENAS[name](b, x, f) };
        room.waves = Math.min(3, 1 + (level > 1 || i ? 1 : 0) + (hard > 0.45 && r.chance(0.6) ? 1 : 0));
        for (let w = 0; w < room.waves; w++) {
          let left = 2.9 + 5.4 * hard + 0.5 * w + 0.25 * i; let late = 0; const taken = []; let first = i === 0 && w === 0 && KINDS[fresh] ? fresh : null; let count = 0;
          while (left > 0.4 && count < 8) { const can = know.filter((k) => KINDS[k] && KINDS[k].cost <= left + 0.7); const k = first || r.pick(can.length ? can : ['grunt']); first = null; left -= KINDS[k].cost; place(k, i, w, a, late, taken); late += r.range(0.4, 0.9); count++; if (fresh === 'guard' && k === 'guard' && count === 1) { place('guard', i, w, a, late, taken); left -= 2; } }
        }
        if (i % 2 === 0 || r.chance(0.35)) { gun = (gun + 1 + r.int(2)) % 3; L.crates.push({ x: x + 0.4, y: f + 1.9, gives: weapons[gun], room: i }); } else L.crates.push({ x: x + 0.4, y: f + 1.9, gives: 'medkit', room: i });
      } else {
        b.ground(x, ARENA, f); b.slab(x + 0.9, f + 2, 2.7); b.slab(x + 4.7, f + 4, 3.6); b.slab(x + 9.4, f + 2, 2.7); room.waves = 1; room.name = 'boss';
        const can = Object.keys(MOVES).filter((k) => MOVES[k] <= level); const moves = level === 1 ? can : ['burst', 'wave', 'fan', 'nades', 'call'].filter((k) => can.includes(k)); while (moves.length > 4) moves.splice(r.int(moves.length), 1); if (MOVES[fresh]) moves.push(fresh);
        add('boss', { room: i, wave: 0, x: x + 5.1, y: f, dir: -1, drop: true, hp: Math.round(70 + 110 * hard), sway: r.range(1, 1.9), pace: r.range(0.35, 0.5) + 0.25 * hard, moves, name: r.pick(BOSSES), every: 2.7 - 1.2 * hard });
      }
      x += ARENA; L.gates.push({ id: `g${i}`, x: x - 0.1, y: f, w: 0.4, h: 12, dir: 1 }); L.rooms.push(room);
    }
    b.ground(x, 8, f); b.solid(x + 1, f - 40, 6, 100); L.end = x + 1;
    return L;
  }
  const starts = (L, room) => { const q = L.rooms[room]; return [{ x: q.x + 1.7, y: q.y }, { x: q.x + 0.6, y: q.y }]; };
  const inArena = (L, i, x) => x > L.rooms[i].ax - 0.6;

  // ---------------------------------------------------------------- Enemies. t = seconds since this one woke up
  function foeAt(e, t) {
    if (t < 0) return null;
    const high = e.drop ? 9 * Math.max(0, 1 - t / DROP) ** 2 : 0; const late = e.drop ? Math.max(0, t - DROP) : t; const ready = t > (e.drop ? DROP : 0.3);
    if (e.kind === 'boss') return { x: e.x + e.sway * Math.sin(late * e.pace), y: e.y + high, dir: 0, ready };
    if (e.kind === 'drone') { const a = late * 0.9 * e.v; return { x: e.x + e.span * Math.sin(a + e.phase * 6), y: e.y + 0.5 * Math.sin(a * 2.3) + 9 * Math.max(0, 1 - t / 1.2) ** 2, dir: Math.cos(a + e.phase * 6) > 0 ? 1 : -1, ready: t > 1 }; }
    if (!e.v) return { x: e.x, y: e.y + high, dir: e.dir, ready };
    const span = e.x1 - e.x0; let d = late * e.v; let { x, dir } = e; const leg = dir > 0 ? e.x1 - x : x - e.x0; // first to the far end, then up and down
    if (d < leg) x += dir * d; else { d = (d - leg) % (2 * span); if (d < span) { x = dir > 0 ? e.x1 - d : e.x0 + d; dir = -dir; } else x = dir > 0 ? e.x0 + d - span : e.x1 - (d - span); }
    const hop = e.kind === 'hopper' ? 1.7 * Math.abs(Math.sin(late * 2.6 + e.phase * 3)) : 0;
    return { x, y: e.y + high + hop, dir, ready };
  }
  const touches = (p, q, e, m = 0.12) => T.overlap(p.x + m, p.x + SIZE - m, q.x, q.x + e.w) && T.overlap(p.y + m / 2, p.y + SIZE - m, q.y, q.y + e.h);

  /* ---------------------------------------------------------------- Shots. at = ms on the level clock when it leaves.
     k: 'b' = bullet, 'n' = grenade (tx, ty = where it lands), 'w' = shock wave along the ground */
  const inSolid = (L, x, y) => L.solids.some((s) => x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h);
  const life = new WeakMap();
  function lasts(L, q) { // how long a shot flies, in seconds
    if (q.k === 'n') return FUSE + 0.25;
    if (q.k === 'w') return Math.abs((q.end - q.x) / q.vx);
    if (life.has(q)) return life.get(q);
    let t = 0; while (t < 3.6 && !inSolid(L, q.x + q.vx * t, q.y + q.vy * t)) t += 0.03;
    life.set(q, t); return t;
  }
  function shotAt(q, t) { return q.k === 'n' ? { x: q.x + q.vx * Math.min(t, FUSE), y: t >= FUSE ? q.ty : q.y + q.vy * t - (FALL / 2) * t * t, bang: t >= FUSE } : { x: q.x + q.vx * t, y: q.y + (q.vy || 0) * t }; }
  function shotHits(L, q, t, p) { // does it hurt a box at p right now?
    if (t < 0 || t > lasts(L, q)) return false;
    const s = shotAt(q, t); const dx = Math.max(p.x + 0.1 - s.x, 0, s.x - p.x - SIZE + 0.1); const dy = Math.max(p.y + 0.06 - s.y, 0, s.y - p.y - SIZE + 0.1);
    if (q.k === 'n') return s.bang && Math.hypot(dx, dy) < BLAST - 0.15;
    if (q.k === 'w') return dx < 0.22 && p.y < q.y + 0.5 && p.y > q.y - 1;
    return Math.hypot(dx, dy) < 0.13;
  }
  const lob = (x, y, tx, ty) => ({ k: 'n', x, y, tx, ty, vx: (tx - x) / FUSE, vy: (ty - y) / FUSE + (FALL / 2) * FUSE });
  function aimed(x, y, p, speed, spread = 0) { const a = Math.atan2(p.y + 0.4 - y, p.x + 0.4 - x) + spread; return { k: 'b', x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed }; }

  // ---------------------------------------------------------------- Your own gun
  const muzzle = (p, face) => ({ x: p.x + SIZE / 2 + face * 0.55, y: p.y + 0.42 });
  /* Aims by itself at the nearest enemy on the side you're facing. list = [{ e, q, sh }]; face -1 or 1. Prefers the ones you can hurt. */
  function aim(L, p, who, face, list) {
    const m = muzzle(p, face); let best = null; let least = Infinity;
    for (const { e, q, sh, turned } of list) {
      if (!q) continue; const x = q.x + e.w / 2; const y = q.y + e.h * 0.55; const dx = x - m.x; const dy = y - m.y; const d = Math.hypot(dx, dy);
      if (dx * face < -0.6 || d > RANGE - 0.5 || Math.abs(dy) > Math.abs(dx) * 2.2 + 1.6) continue;
      let score = d; if (sh > 0 && e.who !== who) score += 9; if (e.kind === 'boss') score += Math.sign(m.x - x) === turned ? 9 : 1;
      if (score < least) { least = score; best = Math.atan2(dy, dx); }
    }
    return best === null ? (face > 0 ? 0 : Math.PI) : best;
  }
  function fire(weapon, p, face, angle) { const w = WEAPONS[weapon]; const m = muzzle(p, face); return Array.from({ length: w.fan }, (_, i) => { const a = angle + (i - (w.fan - 1) / 2) * 0.2; return { x: m.x, y: m.y, from: p.x + SIZE / 2, vx: Math.cos(a) * w.v, vy: Math.sin(a) * w.v, far: RANGE, weapon, dmg: w.dmg, hit: [] }; }); }
  /* Moves one bullet and says what it hit: a list of { id, dmg } (dmg 0 = bounced off). A finished bullet gets far <= 0. */
  function fly(L, s, who, list, dt) {
    const out = []; const steps = Math.max(1, Math.ceil((Math.hypot(s.vx, s.vy) * dt) / 0.25)); const h = dt / steps;
    for (let i = 0; i < steps && s.far > 0; i++) {
      s.x += s.vx * h; s.y += s.vy * h; s.far -= Math.hypot(s.vx, s.vy) * h; if (inSolid(L, s.x, s.y)) { s.far = 0; break; }
      for (const { e, q, sh, turned } of list) {
        if (!q || s.hit.includes(e.id) || s.x < q.x - 0.12 || s.x > q.x + e.w + 0.12 || s.y < q.y - 0.12 || s.y > q.y + e.h + 0.12) continue;
        s.hit.push(e.id); const blocked = (sh > 0 && e.who !== who) || (e.kind === 'boss' && Math.sign(s.from - q.x - e.w / 2) === turned);
        out.push({ id: e.id, dmg: blocked ? 0 : s.dmg, x: s.x, y: s.y }); if (blocked || !WEAPONS[s.weapon].through) { s.far = 0; break; }
      }
    }
    return out;
  }

  return { SIZE, VIEW_W, VIEW_H, ARENA, WARN, FUSE, BLAST, WAVE, RANGE, KINDS, NEW, NAMES, MOVES, WEAPONS, TRAVEL: Object.keys(TRAVEL), ARENAS: Object.keys(ARENAS), known, roomsFor, build, starts, inArena, foeAt, touches, lasts, shotAt, shotHits, lob, aimed, aim, fire, fly, inSolid, newPlayer: T.newPlayer, step: T.step, glide: T.glide };
});
