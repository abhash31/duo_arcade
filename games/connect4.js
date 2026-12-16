// Connect 4: 7 columns x 6 rows. Board is board[row][col], row 0 at the top.
const ROWS = 6;
const COLS = 7;

module.exports = {
  title: 'Connect 4',
  blurb: 'Drop discs, line up four in a row.',
  rules: [
    'The board has 7 columns and 6 rows. Take turns dropping one disc into any column that isn’t full — it falls to the lowest empty spot.',
    'Get four of your discs in a line — across, up-and-down, or diagonally — to win.',
    'If the board fills up with no line of four, it’s a draw.',
    'Who goes first alternates each round.',
  ],

  create(round) {
    return {
      board: Array.from({ length: ROWS }, () => Array(COLS).fill(null)),
      turn: round % 2,
      winner: null,
      over: false,
      line: null,
      last: null,
    };
  },

  view(s) {
    return { board: s.board, turn: s.turn, winner: s.winner, over: s.over, line: s.line, last: s.last };
  },

  act(s, idx, { col }) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Number.isInteger(col) || col < 0 || col >= COLS) return 'Bad column.';
    let row = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (s.board[r][col] === null) { row = r; break; }
    }
    if (row < 0) return 'That column is full.';
    s.board[row][col] = idx;
    s.last = [row, col];

    const line = findLine(s.board, row, col, idx);
    if (line) {
      s.over = true; s.winner = idx; s.line = line;
    } else if (s.board[0].every((c) => c !== null)) {
      s.over = true; s.winner = 'draw';
    } else {
      s.turn = 1 - idx;
    }
    return null;
  },
};

function findLine(b, row, col, who) {
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (const [dr, dc] of dirs) {
    const cells = [[row, col]];
    for (const sign of [1, -1]) {
      let r = row + dr * sign;
      let c = col + dc * sign;
      while (r >= 0 && r < ROWS && c >= 0 && c < COLS && b[r][c] === who) {
        cells.push([r, c]);
        r += dr * sign; c += dc * sign;
      }
    }
    if (cells.length >= 4) return cells;
  }
  return null;
}
