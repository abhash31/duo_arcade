// Detective Duo: a co-op whodunit with random Indian cases. The server builds and proves the case (detective-cases.js) and gives
// each player only their own half of the clues. The notebook, hints, hearts and the accusation are shared.
const Cases = require('./detective-cases');

const HEARTS = 5;
const SLOTS = { who: 'who', place: 'places', item: 'items' };
const QUIET = { quiet: true };

function newCase(s, now) {
  let seed = s.keep ? s.keep.seed : 0; s.keep = null;
  while (!seed || (s.recent.includes(Cases.settingOf(seed)) && Math.random() < 0.95)) seed = 1 + Math.floor(Math.random() * 2 ** 31); // not the same setting again soon
  s.recent = [Cases.settingOf(seed), ...s.recent].slice(0, 5);
  s.seed = seed; s.map = Cases.build(seed, s.level);
  s.picks = [{}, {}]; s.sure = [false, false]; s.notes = {}; s.hints = []; s.skip = [false, false]; s.startedAt = now;
}
const happened = (s, type, by) => { s.event = { n: (s.event ? s.event.n : 0) + 1, type, by }; };
const honest = (s) => s.map.truth.map((t, i) => (t.lied ? -1 : i)).filter((i) => i >= 0 && !s.hints.includes(i));
const full = (p) => Object.keys(SLOTS).every((k) => Number.isInteger(p[k]));

module.exports = {
  title: 'Detective Duo',
  blurb: 'A crime in the dark, and everyone’s a suspect. Each of you has half the clues.',
  noResign: true,
  coop: true,
  levels: true,
  rules: [
    'You’re two detectives on the same case: a murder, an attempted murder or a theft during a power cut. Find out who did it, where, and with what weapon. In a theft: what the loot is hidden in.',
    'Each of you gets different clues, and your partner can’t see yours. Tell each other everything! A call is best, the chat works too.',
    'While the lights were off, every suspect was in a different place, each with a different thing. So if one suspect was in the kitchen, no other suspect was.',
    '🤥 Everybody gives a statement. The culprit’s statement is a lie. Everybody else tells the truth.',
    'All other clues are always true: CCTV, the watchman’s register, the aunty next door…',
    '🔍 The culprit left two traces: a smell, a footprint, or after an attack a motive. You know one of them, but the notes that say who it fits are with your partner.',
    'Good to try: “Suppose it was Meera. Then she lied, and all the others told the truth. Does that fit?” If something clashes, it wasn’t Meera.',
    '✏️ You share one notebook. Tap a box for ✗, again for ✓. A ✓ crosses out the rest of its row and column by itself.',
    'Places are on a small map from left to right. “Next to” and “to the left of” are about that map.',
    '⚖️ To accuse, you both pick the same person, place and thing, and both tap “We’re sure”.',
    `You share ${HEARTS} hearts. A wrong accusation costs one. So does a 💡 hint, which clears one innocent person. Solving a case wins one back.`,
    'Every case is random, can always be solved by thinking, and can’t be solved alone. They get harder: more suspects, sneakier clues, and from level 10 the culprit has a helper who lies too.',
    'If you both tap 🔀, you get a different case.',
  ],

  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, solved: 0, recent: [], event: null, result: null, read: [true, true], winner: null, over: false };
    newCase(s, now);
    return s;
  },

  view(s, idx) {
    const c = s.map; const mine = c.hands[idx];
    return {
      level: s.level, seed: s.seed, hearts: s.hearts, maxHearts: HEARTS, solved: s.solved, title: c.title, icon: c.icon, kind: c.kind, words: c.words, victim: c.victim, intro: c.intro, loot: c.loot, who: c.who, places: c.places, items: c.items,
      liars: c.puzzle.liars, clues: mine.clues, about: mine.notes, picks: s.picks, sure: s.sure, notes: s.notes, hints: s.hints, canHint: s.hearts > 1 && honest(s).length > 0, skip: s.skip, event: s.event,
      result: s.read[idx] ? null : s.result, waiting: !s.read[1 - idx], turn: null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This game is over.';
    if (a.type === 'read') { if (s.read[idx]) return QUIET; s.read = [...s.read]; s.read[idx] = true; return null; }
    if (a.seed !== s.seed) return QUIET; // about the case before
    const c = s.map; const n = c.who.length; const whole = (v) => Number.isInteger(v) && v >= 0 && v < n;
    switch (a.type) {
      case 'note': { // one box of the shared notebook: t = thief?, p = place, i = thing
        if (!['t', 'p', 'i'].includes(a.grid) || !whole(a.row) || !(a.grid === 't' ? a.col === 0 : whole(a.col)) || ![0, 1, 2].includes(a.v)) return 'Unknown box.';
        const key = `${a.grid}${a.row}${a.col}`; s.notes = { ...s.notes }; if (a.v) s.notes[key] = a.v; else delete s.notes[key];
        return null;
      }
      case 'pick':
        if (!SLOTS[a.slot] || !Object.hasOwn(SLOTS, a.slot) || !whole(a.v)) return 'Unknown choice.';
        s.picks = [...s.picks]; s.picks[idx] = { ...s.picks[idx], [a.slot]: a.v }; s.sure = [false, false];
        return null;
      case 'sure': {
        if (a.on && !full(s.picks[idx])) return 'Pick a person, a place and a thing first.';
        s.sure = [...s.sure]; s.sure[idx] = !!a.on;
        if (!s.sure[0] || !s.sure[1]) return null;
        s.sure = [false, false];
        const [p, q] = s.picks; const keys = Object.keys(SLOTS);
        if (!keys.every((k) => p[k] === q[k])) { happened(s, 'differ', idx); return null; }
        if (!keys.every((k) => p[k] === c.answer[k])) {
          s.hearts -= 1; happened(s, 'wrong', idx);
          if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
          return null;
        }
        s.result = { level: s.level, kind: c.kind, words: c.words, victim: c.victim, confession: c.confession, title: c.title, loot: c.loot, who: c.who, places: c.places, items: c.items, answer: c.answer, truth: c.truth, lies: c.lies, minutes: Math.max(1, Math.round((now - s.startedAt) / 60000)) };
        s.read = [false, false]; s.solved += 1; s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); happened(s, 'solved', idx);
        newCase(s, now);
        return null;
      }
      case 'hint': {
        const list = honest(s);
        if (s.hearts < 2) return 'You need your last heart for the accusation.';
        if (!list.length) return 'There’s nobody left to clear.';
        s.hearts -= 1; s.hints = [...s.hints, list[Math.floor(Math.random() * list.length)]]; happened(s, 'hint', idx);
        return null;
      }
      case 'skip':
        s.skip = [...s.skip]; s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newCase(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
