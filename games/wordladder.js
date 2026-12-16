// Word Conversion: turn the FROM word into the TO word, one letter at a time, taking turns.
// Every step must be a real word. Whoever makes the TO word wins.
const dict = require('./dictionary');

const LEN = 4;
const HINTS = 2;
const MAX_MOVES = 30;

function blockedFor(s) {
  // Words already in the chain can't be used again (except where we stand now).
  const used = new Set(s.chain.map((c) => c.word));
  used.delete(current(s));
  return used;
}
const current = (s) => s.chain[s.chain.length - 1].word;
// Distance to the target only changes when the chain changes, so cache it per game.
const distCache = new WeakMap();
function stepsLeft(s) {
  const key = s.chain.map((c) => c.word).join(',');
  const hit = distCache.get(s);
  if (hit && hit.key === key) return hit.steps;
  const dist = dict.distancesTo(s.to, dict.lists(LEN).valid, blockedFor(s));
  const steps = dist.has(current(s)) ? dist.get(current(s)) : null;
  distCache.set(s, { key, steps });
  return steps;
}
const oneLetterApart = (a, b) => a.length === b.length && [...a].filter((ch, i) => ch !== b[i]).length === 1;

module.exports = {
  title: 'Word Conversion',
  blurb: 'WALK → CAKE, one letter at a time. Take turns!',
  rules: [
    'You get a FROM word and a TO word, like WALK → CAKE. Every puzzle can be solved.',
    'Take turns changing exactly ONE letter of the current word to make a new real English word. Example: WALK → TALK → TALE → TAKE → CAKE.',
    'You can’t change the length, move letters around, or reuse a word that’s already in the chain.',
    'The game won’t let you play a dead end — every move must still be able to reach the target.',
    'Whoever makes the TO word wins! The “steps left” counter shows the shortest possible route from the current word — try not to leave your partner just one step away 😉',
    `Stuck? You each get ${HINTS} hints (only you see them), or you can Pass. If both of you pass in a row, or after ${MAX_MOVES} moves, it’s a draw and a best route is shown.`,
  ],

  create(round) {
    const { from, to } = dict.makePuzzle(LEN);
    return {
      from, to, chain: [{ word: from, by: null }], turn: round % 2, hints: [HINTS, HINTS], hint: null,
      passes: 0, lastError: null, winner: null, over: false, solution: null,
    };
  },

  view(s, idx) {
    return {
      from: s.from, to: s.to, chain: s.chain, current: current(s), turn: s.turn,
      steps: stepsLeft(s),
      hintsLeft: s.hints[idx], hint: s.hint && s.hint.for === idx ? s.hint.word : null,
      movesLeft: MAX_MOVES - (s.chain.length - 1), passes: s.passes, solution: s.solution,
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { type, word } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    const { valid } = dict.lists(LEN);
    const cur = current(s);

    if (type === 'hint') {
      if (s.hints[idx] <= 0) return 'No hints left.';
      const path = dict.friendlyRoute(cur, s.to, LEN, blockedFor(s));
      if (!path || path.length < 2) return 'No hint available.';
      s.hints[idx] -= 1;
      s.hint = { for: idx, word: path[1] };
      return null;
    }

    if (type === 'pass') {
      s.passes += 1;
      s.hint = null;
      if (s.passes >= 2) {
        s.over = true; s.winner = 'draw';
        s.solution = dict.friendlyRoute(cur, s.to, LEN, blockedFor(s));
      } else s.turn = 1 - idx;
      return null;
    }

    if (type !== 'move') return 'Unknown move.';
    const w = String(word || '').toUpperCase().trim();
    if (!/^[A-Z]+$/.test(w)) return 'Letters only, please.';
    if (w.length !== cur.length) return `It has to be ${cur.length} letters.`;
    if (!oneLetterApart(w, cur)) return `Change exactly one letter of ${cur}.`;
    if (s.chain.some((c) => c.word === w)) return `${w} was already used.`;
    if (!valid.has(w)) return `${w} isn’t in the dictionary.`;
    const dist = dict.distancesTo(s.to, valid, new Set([...blockedFor(s), cur]));
    if (!dist.has(w)) return `${w} is a dead end — you could never reach ${s.to} from there.`;

    s.chain.push({ word: w, by: idx });
    s.hint = null;
    s.passes = 0;
    if (w === s.to) { s.over = true; s.winner = idx; return null; }
    if (s.chain.length - 1 >= MAX_MOVES) {
      s.over = true; s.winner = 'draw';
      s.solution = dict.friendlyRoute(w, s.to, LEN, blockedFor(s));
      return null;
    }
    s.turn = 1 - idx;
    return null;
  },
};
