// Five in a Row (Gomoku) on a 15x15 board.
const N = 15;

function lineThrough(b, r, c, p) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [[r, c]];
    for (const sign of [1, -1]) {
      let rr = r + dr * sign; let cc = c + dc * sign;
      while (rr >= 0 && rr < N && cc >= 0 && cc < N && b[rr][cc] === p) { cells.push([rr, cc]); rr += dr * sign; cc += dc * sign; }
    }
    if (cells.length >= 5) return cells;
  }
  return null;
}

module.exports = {
  title: 'Five in a Row',
  blurb: 'Like tic tac toe, but bigger — get five.',
  rules: [
    'Take turns placing one stone on any empty point of the 15×15 board.',
    'The first to get five (or more) of their stones in an unbroken line — across, down or diagonally — wins.',
    'Watch out for open threes and fours: a line of four with both ends open can’t be blocked in one move.',
    'If the board fills up with no five, it’s a draw.',
  ],

  create(round) {
    return { board: Array.from({ length: N }, () => Array(N).fill(null)), turn: round % 2, last: null, line: null, winner: null, over: false };
  },

  view(s) {
    return { board: s.board, turn: s.turn, last: s.last, line: s.line, winner: s.winner, over: s.over };
  },

  act(s, idx, { r, c } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= N || c < 0 || c >= N) return 'Bad point.';
    if (s.board[r][c] !== null) return 'That point is taken.';
    s.board[r][c] = idx;
    s.last = [r, c];
    const line = lineThrough(s.board, r, c, idx);
    if (line) { s.over = true; s.winner = idx; s.line = line; }
    else if (s.board.every((row) => row.every((x) => x !== null))) { s.over = true; s.winner = 'draw'; }
    else s.turn = 1 - idx;
    return null;
  },
};
