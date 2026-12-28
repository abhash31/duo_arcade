// Prison Break: a co-op stealth platformer. Each browser moves its own box and reports being caught;
// the server owns the level seed, chances left, keycards, switches and who is at the getaway hatch.
const Engine = require('../public/prison-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const CHANCES = 5;

function resetLevel(s, now) { // back to the cell, everything locked again
  s.attempt += 1;
  s.startedAt = now;
  s.latched = [];
  s.cards = [false, false];
  s.exit = [false, false];
}
function newLevel(s, now) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.skip = [false, false];
  s.caught = null;
  resetLevel(s, now);
}

module.exports = {
  title: 'Prison Break',
  blurb: 'Sneak past guards and lasers to freedom.',
  noResign: true,
  coop: true,
  rules: [
    'You’re cellmates and you’re getting out tonight! One of you is the pink box, the other the blue box. Same three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'To escape a level: find the pink keycard and the blue keycard (each of you can only take your own colour), then both reach the getaway hatch at the top. It stays locked until you have both cards.',
    'If either of you is caught, the alarm goes off: LOCKDOWN! You both go back to your cell, the keycards are put back and every door locks again.',
    `You have ${CHANCES} chances for the whole run. Escaping a level gives one back. When they’re gone, you start the same level again with all of them back.`,
    'Guards: stay out of the torch beam and don’t bump into them. Stand on the ☎ plate and the guard goes into his booth to answer the phone. Step off and he comes straight back out! You can also try to sneak past behind him.',
    'Searchlights: hide behind the pillars and dash when the light has passed.',
    'Lasers ignore their own colour: pink walks through pink lasers, blue through blue ones.',
    '🔑 plates open the vault door only when you both stand on them at the same moment. After that it stays open.',
    'Cell doors and the laundry lift work while someone stands on their plate. Cell doors never stop you going back to help.',
    'High walls: jump from your partner’s head, then hit the red switch to drop a ladder.',
    'Electric floors catch you like a guard would, and the planks above them give way soon after you land.',
    'In the stairwells: green pads bounce you high, air jets carry you up (lean out onto a ledge), and conveyor belts push you along.',
    'Every level is a little harder than the last: quicker guards and searchlights, taller lasers and longer prisons.',
    'Every prison is randomly generated and gets taller and faster as you go. If you both tap 🔀, you get a different one.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, chances: CHANCES, attempt: 0, winner: null, over: false };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      level: s.level, seed: s.seed, attempt: s.attempt, elapsed: now - s.startedAt, chances: s.chances, maxChances: CHANCES,
      latched: s.latched, cards: s.cards, exit: s.exit, skip: s.skip, caught: s.caught, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, flags, vx, vy, dir, rel], n: [clock], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    if (!data || data.seed !== s.seed || data.attempt !== s.attempt) return null;
    const live = clean(data);
    return live && { ...live, seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This run is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // about an earlier attempt
    switch (a.type) {
      case 'latch': // a red switch, or a pair of key plates
        if (![...s.map.buttons, ...s.map.syncs].some((b) => b.id === a.id)) return 'Unknown switch.';
        if (s.latched.includes(a.id)) return { quiet: true };
        s.latched.push(a.id);
        return null;
      case 'card':
        if (s.cards[idx]) return { quiet: true };
        s.cards[idx] = true;
        return this.tryEscape(s, now);
      case 'caught':
        s.chances -= 1;
        s.caught = { by: idx, how: ['guard', 'light', 'laser', 'floor'].includes(a.how) ? a.how : 'guard' };
        if (s.chances <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else resetLevel(s, now);
        return null;
      case 'exit':
        s.exit[idx] = !!a.on;
        return this.tryEscape(s, now);
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newLevel(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },

  tryEscape(s, now) {
    if (s.exit[0] && s.exit[1] && s.cards[0] && s.cards[1]) {
      s.level += 1;
      s.chances = Math.min(CHANCES, s.chances + 1);
      newLevel(s, now);
    }
    return null;
  },
};
