// Draw Together: one shared canvas, both of you draw at the same time. No winner — just art.
const { COLORS } = require('./doodle');
const MAX_STROKES = 3000;

module.exports = {
  title: 'Draw Together',
  blurb: 'One canvas, two artists. Save your masterpiece.',
  noResign: true,
  coop: true,
  rules: [
    'A shared canvas — you can both draw at the same time and see each other’s lines appear live.',
    'Pick a colour and pen size. White works as an eraser.',
    '“Undo” removes your own last line (never your partner’s). “Clear” wipes the whole canvas for both of you.',
    'Tap 💾 Save to download the drawing as a picture on your device.',
    'There’s no winner and no timer. Play a game of noughts and crosses, draw each other, leave little notes — whatever you like. 💕',
  ],

  create() {
    return { strokes: [], clears: 0, winner: null, over: false };
  },

  view(s) {
    return { strokes: s.strokes, clears: s.clears, turn: null, winner: null, over: false };
  },

  // Who may send in-progress strokes to their partner: both, always.
  liveOk() { return true; },

  act(s, idx, a = {}) {
    switch (a.type) {
      case 'stroke': {
        const pts = a.pts;
        if (!Array.isArray(pts) || pts.length < 1 || pts.length > 3000) return 'Bad stroke.';
        if (!pts.every((p) => Array.isArray(p) && p.length === 2 && p.every((n) => typeof n === 'number' && n >= -0.05 && n <= 1.05))) return 'Bad stroke.';
        if (!COLORS.includes(a.color)) return 'Bad colour.';
        const size = Number(a.size);
        if (!(size >= 0.002 && size <= 0.08)) return 'Bad size.';
        if (s.strokes.length >= MAX_STROKES) return 'The canvas is full — save it and clear!';
        s.strokes.push({ by: idx, pts: pts.map(([x, y]) => [Math.round(x * 1000) / 1000, Math.round(y * 1000) / 1000]), color: a.color, size });
        return null;
      }
      case 'undo': {
        for (let i = s.strokes.length - 1; i >= 0; i--) {
          if (s.strokes[i].by === idx) { s.strokes.splice(i, 1); return null; }
        }
        return 'Nothing of yours to undo.';
      }
      case 'clear':
        s.strokes = [];
        s.clears += 1;
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
