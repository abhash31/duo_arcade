// Reversi on 8x8. Outflank to flip. Most discs at the end wins.
const N = 8;
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

function flips(b, r, c, p) {
  if (b[r][c] !== null) return [];
  const out = [];
  for (const [dr, dc] of DIRS) {
    const line = [];
    let rr = r + dr; let cc = c + dc;
    while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr][cc] === 1 - p) { line.push([rr, cc]); rr += dr; cc += dc; }
    if (line.length && rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr][cc] === p) out.push(...line);
  }
  return out;
}
function validMoves(b, p) {
  const out = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (flips(b, r, c, p).length) out.push([r, c]);
  return out;
}
const counts = (b) => [0, 1].map((p) => b.flat().filter((x) => x === p).length);

module.exports = {
  title: 'Reversi',
  blurb: 'Outflank and flip. Own the board.',
  rules: [
    'Each of you has a colour. The board starts with two discs each in the centre.',
    'On your turn, place a disc so that one or more straight lines (across, down or diagonal) of your partner’s discs are sandwiched between your new disc and another of yours.',
    'Every sandwiched disc flips to your colour. Valid squares are marked with a dot.',
    'If you have no valid move, your turn is skipped automatically. If neither of you can move, the game ends.',
    'Whoever has the most discs on the board at the end wins. Corners can never be flipped — grab them!',
  ],

  create(round) {
    const board = Array.from({ length: N }, () => Array(N).fill(null));
    board[3][3] = 1; board[4][4] = 1; board[3][4] = 0; board[4][3] = 0;
    return { board, turn: round % 2, last: null, flipped: [], passed: null, winner: null, over: false };
  },

  view(s, idx) {
    return {
      board: s.board, turn: s.turn, last: s.last, flipped: s.flipped, passed: s.passed, count: counts(s.board),
      moves: !s.over && s.turn === idx ? validMoves(s.board, idx) : [],
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { r, c } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= N || c < 0 || c >= N) return 'Bad square.';
    const f = flips(s.board, r, c, idx);
    if (!f.length) return 'That square doesn’t flip anything.';
    s.board[r][c] = idx;
    f.forEach(([fr, fc]) => { s.board[fr][fc] = idx; });
    s.last = [r, c]; s.flipped = f; s.passed = null;
    const opp = 1 - idx;
    if (validMoves(s.board, opp).length) s.turn = opp;
    else if (validMoves(s.board, idx).length) { s.turn = idx; s.passed = opp; }
    else {
      s.over = true;
      const [a, b] = counts(s.board);
      s.winner = a === b ? 'draw' : a > b ? 0 : 1;
    }
    return null;
  },
};
