// Flood Escape: a co-op climb with rising water. Each browser moves its own box and reports drowning;
// the server owns the level seed, the clock the water runs on, hearts, valves and who is in the airlock.
const Engine = require('../public/flood-engine');

const HEARTS = 5;

function restart(s, now) { // both back to the bottom, water back down
  s.attempt += 1;
  s.startedAt = now;
  s.latched = [];
  s.exit = [false, false];
}
function newLevel(s, now) {
  s.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  s.map = Engine.build(s.seed, s.level);
  s.skip = [false, false];
  s.drowned = null;
  restart(s, now);
}

module.exports = {
  title: 'Flood Escape',
  blurb: 'Climb together before the water gets you!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, and your submarine is flooding! Climb deck by deck and get both of you into the airlock at the top before the water does.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    `The water waits ${Engine.CALM} seconds, then never stops rising. You can wade through it slowly, but stay under for more than a moment and you drown.`,
    'Valves: stand on both at the same time to open the door AND pump the water back down.',
    'Hatches, bridges and the plate lift only work while someone stands on their plate, so take turns helping each other. Hatches never stop you going back.',
    'The buddy lift only starts with both of you on board.',
    'High walls: jump from your partner’s head, then hit the red switch to drop a ladder.',
    'Pink bars hold only pink, blue bars hold only blue.',
    `You share ${HEARTS} hearts. If either of you drowns you lose one, and you both start the level again. Escaping gives one back.`,
    'Every level is randomly generated. They get taller and the water gets faster. If you both tap 🔀, you get a different one.',
  ],

  create(_round, now = Date.now()) {
    const s = { level: 1, hearts: HEARTS, attempt: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      level: s.level, seed: s.seed, attempt: s.attempt, elapsed: now - s.startedAt, hearts: s.hearts, maxHearts: HEARTS,
      latched: s.latched, exit: s.exit, skip: s.skip, drowned: s.drowned, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, onGround], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    const p = data && data.p;
    if (!Array.isArray(p) || data.seed !== s.seed || data.attempt !== s.attempt || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    return { p: [p[0], p[1], p[2] ? 1 : 0], seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This escape is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // about an earlier attempt
    switch (a.type) {
      case 'latch': // a red switch, or a pair of valves / buddy-lift ends
        if (![...s.map.buttons, ...s.map.syncs].some((b) => b.id === a.id)) return 'Unknown switch.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched.push(a.id);
        return null;
      case 'drown':
        s.hearts -= 1;
        s.drowned = idx;
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else restart(s, now);
        return null;
      case 'exit':
        s.exit[idx] = !!a.on;
        if (s.exit[0] && s.exit[1]) {
          s.level += 1;
          s.hearts = Math.min(HEARTS, s.hearts + 1);
          newLevel(s, now);
        }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newLevel(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
