// Memory Match: 36 face-down cards (18 pairs). Find a pair, keep it, go again.
const FACES = ['🌹', '🍕', '🐼', '🌙', '🎸', '🍦', '🦋', '🌻', '🐶', '🍓', '⭐', '🎈', '🐱', '🍩', '🌈', '🦄', '🍉', '💎'];

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

module.exports = {
  title: 'Memory Match',
  blurb: 'Flip two, find pairs, test your memory.',
  rules: [
    'All 36 cards start face down. There are 18 matching pairs.',
    'On your turn, flip two cards. Both of you see them.',
    'If they match, the pair is yours and you go again.',
    'If they don’t match, they stay visible until the next card is flipped (so both of you can memorise them), then turn back over. Your partner’s turn.',
    'When all pairs are found, whoever collected more pairs wins.',
  ],

  create(round) {
    return {
      cards: shuffle([...FACES, ...FACES]), owner: Array(36).fill(null), flipped: [], pending: [],
      turn: round % 2, winner: null, over: false,
    };
  },

  view(s) {
    const visible = new Set([...s.flipped, ...s.pending]);
    const count = [0, 1].map((p) => s.owner.filter((x) => x === p).length / 2);
    return {
      cards: s.cards.map((f, i) => (s.owner[i] !== null || visible.has(i) || s.over ? f : null)),
      owner: s.owner, flipped: s.flipped, pending: s.pending, count, turn: s.turn, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { i } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Number.isInteger(i) || i < 0 || i >= 36) return 'Bad card.';
    if (s.owner[i] !== null || s.flipped.includes(i)) return 'Pick a face-down card.';
    s.pending = [];
    s.flipped.push(i);
    if (s.flipped.length < 2) return null;

    const [a, b] = s.flipped;
    s.flipped = [];
    if (s.cards[a] === s.cards[b]) {
      s.owner[a] = idx; s.owner[b] = idx;
      if (s.owner.every((x) => x !== null)) {
        s.over = true;
        const mine = s.owner.filter((x) => x === 0).length;
        s.winner = mine === 18 ? 'draw' : mine > 18 ? 0 : 1;
      }
    } else {
      s.pending = [a, b];
      s.turn = 1 - idx;
    }
    return null;
  },
};
