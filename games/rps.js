// Rock Paper Scissors, first to 3. Both pick in secret; picks are revealed together.
const FIRST_TO = 3;
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

module.exports = {
  title: 'Rock Paper Scissors',
  blurb: 'Secret picks, big reveal. First to 3.',
  rules: [
    'Both of you secretly pick Rock ✊, Paper ✋ or Scissors ✌️. Your partner only sees that you’ve picked — not what.',
    'When both have picked, the choices are revealed together.',
    'Rock crushes Scissors, Scissors cut Paper, Paper wraps Rock. Same pick = a tie, nobody scores.',
    `First to win ${FIRST_TO} throws wins the game.`,
  ],

  create() {
    return { picks: [null, null], wins: [0, 0], history: [], winner: null, over: false };
  },

  view(s, idx) {
    return {
      myPick: s.picks[idx], oppPicked: s.picks[1 - idx] !== null, wins: s.wins, history: s.history,
      firstTo: FIRST_TO, turn: null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { pick } = {}) {
    if (s.over) return 'Game is over.';
    if (!BEATS[pick]) return 'Pick rock, paper or scissors.';
    if (s.picks[idx]) return 'You already picked — waiting for your partner.';
    s.picks[idx] = pick;
    if (s.picks[0] && s.picks[1]) {
      const [a, b] = s.picks;
      const w = a === b ? null : BEATS[a] === b ? 0 : 1;
      if (w !== null) s.wins[w] += 1;
      s.history.push({ picks: [a, b], winner: w });
      s.picks = [null, null];
      if (w !== null && s.wins[w] >= FIRST_TO) { s.over = true; s.winner = w; }
    }
    return null;
  },
};
