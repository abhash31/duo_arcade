// Dots and Boxes: 5x5 boxes (6x6 dots). Close a box, claim it, go again.
const R = 5;
const C = 5;

module.exports = {
  title: 'Dots & Boxes',
  blurb: 'Draw lines, close boxes, go again.',
  rules: [
    'Take turns drawing one line between two neighbouring dots (tap the gap between them).',
    'If your line completes the fourth side of a box, that box is yours — it fills with your colour — and you must draw another line.',
    'If your line doesn’t close a box, it’s your partner’s turn.',
    'When every box is claimed, whoever owns more boxes wins.',
    'Tip: avoid drawing the third side of a box — that hands it to your partner.',
  ],

  create(round) {
    return {
      h: Array.from({ length: R + 1 }, () => Array(C).fill(null)),
      v: Array.from({ length: R }, () => Array(C + 1).fill(null)),
      boxes: Array.from({ length: R }, () => Array(C).fill(null)),
      turn: round % 2, last: null, winner: null, over: false,
    };
  },

  view(s) {
    const count = [0, 1].map((p) => s.boxes.flat().filter((x) => x === p).length);
    return { h: s.h, v: s.v, boxes: s.boxes, turn: s.turn, last: s.last, count, winner: s.winner, over: s.over };
  },

  act(s, idx, { kind, r, c } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    const grid = kind === 'h' ? s.h : kind === 'v' ? s.v : null;
    if (!grid || !Number.isInteger(r) || !Number.isInteger(c) || !grid[r] || grid[r][c] === undefined) return 'Bad line.';
    if (grid[r][c] !== null) return 'That line is already drawn.';
    grid[r][c] = idx;
    s.last = { kind, r, c };

    const candidates = kind === 'h' ? [[r - 1, c], [r, c]] : [[r, c - 1], [r, c]];
    let closed = 0;
    for (const [br, bc] of candidates) {
      if (br < 0 || br >= R || bc < 0 || bc >= C || s.boxes[br][bc] !== null) continue;
      if (s.h[br][bc] !== null && s.h[br + 1][bc] !== null && s.v[br][bc] !== null && s.v[br][bc + 1] !== null) {
        s.boxes[br][bc] = idx; closed += 1;
      }
    }
    if (s.boxes.flat().every((x) => x !== null)) {
      s.over = true;
      const a = s.boxes.flat().filter((x) => x === 0).length;
      const b = R * C - a;
      s.winner = a === b ? 'draw' : a > b ? 0 : 1;
    } else if (!closed) {
      s.turn = 1 - idx;
    }
    return null;
  },
};
