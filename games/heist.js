// Museum Heist: sneak in, take the painting, carry it out together. Each browser moves its own box and reports being
// noticed; the server owns the museum seed, the security clock, hearts, vault doors and the painting.
const Engine = require('../public/heist-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;

function restart(s, now) { // back to the van, or to the painting's room if you already have it
  if (!s.carrying) { // vaults lock again and the keys go back; on the way out they stay open
    s.open = [];
    s.keys = {}; // vault door -> [pink, blue]: 0 = still hanging there, 1 = being carried, 2 = in the lock
  }
  s.attempt += 1;
  s.startedAt = now;
  s.at = [false, false];
}
function newMuseum(s, now) {
  s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.carrying = false;
  s.skip = [false, false];
  s.caught = null;
  restart(s, now);
}

module.exports = {
  title: 'Museum Heist',
  blurb: 'Sneak in, then carry the painting out together.',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, the world’s smallest art thieves. Sneak through the museum to the painting on the far right, then carry it all the way back to your van.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Stand by the painting together to lift it. It’s heavy: you walk slower, and you can only go as far as your partner keeps up. Move in step!',
    'Cameras sweep the room: hide behind the statues and dash when they look away.',
    'Guards only see where their torch points. Slip behind the curtains when one comes past.',
    'Laser curtains blink on and off. Step through while they’re off.',
    'Some lasers are off only while someone stands on the plate, so hold it for each other.',
    'Jump over tripwires, even with the painting. Moving walkways push you along or back.',
    '🔑 Vault doors have a pink lock and a blue lock. Grab the key of your own colour (some need a jump) and take it to the door. When both keys are in, the door opens, and it stays open for the way back.',
    `You share ${HEARTS} hearts. If either of you is noticed the alarm goes off and you lose one. You both start again from the van, or from the painting’s room if you’re already carrying it.`,
    'Every level is a little harder than the last: quicker cameras and guards, faster lasers and higher tripwires.',
    'Every museum is random and has its own one-of-a-kind masterpiece. They get longer, and security gets quicker. A finished heist wins back a heart. If you both tap 🔀, you get a different museum.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, loot: [], attempt: 0, winner: null, over: false };
    newMuseum(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      level: s.level, seed: s.seed, attempt: s.attempt, elapsed: now - s.startedAt, hearts: s.hearts, maxHearts: HEARTS, open: s.open, keys: s.keys,
      carrying: s.carrying, at: s.at, loot: s.loot, skip: s.skip, caught: s.caught, turn: null, winner: s.winner, over: s.over,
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
    if (s.over) return 'This heist is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // about an earlier attempt
    switch (a.type) {
      case 'key': case 'lock': { // you grabbed your key / you put it in the door
        if (!s.map.doors.some((d) => d.id === a.id)) return 'Unknown door.';
        const k = s.keys[a.id] || (s.keys[a.id] = [0, 0]);
        if (k[idx] !== (a.type === 'key' ? 0 : 1)) return { quiet: true };
        k[idx] += 1;
        if (k[0] === 2 && k[1] === 2) s.open.push(a.id);
        return null;
      }
      case 'at': // standing at the goal: the painting on the way in, the van on the way out
        if (!!a.carrying !== s.carrying) return { quiet: true };
        s.at[idx] = !!a.on;
        if (!s.at[0] || !s.at[1]) return null;
        if (!s.carrying) { s.carrying = true; s.at = [false, false]; return null; }
        s.loot.push(Engine.art(s.seed).title);
        s.level += 1;
        s.hearts = Math.min(HEARTS, s.hearts + 1);
        newMuseum(s, now);
        return null;
      case 'caught':
        s.hearts -= 1;
        s.caught = { by: idx, how: ['laser', 'camera', 'guard'].includes(a.how) ? a.how : 'camera' };
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        else restart(s, now);
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newMuseum(s, now);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
