// Word Duel: one hidden 5-letter word, one shared board. Take turns guessing;
// every guess shows coloured clues to both of you. Whoever guesses the word wins.
const { FIVE } = require('./words');
const custom = require('./custom');
const MAX_GUESSES = 10;

function score(guess, answer) {
  const n = answer.length;
  const marks = Array(n).fill('x');
  const left = {};
  for (let i = 0; i < n; i++) {
    if (guess[i] === answer[i]) marks[i] = 'g';
    else left[answer[i]] = (left[answer[i]] || 0) + 1;
  }
  for (let i = 0; i < n; i++) {
    if (marks[i] === 'g') continue;
    if (left[guess[i]]) { marks[i] = 'y'; left[guess[i]] -= 1; }
  }
  return marks;
}

module.exports = {
  title: 'Word Duel',
  blurb: 'Share one board, race to find the 5-letter word.',
  score,
  custom: {
    help: 'Words of 3 to 8 letters, e.g. pizza, jaan, sunset. The board grows to fit the word.',
    clean: (raw) => custom.cleanList(raw, { min: 3, max: 8 }),
  },
  rules: [
    'There is one secret, everyday 5-letter word (like APPLE or HAPPY). You both try to find it on one shared board.',
    'Take turns typing a 5-letter guess. After each guess the tiles change colour for both of you:',
    '🟩 Green — right letter in the right spot. 🟨 Yellow — the letter is in the word, but in a different spot. ⬛ Grey — that letter isn’t in the word.',
    'Custom words can be 3–8 letters long; the board shows how many letters to find.',
    'Use your partner’s clues too! The on-screen keyboard shows what’s known about every letter.',
    'Whoever types the exact word first wins. There are 10 guesses in total (5 each) — if nobody gets it, it’s a draw and the word is revealed.',
  ],

  create(round, _now, opts) {
    const words = custom.pool(FIVE, opts);
    return {
      answer: words[Math.floor(Math.random() * words.length)], guesses: [], turn: round % 2,
      winner: null, over: false,
    };
  },

  view(s) {
    return {
      guesses: s.guesses, turn: s.turn, max: MAX_GUESSES, len: s.answer.length,
      answer: s.over ? s.answer : null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { word } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    const w = String(word || '').toUpperCase().trim();
    if (!/^[A-Z]+$/.test(w) || w.length !== s.answer.length) return `Type exactly ${s.answer.length} letters.`;
    if (s.guesses.some((g) => g.word === w)) return 'That word was already tried.';
    s.guesses.push({ by: idx, word: w, marks: score(w, s.answer) });
    if (w === s.answer) { s.over = true; s.winner = idx; }
    else if (s.guesses.length >= MAX_GUESSES) { s.over = true; s.winner = 'draw'; }
    else s.turn = 1 - idx;
    return null;
  },
};
