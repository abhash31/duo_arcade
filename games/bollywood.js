// Guess the Bollywood Movie — the classic paper game.
// One player picks a film; vowels are shown, consonants hidden. The other guesses
// consonants. Every wrong guess strikes one letter of B-O-L-L-Y-W-O-O-D. Nine strikes and
// the picker wins the round. Roles swap every round.
const MOVIES = require('./bollywood-movies');

const VOWELS = new Set(['A', 'E', 'I', 'O', 'U']);
const MAX_STRIKES = 9;
const isConsonant = (ch) => /[A-Z]/.test(ch) && !VOWELS.has(ch);

function normalize(text) {
  return String(text || '').toUpperCase().replace(/\s+/g, ' ').trim();
}
// For comparing a full-title guess: ignore punctuation and spacing.
const squash = (t) => normalize(t).replace(/[^A-Z0-9]/g, '');

function masked(s) {
  return [...s.movie].map((ch) => (isConsonant(ch) && !s.guessed.includes(ch) ? '_' : ch)).join('');
}

module.exports = {
  title: 'Guess the Bollywood Movie',
  blurb: 'Vowels shown, consonants hidden. Nine strikes and you’re out.',
  rules: [
    'One of you picks a Bollywood movie (type it in English letters, with an optional hint) or taps “Pick one for me”. The other guesses. Roles swap every round.',
    'The guesser sees the title with all vowels (A E I O U), numbers and spaces shown, and every consonant hidden as a blank.',
    'Guess one consonant at a time. If it’s in the title, every copy of it is revealed.',
    'Every wrong guess strikes out one letter of B-O-L-L-Y-W-O-O-D. Nine strikes and the picker wins the round.',
    'Think you know it? Type the full name and tap Solve. Spaces and punctuation don’t matter. A wrong solve costs one strike.',
    'Reveal every letter (or solve it) before BOLLYWOOD is fully struck out to win the round.',
  ],

  create(round) {
    const setter = round % 2;
    return {
      setter, guesser: 1 - setter, phase: 'setting', movie: '', hint: '', guessed: [], wrong: [],
      strikes: 0, winner: null, over: false, lastGuess: null,
    };
  },

  view(s, idx) {
    const showAll = s.over || idx === s.setter;
    return {
      setter: s.setter,
      guesser: s.guesser,
      phase: s.phase,
      board: s.phase === 'setting' ? '' : (s.over ? s.movie : masked(s)),
      movie: showAll ? s.movie : null,
      hint: s.hint,
      guessed: s.guessed,
      wrong: s.wrong,
      strikes: s.strikes,
      maxStrikes: MAX_STRIKES,
      lastGuess: s.lastGuess,
      winner: s.winner,
      over: s.over,
    };
  },

  act(s, idx, action) {
    if (s.over) return 'Round is over.';

    if (action.type === 'set' || action.type === 'random') {
      if (idx !== s.setter) return 'Your partner is picking the movie.';
      if (s.phase !== 'setting') return 'Movie already chosen.';
      let title; let hint;
      if (action.type === 'random') {
        const pick = MOVIES[Math.floor(Math.random() * MOVIES.length)];
        title = normalize(pick.title);
        hint = `Released in ${pick.year}`;
      } else {
        title = normalize(action.title);
        hint = String(action.hint || '').trim().slice(0, 80);
        if (title.length < 2 || title.length > 60) return 'Movie name should be 2–60 characters.';
        if (!/^[A-Z0-9 '\-.,:!&?]+$/.test(title)) return 'Use only English letters, numbers and simple punctuation.';
        if (![...title].some(isConsonant)) return 'The name needs at least one consonant to guess.';
      }
      s.movie = title;
      s.hint = hint;
      s.phase = 'guessing';
      return null;
    }

    if (s.phase !== 'guessing') return 'Waiting for the movie to be picked.';
    if (idx !== s.guesser) return 'Only the guesser can guess.';

    if (action.type === 'guess') {
      const letter = normalize(action.letter);
      if (!/^[A-Z]$/.test(letter)) return 'Guess a single letter.';
      if (VOWELS.has(letter)) return 'Vowels are already shown — guess consonants.';
      if (s.guessed.includes(letter) || s.wrong.includes(letter)) return 'Already guessed.';
      if (s.movie.includes(letter)) {
        s.guessed.push(letter);
        s.lastGuess = { letter, hit: true };
      } else {
        s.wrong.push(letter);
        s.strikes += 1;
        s.lastGuess = { letter, hit: false };
      }
    } else if (action.type === 'solve') {
      const attempt = squash(action.text);
      if (!attempt) return 'Type the full movie name.';
      if (attempt === squash(s.movie)) {
        s.guessed = [...new Set([...s.guessed, ...[...s.movie].filter(isConsonant)])];
        s.lastGuess = { solve: true, hit: true };
      } else {
        s.strikes += 1;
        s.lastGuess = { solve: true, hit: false, text: normalize(action.text).slice(0, 60) };
      }
    } else {
      return 'Unknown move.';
    }

    if (!masked(s).includes('_')) {
      s.over = true; s.winner = s.guesser;
    } else if (s.strikes >= MAX_STRIKES) {
      s.over = true; s.winner = s.setter;
    }
    return null;
  },
};
