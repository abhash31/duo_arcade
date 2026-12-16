// Word Scramble: both see the same jumbled word; first to type it right gets the point.
const { SCRAMBLE } = require('./words');
const custom = require('./custom');

const ROUNDS = 7;
const ROUND_MS = 30000;
const HINT_MS = 12000; // first letter appears after this long
const REVEAL_MS = 3000;

function jumble(word) {
  const letters = [...word];
  for (let tries = 0; tries < 20; tries++) {
    for (let i = letters.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [letters[i], letters[j]] = [letters[j], letters[i]];
    }
    if (letters.join('') !== word) break;
  }
  return letters.join('');
}

function startRound(s, now) {
  const item = s.words[s.roundNo];
  s.phase = 'play';
  s.scrambled = jumble(item.word);
  s.endsAt = now + ROUND_MS;
  s.startedAt = now;
  s.hint = false;
  s.roundWinner = null;
}

module.exports = {
  title: 'Word Scramble',
  blurb: 'Unjumble easy words — fastest fingers win.',
  custom: {
    help: 'Words of 3 to 12 letters, e.g. biryani, goa, coffee. Spaces are dropped. Fewer than 7 words = fewer rounds.',
    clean: (raw) => custom.cleanList(raw, { min: 3, max: 12 }),
  },
  rules: [
    `${ROUNDS} rounds. Each round you both see the same jumbled-up word and a hint about what kind of word it is (Food, Animal, Home…).`,
    'Type the real word and press Enter. There are no turns — it’s a race! The first correct answer wins the round’s point.',
    'Wrong answers cost nothing; only you see “not quite”. Keep trying.',
    'After 12 seconds the first letter is revealed as a hint. After 30 seconds the round ends with no point and the answer is shown.',
    'Most points after all rounds wins.',
  ],

  create(round, now = Date.now(), opts = undefined) {
    const mine = ((opts && opts.words) || []).map((w) => ({ word: w, cat: 'Your words' }));
    const pool = [...custom.pool(SCRAMBLE, opts && { ...opts, words: mine })];
    const words = [];
    while (words.length < ROUNDS && pool.length) words.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    const s = { words, roundNo: 0, total: words.length, points: [0, 0], history: [], winner: null, over: false };
    startRound(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    const item = s.words[s.roundNo];
    return {
      phase: s.phase, roundNo: s.roundNo + 1, total: s.total, scrambled: s.scrambled, cat: item.cat, length: item.word.length,
      hint: s.hint ? item.word[0] : null, answer: s.phase === 'reveal' || s.over ? item.word : null,
      roundWinner: s.roundWinner, remaining: s.phase === 'play' ? Math.max(0, s.endsAt - now) : 0,
      points: s.points, history: s.history, turn: null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { text } = {}, now = Date.now()) {
    if (s.over) return 'Game is over.';
    if (s.phase !== 'play') return 'Next word is coming…';
    const guess = String(text || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (!guess) return 'Type a word.';
    if (guess !== s.words[s.roundNo].word) return 'Not quite! Keep trying.';
    s.points[idx] += 1;
    s.roundWinner = idx;
    s.history.push({ word: s.words[s.roundNo].word, by: idx, ms: now - s.startedAt });
    s.phase = 'reveal';
    s.endsAt = now + REVEAL_MS;
    return null;
  },

  // Called by the server every half second. Returns true when something visible changed.
  tick(s, now = Date.now()) {
    if (s.over) return false;
    if (s.phase === 'play') {
      if (now >= s.endsAt) {
        s.history.push({ word: s.words[s.roundNo].word, by: null });
        s.phase = 'reveal'; s.roundWinner = null; s.endsAt = now + REVEAL_MS;
        return true;
      }
      if (!s.hint && now - s.startedAt >= HINT_MS) { s.hint = true; return true; }
      return false;
    }
    if (s.phase === 'reveal' && now >= s.endsAt) {
      s.roundNo += 1;
      if (s.roundNo >= s.total) {
        s.roundNo = s.total - 1;
        s.over = true;
        const [a, b] = s.points;
        s.winner = a === b ? 'draw' : a > b ? 0 : 1;
      } else {
        startRound(s, now);
      }
      return true;
    }
    return false;
  },
};
