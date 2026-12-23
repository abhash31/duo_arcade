/* Flood Escape — random level generator and rising water. Movement comes from tower-engine.js.
   A level is a tall shaft that floods from the bottom: random climbs of every kind, some with a deck in between and some
   open all the way down, and the airlock at the top. Nothing to hold open and nothing to switch off: just get out. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.FloodEngine = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { W, SIZE } = T;
  const VIEW_H = 19;
  const START = 0.5; // the water begins right under your feet (the first floor is at 1)
  const EASE = 12; // seconds in which it picks up speed
  const STYLES = ['springs', 'winds', 'belts', 'ledges', 'blocks', 'shelves', 'pillars', 'colours', 'planks', 'movers'];
  const BOOST = 'Too high for one! Jump from your partner’s head. A rope ladder drops down as soon as one of you is up.';

  const sectionsFor = (level) => Math.min(11, 3 + Math.ceil(level / 2));
  // The water gets to the top in this many times the time a quick, faultless pair needs. Less every level.
  const slackFor = (level) => Math.max(1.22, 1.85 - level * 0.05);

  function build(seed, level = 1, forced = null) {
    const hard = T.heat(level); const r = T.random(seed); const n = forced ? forced.length : sectionsFor(level);
    const L = { seed, level, hold: 0.7 - 0.2 * hard, W, H: 0, hue: r.int(12) * 30, floors: [], solids: [], slabs: [], gates: [], lifts: [], plates: [], buttons: [], spikes: [], stars: [], weak: [], spots: [], entries: [], tips: [], pieces: [], door: null, starts: [] };
    // What comes when: never the same kind twice in a row, and one to three places where you need each other's head.
    const kinds = forced ? [...forced] : []; const pool = level <= 1 ? STYLES.filter((x) => x !== 'planks') : STYLES;
    while (kinds.length < n) { const c = r.pick(pool); if (!kinds.slice(-2).includes(c)) kinds.push(c); }
    const boosts = new Set(); const want = forced ? 0 : Math.min(3, 1 + r.int(1 + Math.ceil(level / 3)));
    while (boosts.size < Math.min(want, n - 1)) boosts.add(1 + r.int(n - 1)); // never right at the start

    const deck = (y, hole) => L.solids.push({ x: hole < 0 ? 3 : 1, y: y - 1, w: W - 4, h: 1 });
    const plank = (s, style) => { if (style === 'planks') { s.need = `weak${L.weak.length}`; s.weak = true; L.weak.push(s.need); } };
    let y = 1; let from = r.chance(0.5) ? -1 : 1; let floor = null; let par = 3;
    L.solids.push({ x: 1, y: 0, w: W - 2, h: 1 });
    L.starts = [1.2, 2.1].map((x) => ({ x: from < 0 ? x : W - x - SIZE, y: 1 }));
    kinds.forEach((kind, i) => {
      const first = i === 0; const last = i === n - 1;
      const note = (tip, name) => { L.floors.push(y); L.tips.push(tip); L.pieces.push(name); L.entries.push(floor ? { x: floor.x + 0.4, y } : { x: from < 0 ? 3.2 : W - 3.2 - SIZE, y }); };
      if (boosts.has(i) || kind === 'boost') { // a shelf three high: one of you climbs off the other's head
        note(BOOST, 'boost');
        const side = r.chance(0.5) ? -1 : 1; const w = r.range(4.5, 7); const h = side !== from && r.chance(0.5) ? 3 : 0.5; // a solid block, but never where you climb in
        const mx = (x, ww) => (side < 0 ? x : W - x - ww); const x = 1; const edge = x + w;
        L.solids.push({ x: mx(x, w), y: y + 3 - h, w, h });
        L.slabs.push({ x: mx(edge + 0.1, 1.5), y: y + 1.5, w: 1.5, who: null, need: `rope${i}`, rope: true });
        L.buttons.push({ x: mx(x, w), y: y + 3, w, id: `rope${i}`, rope: { x: mx(edge + 0.1, 1.5), y } });
        L.spots.push({ x: mx(edge + 0.1, SIZE), y });
        floor = { x: mx(x, w), y: y + 3, w }; y += 3; par += 7;
        if (kind === 'boost') kind = 'ledges';
      }
      const open = !last && !boosts.has(i + 1) && kinds[i + 1] !== 'pillars' && kinds[i + 1] !== 'winds' && kinds[i + 1] !== 'boost' && r.chance(0.5); // no deck above
      const styles = [floor && (kind === 'pillars' || kind === 'shelves' || kind === 'winds') ? r.pick(['blocks', 'colours', 'movers', 'springs', 'belts']) : kind];
      const at = L.tips.length; note('', '');
      let q; let way = null;
      while (!way) { // a space where nothing fits is drawn again
        q = { y, h: 5 + r.int(5), from, to: styles[0] === 'pillars' ? -from : r.chance(0.5) ? -1 : 1, first: first && !floor, floor, open };
        const mark = L.solids.length; if (!open) deck(y + q.h, q.to);
        way = T.climb(r, L, q, { styles, make: plank, hard });
        if (!way) L.solids.length = mark;
      }
      L.tips[at] = T.CLIMBS[way.style]; L.pieces[at] = way.style;
      par += way.time + way.hops * 0.75 + (way.style === 'movers' ? 3 : 0);
      if (open) { floor = way.lists[0][way.lists[0].length - 1]; y = floor.y; } else { y += q.h; floor = null; }
      from = q.to;
    });
    L.floors.push(y); L.tips.push('Into the airlock, both of you!'); L.pieces.push('airlock');
    L.entries.push({ x: from < 0 ? 3.2 : W - 3.2 - SIZE, y });
    L.H = y + 6; L.door = { x: from < 0 ? 10.4 : 1.6, y, w: 2, h: 2.4 };
    L.solids.push({ x: 0, y: 0, w: 1, h: L.H }, { x: W - 1, y: 0, w: 1, h: L.H }, { x: 1, y: L.H - 1, w: W - 2, h: 1 });
    L.par = par + 2; L.speed = Math.max(0.3, Math.min(1.4, (y - START) / (L.par * slackFor(level) - EASE / 2)));
    return L;
  }

  // Water height after t seconds: it starts to rise at once, gently, and never stops.
  const waterAt = (L, t) => START + L.speed * (t < EASE ? (Math.max(0, t) ** 2) / (2 * EASE) : t - EASE / 2);
  return { W, SIZE, VIEW_H, START, STYLES, build, sectionsFor, slackFor, waterAt };
});
