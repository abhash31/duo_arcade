// Name Place Animal Thing — the classic. A letter appears, both fill every category,
// first to finish shouts STOP. Then you check each other's answers:
// a valid unique answer = 10, the same answer as your partner = 5, wrong/empty = 0.
const ROUNDS = 5;
const FILL_MS = 60000;
const STOP_MS = 10000;
const SCORED_MS = 12000;
const LETTERS = 'ABCDEFGHIJKLMNOPRSTUVW'.split(''); // no Q, X, Y, Z
const DEFAULT_CATS = ['Name', 'Place', 'Animal', 'Thing'];
const MAX_CATS = 6;

const norm = (t) => String(t || '').toUpperCase().replace(/[^A-Z]/g, '');
const titleCase = (t) => t.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function cleanCats(raw) {
  const items = String(raw || '').split(/[,\n]/).map((x) => x.trim().replace(/\s+/g, ' ')).filter(Boolean).slice(0, 20);
  const ok = []; const bad = [];
  for (const it of items) {
    if (/^[\p{L} '&-]{2,20}$/u.test(it) && ok.length < MAX_CATS) {
      const c = titleCase(it);
      if (!ok.includes(c)) ok.push(c);
    } else bad.push(it.slice(0, 20));
  }
  return { ok, bad };
}

function startRound(s, now) {
  s.phase = 'fill';
  s.letter = s.letters[s.roundNo];
  s.endsAt = now + FILL_MS;
  s.answers = [s.cats.map(() => ''), s.cats.map(() => '')];
  s.done = [false, false];
  s.stopper = null;
  s.rejects = [s.cats.map(() => false), s.cats.map(() => false)]; // rejects[i][k]: player i rejects partner's answer k
  s.confirmed = [false, false];
  s.roundPts = null;
}

function cleanAnswers(s, answers) {
  if (!Array.isArray(answers)) return null;
  return s.cats.map((_, k) => String(answers[k] || '').trim().slice(0, 30));
}

function score(s) {
  const valid = (p, k) => {
    const a = norm(s.answers[p][k]);
    return a.length > 0 && a[0] === s.letter && !s.rejects[1 - p][k];
  };
  const pts = [0, 1].map((p) => s.cats.map((_, k) => {
    if (!valid(p, k)) return 0;
    return valid(1 - p, k) && norm(s.answers[1 - p][k]) === norm(s.answers[p][k]) ? 5 : 10;
  }));
  s.roundPts = pts;
  pts.forEach((list, p) => { s.points[p] += list.reduce((x, y) => x + y, 0); });
  s.history.push({ letter: s.letter, totals: pts.map((l) => l.reduce((x, y) => x + y, 0)) });
}

module.exports = {
  title: 'Name Place Animal Thing',
  blurb: 'One letter, four categories, 60 seconds. STOP!',
  custom: {
    help: 'Your own categories (up to 6), e.g. Movie, Food, Song, Brand. Choose “Mix” to add them to Name, Place, Animal, Thing.',
    clean: cleanCats,
  },
  rules: [
    `${ROUNDS} rounds. Each round a random letter appears (never Q, X, Y or Z).`,
    'Fill in a Name, a Place, an Animal and a Thing that all start with that letter — fast!',
    `You have ${FILL_MS / 1000} seconds. Done early? Press STOP ✋ — your partner then has only ${STOP_MS / 1000} seconds left!`,
    'Then you both see each other’s answers. If one of your partner’s answers is wrong or made up, tap ✗ on it to reject it. Answers that don’t start with the letter are rejected automatically.',
    'When you’re both happy, press Confirm. Scoring: a correct answer = 10 points, the same answer as your partner = 5 each, wrong or empty = 0.',
    'Most points after all rounds wins. Want different categories (Movie, Food, Song…)? Set them with ✏️ Our words.',
  ],

  create(round, now = Date.now(), opts = undefined) {
    let cats = DEFAULT_CATS;
    const mine = (opts && opts.words) || [];
    if (mine.length) cats = opts.mode === 'only' ? mine.slice(0, MAX_CATS) : [...DEFAULT_CATS, ...mine.filter((c) => !DEFAULT_CATS.includes(c))].slice(0, MAX_CATS);
    const s = {
      cats, letters: shuffle([...LETTERS]).slice(0, ROUNDS), roundNo: 0, total: ROUNDS,
      points: [0, 0], history: [], winner: null, over: false,
    };
    startRound(s, now);
    return s;
  },

  view(s, idx, now = Date.now()) {
    const opp = 1 - idx;
    const reveal = s.phase !== 'fill';
    return {
      phase: s.phase, cats: s.cats, letter: s.letter, roundNo: s.roundNo + 1, total: s.total,
      remaining: s.phase === 'fill' || s.phase === 'scored' ? Math.max(0, s.endsAt - now) : 0,
      mine: s.answers[idx], theirs: reveal ? s.answers[opp] : null,
      done: s.done, stopper: s.stopper,
      myRejects: s.rejects[idx], theirRejects: s.rejects[opp], confirmed: s.confirmed,
      roundPts: s.roundPts, points: s.points, history: s.history, turn: null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'Game is over.';
    switch (a.type) {
      case 'draft': { // autosave while typing; not broadcast
        if (s.phase !== 'fill' || s.done[idx]) return { quiet: true };
        const ans = cleanAnswers(s, a.answers);
        if (ans) s.answers[idx] = ans;
        return { quiet: true };
      }
      case 'done': {
        if (s.phase !== 'fill') return 'Time’s already up!';
        if (s.done[idx]) return 'You already pressed STOP.';
        const ans = cleanAnswers(s, a.answers);
        if (ans) s.answers[idx] = ans;
        s.done[idx] = true;
        if (s.done[0] && s.done[1]) { s.phase = 'review'; return null; }
        if (s.stopper === null) { s.stopper = idx; s.endsAt = Math.min(s.endsAt, now + STOP_MS); }
        return null;
      }
      case 'reject': {
        if (s.phase !== 'review') return 'Not reviewing right now.';
        if (!Number.isInteger(a.k) || a.k < 0 || a.k >= s.cats.length) return 'Bad answer.';
        s.rejects[idx][a.k] = !!a.on;
        s.confirmed[idx] = false;
        return null;
      }
      case 'confirm': {
        if (s.phase !== 'review') return 'Not reviewing right now.';
        s.confirmed[idx] = true;
        if (s.confirmed[0] && s.confirmed[1]) {
          score(s);
          s.phase = 'scored';
          s.endsAt = now + SCORED_MS;
        }
        return null;
      }
      case 'next':
        if (s.phase !== 'scored') return 'Finish this round first.';
        this.advance(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },

  advance(s, now) {
    s.roundNo += 1;
    if (s.roundNo >= s.total) {
      s.roundNo = s.total - 1;
      s.over = true;
      const [x, y] = s.points;
      s.winner = x === y ? 'draw' : x > y ? 0 : 1;
    } else startRound(s, now);
  },

  tick(s, now = Date.now()) {
    if (s.over) return false;
    if (s.phase === 'fill' && now >= s.endsAt) { s.phase = 'review'; return true; }
    if (s.phase === 'scored' && now >= s.endsAt) { this.advance(s, now); return true; }
    return false;
  },
};
