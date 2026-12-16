// Snakes & Ladders on the classic 1–100 board. Pure luck, lots of drama.
const SNAKES = { 17: 7, 54: 34, 62: 19, 64: 60, 87: 36, 93: 73, 95: 75, 98: 79 };
const LADDERS = { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 };

module.exports = {
  title: 'Snakes & Ladders',
  blurb: 'Roll, climb, slide. Pure luck, pure drama.',
  SNAKES,
  LADDERS,
  rules: [
    'Both tokens start just off square 1. Take turns tapping Roll 🎲 and move forward that many squares.',
    'Land at the bottom of a ladder 🪜 and climb straight up it. Land on a snake’s head 🐍 and slide down to its tail.',
    'Roll a 6 and you get another roll.',
    'You must land exactly on 100. If your roll would take you past 100, you stay where you are.',
    'First to reach square 100 wins.',
  ],

  create(round) {
    return { pos: [0, 0], turn: round % 2, last: null, nextRoll: null, winner: null, over: false };
  },

  view(s) {
    return { pos: s.pos, turn: s.turn, last: s.last, snakes: SNAKES, ladders: LADDERS, winner: s.winner, over: s.over };
  },

  act(s, idx, { type } = {}) {
    if (s.over) return 'Game is over.';
    if (type !== 'roll') return 'Unknown move.';
    if (s.turn !== idx) return 'Not your turn.';
    const roll = s.nextRoll || 1 + Math.floor(Math.random() * 6); // nextRoll is only set by tests
    s.nextRoll = null;
    const from = s.pos[idx];
    let to = from + roll;
    let via = null; let mid = null;
    if (to > 100) { to = from; via = 'bounce'; }
    else if (LADDERS[to]) { mid = to; to = LADDERS[to]; via = 'ladder'; }
    else if (SNAKES[to]) { mid = to; to = SNAKES[to]; via = 'snake'; }
    s.pos[idx] = to;
    s.last = { by: idx, roll, from, to, via, mid };
    if (to === 100) { s.over = true; s.winner = idx; return null; }
    if (roll !== 6) s.turn = 1 - idx;
    return null;
  },
};
