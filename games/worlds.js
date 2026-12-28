// Two Worlds: a co-op platformer where each player lives in their own version of the same tower.
// Each browser moves its own box; the server owns the level seed, hearts, what has been opened and the codes.
const Engine = require('../public/worlds-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function newLevel(s) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.latched = [];
  s.codes = Object.fromEntries(s.map.codes.map((c) => [c.id, { done: 0, misses: 0 }]));
  s.exit = [false, false];
  s.skip = [false, false];
}
function loseHeart(s) {
  s.hearts -= 1;
  if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
}

module.exports = {
  title: 'Two Worlds',
  blurb: 'One tower, two realities. Talk or get stuck!',
  noResign: true,
  coop: true,
  rules: [
    'You’re climbing the same tower in two different worlds. Pink lives in the ☀️ sun world, blue in the 🌙 moon world. You see your partner only as a ghost, and you can’t see their walls, pits or buttons.',
    'So talk! Tell each other what you see. A call or the chat is part of the game.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Buttons usually change your partner’s world: they open doors and build platforms over there. Whatever gets opened stays open.',
    'Codes: the sign by your door shows a symbol, but the blocks are in your partner’s world. Tell them what you see, and they jump up into the right block. Apples stand for a number, and colours for their name.',
    'Several signs together must be entered from left to right.',
    'Platforms with a “?” may be fake. Only your partner can see which of yours are real (✓).',
    'Green pads bounce you high, air jets carry you up (lean out onto a ledge), and conveyor belts push you along.',
    `You share ${HEARTS} hearts. A wrong block or a fall on the spikes costs one. After a wrong block the code changes; after a fall you restart that floor.`,
    'Get both of you into the door at the top to finish the level and win a heart back.',
    'Every level is a little harder than the last: narrower ledges and longer codes.',
    'Every level is randomly generated, and they get taller. If you both tap 🔀, you get a different one.',
  ],

  levels: true,
  create(_round, _now, _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, winner: null, over: false };
    newLevel(s);
    return s;
  },

  view(s) {
    return {
      level: s.level, seed: s.seed, hearts: s.hearts, maxHearts: HEARTS, latched: s.latched, codes: s.codes,
      exit: s.exit, skip: s.skip, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, flags, vx, vy, dir, rel], n: [clock], seed }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    if (!data || data.seed !== s.seed) return null;
    const live = clean(data);
    return live && { ...live, seed: s.seed };
  },

  act(s, idx, a = {}) {
    if (s.over) return 'This trip is over.';
    if (a.seed !== s.seed) return { quiet: true }; // about a level we've already left
    switch (a.type) {
      case 'button':
        if (!s.map.worlds[idx].buttons.some((b) => b.id === a.id)) return 'No such button in your world.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched.push(a.id);
        return null;
      case 'block': { // jumped into a symbol
        const code = s.map.codes.find((c) => c.id === a.id);
        if (!code || code.reader === idx || !code.blocks.some((b) => b.sym === a.sym)) return 'No such block in your world.';
        const c = s.codes[a.id];
        if (s.latched.includes(a.id) || a.misses !== c.misses) return { quiet: true };
        if (Engine.answer(s.map, code, c.misses)[c.done] === a.sym) {
          c.done += 1;
          if (c.done === code.len) s.latched.push(a.id);
        } else {
          c.done = 0;
          c.misses += 1;
          loseHeart(s);
        }
        return null;
      }
      case 'die':
        s.exit[idx] = false;
        loseHeart(s);
        return null;
      case 'exit':
        s.exit[idx] = !!a.on;
        if (s.exit[0] && s.exit[1]) {
          s.level += 1;
          s.hearts = Math.min(HEARTS, s.hearts + 1);
          newLevel(s);
        }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newLevel(s);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
