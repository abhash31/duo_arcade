// Monster Maze: two boxes in a pitch-dark random maze, and a monster that hears them.
// Each browser moves its own box. The server owns the maze seed, hearts, keys and the monster: it walks the monster from cell to
// cell and always tells both browsers the next step before it starts, so both of you meet it in the same place.
const E = require('../public/maze-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5; const QUIET = { quiet: true };
const SHOUT_EVERY = 4000; const SILENT = 1500; // no word from a phone for this long: the monster waits
const SAYS = ['here', 'exit', 'help'];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function sleep(s, m, ms, nap) { m.goal = null; m.why = null; m.prey = null; m.sniff = 0; m.steps = [{ i: m.i, n: ++s.count, from: m.home, to: m.home, at: ms, dur: nap, mode: 'sleep' }]; }
function newLevel(s, now) {
  s.map = fresh(s, (seed) => E.build(seed, s.level));
  s.startedAt = now; s.keys = s.map.keys.map(() => false); s.out = [false, false]; s.skip = [false, false]; s.slip = null; s.shout = null; s.shoutAt = [-1e9, -1e9]; s.caughtAt = -1e9; s.dirty = false;
  s.who = [0, 1].map((i) => ({ ...E.at(s.map, s.map.starts[i]), c: s.map.starts[i], run: false, seen: -1e9, safe: 0 }));
  s.monsters = s.map.lairs.map((home, i) => { const m = { i, home, slow: i ? 0.85 : 1 }; sleep(s, m, 0, s.map.nap * 1000 * (i ? 1.8 : 1)); return m; });
}
// After a catch they fall asleep somewhere new: far from the start, from your partner and from each other
function newBeds(s, idx) {
  const L = s.map; const from = [L.starts[idx], s.who[1 - idx].c].map((c) => E.distances(L, c)); const beds = [];
  for (const m of s.monsters) {
    const room = (c) => Math.min(...from.map((f) => f[c]), ...beds.map((b) => E.span(L, b, c) * 2)); const all = from[0].map((d, c) => c).filter((c) => from[0][c] < Infinity && !L.holes.includes(c) && c !== L.exit).sort((a, b) => room(b) - room(a));
    m.home = pick(all.slice(0, Math.ceil(all.length / 8))); beds.push(m.home);
  }
}

// ---------------------------------------------------------------- The monster
function sees(L, from, to, reach) {
  if (from === to) return true;
  for (let d = 0; d < 4; d++) { let c = from; for (let k = 0; k < reach && E.isOpen(L, c, d); k++) { c = E.near(L, c, d); if (c === to) return true; } }
  return false;
}
// A noise: every monster close enough goes to have a look. A shout beats everything, even someone right in front of it.
function noise(s, c, reach, why) {
  for (const m of s.monsters) {
    const last = m.steps[m.steps.length - 1]; if (last.mode === 'sleep' || E.span(s.map, last.to, c) > reach) continue;
    if (why === 'shout' || (m.why !== 'shout' && m.why !== 'see' && !(m.why === 'hear' && E.span(s.map, last.to, c) > E.span(s.map, last.to, m.goal)))) { // it sticks with the nearer sound
      m.goal = c; m.why = why; if (why === 'shout') m.prey = null; }
  }
}
function plan(s, m, now) { // the next step of one monster
  const L = s.map; const here = m.steps[m.steps.length - 1].to;
  if (m.goal === here) { if (m.why) m.sniff = m.why === 'shout' ? 3 : 2; m.goal = null; m.why = null; m.prey = null; }
  if (m.why !== 'shout') { // someone in a straight line, not hidden in the grass
    const prey = s.who.map((p, i) => ({ p, i })).filter(({ p, i }) => now > p.safe && sees(L, here, p.c, L.sees) && !(L.grass.includes(p.c) && !p.run && !(m.prey === i && E.span(L, here, p.c) <= 1)));
    prey.sort((a, b) => E.span(L, here, a.p.c) - E.span(L, here, b.p.c));
    if (prey.length) { const { p } = prey[0]; const gap = (c) => Math.hypot(E.at(L, c).x - p.x, E.at(L, c).y - p.y); m.goal = p.c === here ? E.exits(L, here).map((d) => E.near(L, here, d)).sort((a, b) => gap(a) - gap(b))[0] : p.c; // in the same cell but out of reach: step towards them
      m.prey = prey[0].i; m.why = 'see'; m.sniff = 0; }
  }
  const mode = m.why === 'see' ? 'rush' : m.why ? 'hunt' : 'roam';
  if (m.sniff > 0 && !m.why) { m.sniff--; return { from: here, to: here, dur: 450, mode: 'sniff' }; } // lost you: it looks around for a moment
  if (m.goal === null || m.goal === here) {
    const all = Array.from({ length: L.w * L.h }, (_, c) => c).filter((c) => c !== here && !L.solid[c] && !L.holes.includes(c));
    const some = [pick(all), pick(all), pick(all), pick(all)]; // mostly anywhere, but it has a feeling for where you are
    if (Math.random() < L.nose) some.sort((a, b) => Math.min(...s.who.map((p) => E.span(L, a, p.c))) - Math.min(...s.who.map((p) => E.span(L, b, p.c))));
    if (m.goal !== here) m.goal = some[0]; else return { from: here, to: here, dur: 300, mode: 'sniff' };
  }
  const dist = E.distances(L, m.goal); let to = here; for (const d of E.exits(L, here)) { const n = E.near(L, here, d); if (dist[n] < dist[to]) to = n; }
  if (to === here) { m.goal = null; m.why = null; return { from: here, to: here, dur: 300, mode: 'sniff' }; }
  return { from: here, to, dur: Math.round((E.CELL / (L[mode] * m.slow)) * 1000), mode };
}

const open = (s) => s.keys.every(Boolean);
function nextLevel(s, now) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); newLevel(s, now); }

