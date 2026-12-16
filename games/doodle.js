// Doodle & Guess: one draws an easy word, the other guesses it. 4 drawings (2 each).
const { DOODLE } = require('./words');
const custom = require('./custom');

const TURNS = 4;
const CHOOSE_MS = 20000;
const DRAW_MS = 80000;
const REVEAL_MS = 4000;
const COLORS = ['#222222', '#ffffff', '#e5484d', '#f5a524', '#f5d90a', '#30a46c', '#3e7bfa', '#8e4ec6', '#8b5a2b', '#ff8fb1'];

const letters = (t) => String(t || '').toUpperCase().replace(/[^A-Z]/g, '');

function pick3(used, all) {
  let pool = all.filter((w) => !used.includes(w));
  if (pool.length < 3) pool = [...new Set([...pool, ...all])]; // small custom list: allow repeats
  const out = [];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  return out;
}

function oneOff(a, b) {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0; let j = 0; let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function startTurn(s, now) {
  s.phase = 'choosing';
  s.options = pick3(s.used, s.pool);
  s.word = null;
  s.strokes = [];
  s.guesses = [];
  s.hint = false;
  s.result = null;
  s.endsAt = now + CHOOSE_MS;
}

function chooseWord(s, word, now) {
  s.word = word;
  s.used.push(word);
  s.phase = 'drawing';
  s.endsAt = now + DRAW_MS;
}

module.exports = {
  title: 'Doodle & Guess',
  blurb: 'One draws, one guesses. No artists required.',
  COLORS,
  custom: {
    help: 'Things to draw (1–3 words each), e.g. our dog, taj mahal, mango. The drawer picks 1 of 3 each turn.',
    clean: (raw) => custom.cleanList(raw, { min: 2, max: 24, spaces: true }),
  },
  rules: [
    `${TURNS} drawings in a game — you each draw twice, taking turns.`,
    'The drawer picks one of three easy words (like CAT, CAKE or ROCKET) and draws it. Your partner watches the drawing appear live.',
    'No letters, numbers or writing the word in the drawing — that’s cheating! 😄 Pick colours, pen sizes, undo or clear as you like.',
    'The guesser types guesses as often as they want. Both of you see every guess; “so close!” means one letter off.',
    `You have ${DRAW_MS / 1000} seconds. Halfway through, the first letter is revealed as a hint.`,
    'A correct guess scores points for both: the faster the guess, the more points (up to 8 for the guesser, half that for the drawer).',
    'Most points after all the drawings wins.',
  ],

  create(round, now = Date.now(), opts = undefined) {
    const s = { turnNo: 0, turns: TURNS, drawer: round % 2, used: [], pool: custom.pool(DOODLE, opts), points: [0, 0], winner: null, over: false };
    startTurn(s, now);
    return s;
  },

  view(s, idx, now = Date.now()) {
    const isDrawer = idx === s.drawer;
    const reveal = s.phase === 'reveal' || s.over;
    let mask = null;
    if (s.word) {
      mask = [...s.word].map((ch, i) => (ch === ' ' ? ' ' : (s.hint && i === 0) ? ch : '_')).join('');
    }
    return {
      phase: s.phase, drawer: s.drawer, turnNo: s.turnNo + 1, turns: s.turns,
      options: isDrawer && s.phase === 'choosing' ? s.options : null,
      word: isDrawer || reveal ? s.word : null, mask,
      strokes: s.strokes, guesses: s.guesses, points: s.points, result: s.result,
      remaining: s.phase === 'drawing' || s.phase === 'choosing' ? Math.max(0, s.endsAt - now) : 0,
      turn: s.phase === 'choosing' ? s.drawer : null,
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, action = {}, now = Date.now()) {
    if (s.over) return 'Game is over.';
    const isDrawer = idx === s.drawer;
    switch (action.type) {
      case 'choose':
        if (!isDrawer || s.phase !== 'choosing') return 'Not your pick.';
        if (!s.options.includes(action.word)) return 'Pick one of the three words.';
        chooseWord(s, action.word, now);
        return null;
      case 'stroke': {
        if (!isDrawer || s.phase !== 'drawing') return 'Only the drawer can draw now.';
        const pts = action.pts;
        if (!Array.isArray(pts) || pts.length < 1 || pts.length > 3000) return 'Bad stroke.';
        if (!pts.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= -0.05 && n <= 1.05))) return 'Bad stroke.';
        if (!COLORS.includes(action.color)) return 'Bad colour.';
        const size = Number(action.size);
        if (!(size >= 0.002 && size <= 0.08)) return 'Bad size.';
        if (s.strokes.length >= 600) return 'Canvas is full — clear it first.';
        s.strokes.push({ pts: pts.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]), color: action.color, size });
        return null;
      }
      case 'undo':
        if (!isDrawer || s.phase !== 'drawing') return 'Only the drawer can undo.';
        s.strokes.pop();
        return null;
      case 'clear':
        if (!isDrawer || s.phase !== 'drawing') return 'Only the drawer can clear.';
        s.strokes = [];
        return null;
      case 'guess': {
        if (isDrawer) return 'You’re drawing — no guessing! 😄';
        if (s.phase !== 'drawing') return 'Wait for the drawing to start.';
        const g = letters(action.text);
        if (!g) return 'Type a guess.';
        const answer = letters(s.word);
        if (g === answer) {
          const secs = Math.max(0, s.endsAt - now) / 1000;
          const gp = Math.max(1, Math.ceil(secs / 10));
          const dp = Math.ceil(gp / 2);
          s.points[idx] += gp;
          s.points[s.drawer] += dp;
          s.guesses.push({ text: String(action.text).slice(0, 40), correct: true });
          s.result = { guessed: true, guesserPts: gp, drawerPts: dp };
          s.phase = 'reveal';
          s.endsAt = now + REVEAL_MS;
        } else {
          s.guesses.push({ text: String(action.text).slice(0, 40), close: oneOff(g, answer) });
          if (s.guesses.length > 60) s.guesses.shift();
        }
        return null;
      }
      default:
        return 'Unknown move.';
    }
  },

  // Only the drawer may stream live strokes, and only while drawing.
  liveOk(s, idx) { return idx === s.drawer && s.phase === 'drawing'; },

  tick(s, now = Date.now()) {
    if (s.over) return false;
    if (s.phase === 'choosing' && now >= s.endsAt) { chooseWord(s, s.options[0], now); return true; }
    if (s.phase === 'drawing') {
      if (now >= s.endsAt) {
        s.result = { guessed: false };
        s.phase = 'reveal';
        s.endsAt = now + REVEAL_MS;
        return true;
      }
      if (!s.hint && s.endsAt - now <= DRAW_MS / 2) { s.hint = true; return true; }
      return false;
    }
    if (s.phase === 'reveal' && now >= s.endsAt) {
      s.turnNo += 1;
      if (s.turnNo >= s.turns) {
        s.turnNo = s.turns - 1;
        s.over = true;
        const [a, b] = s.points;
        s.winner = a === b ? 'draw' : a > b ? 0 : 1;
      } else {
        s.drawer = 1 - s.drawer;
        startTurn(s, now);
      }
      return true;
    }
    return false;
  },
};
