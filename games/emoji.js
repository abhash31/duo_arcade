// Emoji Charades: one describes a movie/song/anything using ONLY emojis, the other guesses.
const MOVIES = require('./bollywood-movies');

const TURNS = 4;
const GUESS_MS = 90000;
const REVEAL_MS = 4500;
const CATEGORIES = ['Bollywood movie', 'Hollywood movie', 'Song', 'Place', 'Food', 'Person', 'Anything'];

const letters = (t) => String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const hasText = (t) => /[\p{L}\p{N}]/u.test(t);

function closeEnough(a, b) {
  if (a === b) return true;
  if (b.length < 6 || Math.abs(a.length - b.length) > 1) return false;
  // allow one typo on longer answers
  let i = 0; let j = 0; let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function startTurn(s) {
  s.phase = 'setting';
  s.answer = null; s.cat = null; s.clues = []; s.guesses = []; s.result = null; s.suggestion = null;
}

module.exports = {
  title: 'Emoji Charades',
  blurb: 'Describe it in emojis only. 🎬🦁👑 = ?',
  CATEGORIES,
  rules: [
    `${TURNS} turns — you each set 2 puzzles.`,
    'The setter secretly types the answer (a movie, song, place… pick the category) and describes it using ONLY emojis — no letters or numbers allowed. Tap 🎲 for a random Bollywood movie if you’re out of ideas.',
    'The guesser types guesses as many times as they like. Small typos in long answers are forgiven; spaces and punctuation don’t matter.',
    'Stuck? The setter can add more emoji clues while the guesser is guessing.',
    `${GUESS_MS / 1000} seconds per puzzle. A correct guess scores for both: up to 9 points for the guesser (faster = more) and half that for the setter.`,
    'Most points after all turns wins.',
  ],

  create(round) {
    const s = { turnNo: 0, turns: TURNS, setter: round % 2, points: [0, 0], winner: null, over: false };
    startTurn(s);
    return s;
  },

  view(s, idx, now = Date.now()) {
    const isSetter = idx === s.setter;
    return {
      phase: s.phase, setter: s.setter, turnNo: s.turnNo + 1, turns: s.turns, cat: s.cat, clues: s.clues,
      answer: isSetter || s.phase === 'reveal' || s.over ? s.answer : null,
      suggestion: isSetter && s.phase === 'setting' ? s.suggestion || null : null,
      guesses: s.guesses, result: s.result, points: s.points,
      remaining: s.phase === 'guessing' ? Math.max(0, s.endsAt - now) : 0,
      turn: s.phase === 'setting' ? s.setter : s.phase === 'guessing' ? 1 - s.setter : null,
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'Game is over.';
    const isSetter = idx === s.setter;
    if (a.type === 'random') {
      if (!isSetter || s.phase !== 'setting') return 'Not your turn to set.';
      const m = MOVIES[Math.floor(Math.random() * MOVIES.length)];
      s.suggestion = m.title;
      return null; // only the setter sees the suggestion
    }
    if (a.type === 'set') {
      if (!isSetter || s.phase !== 'setting') return 'Not your turn to set.';
      const answer = String(a.answer || '').trim().replace(/\s+/g, ' ').slice(0, 60);
      const clue = String(a.clue || '').trim().slice(0, 80);
      if (letters(answer).length < 2) return 'Type the answer (at least 2 letters).';
      if (!clue) return 'Add your emoji clue.';
      if (hasText(clue)) return 'Emojis only in the clue — no letters or numbers! 😄';
      s.answer = answer;
      s.cat = CATEGORIES.includes(a.cat) ? a.cat : 'Anything';
      s.clues = [clue];
      s.phase = 'guessing';
      s.endsAt = now + GUESS_MS;
      return null;
    }
    if (a.type === 'clue') {
      if (!isSetter || s.phase !== 'guessing') return 'You can only add clues while your partner guesses.';
      const clue = String(a.clue || '').trim().slice(0, 60);
      if (!clue) return 'Add some emojis.';
      if (hasText(clue)) return 'Emojis only — no letters or numbers! 😄';
      if (s.clues.length >= 6) return 'That’s plenty of clues!';
      s.clues.push(clue);
      return null;
    }
    if (a.type === 'guess') {
      if (isSetter) return 'You know the answer! 😄';
      if (s.phase !== 'guessing') return 'Wait for the clue.';
      const g = letters(a.text);
      if (!g) return 'Type a guess.';
      const ok = closeEnough(g, letters(s.answer));
      s.guesses.push({ text: String(a.text).slice(0, 50), ok });
      if (s.guesses.length > 40) s.guesses.shift();
      if (ok) {
        const secs = Math.max(0, s.endsAt - now) / 1000;
        const gp = Math.max(1, Math.ceil(secs / 10));
        const sp = Math.ceil(gp / 2);
        s.points[idx] += gp; s.points[s.setter] += sp;
        s.result = { guessed: true, gp, sp };
        s.phase = 'reveal'; s.endsAt = now + REVEAL_MS;
      }
      return null;
    }
    return 'Unknown move.';
  },

  tick(s, now = Date.now()) {
    if (s.over) return false;
    if (s.phase === 'guessing' && now >= s.endsAt) {
      s.result = { guessed: false };
      s.phase = 'reveal'; s.endsAt = now + REVEAL_MS;
      return true;
    }
    if (s.phase === 'reveal' && now >= s.endsAt) {
      s.turnNo += 1;
      if (s.turnNo >= s.turns) {
        s.turnNo = s.turns - 1;
        s.over = true;
        const [x, y] = s.points;
        s.winner = x === y ? 'draw' : x > y ? 0 : 1;
      } else {
        s.setter = 1 - s.setter;
        startTurn(s);
      }
      return true;
    }
    return false;
  },
};
