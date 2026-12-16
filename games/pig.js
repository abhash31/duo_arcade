// Lucky 50: the push-your-luck dice game. Keep rolling to build your turn total,
// but a 1 wipes it out. Hold to bank it. First to 50 wins.
const TARGET = 50;

module.exports = {
  title: 'Lucky 50',
  blurb: 'Roll again or bank it? A 1 ruins everything.',
  rules: [
    `Race to ${TARGET} points. On your turn, roll the die as many times as you like.`,
    'Each roll of 2–6 is added to your turn total.',
    'Roll a 1 and you lose the whole turn total — and your turn ends. 😱',
    'Tap Bank to add your turn total to your score and pass the die.',
    `First to ${TARGET} or more banked points wins. The trick is knowing when to stop!`,
  ],

  create(round) {
    return { scores: [0, 0], pot: 0, rolls: [], turn: round % 2, last: null, nextRoll: null, winner: null, over: false };
  },

  view(s) {
    return { scores: s.scores, pot: s.pot, rolls: s.rolls, turn: s.turn, last: s.last, target: TARGET, winner: s.winner, over: s.over };
  },

  act(s, idx, { type } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (type === 'roll') {
      const roll = s.nextRoll || 1 + Math.floor(Math.random() * 6); // nextRoll only set by tests
      s.nextRoll = null;
      s.rolls.push(roll);
      if (roll === 1) {
        s.last = { by: idx, bust: true, lost: s.pot, roll };
        s.pot = 0; s.rolls = []; s.turn = 1 - idx;
      } else {
        s.pot += roll;
        s.last = { by: idx, roll };
        if (s.scores[idx] + s.pot >= TARGET) { s.scores[idx] += s.pot; s.pot = 0; s.over = true; s.winner = idx; }
      }
      return null;
    }
    if (type === 'bank') {
      if (s.pot === 0) return 'Roll at least once first.';
      s.scores[idx] += s.pot;
      s.last = { by: idx, banked: s.pot };
      s.pot = 0; s.rolls = []; s.turn = 1 - idx;
      return null;
    }
    return 'Unknown move.';
  },
};
