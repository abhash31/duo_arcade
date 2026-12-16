// Ludo for two: 4 tokens each, opposite corners.
// A token's progress p: -1 = in base, 0..50 = on the shared track (counted from its own start),
// 51..55 = its private home column, 56 = home (finished).
const TRACK = 52;
const START = [0, 26]; // absolute track index of each player's start square
const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47]); // starts + star squares
const HOME = 56;

const abs = (player, p) => (START[player] + p) % TRACK;
const onTrack = (p) => p >= 0 && p <= 50;

function movable(s, idx, roll) {
  const out = [];
  s.tokens[idx].forEach((p, t) => {
    if (p === -1 && roll === 6) out.push(t);
    else if (p >= 0 && p < HOME && p + roll <= HOME) out.push(t);
  });
  return out;
}

function move(s, idx, t) {
  const roll = s.roll;
  const from = s.tokens[idx][t];
  const to = from === -1 ? 0 : from + roll;
  s.tokens[idx][t] = to;
  let captured = 0;
  if (onTrack(to) && !SAFE.has(abs(idx, to))) {
    const opp = 1 - idx;
    s.tokens[opp].forEach((op, ot) => {
      if (onTrack(op) && abs(opp, op) === abs(idx, to)) { s.tokens[opp][ot] = -1; captured += 1; }
    });
  }
  const finished = to === HOME;
  s.last = { by: idx, token: t, from, to, roll, captured, finished };
  if (s.tokens[idx].every((p) => p === HOME)) { s.over = true; s.winner = idx; return; }
  const again = roll === 6 || captured > 0 || finished;
  s.phase = 'roll';
  s.roll = null;
  if (!again) { s.turn = 1 - idx; s.sixes = 0; }
}

module.exports = {
  title: 'Ludo',
  blurb: 'Roll a 6, race home, knock your partner back to base.',
  START, SAFE, TRACK, HOME,
  rules: [
    'You each have 4 tokens in your corner base (you: see the colour next to your name). Get all 4 around the board and into the centre to win.',
    'Tap Roll 🎲 on your turn. You need a 6 to bring a token out onto your start square.',
    'Then tap the token you want to move (it glows when it can move). If only one move is possible, it happens automatically.',
    'Rolling a 6 gives you another roll — but three 6s in a row and your turn ends.',
    'Land exactly on your partner’s token to send it back to their base and get an extra roll. Tokens on start squares and ⭐ star squares are safe.',
    'After going round the board, tokens enter your own coloured home path. You need the exact number to reach the centre; reaching it gives an extra roll.',
    'First to bring all 4 tokens home wins.',
  ],

  create(round) {
    return {
      tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1]], turn: round % 2, phase: 'roll', roll: null,
      sixes: 0, last: null, lastRoll: null, nextRoll: null, winner: null, over: false,
    };
  },

  view(s, idx) {
    return {
      tokens: s.tokens, turn: s.turn, phase: s.phase, roll: s.roll, lastRoll: s.lastRoll, last: s.last,
      movable: !s.over && s.phase === 'move' && s.turn === idx ? movable(s, idx, s.roll) : [],
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { type, token } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (type === 'roll') {
      if (s.phase !== 'roll') return 'Move a token first.';
      const roll = s.nextRoll || 1 + Math.floor(Math.random() * 6); // nextRoll only set by tests
      s.nextRoll = null;
      s.roll = roll;
      s.lastRoll = { by: idx, roll, n: (s.lastRoll ? s.lastRoll.n : 0) + 1 };
      if (roll === 6) s.sixes += 1;
      if (s.sixes >= 3) {
        s.last = { by: idx, threeSixes: true, roll };
        s.sixes = 0; s.roll = null; s.turn = 1 - idx;
        return null;
      }
      const opts = movable(s, idx, roll);
      if (!opts.length) {
        s.last = { by: idx, noMove: true, roll };
        s.roll = null;
        if (roll !== 6) { s.turn = 1 - idx; s.sixes = 0; }
        return null;
      }
      // Only one real choice (e.g. one token out, or all choices are identical base tokens)? Just move it.
      const distinct = new Set(opts.map((t) => s.tokens[idx][t]));
      if (distinct.size === 1) { move(s, idx, opts[0]); return null; }
      s.phase = 'move';
      return null;
    }
    if (type === 'move') {
      if (s.phase !== 'move') return 'Roll first.';
      if (!movable(s, idx, s.roll).includes(token)) return 'That token can’t move.';
      move(s, idx, token);
      return null;
    }
    return 'Unknown move.';
  },
};