module.exports = {
  title: 'Monster Maze',
  blurb: 'Lost in the dark, with a monster. Shout to find each other, but it hears you too!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, lost in a pitch-dark maze. Find the exit 🚪 and stand on it together to escape.',
    'It’s completely dark. You only feel what’s right next to you. Places you’ve been stay on your own map as faint lines.',
    '📣 SHOUT (or Space) tells your partner where you are: an arrow shows them the way for a few seconds. The echo also shows you the walls around you for a moment.',
    'But the monster hears it too, and it comes to look. Shout, then get away from there!',
    'Your shout says what matters most: “I’m here”, “I found the exit” or “Help”.',
    'When you two meet, you share your maps, so each of you knows everything the other has explored.',
    'Move with the round pad (or the arrow keys). Hold RUN (or Shift) to go faster than the monster, but it hears you running. Walking is silent.',
    'You can’t see the monster until it’s close. Red ripples are its footsteps, and the red glow means it’s near. If it’s after you: run, turn corners, then walk. Your partner can shout to pull it away from you.',
    `You share ${HEARTS} hearts. If it gets you, you lose one and wake up back at your start, while the monster naps somewhere else. Every escape gives a heart back.`,
    'Later the exit is locked until one of you finds the golden keys. If you’re lost for a long time, you start to feel a breeze 🍃 from the exit.',
    'Every maze is random and they never run out. They get bigger, and the monster gets faster and hears better. Something new joins on every level up to level 7.',
    'If you both tap 🔀, you get a different maze.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, count: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      seed: s.seed, level: s.level, hearts: s.hearts, maxHearts: HEARTS, keys: s.keys, out: s.out, skip: s.skip, slip: s.slip, shout: s.shout && { ...s.shout, age: now - s.shoutAt[s.shout.by] },
      elapsed: now - s.startedAt, steps: s.monsters.map((m) => m.steps), turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates, passed on to the partner. The monster listens in, and keys and the exit are noticed right here.
  cleanLive(s, data, idx, now = Date.now()) {
    if (!data || data.seed !== s.seed) return null;
    const live = clean(data); if (!live) return null;
    const p = s.who[idx]; const L = s.map;
    if (p) {
      const [x, y, flags] = live.p; const c = E.cellAt(L, x, y); const stepped = c !== p.c;
      Object.assign(p, { x, y, c, run: !!(flags & 4), seen: now });
      if (now > p.safe) { if (p.run) noise(s, c, L.hears, 'hear'); else if (stepped && L.creaks.includes(c)) noise(s, c, L.hears * 1.5, 'hear'); }
      const on = (cell) => { const q = E.at(L, cell); return Math.abs(q.x - x) + Math.abs(q.y - y) < 0.8; };
      L.keys.forEach((k, i) => { if (!s.keys[i] && on(k)) { s.keys = s.keys.map((g, j) => g || j === i); s.dirty = true; } });
      const out = open(s) && on(L.exit); if (out !== s.out[idx]) { s.out = s.out.map((o, i) => (i === idx ? out : o)); s.dirty = true; }
    }
    return { ...live, seed: s.seed };
  },

  // Called many times a second. Returns the monsters' new steps for both browsers, or null.
  beat(s, now = Date.now()) {
    if (s.over || s.who.some((p) => now - p.seen > SILENT)) return null; // someone's phone is locked or gone
    const list = [];
    for (const m of s.monsters) {
      const last = m.steps[m.steps.length - 1]; const ms = now - s.startedAt;
      if (ms < last.at + last.dur * (last.mode === 'sleep' ? 1 : 0.4)) continue;
      const { from, to, dur, mode } = plan(s, m, now); const step = { i: m.i, n: ++s.count, from, to, at: Math.max(last.at + last.dur, ms + (last.mode === 'sleep' ? 150 : 0)), dur, mode };
      m.steps = [...m.steps.slice(-2), step]; list.push(step);
    }
    return list.length ? { seed: s.seed, m: list, ms: now - s.startedAt } : null;
  },

  // Something was found, or you are both on the exit: everybody gets the news
  changed(s, now = Date.now()) {
    if (s.over || !s.dirty) return false;
    s.dirty = false; if (s.out[0] && s.out[1]) nextLevel(s, now);
    return true;
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This game is over.';
    if (a.seed !== s.seed) return QUIET; // from the maze before
    switch (a.type) {
      case 'shout': {
        if (now - s.shoutAt[idx] < SHOUT_EVERY - 200) return QUIET;
        const { c } = s.who[idx]; s.shoutAt[idx] = now; s.shout = { n: ++s.count, by: idx, c, say: SAYS.includes(a.say) ? a.say : 'here' };
        noise(s, c, s.map.shout, 'shout');
        return null;
      }
      case 'caught': {
        const again = now - s.caughtAt < 1500; // both at once costs one heart
        s.who[idx].safe = now + 3000; s.out = [...s.out]; s.out[idx] = false;
        if (again) return QUIET;
        s.caughtAt = now; s.hearts -= 1; s.slip = { n: ++s.count, by: idx };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; return null; } // co-op: nobody wins or loses alone
        newBeds(s, idx); for (const m of s.monsters) sleep(s, m, now - s.startedAt, s.map.nap * 1000);
        return null;
      }
      case 'skip':
        s.skip = [...s.skip]; s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newLevel(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
