// Tied Together: a co-op climb. Two boxes on one stretchy rope, going up an endless random mountain.
// Each browser moves its own box; the server owns the mountain's seed, hearts, keys and the last camp reached.
const HEARTS = 5;

function newMountain(s) {
  s.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  s.keys = [false, false]; // pink's and blue's key for the next camp
  s.skip = [false, false];
  s.slip = null;
  s.attempt += 1;
  s.at = [s.camp, s.camp]; // highest camp each box has stood on during this attempt
}

module.exports = {
  title: 'Tied Together',
  blurb: 'Co-op climbing on one rope. Boost, dangle, swing. The mountain never ends.',
  noResign: true,
  rules: [
    'You’re the pink box and the blue box, tied together with one stretchy rope, climbing a mountain that never ends. Every part of it is randomly generated.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Most ledges are too high for one box. Stand still and let your partner jump up from your head.',
    'Then it’s your turn: jump and HOLD JUMP to climb the rope up to your partner.',
    'Whoever stands on something is the anchor and holds the other’s weight, so stay put while your partner is dangling! If nobody is standing, you both fall.',
    'While you hang from the rope, press ◀ ▶ to swing, and let go of JUMP at the right moment to land.',
    'Pink ledges hold only pink, blue ledges hold only blue. The other one has to hang from the rope, or stand on their partner’s head.',
    `You share ${HEARTS} hearts. Falling into the mist or touching thorns costs one, you both go back to the last camp, and both keys are put back.`,
    'Every level hides a pink 🔑 and a blue 🔑. You can only pick up the one in your own colour, and the next camp stays locked until you both have yours. Missed one? Climb back down and get it.',
    'Camps ⛺ are your checkpoints: get both boxes onto one to finish the level. You win back a heart, and the mist rises below you.',
    'Ledges get smaller and thornier the higher you go. If you both tap 🔀, you get a different mountain from the same camp.',
  ],

  create() {
    const s = { camp: 0, hearts: HEARTS, attempt: 0, winner: null, over: false };
    newMountain(s);
    return s;
  },

  view(s) {
    return {
      seed: s.seed, attempt: s.attempt, camp: s.camp, hearts: s.hearts, maxHearts: HEARTS, keys: s.keys,
      skip: s.skip, slip: s.slip, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, onGround], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    const p = data && data.p;
    if (!Array.isArray(p) || data.seed !== s.seed || data.attempt !== s.attempt || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    return { p: [p[0], p[1], p[2] ? 1 : 0], seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}) {
    if (s.over) return 'This climb is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // from before the last fall
    switch (a.type) {
      case 'camp': { // "I'm standing on camp i"
        if (a.i !== s.camp + 1 || !s.keys[0] || !s.keys[1]) return { quiet: true };
        s.at[idx] = a.i;
        if (s.at[0] < a.i || s.at[1] < a.i) return { quiet: true };
        s.camp = a.i;
        s.hearts = Math.min(HEARTS, s.hearts + 1);
        s.keys = [false, false]; // the next level has its own pair
        return null;
      }
      case 'key': // you can only ever pick up your own
        if (s.keys[idx]) return { quiet: true };
        s.keys[idx] = true;
        return null;
      case 'slip':
        s.hearts -= 1;
        s.slip = { by: idx, how: a.how === 'thorns' ? 'thorns' : 'mist' };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else { s.attempt += 1; s.at = [s.camp, s.camp]; s.keys = [false, false]; }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newMountain(s);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
