/* Starlight Climb — physics + random stage generator. Shared by the browser and the tests.
   Units are tiles, y points UP. A stage is 14 wide: puzzle rooms with random open climbs between them,
   and the star door at the top. Everything is built from a seed, so both players get the same stage. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.TowerEngine = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const W = 14; const H = 19; const SIZE = 0.8;
  // Tuning the puzzles rely on: one box alone clears a 2-tile ledge but not 3; from a partner's head it clears 3.
  // A flat jump crosses about 4 tiles, so 5 tiles of spikes can't be jumped.
  const GRAV = 40; const JUMP = 14; const SPEED = 5.2; const ACCEL = 60; const LIFT_SPEED = 2.6;
  const BELT = 2; const GUST = 5.5; // speed of conveyor belts and air jets
  const bounce = (rise) => Math.sqrt(2 * GRAV * rise); // how hard a pad has to push to send you this high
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
      if (r.chance(0.5)) b.plate(3.7, f, 'g', who);
      else { const x = r.chance(0.5) ? 3.2 : 4.4; b.slab(x, f + 1.6, 1.3, {}); b.slab(7.6 - x, f + 3, 1.3, {}); b.plate(7.75 - x, f + 3, 'g', who); } // the plate is up on a ledge
      if (c > 6.5 && b.hard > 0.2 && r.chance(b.hard)) b.spikes(c - 2, f, 0.5 + 0.4 * b.hard); // mind your feet on the way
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
        b.slim(4.9 + o, f + 1 + r.int(2) * 0.6, 1.3, { who: p });
        b.slim(7.3 + o, f + 1 + r.int(3) * 0.5, 1.3, { who: p });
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
      if (r.chance(0.5)) b.slab(4.5, f + 0.9, 5, { need: 'b' }); // one long bridge, or stepping stones
      else for (let i = 0; i < 3; i++) b.slim(4.7 + i * 1.7, f + 0.8 + r.int(4) * 0.35, 1.2, { need: 'b' });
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
            b.slim(4.4 + i * 1.7, f + (k ? 2 : 0.8), 1.6, { who: p, trust: true, fake: k !== real });
          }
        }
      }
      b.star(3.7, f + 2.4, r);
      b.tip('You see which platforms are safe for your partner. Tell each other!');
    },
    // The switch is on a perch only two boxes together can reach.
    perch(b, f, r) {
      const x = 3.3 + r.next() * 2;
      b.slab(x, f + 3, 1.8, {}); b.button(x + 0.5, f + 3, 's'); b.spot(x + 0.5, f);
      b.gate(7.6 + r.int(2) * 0.6, f, 0.6, 5, 's');
      if (r.chance(0.5)) b.solid(5.9, f, 0.8, 1 + r.int(2) * 0.5);
      b.star(x + 0.9, f + 4.4, r);
      b.tip('The switch is too high for one. Lift your partner up on your head!');
    },
    // A plate in each corner: up on the ledge for the low road, down on the ground for the high road.
    swap(b, f, r) {
      const c = 6.6 + r.next() * 0.8;
      b.solid(c, f + 2.1, 0.6, 2.9); b.gate(c, f, 0.6, 2.1, 'g');
      b.slab(3.2, f + 1.6, 1.2, {}); b.slab(4.7, f + 3, 1.4, {}); b.plate(4.9, f + 3, 'g', r.chance(0.5) ? r.int(2) : null);
      b.plate(c + 1.3, f, 'g', null);
      b.star(c - 0.7, f + 1.4, r);
      b.tip('One climbs up to the plate, the other slips under the wall.');
    },
  };
  /* How hard a level is: 0 on level 1, then a little more every level, up to 1 on level 15. Every platformer uses this for
     its ledges, gaps and speeds; levels also keep getting longer. */
  const heat = (level) => Math.max(0, Math.min(1, (level - 1) / 14));
  const EASY = ['gate', 'boost', 'hop', 'lift', 'bridge', 'perch', 'swap'];
  const ALL = [...EASY, 'split', 'trust'];

  // ---------------------------------------------------------------- Level shapes, shared by the climbing games
  const random = (seed) => { const next = rng(seed); return { next, int: (n) => Math.floor(next() * n), chance: (p) => next() < p, range: (a, b) => a + next() * (b - a), pick: (a) => a[Math.floor(next() * a.length)] }; };
  /* The order of things from the bottom up: 'room' = a puzzle room (6 high, out on the far side), 'climb' = an open space of
     any height, out on either side. from = the side you come in on (-1 left, 1 right). */
  function plan(r, rooms, { climbs = 0.75, tallest = 9 } = {}) {
    const list = []; let y = 1; let from = r.chance(0.5) ? -1 : 1; let had = 0;
    for (let k = 0; k < rooms; k++) {
      list.push({ kind: 'room', y, h: 6, from, to: -from, k }); y += 6; from = -from;
      if (k < rooms - 1 && (r.chance(climbs) || (!had && k === rooms - 2))) {
        const h = 5 + r.int(tallest - 4); const to = r.chance(0.5) ? -1 : 1;
        list.push({ kind: 'climb', y, h, from, to }); y += h; from = to; had++;
      }
    }
    list[list.length - 1].last = true;
    list.H = y;
    return list;
  }
  // Outer walls, ground and roof, and the floor of every section with its hole.
  function shell(solids, list) {
    const { H: top } = list;
    solids.push({ x: 0, y: 0, w: 1, h: top }, { x: W - 1, y: 0, w: 1, h: top }, { x: 1, y: 0, w: W - 2, h: 1 }, { x: 1, y: top - 1, w: W - 2, h: 1 });
    list.forEach((q, i) => { if (i) solids.push({ x: q.from < 0 ? 3 : 1, y: q.y - 1, w: W - 4, h: 1 }); });
  }
  // The way out of a puzzle room, drawn left to right. Rooms that need the middle step to get back only use the first two.
  function stairs(r, y, back, step, solid) {
    const kind = r.int(back ? 2 : 4);
    if (kind === 0) { step(9.6, y + 2, 1.4); step(11.3, y + 4, 1.7); } else if (kind === 1) { step(9.6, y + 2, 1.2); step(11.6, y + 3.9, 1.4); } else if (kind === 2) { step(11.2, y + 2, 1.8); step(11.3, y + 4, 1.7); } else { solid(11.2, y, 1.8, 1.9); step(11.3, y + 3.9, 1.7); }
  }

  // Can a box get from one ledge to another in one jump? Tries it with the real movement; returns the time it took, or 0.
  // It has to work in at least three different ways, so no jump ever needs a perfect take-off.
  // By bounce pad or air jet: walk in from either side, fly, and steer to the next ledge.
  function fly(L, who, a, b, env) {
    const via = a.spring || a.wind; const mid = via.x + via.w / 2 - SIZE / 2; const goal = b.x + b.w / 2 - SIZE / 2; let wins = 0; let best = 0;
    for (const x of [mid - 1.5, mid + 1.5, mid - 1.1, mid + 1.1]) {
      if (x < a.x - 0.3 || x > a.x + a.w - 0.5) continue;
      for (const late of [0, 8]) {
        const p = newPlayer({ x, y: a.y }); let up = 0;
        for (let i = 0; i < 260; i++) {
          if (up || (a.spring && p.vy > 5)) up++;
          if (a.wind && p.y > b.y + 0.1) up++;
          const to = up > late ? goal : mid; const d = to - p.x;
          step(L, p, who, { dir: Math.abs(d) < 0.12 ? 0 : Math.sign(d), jump: false }, 1 / 60, env);
          if (p.dead) break;
          if (up && p.ground) { if (Math.abs(p.y - b.y) < 0.03) { wins++; best = best || i / 60; } break; }
        }
      }
    }
    return wins >= 2 ? best : 0;
  }
  function hop(L, who, a, b, lifts = null) {
    const env = { active: hop.all, partner: null, partnerDx: 0, lifts: lifts || L.lifts.map((l) => l.y0) };
    if (a.spring || a.wind) return fly(L, who, a, b, env);
    const goal = b.x + b.w / 2 - SIZE / 2; const lo = a.x + 0.05; const hi = Math.max(lo, a.x + a.w - SIZE - 0.05);
    const near = Math.max(lo, Math.min(hi, goal)); let wins = 0; let best = 0;
    for (const x of [near, near + 1.2, near - 1.2, b.x - SIZE - 0.15, b.x + b.w + 0.15, b.x - SIZE - 0.9, b.x + b.w + 0.9, lo, hi]) {
      if (x < lo - 0.01 || x > hi + 0.01) continue;
      for (const wait of [0, 5, 9]) {
        const p = newPlayer({ x, y: a.y });
        for (let i = 0; i < 80; i++) {
          const d = goal - p.x;
          step(L, p, who, { dir: i < wait || Math.abs(d) < 0.1 ? 0 : Math.sign(d), jump: i === 0 }, 1 / 60, env);
          if (p.dead) break;
          if (i > 2 && p.ground) { if (Math.abs(p.y - b.y) < 0.03 && p.x + SIZE > b.x + 0.1 && p.x < b.x + b.w - 0.1) { best = best || (i + 1) / 60; if (++wins >= 3) return best; break; } if (p.y < Math.min(a.y, b.y) - 0.1) break; }
        }
      }
    }
    return 0;
  }
  hop.all = { has: (id) => !/^off/.test(id) };

  /* Fills an open space with a random way up. Every jump is tried out with the real movement; if one doesn't work, it is
     drawn again. q = a section from plan(). Returns the ledges in climbing order (two lists when each colour has its own way). */
  const CLIMBS = {
    ledges: 'Jump your way up, any way you like.', blocks: 'Mind your head! Go around the blocks.', shelves: 'Up you go, from side to side.',
    pillars: 'Climb the pillars.',
    planks: 'Rotten planks! They give way soon after you land, so keep moving.', movers: 'Wait for the moving platform, then ride it up.', colours: 'Everybody has their own way up. White ledges are for both.',
    springs: 'Walk onto the bounce pad and steer while you fly!', winds: 'Step into the air jet, ride it up, then lean out onto a ledge.', belts: 'The ledges are conveyor belts. Keep walking or you slide off!',
  };
  const STYLES = ['ledges', 'blocks', 'shelves', 'pillars', 'colours', 'springs', 'winds', 'belts'];
  const flat = (r, who, hard) => ({ y: 0, w: r.range(1.3 - 0.35 * hard, 2.7 - 1.2 * hard), who });
  const clash = (e, o) => Math.abs(e.y - o.y) < 0.6 && overlap(e.x - 0.15, e.x + e.w + 0.15, o.x, o.x + o.w);
  function route(r, q, style, who, other = [], hard = 0) { // ledges from the floor to the hole, not yet tested
    const end = { x: q.to < 0 ? 1 : W - 1 - 1.7, y: q.y + q.h - 2, w: 1.7, who: null };
    const out = []; const total = q.h - 2; const n = Math.max(1, Math.ceil(total / r.range(1.6 + 0.2 * hard, 1.95 + 0.15 * hard))); const rise = total / n;
    let c = end.x + 0.85; let side = q.to;
    if (style === 'pillars') { // a staircase of columns, from the hole you came in by to the one on the other side
      const cuts = [0]; for (let k = 1; k < n; k++) cuts.push(cuts[k - 1] + r.range(0.8, 1.2));
      const wide = r.range(6.8, 7.8) / cuts[n - 1];
      for (let k = 1; k < n; k++) { const w = (cuts[k] - cuts[k - 1]) * wide; const x = 11 - wide * (cuts[n - 1] - cuts[k - 1]); out.push({ x: q.to > 0 ? x : W - x - w, y: q.y + rise * k, w, who }); }
      out.push(end); return out;
    }
    for (let k = n - 1; k >= 1; k--) { // from the top down
      const e = flat(r, who, hard); e.y = q.y + rise * k;
      if (style === 'shelves') { e.w = r.range(5.5, 7.6 - hard); e.x = side < 0 ? 1 : W - 1 - e.w; side = -side; } else {
        const away = q.floor ? q.floor.x + q.floor.w / 2 - c : 0; // starting from a small ledge: don't wander off too far
        const go = Math.abs(away) > k * 2 ? Math.sign(away) : c < 3.5 ? 1 : c > W - 3.5 ? -1 : r.chance(0.5) ? 1 : -1;
        if (style === 'colours') e.w = r.range(1.2 - 0.25 * hard, 1.8 - 0.5 * hard);
        const c0 = c;
        for (let j = 0; j < 12; j++) { // the two colours keep clear of each other
          c = Math.max(1 + e.w / 2, Math.min(W - 1 - e.w / 2, c0 + (j % 3 === 2 ? -go : go) * r.range(style === 'colours' ? 0.4 : 1.6, 3.6))); e.x = c - e.w / 2;
          if (!other.some((o) => clash(e, o))) break;
        }
      }
      out.unshift(e);
    }
    out.push(end);
    return out;
  }
  function climb(r, L, q, { styles = STYLES, make = null, hard = 0 } = {}) {
    const floor = q.floor || { x: q.first ? 1 : q.from < 0 ? 3 : 1, y: q.y, w: q.first ? W - 2 : W - 4 };
    const roof = q.open ? null : { x: q.to < 0 ? 3 : 1, y: q.y + q.h, w: W - 4 };
    for (let tries = 0; tries < 60; tries++) {
      const style = tries > 45 ? 'ledges' : r.pick(q.from === q.to || q.floor ? styles.filter((x) => x !== 'pillars') : styles); const mark = [L.solids.length, L.slabs.length, L.lifts.length]; for (const k of ['springs', 'winds', 'belts']) L[k] = L[k] || [];
      const more = [L.springs.length, L.winds.length, L.belts.length];
      const undo = () => { [L.springs.length, L.winds.length, L.belts.length] = more; L.solids.length = mark[0]; L.slabs.length = mark[1]; L.lifts.length = mark[2]; };
      const lists = [route(r, q, style, style === 'colours' ? 0 : null, [], hard)]; if (style === 'colours') lists.push(route(r, q, style, 1, lists[0].slice(0, -1), hard));
      if (style === 'colours') {
        lists[1].pop(); lists[1].push(lists[0][lists[0].length - 1]);
        // Pink and blue ledges never overlap, so it's always clear whose is whose
        if (lists[0].slice(0, -1).some((e) => lists[1].slice(0, -1).some((o) => clash(e, o)))) continue;
      }
      if (style === 'movers') { // one ledge glides up and down, and does the work of two
        const list = lists[0]; if (list.length < 3) continue;
        const k = r.int(list.length - 2); list[k].glide = list[k + 1].y; list.splice(k + 1, 1);
      }
      const base = { ...floor }; const list0 = lists[0];
      if (style === 'springs') { // a pad on the floor or on a ledge throws you two steps up
        if (list0.length < 3) continue;
        const k = q.floor && q.floor.w < 2.6 ? r.int(list0.length - 2) : r.int(list0.length - 1) - 1; const e = k < 0 ? base : list0[k]; const goal = list0[k + 2];
        if (k >= 0) { const c = e.x + e.w / 2; e.w = Math.max(e.w, 2.6 - 0.4 * hard); e.x = Math.max(1, Math.min(W - 1 - e.w, c - e.w / 2)); }
        const pad = { x: Math.max(e.x + 0.1, Math.min(e.x + e.w - 1, goal.x + goal.w / 2 - 0.45 + r.range(-2, 2))), y: e.y, w: 0.9, power: bounce(goal.y - e.y + r.range(0.7, 1.1)) };
        L.springs.push(pad); e.spring = pad; list0.splice(k + 1, 1);
      }
      if (style === 'winds') { // an air jet from the floor past the first ledges
        if (list0.length < 3 || q.floor) continue;
        const k = 1 + r.int(Math.min(3, list0.length - 2)); const goal = list0[k]; const side = r.chance(0.5) ? -1 : 1; const x = side < 0 ? goal.x - 1.9 : goal.x + goal.w + 0.3;
        if (x < base.x + 0.2 || x + 1.6 > base.x + base.w - 0.2) continue;
        base.wind = { x, y: q.y, w: 1.6, h: goal.y - q.y + 0.7 }; L.winds.push(base.wind); list0.splice(0, k);
      }
      if (style === 'belts') list0.slice(0, -1).forEach((e) => { e.w = Math.min(3.4, e.w + 0.7 - 0.2 * hard); e.x = Math.min(e.x, W - 1 - e.w); L.belts.push({ x: e.x, y: e.y, w: e.w, dir: r.chance(0.5) ? 1 : -1 }); });
      const drawn = new Set();
      for (const list of lists) list.forEach((e, i) => {
        if (drawn.has(e)) return; drawn.add(e); const top = i === list.length - 1;
        if (!top && (style === 'blocks' || style === 'shelves')) { const h = style === 'blocks' ? Math.min(r.range(0.4, 1), e.y - q.y - 0.95) : 0.4; L.solids.push({ x: e.x, y: e.y - h, w: e.w, h }); } else if (!top && style === 'pillars') L.solids.push({ x: e.x, y: q.y, w: e.w, h: e.y - q.y });
        else if (e.glide) L.lifts.push({ x: e.x, w: e.w, y0: e.y, y1: e.glide, id: `glide${L.lifts.length}`, period: r.range(3.6, 5) * (1 - 0.25 * hard), phase: r.next() });
        else { const s = { x: e.x, y: e.y, w: e.w, who: e.who, need: null }; if (make && !top) make(s, style); L.slabs.push(s); }
      });
      const extra = r.int(3); // a few more ledges that lead nowhere in particular
      if (style === 'ledges') for (let i = 0; i < extra; i++) { const w = r.range(1, 2); L.slabs.push({ x: r.range(1, W - 1 - w), y: q.y + r.range(1.5, q.h - 1.6), w, who: null, need: null }); }
      let time = 0; let ok = true;
      lists.forEach((list, k) => {
        const way = [...(q.first || q.floor ? [] : [{ x: q.from < 0 ? 1.1 : W - 2.8, y: q.y - 2, w: 1.7 }]), base, ...list, ...(roof ? [roof] : [])];
        for (let i = 1; ok && i < way.length; i++) { const from = way[i - 1]; const t = hop(L, style === 'colours' ? k : 0, from.glide ? { ...from, y: from.glide } : from, way[i], from.glide ? L.lifts.map((l) => l.y1) : null); if (t) { if (!k) time += t; } else ok = false; }
      });
      if (ok) return { style, lists, time, hops: lists[0].length + 1 };
      undo();
    }
    return null;
  }

  // Where the gliding platforms are at time t (seconds), the same on both screens.
  const glide = (L, t) => L.lifts.map((l) => l.y0 + (l.y1 - l.y0) * (0.5 - 0.5 * Math.cos((t / l.period + l.phase) * 2 * Math.PI)));

  // Turns a colour a little further round the colour wheel, so every level has its own mood. White and grey stay put.
  const shifted = new Map();
  function shift(hex, deg) {
    const key = hex + Math.round(deg); if (shifted.has(key)) return shifted.get(key);
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const hi = Math.max(r, g, b); const lo = Math.min(r, g, b); const l = (hi + lo) / 2; const d = hi - lo;
    const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0; const h = !d ? 0 : hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const out = `hsl(${Math.round(h * 60 + deg + 720) % 360},${Math.round(s * 100)}%,${Math.round(l * 100)}%)`; shifted.set(key, out);
    return out;
  }

  const tone = (rgb, deg) => shift(`#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`, deg);

  const roomsFor = (stage) => (stage <= 1 ? 2 : Math.min(6, 3 + Math.floor(stage / 4)));
  function build(seed, stage = 1, forced = null) {
    const r = random(seed); const n = forced ? forced.length : roomsFor(stage); const hard = heat(stage);
    const list = plan(r, n);
    const L = {
      seed, stage, W, H: list.H, hue: r.int(12) * 30, floors: [], solids: [], slabs: [], gates: [], lifts: [],
      plates: [], buttons: [], spikes: [], stars: [], spots: [], entries: [], tips: [], pieces: [], door: null, starts: [],
    };
    // Different puzzles in every room; from stage 2 at least one is a trickier one.
    const pool = [...(stage <= 1 ? EASY : ALL)]; const chosen = forced ? [...forced] : [];
    while (chosen.length < n) chosen.push(pool.splice(r.int(pool.length), 1)[0]);
    if (!forced && stage >= 2 && !chosen.some((c) => c === 'split' || c === 'trust')) chosen[r.int(n)] = r.chance(0.5) ? 'split' : 'trust';
    shell(L.solids, list);
    list.forEach((q, i) => {
      const f = q.y; const flip = q.from > 0; const mx = (x, w) => (flip ? W - x - w : x);
      L.floors.push(f); L.entries.push({ x: mx(3.2, SIZE), y: f });
      if (q.kind === 'climb') { let way = null; while (!way) way = climb(r, L, q, { hard });
        q.style = way.style; L.pieces.push(`~${q.style}`); L.tips.push(CLIMBS[q.style]); return; }
      const id = (s) => `${s}${i}`; let back = false;
      const step = (x, y, w) => L.slabs.push({ x: mx(x, w), y, w, who: null, need: null });
      const b = {
        solid: (x, y, w, h) => L.solids.push({ x: mx(x, w), y, w, h }),
        gate: (x, y, w, h, g) => L.gates.push({ x: mx(x, w), y, w, h, id: id(g), dir: flip ? -1 : 1 }),
        backStep: () => { back = true; },
        hard,
        slim: (x, y, w, o) => { const cut = w * 0.28 * hard; b.slab(x + cut / 2, y, w - cut, o); }, // narrower on later stages
        slab: (x, y, w, o) => L.slabs.push({ x: mx(x, w), y, w, who: o.who ?? null, need: o.need ? id(o.need) : null, trust: !!o.trust, fake: !!o.fake }),
        lift: (x, y, w, h, g) => L.lifts.push({ x: mx(x, w), w, y0: y, y1: y + h, id: id(g) }),
        plate: (x, y, g, who) => L.plates.push({ x: mx(x, 1), y, w: 1, id: id(g), who }),
        button: (x, y, g) => L.buttons.push({ x: mx(x, 0.8), y, w: 0.8, id: id(g) }),
        spikes: (x, y, w) => L.spikes.push({ x: mx(x, w), y, w }),
        spot: (x, y) => L.spots.push({ x: mx(x, SIZE), y }),
        star: (cx, cy, rr) => L.stars.push({ x: mx(cx, 0), y: cy, who: [0, 1, null][rr.int(3)] }),
        tip: (t) => L.tips.push(t),
      };
      PIECES[chosen[q.k]](b, f, r);
      L.pieces.push(chosen[q.k]);
      if (i === 0) L.starts = [{ x: mx(1.3, SIZE), y: f }, { x: mx(2.3, SIZE), y: f }];
      if (q.last) { if (back) step(9.6, f + 2, 1.1); L.door = { x: mx(10.9, 2), y: f, w: 2, h: 2.4 }; } else stairs(r, f, back, step, b.solid);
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
    if (L.belts && p.ground) for (const q of L.belts) if (Math.abs(p.y - q.y) < 0.03 && overlap(p.x + 0.2, p.x + SIZE - 0.2, q.x, q.x + q.w)) p.x += q.dir * BELT * dt; // conveyor belts
    for (const s of walls) {
      if (overlap(p.y + 0.02, p.y + SIZE - 0.02, s.y, s.y + s.h) && overlap(p.x, p.x + SIZE, s.x, s.x + s.w)) {
        p.x = x0 + SIZE / 2 < s.x + s.w / 2 ? s.x - SIZE : s.x + s.w;
        p.vx = 0;
      }
    }

    // Up / down
    const jet = L.winds && L.winds.find((q) => p.x + SIZE / 2 > q.x && p.x + SIZE / 2 < q.x + q.w && p.y >= q.y - 0.1 && p.y < q.y + q.h);
    if (jet) p.vy = p.vy > GUST ? p.vy - GRAV * dt : Math.min(GUST, p.vy + 60 * dt); // an air jet carries you up
    else p.vy = Math.max(-(env.maxFall || 16), p.vy - GRAV * dt);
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

    if (L.springs && p.ground) for (const q of L.springs) if (Math.abs(p.y - q.y) < 0.03 && overlap(p.x + 0.25, p.x + SIZE - 0.25, q.x, q.x + q.w)) { // bounce pads
      p.vy = q.power; p.ground = false; p.on = null; p.coyote = 0; p.buffer = 0;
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
    W, H, SIZE, heat, GRAV, PINK, BLUE, PIECES: Object.keys(PIECES), EASY, build, step, moveLifts, newPlayer,
    under, pressing, plan, climb, shell, stairs, hop, shift, tone, random, glide, bounce, CLIMBS, CLIMB_STYLES: STYLES, touchingButton, inDoor, touchingStar, overlap, rng,
  };
});
