// Checkers (English draughts) on 8x8. Player 0 starts at the bottom (rows 5-7) moving up,
// player 1 at the top moving down. Captures are compulsory; multi-jumps continue.
const N = 8;

function dirsFor(piece) {
  if (piece.k) return [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  return piece.p === 0 ? [[-1, 1], [-1, -1]] : [[1, 1], [1, -1]];
}
const inB = (r, c) => r >= 0 && r < N && c >= 0 && c < N;

function jumpsFrom(b, r, c) {
  const piece = b[r][c];
  const out = [];
  for (const [dr, dc] of dirsFor(piece)) {
    const mr = r + dr; const mc = c + dc; const tr = r + 2 * dr; const tc = c + 2 * dc;
    if (inB(tr, tc) && b[mr][mc] && b[mr][mc].p !== piece.p && !b[tr][tc]) {
      out.push({ from: [r, c], to: [tr, tc], capture: [mr, mc] });
    }
  }
  return out;
}

function movesFor(s, idx) {
  const b = s.board;
  if (s.chain) return jumpsFrom(b, s.chain[0], s.chain[1]);
  const jumps = []; const steps = [];
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      const piece = b[r][c];
      if (!piece || piece.p !== idx) continue;
      jumps.push(...jumpsFrom(b, r, c));
      for (const [dr, dc] of dirsFor(piece)) {
        if (inB(r + dr, c + dc) && !b[r + dr][c + dc]) steps.push({ from: [r, c], to: [r + dr, c + dc] });
      }
    }
  }
  return jumps.length ? jumps : steps;
}

module.exports = {
  title: 'Checkers',
  blurb: 'Jump, capture, get kinged.',
  rules: [
    'Your pieces start at the bottom of your screen. Pieces move one square diagonally forward onto an empty dark square.',
    'Capture by jumping diagonally over an enemy piece onto the empty square right behind it. The jumped piece is removed.',
    'Capturing is compulsory: if you can jump, you must (you choose which jump). Only legal moves are highlighted.',
    'If, after a jump, the same piece can jump again, it must keep jumping in the same turn.',
    'Reach the far side and your piece becomes a King 👑, which moves and jumps both forward and backward. Becoming a King ends the turn.',
    'You win when your partner has no pieces left or no legal move. If 40 moves each pass with no capture, it’s a draw.',
  ],

  create(round) {
    const board = Array.from({ length: N }, (_, r) => Array.from({ length: N }, (_, c) => {
      if ((r + c) % 2 === 0) return null;
      if (r < 3) return { p: 1, k: false };
      if (r > 4) return { p: 0, k: false };
      return null;
    }));
    return { board, turn: round % 2, chain: null, last: null, quiet: 0, winner: null, over: false };
  },

  view(s, idx) {
    const count = [0, 0];
    s.board.flat().forEach((p) => { if (p) count[p.p] += 1; });
    return {
      board: s.board, turn: s.turn, chain: s.chain, last: s.last, count,
      moves: !s.over && s.turn === idx ? movesFor(s, idx) : [],
      winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { from, to } = {}) {
    if (s.over) return 'Game is over.';
    if (s.turn !== idx) return 'Not your turn.';
    if (!Array.isArray(from) || !Array.isArray(to)) return 'Bad move.';
    const moves = movesFor(s, idx);
    const m = moves.find((x) => x.from[0] === from[0] && x.from[1] === from[1] && x.to[0] === to[0] && x.to[1] === to[1]);
    if (!m) return moves.some((x) => x.capture) ? 'You must capture!' : 'That move isn’t allowed.';

    const b = s.board;
    const piece = b[from[0]][from[1]];
    b[from[0]][from[1]] = null;
    b[to[0]][to[1]] = piece;
    if (m.capture) b[m.capture[0]][m.capture[1]] = null;
    let promoted = false;
    if (!piece.k && ((piece.p === 0 && to[0] === 0) || (piece.p === 1 && to[0] === N - 1))) { piece.k = true; promoted = true; }
    s.last = { from, to };
    s.quiet = m.capture ? 0 : s.quiet + 1;

    if (m.capture && !promoted && jumpsFrom(b, to[0], to[1]).length) {
      s.chain = to; // same player continues
      return null;
    }
    s.chain = null;
    s.turn = 1 - idx;
    if (movesFor(s, s.turn).length === 0) { s.over = true; s.winner = idx; }
    else if (s.quiet >= 80) { s.over = true; s.winner = 'draw'; }
    return null;
  },
};
