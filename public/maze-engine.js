/* Monster Maze — random mazes seen from above, and how a box moves in them. Shared by the server and both browsers.
   A cell is 2 x 2 units and y points down. Boxes walk along the middle of the corridors, so turning is always easy. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.MazeEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const CELL = 2; const SIZE = 0.8; const VIEW_W = 14; const VIEW_H = 19;
  const WALK = 3.2; const RUN = 5.2; const REACH = 0.95; // this close to an awake monster = caught
  const DX = [1, 0, -1, 0]; const DY = [0, 1, 0, -1]; // right, down, left, up
  const back = (d) => (d + 2) % 4;

  // A new thing joins on every level up to level 7. The newest is always there, older ones come and go.
  const NEW = { 2: 'grass', 3: 'creak', 4: 'tunnel', 5: 'dark', 6: 'shutter', 7: 'second' };
  const NAMES = {
    grass: ['Tall grass', 'Walk or stand in it and the monster can’t see you'], creak: ['Creaky floors', 'The monster hears every step on them'],
    tunnel: ['Tunnels', 'Hop in one and pop out of the other'], dark: ['Lights off', 'You only see what’s near the two of you'],
    shutter: ['Shutters', 'Shortcuts that open and close'], second: ['A second monster', 'It’s a bit slower, but it hunts too'],
  };
  const known = (level) => Object.keys(NEW).filter((n) => n <= level).map((n) => NEW[n]);
  const STYLES = ['winding', 'branchy', 'halls', 'mixed'];
  const SHAPES = {
    full: () => false,
    hole: (x, y, w, h) => Math.abs(x - (w - 1) / 2) <= w / 8 && Math.abs(y - (h - 1) / 2) <= h / 7,
    corners: (x, y, w, h) => (x < 2 || x >= w - 2) && (y < 2 || y >= h - 2),
    waist: (x, y, w, h) => (x < w / 5 || x >= w - w / 5) && Math.abs(y - (h - 1) / 2) <= h / 8,
    slant: (x, y, w, h) => (x < w / 3 && y < h / 5) || (x >= w - w / 3 && y >= h - h / 5),
    pillars: (x, y, w, h) => Math.abs(x - (w - 1) / 2) <= 0.5 && (y === Math.floor(h / 4) || y === h - 1 - Math.floor(h / 4)),
  };

  const at = (L, c) => ({ x: (c % L.w) * CELL + 1, y: Math.floor(c / L.w) * CELL + 1 });
  const cellAt = (L, x, y) => Math.max(0, Math.min(L.h - 1, Math.floor(y / CELL))) * L.w + Math.max(0, Math.min(L.w - 1, Math.floor(x / CELL)));
  function near(L, c, d) { const x = (c % L.w) + DX[d]; const y = Math.floor(c / L.w) + DY[d]; return x < 0 || y < 0 || x >= L.w || y >= L.h || L.solid[y * L.w + x] ? -1 : y * L.w + x; }
  const isOpen = (L, c, d) => (L.open[c] >> d) & 1;
  const exits = (L, c) => [0, 1, 2, 3].filter((d) => isOpen(L, c, d));
  function carve(L, c, d) { const n = near(L, c, d); L.open[c] |= 1 << d; L.open[n] |= 1 << back(d); }
  // Steps from a cell to every other one. The cages count as closed unless asked otherwise.
  function distances(L, from, { cages = false } = {}) {
    const dist = new Array(L.w * L.h).fill(Infinity); dist[from] = 0; const list = [from];
    for (const c of list) for (let d = 0; d < 4; d++) { const n = isOpen(L, c, d) ? near(L, c, d) : -1; if (n >= 0 && dist[n] === Infinity && (cages || !L.keys.some((k) => k.caged && k.c === n))) { dist[n] = dist[c] + 1; list.push(n); } }
    return dist;
  }

  function build(seed, level, features) {
    const r = T.random(seed); const hard = T.heat(level);
    for (let go = 0; go < 200; go++) { const L = attempt(r, seed, level, hard, features); if (L) return L; }
    throw new Error(`no maze for ${seed} ${level}`);
  }

  function attempt(r, seed, level, hard, features) {
    const w = 7 + Math.round(5 * hard); const h = 9 + Math.round(7 * hard); const total = w * h;
    const shape = r.pick(Object.keys(SHAPES).slice(0, level === 1 ? 4 : 9)); const style = r.pick(STYLES);
    const old = known(level).filter((f) => f !== NEW[level]).sort(() => r.next() - 0.5); const has = new Set(features || [...(NEW[level] ? [NEW[level]] : []), ...old.slice(0, Math.round(1 + 3 * hard))]);
    if (!features && level > 10) has.add('second');
    const L = {
      seed, level, hard, w, h, hue: r.int(12) * 30, style, shape, has: [...has], keys: [], open: new Uint8Array(total), solid: Array.from({ length: total }, (_, c) => SHAPES[shape](c % w, Math.floor(c / w), w, h)),
      hears: 2.6 + 1.6 * hard, shout: 7 + 2 * hard, sees: Math.round(4 + 3 * hard), nose: 0.25 + 0.4 * hard, roam: 1.9 + 0.8 * hard, hunt: 2.9 + 1 * hard, rush: 3.6 + 1.2 * hard, nap: 4.5 - 1.5 * hard,
    };
    const cells = L.solid.map((s, c) => (s ? -1 : c)).filter((c) => c >= 0);

    // 1. A perfect maze
    const seen = new Set([r.pick(cells)]); const live = [...seen]; let last = -1;
    while (live.length) {
      const i = style === 'branchy' ? r.int(live.length) : style === 'mixed' && r.chance(0.35) ? r.int(live.length) : live.length - 1; const c = live[i];
      const ways = [0, 1, 2, 3].filter((d) => { const n = near(L, c, d); return n >= 0 && !seen.has(n); });
      if (!ways.length) { live.splice(i, 1); continue; }
      const d = style === 'halls' && ways.includes(last) && r.chance(0.8) ? last : r.pick(ways); last = d; const n = near(L, c, d); carve(L, c, d); seen.add(n); live.push(n);
    }
    if (seen.size !== cells.length) return null;

    // 2. Some dead ends become cages and tunnels. Most others are opened up, so you can run in circles around the monster.
    const ends = cells.filter((c) => exits(L, c).length === 1).sort(() => r.next() - 0.5); const kept = new Set(); const cages = level < 3 ? 1 : 2; const gap = (a, b) => Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
    const reserve = (far) => { const c = ends.find((e) => !kept.has(e) && [...kept].every((k) => gap(e, k) >= far)); if (c !== undefined) kept.add(c); return c; };
    const vaults = Array.from({ length: cages }, () => reserve(3)); const holes = has.has('tunnel') ? [reserve(2), reserve(2)] : [];
    if ([...vaults, ...holes].includes(undefined) || (holes.length && gap(...holes) < (w + h) / 3)) return null;
    const free = (c) => [0, 1, 2, 3].filter((d) => { const n = near(L, c, d); return n >= 0 && !isOpen(L, c, d) && !kept.has(n); });
    for (const c of ends) if (!kept.has(c) && exits(L, c).length === 1 && !r.chance(0.3 * hard)) { const ways = free(c); if (ways.length) carve(L, c, r.pick(ways)); }
    for (let k = 0; k < cells.length * 0.05; k++) { const c = r.pick(cells); if (!kept.has(c)) { const ways = free(c); if (ways.length) carve(L, c, r.pick(ways)); } }

    // 3. Where everything goes
    const used = new Set(kept); const spots = cells.filter((c) => !kept.has(c)); const mixed = spots.slice().sort(() => r.next() - 0.5);
    const put = (test) => { const c = mixed.find((q) => !used.has(q) && test(q)); if (c !== undefined) used.add(c); return c; };
    const a = put((c) => (c % w < 2 || c % w >= w - 2) && (c < 2 * w || c >= total - 2 * w) && exits(L, c).some((d) => !kept.has(near(L, c, d)))); if (a === undefined) return null;
    const b = near(L, a, exits(L, a).find((d) => !kept.has(near(L, a, d)))); used.add(b); L.starts = [a, b];
    const from = distances(L, a); const far = Math.max(...spots.map((c) => from[c]));
    const owner = r.int(2); // whose key is in a cage when there is only one
    for (const who of [0, 1]) {
      const caged = cages === 2 || who === owner; const c = caged ? vaults[cages === 2 ? who : 0] : put((q) => from[q] >= far * 0.45); if (c === undefined) return null;
      const k = { who, c, caged, plate: null, door: caged ? exits(L, c)[0] : null }; L.keys.push(k);
    }
    for (const k of L.keys) if (k.caged) { const d = distances(L, near(L, k.c, k.door)); k.plate = put((c) => exits(L, c).length > 1 && d[c] >= 2 + 2 * hard && d[c] <= 5 + 6 * hard) ?? null; if (k.plate === null) return null; }
    L.exit = put((c) => from[c] >= far * 0.5 && L.keys.every((k) => gap(c, k.c) > 1)); if (L.exit === undefined) return null;
    const waits = [L.exit, ...L.keys.map((k) => (k.caged ? k.plate : k.c))].map((c) => distances(L, c)); // it never sleeps next to a place where you have to stand and wait
    L.lairs = []; for (let k = 0; k < (has.has('second') ? 2 : 1); k++) { const c = put((q) => from[q] >= Math.max(6, far * 0.45) && waits.every((f) => f[q] >= 5) && exits(L, q).length > 1 && L.lairs.every((o) => gap(o, q) > 3)); if (c === undefined) return null; L.lairs.push(c); }
    const some = (n, test = () => true) => Array.from({ length: n }, () => put(test)).filter((c) => c !== undefined);
    L.grass = has.has('grass') ? some(Math.round(total / 16)) : []; L.creaks = has.has('creak') ? some(Math.round(total / (15 - 4 * hard)), (c) => from[c] > 2) : []; L.holes = holes; L.dark = has.has('dark') ? 6.4 - 1.6 * hard : null;
    L.shutters = [];
    if (has.has('shutter')) for (const c of mixed) {
      if (L.shutters.length >= 2 + Math.round(2 * hard)) break;
      const d = r.int(2); const n = near(L, c, d); if (n < 0 || kept.has(n) || isOpen(L, c, d) || L.shutters.some((s) => gap(s.c, c) < 3) || distances(L, c)[n] < 5) continue;
      L.shutters.push({ c, d, phase: r.range(0, 5) });
    }
    if (has.has('shutter') && !L.shutters.length) return null;
    const area = (c) => (c % w < w / 2 ? 'left' : 'right') + Math.floor((Math.floor(c / w) * 3) / h);
    L.pieces = [style, `shape ${shape}`, `start ${area(a)}`, `exit ${area(L.exit)}`, `pink ${area(L.keys[0].c)}`, `blue ${area(L.keys[1].c)}`, `lair ${area(L.lairs[0])}`];
    L.width = w * CELL; L.height = h * CELL;
    return L;
  }

  // ---------------------------------------------------------------- Moving
  const shutterOpen = (s, time) => (time + s.phase) % 5 < 2.6;
  // Which cages are open: held = the players (0 or 1) standing on their plate, taken = keys already collected.
  const plateOf = (L, who) => L.keys.find((k) => k.caged && k.who === 1 - who); // your plate opens your partner's cage
  const onPlate = (L, who, p) => { const k = plateOf(L, who); if (!k) return false; const q = at(L, k.plate); return Math.abs(p.x - q.x) + Math.abs(p.y - q.y) < 0.8; };
  function can(L, c, d, env) {
    if (isOpen(L, c, d)) { const k = L.keys.find((q) => q.caged && q.c === near(L, c, d)); return !k || !!env.taken[k.who] || env.held[1 - k.who]; } // you can always walk out of a cage
    return L.shutters.some((s) => shutterOpen(s, env.time) && ((s.c === c && s.d === d) || (near(L, s.c, s.d) === c && back(s.d) === d)));
  }
  function place(L, p) { const q = at(L, p.c); p.x = q.x + DX[p.d] * p.s; p.y = q.y + DY[p.d] * p.s; }
  function newPlayer(L, c) { const p = { c, d: 1, s: 0, ground: true, on: null, vx: 0, vy: 0, run: false, moving: false, look: 1 }; place(L, p); return p; }

  /* input.dirs = the directions held, most wanted first. p.c = the cell you left, p.s = how far you are towards the next one. */
  function step(L, p, input, dt, env) {
    let left = (input.run ? RUN : WALK) * dt; let moved = 0; p.warp = false;
    for (let guard = 0; left > 1e-9 && guard < 6; guard++) {
      if (p.s === 0) { const d = input.dirs.find((q) => can(L, p.c, q, env)); if (d === undefined) break; p.d = d; }
      let go = 0; const ahead = near(L, p.c, p.d);
      for (const q of input.dirs) {
        if (q === p.d) go = 1; else if (q === back(p.d)) go = -1; else { // a turn: walk to the nearest corner where it is possible
          const a = can(L, ahead, q, env); const b = p.s < 1.1 && can(L, p.c, q, env); go = a && (!b || p.s > CELL / 2) ? 1 : b ? -1 : 0;
        }
        if (go) break;
      }
      if (!go) break;
      const room = go > 0 ? CELL - p.s : p.s; const by = Math.min(left, room); p.s += go * by; left -= by; moved += by; p.look = go > 0 ? p.d : back(p.d);
      if (go > 0 && p.s >= CELL - 1e-9) {
        p.c = ahead; p.s = 0;
        const h = L.holes.indexOf(p.c); if (h >= 0) { p.c = L.holes[1 - h]; p.d = exits(L, p.c)[0]; p.warp = true; break; }
      } else if (go < 0 && p.s <= 1e-9) p.s = 0;
    }
    p.moving = moved > 0; p.run = p.moving && !!input.run; place(L, p);
  }

  // Where a monster is: its steps are { from, to, at, dur } with times in ms since the level began
  function monsterAt(L, steps, ms) {
    let s = steps[0]; for (const q of steps) if (q.at <= ms) s = q;
    const k = Math.max(0, Math.min(1, (ms - s.at) / s.dur)); const a = at(L, s.from); const b = at(L, s.to);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, mode: s.mode, dx: Math.sign(b.x - a.x), dy: Math.sign(b.y - a.y) };
  }
  const caught = (p, m) => m.mode !== 'sleep' && Math.hypot(p.x - m.x, p.y - m.y) < REACH;
  const inCage = (L, c) => L.keys.some((k) => k.caged && k.c === c);

  return { CELL, SIZE, VIEW_W, VIEW_H, WALK, RUN, REACH, DX, DY, NEW, NAMES, STYLES, SHAPES, known, build, at, cellAt, near, isOpen, exits, distances, shutterOpen, plateOf, onPlate, can, newPlayer, step, monsterAt, caught, inCage, back };
});
