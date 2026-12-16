// Quick Draw: wait for GO, then tap as fast as you can. First to 3 rounds.
// Reaction time is measured on each player's own device, so internet lag doesn't matter.
const FIRST_TO = 3;
const MIN_WAIT = 1500;
const MAX_WAIT = 4500;
const TAP_WINDOW = 3000; // after GO, how long before a no-tap counts as a miss
const REVEAL_MS = 2500;

function startRound(s, now) {
  s.phase = 'wait';
  s.delay = MIN_WAIT + Math.floor(Math.random() * (MAX_WAIT - MIN_WAIT));
  s.goAt = now + s.delay + 600; // +600ms so both screens have the round before the wait starts
  s.taps = [null, null];
  s.roundNo += 1;
}

function resolve(s, now) {
  const [a, b] = s.taps;
  const score = (t) => (!t || t.early ? Infinity : t.ms);
  const sa = score(a); const sb = score(b);
  let w = null;
  if (sa !== sb && Math.min(sa, sb) !== Infinity) w = sa < sb ? 0 : 1;
  if (w !== null) s.wins[w] += 1;
  s.history.push({ taps: [a, b], winner: w });
  s.phase = 'reveal';
  s.endsAt = now + REVEAL_MS;
  if (w !== null && s.wins[w] >= FIRST_TO) { s.over = true; s.winner = w; }
}

module.exports = {
  title: 'Quick Draw',
  blurb: 'Wait for GO… then tap! Fastest reflexes win.',
  rules: [
    'Each round the screen says “Wait…”. After a random moment it flashes GO!',
    'Tap the big button the instant you see GO. Fastest reaction wins the round.',
    'Tap before GO and it’s a false start — you lose that round. 😅',
    'Times are measured on each of your own devices, so a slow internet connection doesn’t count against you.',
    `First to win ${FIRST_TO} rounds wins.`,
  ],

  create(round, now = Date.now()) {
    const s = { wins: [0, 0], history: [], roundNo: 0, winner: null, over: false };
    startRound(s, now);
    return s;
  },

  view(s, idx, now = Date.now()) {
    return {
      phase: s.phase, roundNo: s.roundNo, goIn: s.phase === 'wait' ? s.goAt - now : null,
      myTap: s.taps[idx], oppTapped: !!s.taps[1 - idx], wins: s.wins, firstTo: FIRST_TO,
      last: s.history[s.history.length - 1] || null, turn: null, winner: s.winner, over: s.over,
    };
  },

  act(s, idx, { ms, early } = {}, now = Date.now()) {
    if (s.over) return 'Game is over.';
    if (s.phase !== 'wait') return 'Next round is coming…';
    if (s.taps[idx]) return 'Already tapped.';
    if (early) s.taps[idx] = { early: true };
    else {
      const t = Number(ms);
      if (!Number.isFinite(t) || t < 80 || t > TAP_WINDOW) return 'That tap didn’t count.';
      if (now < s.goAt - 300) s.taps[idx] = { early: true }; // tapped well before GO, whatever the client says
      else s.taps[idx] = { ms: Math.round(t) };
    }
    if (s.taps[0] && s.taps[1]) resolve(s, now);
    return null;
  },

  tick(s, now = Date.now()) {
    if (s.over) return false;
    if (s.phase === 'wait' && now >= s.goAt + TAP_WINDOW + 500) { resolve(s, now); return true; }
    if (s.phase === 'reveal' && now >= s.endsAt) { startRound(s, now); return true; }
    return false;
  },
};
