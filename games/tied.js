// Tied Together: a co-op rope puzzle. Two boxes on one rope, going through random levels from left to right.
// Each browser moves its own box; the server owns the level seed, the clock for the blades, hearts, keys, buttons,
// the last checkpoint and who is at the door.
const Engine = require('../public/tied-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function restart(s) { // both back to the last checkpoint; keys and buttons are kept
  s.attempt += 1;
  s.at = [s.room, s.room]; // how far each of you has come during this attempt
  s.door = [false, false];
}
function newLevel(s, now) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.room = 0;
  s.keys = [false, false]; // pink's and blue's
  s.latched = [];
  s.skip = [false, false];
  s.slip = null;
  s.startedAt = now;
  restart(s);
}

module.exports = {
  title: 'Tied Together',
  blurb: 'One rope, two keys, one door. Hang on to each other!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, tied together with one short rope. Find both keys, then go through the door together.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Whoever stands on something holds the other one’s weight. So step off an edge and dangle: that’s how you reach keys and buttons down in a pit. If nobody is standing, you both fall!',
    'While you hang: ◀ ▶ to swing, and hold JUMP to climb up the rope.',
    'Or let your partner do the work: when they walk away from the edge, they haul you up. They can also carry you along underneath a bridge.',
    'Pink keys are for pink, blue keys for blue. The bars in that room open as soon as you have the key.',
    'Pink ledges and bridges hold only pink, blue ones hold only blue. White ones are for both.',
    'Too high or too wide? Jump from your partner’s head.',
    'Bars with a plate stay open only while somebody stands on it. Round blades hurt, so wait for the right moment.',
    `You share ${HEARTS} hearts. Thorns and blades cost one, and you both go back to the last flag 🚩. Keys and buttons stay done. Finishing a level gives a heart back.`,
    'Every level is randomly generated, and they get longer. If you both tap 🔀, you get a different one.',
    'Every level is a little harder than the last: smaller stones, faster blades, higher walls and more rooms.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, attempt: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      seed: s.seed, attempt: s.attempt, level: s.level, room: s.room, hearts: s.hearts, maxHearts: HEARTS, keys: s.keys, latched: s.latched,
      door: s.door, elapsed: now - s.startedAt, skip: s.skip, slip: s.slip, turn: null, winner: s.winner, over: s.over,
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
    if (s.over) return 'This game is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // from before the last fall
    switch (a.type) {
      case 'flag': // "I'm in room i"
        if (!Number.isInteger(a.i) || a.i <= s.at[idx] || a.i >= s.map.rooms.length) return { quiet: true };
        s.at[idx] = a.i;
        if (Math.min(...s.at) <= s.room) return { quiet: true };
        s.room = Math.min(...s.at);
        return null;
      case 'key': // you can only ever pick up your own
        if (s.keys[idx]) return { quiet: true };
        s.keys = [...s.keys]; s.keys[idx] = true;
        return null;
      case 'latch':
        if (!s.map.buttons.some((b) => b.id === a.id)) return 'Unknown button.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched = [...s.latched, a.id];
        return null;
      case 'door':
        if (!s.keys[0] || !s.keys[1]) return { quiet: true };
        s.door = [...s.door]; s.door[idx] = !!a.on;
        if (s.door[0] && s.door[1]) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); newLevel(s, now); }
        return null;
      case 'slip':
        s.hearts -= 1;
        s.slip = { by: idx, how: a.how === 'blade' ? 'blade' : 'thorns' };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else restart(s);
        return null;
      case 'skip':
        s.skip = [...s.skip]; s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newLevel(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
