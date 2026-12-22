// Museum Heist: sneak in, take the painting, carry it out together. Each browser moves its own box and reports being
// noticed; the server owns the museum seed, the security clock, hearts, vault doors and the painting.
const Engine = require('../public/heist-engine');

const HEARTS = 5;

function restart(s, now) { // back to the van, or to the painting's room if you already have it
  s.attempt += 1;
  s.startedAt = now;
  s.open = []; // vault doors lock again
  s.at = [false, false];
}
function newMuseum(s, now) {
  s.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  s.map = Engine.build(s.seed, s.level);
  s.carrying = false;
  s.skip = [false, false];
  s.caught = null;
  restart(s, now);
}

module.exports = {
  title: 'Museum Heist',
  blurb: 'Co-op stealth. Sneak in, grab the painting, carry it out together.',
  noResign: true,
  rules: [
    'You’re the pink box and the blue box, the world’s smallest art thieves. Sneak through the museum to the painting on the far right, then carry it all the way back to your van.',
    'Three buttons: ◀ ▶ and JUMP (or the arrow keys and Space).',
    'Stand by the painting together to lift it. It’s heavy: you walk slower, and you can only go as far as your partner keeps up. Move in step!',
    'Cameras sweep the room: hide behind the statues and dash when they look away.',
    'Guards only see where their torch points. Slip behind the curtains when one comes past.',
    'Laser curtains blink on and off. Step through while they’re off.',
    'Some lasers are off only while someone stands on the plate, so hold it for each other.',
    '🔑 plates: stand on both at the same time to open the vault door. It locks again for the way back.',
    `You share ${HEARTS} hearts. If either of you is noticed the alarm goes off and you lose one. You both start again from the van, or from the painting’s room if you’re already carrying it.`,
    'Every museum is random and has its own one-of-a-kind masterpiece. They get longer, and security gets quicker. A finished heist wins back a heart. If you both tap 🔀, you get a different museum.',
  ],

  create(_round, now = Date.now()) {
    const s = { level: 1, hearts: HEARTS, loot: [], attempt: 0, winner: null, over: false };
    newMuseum(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      level: s.level, seed: s.seed, attempt: s.attempt, elapsed: now - s.startedAt, hearts: s.hearts, maxHearts: HEARTS, open: s.open,
      carrying: s.carrying, at: s.at, loot: s.loot, skip: s.skip, caught: s.caught, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, onGround], seed, attempt }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    const p = data && data.p;
    if (!Array.isArray(p) || data.seed !== s.seed || data.attempt !== s.attempt || !Number.isFinite(p[0]) || !Number.isFinite(p[1])) return null;
    return { p: [p[0], p[1], p[2] ? 1 : 0], seed: s.seed, attempt: s.attempt };
  },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This heist is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return { quiet: true }; // about an earlier attempt
    switch (a.type) {
      case 'door':
        if (!s.map.pairs.some((p) => p.door === a.id)) return 'Unknown door.';
        if (s.open.includes(a.id)) return { quiet: true };
        s.open.push(a.id);
        return null;
      case 'at': // standing at the goal: the painting on the way in, the van on the way out
        if (!!a.carrying !== s.carrying) return { quiet: true };
        s.at[idx] = !!a.on;
        if (!s.at[0] || !s.at[1]) return null;
        if (!s.carrying) { s.carrying = true; s.open = []; s.at = [false, false]; return null; }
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
