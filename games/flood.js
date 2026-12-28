// Flood Escape: a co-op climb with rising water. Each browser moves its own box and reports drowning;
// the server owns the level seed, the clock the water runs on, hearts, rope ladders and who is in the airlock.
const Engine = require('../public/flood-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function restart(s, now) { // both back to the bottom, water back down
  s.attempt += 1;
  s.startedAt = now;
  s.latched = [];
  s.exit = [false, false];
}
function newLevel(s, now) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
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
    'You’re the pink box and the blue box, and your submarine is flooding! Climb up the shaft and get both of you into the airlock at the top before the water does.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'The water starts to rise as soon as the level starts, and it never stops. You can wade through it slowly, but stay under for more than a moment and you drown.',
    'There’s nothing to open or switch off. Just climb!',
    'High shelves: jump from your partner’s head. As soon as one of you is up, a rope ladder drops down for the other.',
    'Pink ledges hold only pink, blue ledges hold only blue. White ones are for both.',
    'Brown planks are rotten: they give way soon after you land, and come back a little later. Yellow platforms glide up and down.',
    'Green pads bounce you high, air jets carry you up (lean out onto a ledge), and conveyor belts push you along.',
    `You share ${HEARTS} hearts. If either of you drowns you lose one, and you both start the level again. Escaping gives one back.`,
    'Every level is a little harder than the last: narrower ledges, planks that drop sooner and faster water.',
    'Every level is randomly generated. They get taller and the water gets faster. If you both tap 🔀, you get a different one.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, attempt: 0, winner: null, over: false };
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
  // Position updates: { p: [x, y, flags, vx, vy, dir, rel], n: [clock], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    if (!data || data.seed !== s.seed || data.attempt !== s.attempt) return null;
    const live = clean(data);
    return live && { ...live, seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This escape is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // about an earlier attempt
    switch (a.type) {
      case 'latch': // someone got up on a high shelf: the rope ladder drops
        if (!s.map.buttons.some((b) => b.id === a.id)) return 'Unknown ladder.';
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
