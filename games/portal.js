// Portal Pals: a co-op portal platformer. Each browser moves its own box; the server owns the room seed, hearts,
// both ends of the portal and who is at the exit.
const Engine = require('../public/portal-engine');
const { clean } = require('./live');

const HEARTS = 5;

function newRoom(s) {
  s.seed = 1 + Math.floor(Math.random() * 2 ** 31);
  let map = Engine.build(s.seed, s.level);
  // Not the same kind of room twice in a row
  for (let i = 0; i < 8 && s.level > 1 && s.map && map.name === s.map.name; i++) { s.seed = 1 + Math.floor(Math.random() * 2 ** 31); map = Engine.build(s.seed, s.level); }
  s.map = map;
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
    'You can’t stand on each other here. The portal is your only way up!',
    `You share ${HEARTS} hearts. Spikes cost one and send you back to the start of the room. The portals stay where they are. Finishing a room gives one heart back.`,
    'Rooms are random. From room 5 there are wild ones too, thrown together at random and checked so they can always be finished. If you both tap 🔀, you get a different room.',
  ],

  create() {
    const s = { level: 1, hearts: HEARTS, winner: null, over: false, map: null };
    newRoom(s);
    return s;
  },

  view(s) {
    return { level: s.level, seed: s.seed, hearts: s.hearts, maxHearts: HEARTS, portals: s.portals, door: s.door, skip: s.skip, turn: null, winner: s.winner, over: s.over };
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
