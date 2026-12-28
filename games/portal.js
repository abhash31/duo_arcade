// Portal Pals: a co-op portal platformer. Each browser moves its own box; the server owns the room seed, hearts,
// both ends of the portal and who is at the exit.
const Engine = require('../public/portal-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5;
const SPARE = 3; // wild rooms to keep ready

function newRoom(s) {
  // Brand-new wild rooms come first: the players' browsers find and check them in the background while you play.
  s.wild = s.keep ? s.keep.wild : s.level > 2 && s.found.length && s.map && !s.wild ? s.found.shift() : 0;
  if (s.wild) { s.seed = s.keep ? s.keep.seed : 1 + Math.floor(Math.random() * 2 ** 31); s.keep = null; s.map = Engine.build(s.seed, s.level, null, false, s.wild); } else s.map = fresh(s, (seed) => Engine.build(seed, s.level));
  s.portals = [null, null];
  s.door = [false, false];
  s.skip = [false, false];
}

module.exports = {
  title: 'Portal Pals',
  blurb: 'Two boxes, one portal. Each of you makes one end.',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box. Get both of you into the exit to finish the room.',
    'Pink makes one end of the portal and blue makes the other. Walk or fall into one end and you come out of the other. It only works when both ends are up!',
    'Four buttons: ◀ ▶, JUMP and 🌀 to shoot your portal. On a keyboard: the arrow keys, Space to jump, and E or ↓ to shoot.',
    'Portals only stick to white panels. You don’t have to aim: your next shot goes to the panel with the dotted line, on the side you’re facing. Press 🌀 again for the next panel. There’s room for one portal per panel.',
    'You can shoot through glass and gates, but not through walls.',
    'You keep your speed. Fall into a floor portal from high up and you fly out of the other end just as fast.',
    'Plates work while someone stands on them. They hold gates open.',
    'Green pads bounce you high, and air jets carry you up (lean out onto a ledge).',
    'You can’t stand on each other here, so think in portals!',
    `You share ${HEARTS} hearts. Spikes cost one and send you back to the start of the room. The portals stay where they are. Finishing a room gives one heart back.`,
    'Every level is a little harder than the last: the later rooms take more planning.',
    'Rooms are random. From room 3 there are wild ones too. Your phones think up brand-new ones while you play, and check that they can be finished. If you both tap 🔀, you get a different room.',
  ],

  levels: true,
  create(_round, _now, _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, winner: null, over: false, map: null, found: [], wild: 0 };
    newRoom(s);
    return s;
  },

  view(s) {
    return { level: s.level, seed: s.seed, wild: s.wild, search: s.found.length < SPARE, hearts: s.hearts, maxHearts: HEARTS, portals: s.portals, door: s.door, skip: s.skip, turn: null, winner: s.winner, over: s.over };
  },

  liveOk(s) { return !s.over; },
  // Position updates: { p: [x, y, flags, vx, vy, dir, rel], n: [clock], seed }. Returns a clean copy, or null to drop it.
  cleanLive(s, data) {
    if (!data || data.seed !== s.seed) return null;
    const live = clean(data);
    return live && { ...live, seed: s.seed };
  },

  act(s, idx, a = {}) {
    if (s.over) return 'This game is over.';
    if (a.type === 'found') { // a wild room found by a player's browser
      if (!Number.isInteger(a.wild) || a.wild < 1 || a.wild > 2 ** 31) return 'Unknown room.';
      if (s.found.length >= SPARE || s.found.includes(a.wild)) return { quiet: true };
      s.found.push(a.wild);
      return null;
    }
    if (a.seed !== s.seed) return { quiet: true }; // about a room we've already left
    switch (a.type) {
      case 'portal':
        if (!Number.isInteger(a.k) || !s.map.panels[a.k]) return 'Unknown panel.';
        if (s.portals[1 - idx] === a.k) return { quiet: true }; // your partner was quicker
        s.portals = [...s.portals]; s.portals[idx] = a.k;
        return null;
      case 'die':
        s.hearts -= 1;
        s.door[idx] = false;
        if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
        return null;
      case 'door':
        s.door[idx] = !!a.on;
        if (s.door[0] && s.door[1]) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); newRoom(s); }
        return null;
      case 'skip':
        s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) newRoom(s);
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
