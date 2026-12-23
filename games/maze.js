// Monster Maze: two boxes in a random maze, seen from above, and a monster that hears you run.
// Each browser moves its own box. The server owns the maze seed, hearts, keys and the monster: it walks the monster from cell to
// cell and always tells both browsers the next step before it starts, so both of you see it in the same place.
const E = require('../public/maze-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5; const QUIET = { quiet: true };
const SHOUT_EVERY = 5000; const SILENT = 1500; // no word from a phone for this long: the monster waits
const pick = (list) => list[Math.floor(Math.random() * list.length)];

function sleep(s, m, ms, nap) { m.goal = null; m.why = null; m.prey = null; m.steps = [{ i: m.i, n: ++s.count, from: m.home, to: m.home, at: ms, dur: nap, mode: 'sleep' }]; }
function newLevel(s, now) {
  s.map = fresh(s, (seed) => E.build(seed, s.level));
  s.startedAt = now; s.keys = [false, false]; s.out = [false, false]; s.skip = [false, false]; s.slip = null; s.shout = null; s.shoutAt = [-1e9, -1e9]; s.caughtAt = -1e9;
  s.who = [0, 1].map((i) => ({ ...E.at(s.map, s.map.starts[i]), c: s.map.starts[i], run: false, seen: -1e9, safe: 0 }));
  s.monsters = s.map.lairs.map((home, i) => { const m = { i, home, slow: i ? 0.85 : 1 }; sleep(s, m, 0, s.map.nap * 1000 * (i ? 1.8 : 1)); return m; });
}

// After a catch they fall asleep somewhere new: far from the start, from your partner and from each other
function newBeds(s, idx) {
  const L = s.map; const from = [L.starts[idx], E.inCage(L, s.who[1 - idx].c) ? L.exit : s.who[1 - idx].c].map((c) => E.distances(L, c)); const beds = [];
  for (const m of s.monsters) {
    const room = (c) => Math.min(...from.map((f) => f[c]), ...beds.map((b) => span(L, b, c) * 2)); const all = from[0].map((d, c) => c).filter((c) => from[0][c] < Infinity && !L.holes.includes(c)).sort((a, b) => room(b) - room(a));
    m.home = pick(all.slice(0, Math.ceil(all.length / 8))); beds.push(m.home);
  }
}

// ---------------------------------------------------------------- The monster
function sees(L, from, to, reach) {
  if (from === to) return true;
  for (let d = 0; d < 4; d++) { let c = from; for (let k = 0; k < reach && E.isOpen(L, c, d); k++) { c = E.near(L, c, d); if (E.inCage(L, c)) break; if (c === to) return true; } }
  return false;
}
const span = (L, a, b) => Math.hypot((a % L.w) - (b % L.w), Math.floor(a / L.w) - Math.floor(b / L.w)); // in cells
// A noise: every monster close enough goes to have a look. A shout beats everything, even someone it can see.
function noise(s, c, reach, why, now) {
  if (E.inCage(s.map, c)) c = E.near(s.map, c, s.map.keys.find((k) => k.c === c).door);
  for (const m of s.monsters) {
    const last = m.steps[m.steps.length - 1]; if (last.mode === 'sleep' || span(s.map, last.to, c) > reach) continue;
    if (why === 'shout' || (now > (m.bored || 0) && m.why !== 'shout' && m.why !== 'see')) { m.goal = c; m.why = why; if (why === 'shout') m.prey = null; }
  }
}
function plan(s, m, now) { // the next step of one monster
  const L = s.map; const last = m.steps[m.steps.length - 1]; const here = last.to; const ms = now - s.startedAt;
  const door = L.keys.some((k) => k.caged && E.near(L, k.c, k.door) === here && s.who.some((p) => p.c === k.c || p.c === here));
  if (door && m.why !== 'shout' && now > (m.bored || 0) && !s.who.some((p) => p.c === here && now > p.safe && Math.hypot(p.x - E.at(L, here).x, p.y - E.at(L, here).y) < 0.7)) { m.bored = now + 6000; m.goal = null; m.why = null; m.prey = null; m.sniff = 1; } // you slipped into a cage: it gives up and wanders off
  if (m.goal === here) { if (m.why === 'shout' || m.why === 'see' || m.why === 'hear') m.sniff = 2; m.goal = null; m.why = null; m.prey = null; }
  if (m.why !== 'shout' && now > (m.bored || 0)) { // someone in a straight line, not hidden in the grass
    const prey = s.who.map((p, i) => ({ p, i })).filter(({ p, i }) => now > p.safe && !E.inCage(L, p.c) && sees(L, here, p.c, L.sees) && !(L.grass.includes(p.c) && !p.run && !(m.prey === i && span(L, here, p.c) <= 1)));
    prey.sort((a, b) => span(L, here, a.p.c) - span(L, here, b.p.c));
    if (prey.length) { m.goal = prey[0].p.c; m.prey = prey[0].i; m.why = 'see'; m.sniff = 0; }
  }
  const mode = m.why === 'see' ? 'rush' : m.why ? 'hunt' : 'roam';
  if (m.sniff > 0 && !m.why) { m.sniff--; return { from: here, to: here, dur: 450, mode: 'sniff' }; } // lost you: it looks around for a moment
  if (m.goal === null || m.goal === here) {
    const all = Array.from({ length: L.w * L.h }, (_, c) => c).filter((c) => c !== here && !L.solid[c] && !E.inCage(L, c) && !L.holes.includes(c));
    const some = [pick(all), pick(all), pick(all), pick(all)]; // mostly anywhere, but it has a feeling for where you are
    const smell = s.who.filter((p) => !E.inCage(L, p.c)); if (now < (m.bored || 0)) some.sort((a, b) => span(L, here, b) - span(L, here, a)); else if (smell.length && Math.random() < L.nose) some.sort((a, b) => Math.min(...smell.map((p) => span(L, a, p.c))) - Math.min(...smell.map((p) => span(L, b, p.c)))); // not when you are in a cage, or it would wait at the door
    if (m.goal !== here) m.goal = some[0]; else return { from: here, to: here, dur: 300, mode: 'sniff' };
  }
  const dist = E.distances(L, m.goal); let to = here; for (const d of E.exits(L, here)) { const n = E.near(L, here, d); if (dist[n] < dist[to]) to = n; }
  if (to === here) { m.goal = null; m.why = null; return { from: here, to: here, dur: 300, mode: 'sniff' }; }
  return { from: here, to, dur: Math.round((E.CELL / (L[mode] * m.slow)) * 1000), mode, ms };
}

module.exports = {
  title: 'Monster Maze',
  blurb: 'It hears you run. One lures the monster, the other grabs the key!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, lost in a maze with a monster. Get both keys, then stand on the exit together.',
    'Move with the round pad (or the arrow keys). Hold RUN (or Shift) to go faster than the monster.',
    'The monster hears you when you run. The faint circle around you shows how far the sound goes. Walking makes no sound.',
    'It also sees you if nothing is between you in a straight corridor. Then run, turn corners, and walk once it has lost you.',
    '📣 SHOUT (or Space) calls the monster to where you are, even if it’s chasing your partner. Use it to save them or to lure it away.',
    'Pink takes the pink key, blue takes the blue key. A caged key opens only while your partner stands on the plate in their colour. You can always walk out of a cage.',
    `You share ${HEARTS} hearts. If the monster gets you, it costs one, you go back to the start and it falls asleep somewhere else. You keep your keys. Every escape gives a heart back.`,
    'Tall grass hides you unless you run. Creaky floors make noise even if you walk. The monster can’t use tunnels or shutters.',
    'Every maze is random and they never run out. They get bigger, and the monster gets faster and hears better. Something new joins on every level up to level 7.',
    'If you both tap 🔀, you get a different maze.',
  ],

  create(_round, now = Date.now()) {
    const s = { level: 1, hearts: HEARTS, count: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      seed: s.seed, level: s.level, hearts: s.hearts, maxHearts: HEARTS, keys: s.keys, out: s.out, skip: s.skip, slip: s.slip, shout: s.shout, wait: s.shoutAt.map((t) => Math.max(0, t + SHOUT_EVERY - now)),
      elapsed: now - s.startedAt, steps: s.monsters.map((m) => m.steps), turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates, passed on to the partner. The monster listens in.
  cleanLive(s, data, idx, now = Date.now()) {
    if (!data || data.seed !== s.seed) return null;
    const live = clean(data); if (!live) return null;
    const p = s.who[idx];
    if (p) {
      const [x, y, flags] = live.p; const c = E.cellAt(s.map, x, y); const stepped = c !== p.c;
      Object.assign(p, { x, y, c, run: !!(flags & 4), seen: now });
      if (now > p.safe) { if (p.run) noise(s, c, s.map.hears, 'hear', now); else if (stepped && s.map.creaks.includes(c)) noise(s, c, s.map.hears * 1.5, 'hear', now); }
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

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This game is over.';
    if (a.seed !== s.seed) return QUIET; // from the maze before
    switch (a.type) {
      case 'key':
        if (s.keys[idx]) return QUIET;
        s.keys = [...s.keys]; s.keys[idx] = true;
        return null;
      case 'shout': {
        if (now - s.shoutAt[idx] < SHOUT_EVERY - 200) return QUIET;
        const { c } = s.who[idx]; s.shoutAt[idx] = now; s.shout = { n: ++s.count, by: idx, c };
        noise(s, c, s.map.shout, 'shout', now);
        return null;
      }
      case 'exit':
        s.out = [...s.out]; s.out[idx] = !!a.on && s.keys[0] && s.keys[1];
        if (s.out[0] && s.out[1]) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); newLevel(s, now); }
        return null;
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
