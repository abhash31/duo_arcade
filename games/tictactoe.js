// Tic Tac Toe. Player who starts the round plays X.
const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

module.exports = {
  title: 'Tic Tac Toe',
  blurb: 'The classic. Three in a row wins.',
  rules: [
    'Whoever starts the round plays X; the other plays O. The starter alternates each round.',
    'Take turns placing your mark in an empty square of the 3×3 grid.',
    'Three of your marks in a row — across, down or diagonally — wins.',
    'If all nine squares fill with no three in a row, it’s a draw.',
  ],

  create(round) {
    const starter = round % 2;
    return { cells: Array(9).fill(null), turn: starter, xPlayer: starter, winner: null, over: false, line: null };
  },

  view(s) {
    return { cells: s.cells, turn: s.turn, xPlayer: s.xPlayer, winner: s.winner, over: s.over, line: s.line };
  },

  act(s, idx, { cell }) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Number.isInteger(cell) || cell < 0 || cell > 8) return 'Bad cell.';
    if (s.cells[cell] !== null) return 'That square is taken.';
    s.cells[cell] = idx;
    const line = LINES.find((l) => l.every((i) => s.cells[i] === idx));
    if (line) {
      s.over = true; s.winner = idx; s.line = line;
    } else if (s.cells.every((c) => c !== null)) {
      s.over = true; s.winner = 'draw';
    } else {
      s.turn = 1 - idx;
    }
    return null;
  },
};
