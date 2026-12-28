// Rooftop Run: a co-op parkour chase. Two boxes flee over random rooftops from left to right, with the police behind them.
// Each browser moves its own box; the server owns the level seed, the clocks, the police, hearts, switches and checkpoints.
const Engine = require('../public/chase-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;
const QUIET = { quiet: true };
const tau = (s, now) => (now - s.zero) / 1000; // chase time: where the police are on their route

function restart(s, now) { // both back to the last checkpoint, with the police a few seconds behind; switches are kept
  s.attempt += 1;
  s.at = [s.room, s.room];
  s.van = [false, false];
  s.zero = now - (Engine.timeAt(s.map, s.room, s.latched) - s.map.grace) * 1000;
}
function newLevel(s, now) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.room = 0; s.latched = []; s.skip = [false, false]; s.slip = null; s.startedAt = now; s.alarmAt = 0;
  restart(s, now);
}

module.exports = {
  title: 'Rooftop Run',
  blurb: 'The police are right behind you. Run, climb and boost each other to the van!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, and the police are after you! Run over the roofs from left to right and get both of you into the getaway van.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'The police never stop. The bar at the top shows how close they are. If they reach either of you, you’re both caught.',
    'You can’t escape alone. High walls: jump from your partner’s head, then hit the red switch to drop the ladder.',
    'Steel doors and bridges only work while someone stands on a plate. Hold it for your partner, then they hold it for you.',
    `See a yellow lever up high? It’s optional. Boost your partner up to it, and a barricade holds the police up for ${Engine.STALL} seconds.`,
    'Barrels knock you back. If the helicopter’s light finds you, the police speed up, so hide under the water tanks.',
    'Pink signs hold only pink, blue signs hold only blue. Rotten planks break soon after you land on them.',
    `You share ${HEARTS} hearts. Being caught or falling into the street costs one, and you both go back to the last flag 🚩. Reaching the van gives a heart back.`,
    'Every level is randomly generated and a little harder than the last: longer, with a faster police force. A new obstacle joins on every level up to level 7.',
    'If you both tap 🔀, you get a different level.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, attempt: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      seed: s.seed, attempt: s.attempt, level: s.level, room: s.room, hearts: s.hearts, maxHearts: HEARTS, latched: s.latched, van: s.van,
      elapsed: now - s.startedAt, chase: now - s.zero, skip: s.skip, slip: s.slip, turn: null, winner: s.winner, over: s.over,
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
    if (a.seed !== s.seed || a.attempt !== s.attempt) return QUIET; // from before the last restart
    const L = s.map;
    switch (a.type) {
      case 'flag': // "I'm in room i"
        if (!Number.isInteger(a.i) || a.i <= s.at[idx] || a.i >= L.rooms.length) return QUIET;
        s.at[idx] = a.i;
        if (Math.min(...s.at) <= s.room) return QUIET;
        s.room = Math.min(...s.at);
        // You can shake the police off, but never by more than this
        s.zero = Math.min(s.zero, now - (Engine.timeAt(L, s.room, s.latched) - L.lead) * 1000);
        return null;
      case 'latch': {
        const b = L.buttons.find((q) => q.id === a.id);
        if (!b) return 'Unknown switch.';
        if (s.latched.includes(b.id)) return QUIET;
        const room = L.rooms.find((q) => q.drop === b.id);
        if (room && Engine.frontAt(L, tau(s, now), s.latched) >= room.x) return QUIET; // too late, they're already past it
        s.latched = [...s.latched, b.id];
        return null;
      }
      case 'seen': // the helicopter's light: the police gain on you, at most once every two seconds
        if (!L.lights.length || now - s.alarmAt < 2000) return QUIET;
        s.alarmAt = now; s.zero -= L.alarm * 1000;
        return null;
      case 'van':
        s.van = [...s.van]; s.van[idx] = !!a.on;
        if (s.van[0] && s.van[1]) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); newLevel(s, now); }
        return null;
      case 'caught':
        s.hearts -= 1;
        s.slip = { by: idx, how: a.how === 'fell' ? 'fell' : 'police' };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else restart(s, now);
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
