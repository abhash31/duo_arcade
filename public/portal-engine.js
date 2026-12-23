/* Portal Pals — random rooms, portals and aiming. Movement comes from tower-engine.js.
   Pink makes one end of the portal, blue makes the other. Portals only stick to white panels. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'), { PORTAL_SEEDS: require('./portal-seeds.js') });
  else root.PortalEngine = factory(root.TowerEngine, root);
})(typeof self !== 'undefined' ? self : this, (T, root0) => {
  const { SIZE, W, H } = T;
  const PANEL = 1.7; // length of a white panel
  const FAST = 22; // top falling speed: a long fall is worth something here
  const POP = 9; // slowest speed out of a floor portal, so you always clear the edge
  const SPEED = 5.2;

  /* Every room is drawn with the way in on the left, then maybe mirrored. T = top of a ledge, C = height of the ceiling. */
  const near = (b, r, x = 4) => (r.chance(0.5) ? b.panel(x, 1, 'up') : b.panel(1, 1.85, 'right')); // a panel by the start
  const ROOMS = {
    glass: { // a glass wall: see through it, shoot through it, but only a portal gets you past
      tip: 'Portals fly through glass. Make one on each side, then walk in.',
      make(b, r) {
        const C = 7 + r.int(4); b.ceiling(C); b.start(2, 3); near(b, r, 5);
        b.glass(6.6 + r.next(), 1, 0.4, C - 1); b.door(11, 1);
        const k = r.int(3); if (k === 0) b.panel(13, 1.85, 'left'); else if (k === 1) b.panel(9.6, 1, 'up'); else b.panel(9.6, C, 'down');
      },
    },
    ledge: { // too high to jump
      tip: 'Too high to jump. One portal down here, one up there.',
      make(b, r) {
        const t = 4.6 + r.int(4); const C = t + 5; b.ceiling(C); b.start(2, 3); near(b, r);
        b.solid(7.4, 1, 5.6, t - 1); b.panel(8.9, C, 'down'); b.door(11, t);
      },
    },
    gate: { // one of you has to hold the gate from up there
      tip: 'Someone has to hold a plate to keep the gate open. Then swap over.',
      make(b, r) {
        const t = 4.6 + r.int(3); const C = t + 4.5; b.ceiling(C); b.start(4.6, 5.6); b.panel(7.4, 1, 'up');
        b.solid(1, t - 0.8, 3, 0.8); b.panel(3, C, 'down'); b.plate(1.3, t, 'a');
        b.gate(9, 1, 0.4, C - 1, 'a'); b.plate(9.9, 1, 'a'); b.door(11, 1);
      },
    },
    apart: { // you start in separate glass boxes
      tip: 'You’re each stuck in a glass box. Whoever gets out first can help the other.',
      make(b, r) {
        const t = 5 + r.int(3); const C = t + 5; b.ceiling(C); b.start(2, 11.2); b.panel(4, 1, 'up'); b.panel(9.6, 1, 'up');
        const g = 6.4 + r.next() * 0.8; b.glass(g, 1, 0.4, t - 1.4); b.glass(1, t - 0.4, 12, 0.4);
        b.panel(5.5 + r.int(4), C, 'down'); b.door(r.chance(0.5) ? 1 : 11, t);
      },
    },
    fling: { // fall into the floor, fly out of the wall
      tip: 'Speed stays with you! Fall into a floor portal from high up and you shoot out of the wall.',
      make(b, r) {
        const top = r.chance(0.5) ? 5 : 7; const y = top + 2 + r.next(); b.ceiling(y + 3); b.start(4, 4.4);
        for (let h = 3; h <= top; h += 2) b.slab(1, h, 1.2);
        b.panel(3.2, 1, 'up'); b.panel(1, y, 'right');
        const w = 5.4 + r.next() * 0.6; b.spikes(5.2, 1, w); b.solid(5.2 + w, 1, 7.8 - w, 0.6 + r.int(2)); b.door(11.2, b.top);
      },
    },
    launch: { // fall into one floor, shoot up out of another
      tip: 'Jump down from high up into the portal. The deeper you fall, the higher you shoot out.',
      make(b, r) {
        const big = r.chance(0.5); const top = big ? 7 : 5; const t = big ? 5 + r.int(2) : 4.4; b.ceiling(top + 5); b.start(4.6, 5);
        for (let h = 3; h <= top; h += 2) b.slab(1, h, 1.2);
        b.panel(3.2, 1, 'up'); b.glass(6, 1, 0.4, top + 4); b.panel(7.6, 1, 'up'); b.solid(9.2, 1, 3.8, t - 1); b.door(11, t);
      },
    },
    climb: { // two ledges, one above the other
      tip: 'Two steps up. Get both of you onto the first ledge before you move the portals again.',
      make(b, r) {
        const t = 4.6 + r.next(); const t2 = 9.4 + r.next(); b.ceiling(15); b.start(2, 3); near(b, r);
        b.solid(8.2, 1, 4.8, t - 1); b.panel(10, 15, 'down'); b.panel(13, t + 0.85, 'left');
        b.solid(1, t2 - 0.8, 4, 0.8); b.panel(3.6, 15, 'down'); b.door(1, t2);
      },
    },
  };
  ROOMS.bounce = { // the only panel on your side is up on a ledge
    tip: 'Use the bounce pad to get up to the white panel. Steer while you fly!',
    make(b, r) {
      const C = 9 + r.int(3); const t = 4.4 + r.next() * 0.4; b.ceiling(C); b.start(2, 5.2); b.slab(1, t, 2); b.panel(1, t + 0.85, 'right'); b.spring(3.6, 1, t + 0.3);
      b.glass(6.6 + r.next() * 0.6, 1, 0.4, C - 1); b.door(11, 1); if (r.chance(0.5)) b.panel(13, 1.85, 'left'); else b.panel(9.6, 1, 'up');
    },
  };
  ROOMS.updraft = { // an air jet behind the glass
    tip: 'Get past the glass, then let the air jet carry you up to the door.',
    make(b, r) {
      const t = 5.5 + r.int(5); const C = t + 5; b.ceiling(C); b.start(2, 3); near(b, r); b.glass(6, 1, 0.4, C - 1); b.panel(7.5, 1, 'up');
      b.wind(8.6, 1, 1.6, t - 0.2); b.solid(10.4, 1, 2.6, t - 1); b.door(11, t);
    },
  };
  const EASY = ['glass', 'ledge', 'apart', 'bounce', 'updraft']; const ALL = Object.keys(ROOMS);

  /* Wild rooms: ledges, glass, spikes and panels thrown together at random. Most of those can't be finished, so only seeds
     that the solver has approved are ever played (public/portal-seeds.js, made by: node test/portal-solver.js wild). */
  ROOMS.wild = {
    tip: 'A wild one! Look around, make a plan together, and use what you’ve learned.',
    make(b, r) {
      const C = 13 + r.int(4); b.ceiling(C); b.start(2, 3);
      const blocks = []; const rect = (x, y, w, h) => ({ x, y, w, h }); const hit = (a, c, gap = 0) => a.x < c.x + c.w + gap && a.x + a.w + gap > c.x && a.y < c.y + c.h + gap && a.y + a.h + gap > c.y;
      const keep = [rect(1.5, 1, 3, 2.5)]; // the start stays clear
      const n = 2 + r.int(3);
      for (let i = 0, tries = 0; i < n && tries < 40; tries++) {
        const w = 3 + r.int(3); const x = r.chance(0.7) ? (r.chance(0.5) ? 1 : 13 - w) : 2 + r.int(12 - w); const top = 4 + r.int(C - 7); const h = r.chance(0.35) ? top - 1 : 0.8;
        const c = rect(x, top - h, w, h);
        if (blocks.some((o) => hit(c, o, 2)) || keep.some((o) => hit(c, o, 0.5)) || (c.y > 1 && c.y < 3)) continue;
        blocks.push(c); b.solid(c.x, c.y, c.w, c.h); i++;
      }
      const goal = blocks.reduce((m, c) => (!m || c.y + c.h > m.y + m.h ? c : m), null);
      if (goal) { const top = goal.y + goal.h; const x = goal.x < 7 ? goal.x : goal.x + goal.w - 1.9; b.door(x, top); keep.push(rect(x, top, 1.9, 2)); } else b.door(11, 1);
      if (r.chance(0.5)) { const w = 3 + r.int(4); const c = rect(13 - w - r.int(3), 1, w, 0.6); if (!blocks.some((o) => hit(c, o))) { b.spikes(c.x, 1, w); keep.push(c); } }
      if (r.chance(0.4)) { const c = rect(6 + r.int(3), 1, 0.4, 3 + r.int(C - 4)); if (![...blocks, ...keep].some((o) => hit(c, o, 0.9))) { b.glass(c.x, c.y, c.w, c.h); blocks.push({ ...c, glass: true }); } }
      const spots = [];
      for (let i = 0; i < 6; i++) spots.push([2 + r.int(11), 1, 'up'], [2 + r.int(11), C, 'down'], [1, 2 + r.int(C - 4) + 0.85, 'right'], [13, 2 + r.int(C - 4) + 0.85, 'left']);
      for (const c of blocks) if (!c.glass) spots.push([c.x + c.w / 2, c.y + c.h, 'up'], [c.x + c.w / 2, c.y, 'down']);
      const want = 4 + r.int(3); const used = [];
      for (let i = 0; used.length < want && i < 60; i++) {
        const [x, y, face] = spots[r.int(spots.length)]; const up = face === 'up' || face === 'down';
        const room = up ? rect(x - 0.85, face === 'up' ? y : y - 1.2, 1.7, 1.2) : rect(face === 'right' ? x : x - 1.2, y - 0.85, 1.2, 1.7);
        if (room.x < 0.99 || room.x + room.w > 13.01 || used.some((o) => hit(o, room, 0.4)) || blocks.some((o) => hit(o, room)) || keep.slice(1).some((o) => hit(o, room))) continue;
        used.push(room); b.panel(x, y, face);
      }
    },
  };

  const WILD = root0.PORTAL_SEEDS || []; const WINDOW = Math.min(45, WILD.length); // sorted from easy to hard; each level picks from a part of it
  /* wild = a wild room somebody's browser has just found and checked, used instead of a room of this seed */
  function build(seed, level = 1, forced = null, mirror = false, wild = 0) {
    if (wild) { const w = build(wild, level, 'wild'); w.seed = seed; return w; }
    const next = T.rng(seed); const r = { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p };
    const pool = level <= 3 ? EASY : level <= 9 ? ALL : ALL.filter((n) => !EASY.includes(n)); const hard = T.heat(level);
    // Which kind of room comes from the level and the seed, so a new seed never repeats the same few in a row for long.
    const old = !forced && level > 2 && WILD.length > 0 && r.chance(0.3 + 0.5 * hard);
    if (old) { const w = build(WILD[Math.floor((WILD.length - WINDOW) * hard) + r.int(WINDOW)], level, 'wild', r.chance(0.5)); w.seed = seed; return w; }
    const name = forced || pool[r.int(pool.length)];
    const flip = r.chance(0.5) !== mirror; const mx = (x, w) => (flip ? W - x - w : x);
    const L = { seed, level, name, hue: (seed % 12) * 30, tip: ROOMS[name].tip, solids: [], slabs: [], gates: [], lifts: [], springs: [], winds: [], belts: [], plates: [], spikes: [], panels: [], glass: [], door: null, starts: [], ceiling: H - 1 };
    const solid = (x, y, w, h, glass = false) => { const s = { x: mx(x, w), y, w, h, glass }; L.solids.push(s); if (glass) L.glass.push(s); b.top = y + h; };
    const b = {
      top: 1, solid, glass: (x, y, w, h) => solid(x, y, w, h, true),
      ceiling: (y) => { solid(1, y, W - 2, H - y); L.ceiling = y; },
      slab: (x, y, w) => L.slabs.push({ x: mx(x, w), y, w, who: null, need: null }),
      spikes: (x, y, w) => L.spikes.push({ x: mx(x, w), y, w }),
      spring: (x, y, up) => L.springs.push({ x: mx(x, 0.9), y, w: 0.9, power: T.bounce(up) }),
      wind: (x, y, w, h) => L.winds.push({ x: mx(x, w), y, w, h }),
      plate: (x, y, id) => L.plates.push({ x: mx(x, 1), y, w: 1, id, who: null }),
      gate: (x, y, w, h, id) => { for (const dir of [1, -1]) L.gates.push({ x: mx(x, w), y, w, h, id, dir }); }, // solid from both sides
      // The middle of a panel on a surface, and the way it faces
      panel: (x, y, face) => { const [nx, ny] = { up: [0, 1], down: [0, -1], left: [-1, 0], right: [1, 0] }[face]; L.panels.push({ x: mx(x, 0), y, nx: flip && nx ? -nx : nx, ny }); },
      door: (x, y) => { L.door = { x: mx(x, 1.9), y, w: 1.9, h: 2.4 }; },
      start: (...xs) => { L.starts = xs.map((x) => ({ x: mx(x, SIZE), y: 1 })); },
    };
    L.solids.push({ x: 0, y: 0, w: 1, h: H }, { x: W - 1, y: 0, w: 1, h: H }, { x: 1, y: 0, w: W - 2, h: 1 });
    ROOMS[name].make(b, r);
    return L;
  }

  // ---------------------------------------------------------------- Aiming
  const crosses = (x0, y0, x1, y1, s) => { // does this line pass through the box s?
    let a = 0; let z = 1; const e = 0.01;
    for (const [p, d, lo, hi] of [[x0, x1 - x0, s.x + e, s.x + s.w - e], [y0, y1 - y0, s.y + e, s.y + s.h - e]]) {
      if (Math.abs(d) < 1e-9) { if (p <= lo || p >= hi) return false; continue; }
      const u = (lo - p) / d; const v = (hi - p) / d; a = Math.max(a, Math.min(u, v)); z = Math.min(z, Math.max(u, v));
    }
    return a < z;
  };
  function sees(L, p, q) {
    const x = p.x + SIZE / 2; const y = p.y + SIZE / 2; const tx = q.x + q.nx * 0.05; const ty = q.y + q.ny * 0.05;
    if ((x - q.x) * q.nx + (y - q.y) * q.ny < 0.1) return false; // behind it
    return !L.solids.some((s) => !s.glass && crosses(x, y, tx, ty, s));
  }
  // The panel your next shot goes to: ones ahead of you, nearest first; shooting again moves on to the next one.
  function target(L, p, who, face, portals) {
    const cx = p.x + SIZE / 2; const cy = p.y + SIZE / 2;
    const list = L.panels.map((q, i) => ({ q, i, d: Math.hypot(q.x - cx, q.y - cy) }))
      .filter(({ q, i }) => i !== portals[1 - who] && (Math.abs(q.x - cx) < 0.8 || Math.sign(q.x - cx) === face) && sees(L, p, q)).sort((a, b) => a.d - b.d).map((o) => o.i);
    if (!list.length) return null;
    const next = list[(list.indexOf(portals[who]) + 1) % list.length];
    return next === portals[who] ? null : next;
  }

  // ---------------------------------------------------------------- One step for one box. env = { active, portals }
  const LIP = PANEL / 2 - 0.3; // how far off the middle still counts as going in
  function touches(q, p, was, dir) { // the speed you go in with, or -1
    const cx = p.x + SIZE / 2; const cy = p.y + SIZE / 2;
    if (q.ny === 1) return p.ground && Math.abs(p.y - q.y) < 0.03 && Math.abs(cx - q.x) < LIP ? Math.max(0, -was.vy) : -1;
    if (q.ny === -1) return was.vy > 0 && p.vy <= 0 && Math.abs(p.y + SIZE - q.y) < 0.06 && Math.abs(cx - q.x) < LIP ? was.vy : -1;
    const edge = q.nx > 0 ? p.x : p.x + SIZE;
    return Math.abs(edge - q.x) < 0.03 && Math.abs(cy - q.y) < LIP && (was.vx * q.nx < -0.5 || dir * q.nx < 0) ? Math.abs(was.vx) : -1;
  }
  function step(L, p, who, input, dt, env) {
    if (p.dead) return p;
    const was = { vx: p.vx, vy: p.vy };
    T.step(L, p, who, input, dt, { active: env.active, lifts: [], partner: null, partnerDx: 0, maxFall: FAST, swing: p.fling ? 12 : 0 });
    if (p.ground || Math.abs(p.vx) <= SPEED) p.fling = false;
    const { portals } = env;
    if (p.out != null) { const q = L.panels[p.out]; if (Math.abs((p.x + SIZE / 2 - q.x) * q.nx + (p.y + SIZE / 2 - q.y) * q.ny) > 0.8 || !portals.includes(p.out)) p.out = null; }
    if (p.dead || portals[0] === null || portals[1] === null) return p;
    for (const k of [0, 1]) {
      const from = portals[k]; const to = portals[1 - k];
      if (from === p.out) continue; // still stepping out of this one
      const speed = touches(L.panels[from], p, was, input.dir);
      if (speed < 0) continue;
      const q = L.panels[to];
      Object.assign(p, { ground: false, on: null, coyote: 0, buffer: 0, out: to, warps: (p.warps || 0) + 1 });
      if (q.nx) { p.x = q.nx > 0 ? q.x : q.x - SIZE; p.y = q.y - SIZE / 2; p.vx = q.nx * Math.max(speed, 6); p.vy = 0; p.fling = Math.abs(p.vx) > SPEED; } else {
        p.x = q.x - SIZE / 2; p.vx = 0; p.fling = false; p.y = q.ny > 0 ? q.y + 0.01 : q.y - SIZE - 0.01; p.vy = q.ny > 0 ? Math.max(speed, POP) : -Math.max(2, speed);
      }
      break;
    }
    return p;
  }
  const newPlayer = (at) => ({ ...T.newPlayer(at), fling: false, out: null, warps: 0 });
  const heldBy = (L, p, who) => L.plates.filter((q) => T.pressing(p, who, q)).map((q) => q.id);

  return { W, H, SIZE, PANEL, ROOMS: ALL, EASY, build, sees, target, step, newPlayer, heldBy, inDoor: T.inDoor };
});
