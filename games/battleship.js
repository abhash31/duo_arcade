// Battleship: 10x10, five ships. Place in secret, then take turns firing one shot each.
const N = 10;
const SHIPS = [
  { name: 'Carrier', size: 5 },
  { name: 'Battleship', size: 4 },
  { name: 'Cruiser', size: 3 },
  { name: 'Submarine', size: 3 },
  { name: 'Destroyer', size: 2 },
];
const emptyGrid = () => Array.from({ length: N }, () => Array(N).fill(null));

function shipAt(fleet, r, c) {
  return fleet.find((s) => s.cells.some(([sr, sc]) => sr === r && sc === c));
}
const isSunk = (ship) => ship.hits >= ship.size;

module.exports = {
  title: 'Battleship',
  blurb: 'Hide your fleet, hunt theirs.',
  rules: [
    'Each of you secretly places five ships on your own 10×10 grid: Carrier (5), Battleship (4), Cruiser (3), Submarine (3) and Destroyer (2).',
    'Placing: pick a ship, choose ↔ or ↕ with Rotate, then tap where it starts. Tap a placed ship to pick it up again, or tap Random. Ships can’t overlap or hang off the board. Tap Ready when done.',
    'Once both fleets are ready, take turns firing one shot at a square in your partner’s waters.',
    '🔥 Red = hit, ⚪ dot = miss. When every square of a ship is hit, it’s sunk and both of you are told which ship it was.',
    'Sink all five of your partner’s ships first to win.',
  ],
  SHIPS,

  create(round) {
    return {
      phase: 'placing', fleets: [null, null], shots: [emptyGrid(), emptyGrid()],
      turn: round % 2, last: null, winner: null, over: false,
    };
  },

  view(s, idx) {
    const opp = 1 - idx;
    const oppFleet = s.fleets[opp] || [];
    return {
      phase: s.phase,
      ships: SHIPS,
      myFleet: s.fleets[idx],
      ready: !!s.fleets[idx],
      oppReady: !!s.fleets[opp],
      myShots: s.shots[idx], // my shots at them
      theirShots: s.shots[opp], // their shots at me
      oppSunk: oppFleet.filter(isSunk).map((sh) => ({ name: sh.name, cells: sh.cells })),
      mySunk: (s.fleets[idx] || []).filter(isSunk).map((sh) => sh.name),
      oppFleet: s.over ? oppFleet : null,
      turn: s.turn,
      last: s.last,
      winner: s.winner,
      over: s.over,
    };
  },

  act(s, idx, action) {
    if (s.over) return 'Game is over.';

    if (action.type === 'place') {
      if (s.phase !== 'placing') return 'Battle already started.';
      if (s.fleets[idx]) return 'Your fleet is already placed.';
      const list = Array.isArray(action.ships) ? action.ships : [];
      if (list.length !== SHIPS.length) return 'Place all five ships.';
      const taken = new Set();
      const fleet = [];
      for (const def of SHIPS) {
        const p = list.find((x) => x && x.name === def.name);
        if (!p) return `Missing ${def.name}.`;
        const { r, c, dir } = p;
        if (!Number.isInteger(r) || !Number.isInteger(c) || !['h', 'v'].includes(dir)) return 'Bad placement.';
        const cells = [];
        for (let i = 0; i < def.size; i++) {
          const cr = dir === 'v' ? r + i : r;
          const cc = dir === 'h' ? c + i : c;
          if (cr < 0 || cr >= N || cc < 0 || cc >= N) return `${def.name} is off the board.`;
          const key = cr * N + cc;
          if (taken.has(key)) return 'Ships overlap.';
          taken.add(key);
          cells.push([cr, cc]);
        }
        fleet.push({ name: def.name, size: def.size, cells, hits: 0 });
      }
      s.fleets[idx] = fleet;
      if (s.fleets[0] && s.fleets[1]) s.phase = 'battle';
      return null;
    }

    if (action.type === 'fire') {
      if (s.phase !== 'battle') return 'Waiting for both fleets.';
      if (s.turn !== idx) return 'Not your turn.';
      const { r, c } = action;
      if (!Number.isInteger(r) || !Number.isInteger(c) || r < 0 || r >= N || c < 0 || c >= N) return 'Bad target.';
      if (s.shots[idx][r][c]) return 'You already fired there.';
      const opp = 1 - idx;
      const ship = shipAt(s.fleets[opp], r, c);
      let sunk = null;
      if (ship) {
        ship.hits += 1;
        s.shots[idx][r][c] = 'hit';
        if (isSunk(ship)) sunk = ship.name;
      } else {
        s.shots[idx][r][c] = 'miss';
      }
      s.last = { by: idx, r, c, hit: !!ship, sunk };
      if (s.fleets[opp].every(isSunk)) {
        s.over = true; s.winner = idx;
      } else {
        s.turn = opp;
      }
      return null;
    }

    return 'Unknown move.';
  },
};
