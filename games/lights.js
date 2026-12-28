// Lights Out: a co-op cave crossing with one lantern. Each browser moves its own box;
// the server owns the cave's seed, hearts, switches, who carries the lantern and who is at the exit.
const Engine = require('../public/lights-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function restart(s) { // both back to the cave mouth
  s.attempt += 1;
  s.latched = [];
  s.exit = [false, false];
  s.lamp = 0;
  s.passes = 0;
}
function newCave(s) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.cave));
  s.skip = [false, false];
  s.slip = null;
  restart(s);
}

module.exports = {
  title: 'Lights Out',
  blurb: 'A dark cave, and one lantern to share.',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, lost in a pitch-black cave with a single lantern. Reach the exit door on the far right together.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Walk into your partner to hand over the lantern 🏮. Step apart before you can hand it back.',
    '💛 Yellow crystals only hold you while the lantern lights them. Cross them together: if the lantern runs ahead, the ledge under your partner disappears!',
    '💜 Moonstones are the opposite: they only hold you in the dark. The one with the lantern must stay well back. Pink and blue moonstones only hold that colour.',
    '👀 Shades grab anyone who is in the dark. Stay inside the light while you walk through them.',
    '☀️ A sun crystal opens its gate while the lantern shines on it. Once through, your partner can stand on the plate to let you in.',
    'High walls: jump from your partner’s head, then hit the red switch.',
    'Green pads bounce you over high walls. Conveyor belts push you along, or back, even in the dark!',
    `You share ${HEARTS} hearts. Falling on the spikes or being grabbed by a shade costs one, and you both start the cave again. Finishing a cave gives one back.`,
    'Every level is a little harder than the last: the lantern slowly gets dimmer and the crystals get smaller.',
    'Every cave is randomly generated, and they get longer. If you both tap 🔀, you get a different one.',
  ],

  levels: true,
  create(_round, _now, _custom, saved = null) {
    const s = { cave: saved ? saved.level : 1, keep: saved, hearts: HEARTS, attempt: 0, winner: null, over: false };
    newCave(s);
    return s;
  },

  view(s) {
    return {
      cave: s.cave, seed: s.seed, attempt: s.attempt, hearts: s.hearts, maxHearts: HEARTS, latched: s.latched, lamp: s.lamp, passes: s.passes,
      exit: s.exit, skip: s.skip, slip: s.slip, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, flags, vx, vy, dir, rel], n: [clock], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    if (!data || data.seed !== s.seed || data.attempt !== s.attempt) return null;
    const live = clean(data);
    return live && { ...live, seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}) {
    if (s.over) return 'This trip is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // from before the last fall
    switch (a.type) {
      case 'pass': // only whoever carries the lantern can hand it over, once per meeting
        if (s.lamp !== idx || a.n !== s.passes) return { quiet: true };
        s.lamp = 1 - idx;
        s.passes += 1;
        return null;
      case 'switch':
        if (!s.map.buttons.some((b) => b.id === a.id)) return 'Unknown switch.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched.push(a.id);
        return null;
      case 'slip':
        s.hearts -= 1;
        s.slip = { by: idx, how: a.how === 'shade' ? 'shade' : 'spikes' };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else restart(s);
        return null;
      case 'exit':
        s.exit[idx] = !!a.on;
        if (s.exit[0] && s.exit[1]) {
          s.cave += 1;
          s.hearts = Math.min(HEARTS, s.hearts + 1);
          newCave(s);
        }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newCave(s);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
