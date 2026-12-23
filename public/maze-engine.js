/* Monster Maze — random pitch-dark mazes seen from above, and how a box moves in them. Shared by the server and both browsers.
   A cell is 2 x 2 units and y points down. Boxes walk along the middle of the corridors, so turning is always easy. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.MazeEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const CELL = 2; const SIZE = 0.8; const VIEW_W = 14; const VIEW_H = 19;
  const WALK = 3.2; const RUN = 5.2; const REACH = 0.95; // this close to an awake monster = caught
  const DX = [1, 0, -1, 0]; const DY = [0, 1, 0, -1]; // right, down, left, up
  const back = (d) => (d + 2) % 4;

  // A new thing joins on every level up to level 7. The newest is always there, older ones come and go (you always start apart).
  const NEW = { 2: 'apart', 3: 'grass', 4: 'key', 5: 'tunnel', 6: 'creak', 7: 'second' };
  const NAMES = {
    apart: ['You start apart', 'Shout to find each other'], grass: ['Tall grass', 'The monster can’t see you in it'], key: ['The exit is locked', 'One of you must find the key'],
    tunnel: ['Tunnels', 'Hop in one and pop out of the other'], creak: ['Creaky floors', 'The monster hears every step on them'], second: ['A second monster', 'It’s a bit slower, but it hunts too'],
  };
  const known = (level) => Object.keys(NEW).filter((n) => n <= level).map((n) => NEW[n]);
  const STYLES = ['winding', 'branchy', 'halls', 'mixed'];
  const SHAPES = {
    full: () => false,
    hole: (x, y, w, h) => Math.abs(x - (w - 1) / 2) <= w / 8 && Math.abs(y - (h - 1) / 2) <= h / 7,
    corners: (x, y, w, h) => (x < 1 || x >= w - 1) && (y < 2 || y >= h - 2),
    waist: (x, y, w, h) => (x < w / 5 || x >= w - w / 5) && Math.abs(y - (h - 1) / 2) <= h / 8,
    slant: (x, y, w, h) => (x < w / 3 && y < h / 5) || (x >= w - w / 3 && y >= h - h / 5),
    pillars: (x, y, w, h) => Math.abs(x - (w - 1) / 2) <= 0.5 && (y === Math.floor(h / 4) || y === h - 1 - Math.floor(h / 4)),
  };

  const at = (L, c) => ({ x: (c % L.w) * CELL + 1, y: Math.floor(c / L.w) * CELL + 1 });
  const cellAt = (L, x, y) => Math.max(0, Math.min(L.h - 1, Math.floor(y / CELL))) * L.w + Math.max(0, Math.min(L.w - 1, Math.floor(x / CELL)));
  const span = (L, a, b) => Math.hypot((a % L.w) - (b % L.w), Math.floor(a / L.w) - Math.floor(b / L.w)); // in cells, as the crow flies
  function near(L, c, d) { const x = (c % L.w) + DX[d]; const y = Math.floor(c / L.w) + DY[d]; return x < 0 || y < 0 || x >= L.w || y >= L.h || L.solid[y * L.w + x] ? -1 : y * L.w + x; }
  const isOpen = (L, c, d) => (L.open[c] >> d) & 1;
  const exits = (L, c) => [0, 1, 2, 3].filter((d) => isOpen(L, c, d));
  function carve(L, c, d) { const n = near(L, c, d); L.open[c] |= 1 << d; L.open[n] |= 1 << back(d); }
  function distances(L, from) { // steps from a cell to every other one
    const dist = new Array(L.w * L.h).fill(Infinity); dist[from] = 0; const list = [from];
    for (const c of list) for (let d = 0; d < 4; d++) { const n = isOpen(L, c, d) ? near(L, c, d) : -1; if (n >= 0 && dist[n] === Infinity) { dist[n] = dist[c] + 1; list.push(n); } }
    return dist;
  }

  function build(seed, level, features) {
    const r = T.random(seed); const hard = T.heat(level);
    for (let go = 0; go < 300; go++) { const L = attempt(r, seed, level, hard, features); if (L) return L; }
    throw new Error(`no maze for ${seed} ${level}`);
  }

  function attempt(r, seed, level, hard, features) {
    const w = 6 + Math.round(4 * hard); const h = 7 + Math.round(6 * hard); const total = w * h;
    const shape = r.pick(Object.keys(SHAPES)); const style = r.pick(STYLES);
    const old = known(level).filter((f) => f !== NEW[level] && f !== 'apart').sort(() => r.next() - 0.5); const has = new Set(features || [...(NEW[level] ? [NEW[level]] : []), ...(level > 1 ? ['apart'] : []), ...old.slice(0, Math.round(1 + 3 * hard))]);
    if (!features && level > 10) has.add('second');
    const L = {
      seed, level, hard, w, h, hue: r.int(12) * 30, style, shape, has: [...has], open: new Uint8Array(total), solid: Array.from({ length: total }, (_, c) => SHAPES[shape](c % w, Math.floor(c / w), w, h)),
      glow: 3.3 - 0.8 * hard, hears: 2.2 + 1.5 * hard, shout: 6 + 4 * hard, sees: 2 + Math.round(2 * hard), nose: 0.1 + 0.25 * hard, roam: 1.7 + 0.8 * hard, hunt: 2.5 + 1.1 * hard, rush: 3.4 + 1.3 * hard, nap: 6 - 2 * hard,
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

    // 2. Two dead ends may become a tunnel. Most others are opened up, so you can run in circles around the monster.
    const ends = cells.filter((c) => exits(L, c).length === 1).sort(() => r.next() - 0.5); const kept = new Set();
    if (has.has('tunnel')) { const a = ends[0]; const b = ends.find((c) => span(L, a, c) >= (w + h) / 3); if (b === undefined) return null; kept.add(a).add(b); }
    L.holes = [...kept];
    const free = (c) => [0, 1, 2, 3].filter((d) => { const n = near(L, c, d); return n >= 0 && !isOpen(L, c, d) && !kept.has(n); });
    for (const c of ends) if (!kept.has(c) && exits(L, c).length === 1 && !r.chance(0.1 + 0.25 * hard)) { const ways = free(c); if (ways.length) carve(L, c, r.pick(ways)); }
    for (let k = 0; k < cells.length * 0.05; k++) { const c = r.pick(cells); if (!kept.has(c)) { const ways = free(c); if (ways.length) carve(L, c, r.pick(ways)); } }

    // 3. Where everything goes. The monster never sleeps next to a place where you start or have to wait.
    const used = new Set(kept); const mixed = cells.filter((c) => !kept.has(c)).sort(() => r.next() - 0.5);
    const put = (test) => { const c = mixed.find((q) => !used.has(q) && test(q)); if (c !== undefined) used.add(c); return c; };
    const a = put(() => true); const fa = distances(L, a); const far = Math.max(...mixed.map((c) => fa[c]));
    const b = put((c) => (has.has('apart') ? fa[c] >= far * 0.5 && span(L, a, c) >= (w + h) / 4 : fa[c] === 1)); if (b === undefined) return null;
    const fb = distances(L, b); L.starts = [a, b];
    L.exit = put((c) => fa[c] >= far * 0.45 && fb[c] >= far * 0.35 && exits(L, c).length > 1); if (L.exit === undefined) return null;
    const fe = distances(L, L.exit); L.keys = [];
    for (let k = 0; k < (has.has('key') ? (level > 8 ? 2 : 1) : 0); k++) { const c = put((q) => fe[q] >= 3 && fa[q] >= 3 && fb[q] >= 3 && L.keys.every((o) => span(L, o, q) > 3)); if (c === undefined) return null; L.keys.push(c); }
    L.lairs = []; for (let k = 0; k < (has.has('second') ? 2 : 1); k++) { const c = put((q) => fa[q] >= 5 && fb[q] >= 5 && fe[q] >= 3 && L.lairs.every((o) => span(L, o, q) > 3)); if (c === undefined) return null; L.lairs.push(c); }
    const some = (n, test = () => true) => Array.from({ length: n }, () => put(test)).filter((c) => c !== undefined);
    L.grass = has.has('grass') ? some(Math.round(total / 10)) : []; L.creaks = has.has('creak') ? some(Math.round(total / (15 - 4 * hard)), (c) => fa[c] > 1 && fb[c] > 1) : [];
    const area = (c) => (c % w < w / 2 ? 'left' : 'right') + Math.floor((Math.floor(c / w) * 3) / h);
    L.pieces = [style, `shape ${shape}`, `pink ${area(a)}`, `blue ${area(b)}`, `exit ${area(L.exit)}`, `lair ${area(L.lairs[0])}`];
    L.width = w * CELL; L.height = h * CELL;
    return L;
  }

  // ---------------------------------------------------------------- Moving
  function place(L, p) { const q = at(L, p.c); p.x = q.x + DX[p.d] * p.s; p.y = q.y + DY[p.d] * p.s; }
  function newPlayer(L, c) { const p = { c, d: 1, s: 0, ground: true, on: null, vx: 0, vy: 0, run: false, moving: false, look: 1 }; place(L, p); return p; }

  /* input.dirs = the directions held, most wanted first. p.c = the cell you left, p.s = how far you are towards the next one. */
  function step(L, p, input, dt) {
    let left = (input.run ? RUN : WALK) * dt; let moved = 0; p.warp = false;
    for (let guard = 0; left > 1e-9 && guard < 6; guard++) {
      if (p.s === 0) { const d = input.dirs.find((q) => isOpen(L, p.c, q)); if (d === undefined) break; p.d = d; }
      let go = 0; const ahead = near(L, p.c, p.d);
      for (const q of input.dirs) {
        if (q === p.d) go = 1; else if (q === back(p.d)) go = -1; else { // a turn: walk to the nearest corner where it is possible
          const a = isOpen(L, ahead, q); const b = p.s < 1.1 && isOpen(L, p.c, q); go = a && (!b || p.s > CELL / 2) ? 1 : b ? -1 : 0;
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
  // What you feel from a cell: that cell and the ones you could step to
  const feel = (L, c) => [c, ...exits(L, c).map((d) => near(L, c, d))];

  return { CELL, SIZE, VIEW_W, VIEW_H, WALK, RUN, REACH, DX, DY, NEW, NAMES, STYLES, SHAPES, known, build, at, cellAt, span, near, isOpen, exits, distances, newPlayer, step, monsterAt, caught, feel, back };
});
