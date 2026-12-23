/* Two Worlds — random level generator. Movement comes from tower-engine.js.
   Both players climb the same tower, but each lives in their own version of it: world 0 (sun, pink) and
   world 1 (moon, blue). Walls, platforms and buttons differ, and buttons usually change the OTHER world.
   Everything that gets opened stays open, so nobody can ever be stranded. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.WorldsEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { W, SIZE } = T;
  const VIEW_H = 19;
  // How codes are written: what the reader sees on the wall, and what the blocks in the other world say.
  const STYLES = {
    shape: { wall: ['▲', '●', '■', '★'], block: ['▲', '●', '■', '★'] },
    count: { wall: ['🍎', '🍎🍎', '🍎🍎🍎', '🍎🍎🍎🍎'], block: ['1', '2', '3', '4'] },
    colour: { wall: ['#ff5c5c', '#5ee0a0', '#ffd84d', '#b48cff'], block: ['RED', 'GREEN', 'GOLD', 'VIOLET'] },
  };

  // b(w) draws into one world. Free area: x = 3 .. 9.5, floor height f.
  const PIECES = {
    // One world is blocked, the other isn't. Whoever is free opens the way for the other, then needs a favour back.
    cross(b, f, r) {
      const a = r.int(2); const o = 1 - a;
      b(a).gate(5.4 + r.next(), f, 'x'); b(a).button(8.2, f, 'y');
      b(o).button(3.8 + r.next() * 1.4, f, 'x'); b(o).gate(8, f, 'y');
      b(a).tip('Blocked? Your partner’s world has a button that opens your door.');
      b(o).tip('Your way looks clear… for now. Buttons here change your partner’s world.');
    },
    // Each of you reads a code that only your partner can enter.
    code(b, f, r, hard, long) {
      const style = Object.keys(STYLES)[r.int(3)];
      for (const w of [0, 1]) {
        b(w).gate(8.2, f, `c${w}`);
        const len = 1 + (long && r.chance(0.7) ? long : 0); b(w).code(`c${w}`, 6.4 - 0.4 * (len - 1), f + 4.35, style, len);
        b(w).tip('Tell your partner what your door shows. They jump into the right block, and you do the same for them.');
      }
    },
    // A longer one: one reads three signs in order, the other hits the blocks.
    order(b, f, r, hard, long) {
      const reader = r.int(2); const style = Object.keys(STYLES)[r.int(3)];
      b(reader).gate(8.2, f, 'o'); b(1 - reader).gate(8.2, f, 'o');
      b(reader).code('o', 5.6, f + 3, style, 3);
      b(reader).tip('Read the three signs to your partner, from left to right.');
      b(1 - reader).tip('Your partner sees three signs. Jump into the blocks in that order.');
    },
    // Some platforms are fake, and only your partner can see which.
    ghost(b, f, r, hard) {
      for (const w of [0, 1]) {
        b(w).spikes(4.2, f, 5.4);
        for (let i = 0; i < 3; i++) {
          const real = r.int(2);
          for (const k of [0, 1]) b(w).slab(4.4 + i * 1.7 + 0.22 * hard, f + (k ? 2 : 0.8), 1.6 - 0.44 * hard, { ghost: true, fake: k !== real });
        }
        b(w).tip('Some “?” platforms are fake. The ✓ and ✗ you see are for your PARTNER, so tell them. They can see yours!');
      }
    },
    // The same spot is a wall in one world and a pit in the other. Each button builds a way across for the other.
    split(b, f, r) {
      const a = r.int(2); const o = 1 - a;
      b(a).solid(7, f, 0.9, 4); b(a).slab(3.3, f + 1.6, 1.3, { need: 'p' }); b(a).slab(5.3, f + 2.9, 1.5, { need: 'p' }); b(a).button(8.6, f, 'q');
      b(o).spikes(4.6, f, 5); b(o).slab(4.6, f + 0.9, 5, { need: 'q' }); b(o).button(3.2, f, 'p');
      b(a).tip('A wall for you, a pit for your partner. Build each other a way across.');
      b(o).tip('A pit for you, a wall for your partner. Build each other a way across.');
    },
    // Two doors each, opened in turn: you, me, you, me.
    relay(b, f, r) {
      const a = r.int(2); const o = 1 - a;
      b(a).gate(5, f, 'p'); b(o).button(3.4, f, 'p');
      b(o).gate(5, f, 'q'); b(a).button(6.2, f, 'q');
      b(a).gate(7.9, f, 'r'); b(o).button(6.2, f, 'r');
      b(o).gate(7.9, f, 's'); b(a).button(9.2, f, 's');
      b(a).tip('Doors and more doors! Every button you reach opens the next one for your partner.');
      b(o).tip('Doors and more doors! Every button you reach opens the next one for your partner.');
    },
    // One of you builds the other a staircase to a button high above, and gets a door opened in return.
    favour(b, f, r) {
      const a = r.int(2); const o = 1 - a;
      b(a).slab(3.4, f + 1.6, 1.3, { need: 'p' }); b(a).slab(5.4, f + 3.1, 1.6, {}); b(a).button(5.8, f + 3.1, 'q'); b(a).gate(8, f, 'z');
      b(o).button(3.3 + r.next() * 1.5, f, 'p'); b(o).gate(7.2, f, 'q'); b(o).button(8.7, f, 'z');
      b(a).tip('There’s a button high up, but no way to it. Your partner can build you a step.');
      b(o).tip('Your button gives your partner a step up. Theirs opens your door.');
    },
    // Different ground in each world, and one button each for the last door of the other.
    terrain(b, f, r) {
      for (const w of [0, 1]) {
        if (r.chance(0.5)) { b(w).solid(4.4, f, 1.2, 1 + r.next() * 0.8); b(w).solid(5.6, f, 1.2, 1.7 + r.next() * 0.45); /* low enough to come back over, to help your partner */ } else { b(w).spikes(4.4, f, 2.4); if (r.chance(0.5)) b(w).slab(4.9, f + 1.2, 1.4); }
        b(w).button(7.1, f, `d${1 - w}`); b(w).gate(8.4, f, `d${w}`);
        b(w).tip('Your worlds look nothing alike here. The button at the end opens your partner’s door.');
      }
    },
  };
  const EASY = ['cross', 'code', 'split', 'favour', 'terrain'];
  const floorsFor = (level) => Math.min(6, 2 + Math.floor(level / 2.5));

  function build(seed, level = 1, forced = null) {
    const r = T.random(seed); const hard = T.heat(level); const long = hard > 0.6 ? 2 : hard > 0.2 ? 1 : 0; // extra signs to read
    const n = forced ? forced.length : floorsFor(level); const plan = T.plan(r, n, { tallest: 8 }); const { H } = plan;
    const names = level <= 1 ? EASY : Object.keys(PIECES); const list = forced ? [...forced] : [];
    while (list.length < n) { // no puzzle twice in a row, and never the same one more than twice
      const c = names[r.int(names.length)];
      if (c !== list[list.length - 1] && list.filter((x) => x === c).length < 2) list.push(c);
    }
    const shell = () => { const solids = []; T.shell(solids, plan); return solids; };
    const world = () => ({ solids: shell(), slabs: [], gates: [], lifts: [], plates: [], buttons: [], spikes: [], blocks: [], signs: [], stars: [], tips: [] });
    const L = { seed, level, W, H, hue: r.int(8) * 9 - 32, floors: [], worlds: [world(), world()], codes: [], entries: [], pieces: [], door: null, starts: [] };
    plan.forEach((s, k) => {
      const f = s.y; const { last } = s; const id = (x) => `${x}${k}`; const fl = s.from > 0; const name = list[s.k];
      const mx = (x, w) => (fl ? W - x - w : x);
      L.floors.push(f);
      const both = (fn) => L.worlds.forEach(fn);
      L.entries.push({ x: mx(3.2, SIZE), y: f });
      if (s.kind === 'climb') { // the same space, but a different way up in each world
        const kinds = L.worlds.map((q) => { let way = null; while (!way) way = T.climb(r, q, s, { styles: ['ledges', 'blocks', 'shelves', 'pillars', 'springs', 'winds', 'belts'], hard }); q.tips[k] = 'Two worlds, two different ways up. See you at the top!'; return way.style; });
        L.pieces.push(`~${kinds}`); return;
      }
      L.pieces.push(name);
      const b = (w) => {
        const q = L.worlds[w];
        return {
          solid: (x, y, ww, h) => q.solids.push({ x: mx(x, ww), y, w: ww, h }),
          gate: (x, y, g) => q.gates.push({ x: mx(x, 0.6), y, w: 0.6, h: 5, id: id(g), dir: fl ? -1 : 1 }),
          slab: (x, y, ww, o = {}) => q.slabs.push({ x: mx(x, ww), y, w: ww, who: null, need: o.need ? id(o.need) : null, ghost: !!o.ghost, fake: !!o.fake }),
          spikes: (x, y, ww) => q.spikes.push({ x: mx(x, ww), y, w: ww }),
          button: (x, y, g) => q.buttons.push({ x: mx(x, 0.8), y, w: 0.8, id: id(g), who: w }),
          tip: (t) => { q.tips[k] = t; },
          // The sign hangs in this world; the blocks to jump into hang in the other one.
          code: (g, sx, sy, style, len) => {
            const code = { id: id(g), reader: w, style, len, blocks: [], y: f };
            const symbols = shuffle([0, 1, 2, 3], r).slice(0, 3);
            symbols.forEach((sym, i) => {
              const block = { x: mx(3.5 + i * 1.5, 1), y: f + 2.6, w: 1, h: 0.75, sym, id: code.id };
              code.blocks.push(block); L.worlds[1 - w].blocks.push(block); L.worlds[1 - w].solids.push({ ...block, hidden: true });
            });
            q.signs.push({ x: mx(sx, 0), y: sy, id: code.id });
            L.codes.push(code);
          },
        };
      };
      PIECES[name](b, f, r, hard, long);
      if (k === 0) L.starts = [{ x: mx(1.3, SIZE), y: f }, { x: mx(2.3, SIZE), y: f }];
      if (!last) {
        both((q) => T.stairs(r, f, false, (x, y, w) => q.slabs.push({ x: mx(x, w), y, w, who: null, need: null }), (x, y, w, h) => q.solids.push({ x: mx(x, w), y, w, h })));
      } else L.door = { x: mx(10.9, 2), y: f, w: 2, h: 2.4 };
    });
    both2(L);
    return L;
  }
  function both2(L) { L.worlds.forEach((q) => { q.door = L.door; q.floors = L.floors; }); }
  function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = r.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  // The answer to a code: a list of symbols. It changes after every wrong try, so guessing doesn't pay.
  function answer(L, code, misses) {
    let h = L.seed ^ Math.imul(misses + 1, 0x9e3779b1);
    for (const ch of code.id) h = Math.imul(h ^ ch.charCodeAt(0), 0x01000193);
    const next = T.rng(h >>> 0); const r = { int: (n) => Math.floor(next() * n) };
    return shuffle(code.blocks.map((b) => b.sym), r).slice(0, code.len);
  }
  // The block a box has just bumped its head on, if any.
  const bumped = (q, p) => (p.ground ? null : q.blocks.find((b) => Math.abs(p.y + SIZE - b.y) < 0.02 && p.x + SIZE / 2 > b.x && p.x + SIZE / 2 < b.x + b.w) || null);

  return { W, SIZE, VIEW_H, STYLES, PIECES: Object.keys(PIECES), build, floorsFor, answer, bumped };
});
