// Starlight Climb: a co-op puzzle platformer. Each browser moves its own box and streams its position;
// the server owns everything shared: the stage seed, hearts, stars, switches and who is in the doorway.
const Engine = require('../public/tower-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function startStage(s) {
  s.level = fresh(s, (seed) => Engine.build(seed, s.stage)); // same build as in the browser; used to check ids
  s.latched = [];
  s.taken = [];
  s.door = [false, false];
  s.skip = [false, false];
}

module.exports = {
  title: 'Starlight Climb',
  blurb: 'Solve a tower of puzzles as two little boxes.',
  noResign: true,
  coop: true,
  rules: [
    'You’re on the same team! One of you is the pink box, the other is the blue box. Climb the tower and stand in the star door at the top together to finish the stage.',
    'Just three buttons: ◀ left, ▶ right and JUMP. On a keyboard use the arrow keys (or A, D and Space).',
    'Every stage is randomly generated: puzzle rooms with open climbs in between, taller as you go. The game only builds stages that need both of you.',
    'Plates work only while someone stands on them: they open gates, raise lifts and make bridges appear. A pink or blue plate only works for that colour.',
    'You can stand on your partner’s head to reach high ledges. Red switches stay pressed until someone dies.',
    'Gates only block the way up: you can always walk back through one to help your partner.',
    'You can only stand on platforms of your own colour. White ones work for both of you.',
    'Platforms marked “?” may be fake, and only your partner can see which of yours are real (✓). Talk to each other!',
    `You share ${HEARTS} hearts. Touching spikes costs one, sends you back to the very start of the stage and resets the red switches. Your partner stays where they are, but they may have to come back down to help you up again! Finishing a stage gives one heart back.`,
    'Green pads bounce you high, air jets carry you up (lean out onto a ledge), and conveyor belts push you along.',
    'Collect the stars for a higher team score: pink stars for pink, blue for blue, gold for either. They’re optional.',
    'Every level is a little harder than the last: narrower ledges, higher steps, more rooms and spikes where you walk.',
    'Don’t like a stage? If you both tap 🔀, you get a new one. How high can you two climb?',
  ],

  levels: true,
  create(_round, _now, _custom, saved = null) {
    const s = { stage: saved ? saved.level : 1, keep: saved, hearts: HEARTS, stars: 0, winner: null, over: false };
    startStage(s);
    return s;
  },

  view(s) {
    return {
      stage: s.stage, seed: s.seed, hearts: s.hearts, maxHearts: HEARTS, stars: s.stars,
      latched: s.latched, taken: s.taken, door: s.door, skip: s.skip, turn: null, winner: s.winner, over: s.over,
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
    if (s.over) return 'This climb is over.';
    if (a.seed !== s.seed) return { quiet: true }; // about a stage we've already left
    switch (a.type) {
      case 'switch':
        if (!s.level.buttons.some((b) => b.id === a.id)) return 'Unknown switch.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched.push(a.id);
        return null;
      case 'star': {
        const star = s.level.stars[a.k];
        if (!star || (star.who !== null && star.who !== idx)) return 'Not your star.';
        if (s.taken.includes(a.k)) return { quiet: true };
        s.taken.push(a.k);
        s.stars += 1;
        return null;
      }
      case 'die':
        s.hearts -= 1;
        s.door[idx] = false;
        s.latched = []; // whatever took two of you has to be done again
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        return null;
      case 'door':
        s.door[idx] = !!a.on;
        if (s.door[0] && s.door[1]) {
          s.stage += 1;
          s.hearts = Math.min(HEARTS, s.hearts + 1);
          startStage(s);
        }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) startStage(s);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
