// Tiny Kitchen: one of you has the chopping boards, the other has the stove, and each pantry holds half the food.
// Everything lives on the server: you hold one thing at a time and tap places to pick up, chop, cook, pass and plate.
const HEARTS = 5;
const CHOPS = 5; // taps to chop something
const COOK = 5000; // ms until it's cooked…
const BURN = 9000; // …and how long you then have before it burns
const SLOTS = 4;

// Which ways each food can be prepared: c = chopped, k = cooked, ck = chopped, then cooked.
const FOOD = {
  tomato: { e: '🍅', name: 'Tomato', as: ['c', 'ck'] }, onion: { e: '🧅', name: 'Onion', as: ['c', 'ck'] }, carrot: { e: '🥕', name: 'Carrot', as: ['c', 'ck'] },
  potato: { e: '🥔', name: 'Potato', as: ['k', 'ck'] }, mushroom: { e: '🍄', name: 'Mushroom', as: ['k', 'ck'] }, broccoli: { e: '🥦', name: 'Broccoli', as: ['k', 'ck'] },
  chilli: { e: '🌶️', name: 'Chilli', as: ['c', 'ck'] }, aubergine: { e: '🍆', name: 'Brinjal', as: ['k', 'ck'] }, corn: { e: '🌽', name: 'Corn', as: ['k'] },
  egg: { e: '🥚', name: 'Egg', as: ['k'] }, cheese: { e: '🧀', name: 'Cheese', as: ['c'] }, bread: { e: '🍞', name: 'Bread', as: ['c', 'k'] },
  cucumber: { e: '🥒', name: 'Cucumber', as: ['c'] }, rice: { e: '🍚', name: 'Rice', as: ['k'] }, prawn: { e: '🦐', name: 'Prawn', as: ['k', 'ck'] }, garlic: { e: '🧄', name: 'Garlic', as: ['c', 'ck'] },
};
const TWISTS = {
  none: { title: 'A normal shift', text: 'No surprises tonight. Probably.' },
  secret: { title: '🤫 Secret orders', text: 'Each order can be read by only one of you. Tell your partner what’s on yours!' },
  onepan: { title: '🔌 One pan', text: 'The other burner is broken, so plan what gets cooked first.' },
  sharp: { title: '🔪 Sharp knife', text: 'Chopping takes just 2 taps.' },
  hot: { title: '🔥 Hot stove', text: 'Food cooks twice as fast, and burns sooner too.' },
};
const HOW = ['Smoky', 'Royal', 'Lazy', 'Midnight', 'Grandma’s', 'Spicy', 'Lucky', 'Tiny', 'Dancing', 'Golden', 'Secret', 'Monsoon', 'Sleepy', 'Famous'];
const DISH = ['Curry', 'Salad', 'Bowl', 'Stir-fry', 'Thali', 'Soup', 'Surprise', 'Platter', 'Masala', 'Stew', 'Toastie', 'Delight'];

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (s, list) => list[Math.floor(s.rand() * list.length)];
const other = (i) => 1 - i;
const chef = (s) => other(s.chopper); // who has the stove

const rules = (level) => ({
  target: Math.min(10, 3 + Math.ceil(level / 2)),
  foods: Math.min(8, 4 + Math.ceil(level / 2)),
  most: level < 3 ? 2 : level < 7 ? 3 : 4, // things on one plate
  open: level < 4 ? 2 : 3, // orders waiting at once
  gap: Math.max(16000, 28000 - level * 1000),
  patience: Math.max(0.75, 1.15 - level * 0.04),
});

function newShift(s, seed = 1 + Math.floor(Math.random() * 2 ** 31)) {
  s.seed = seed;
  s.rand = rng(seed);
  s.set = rules(s.level);
  s.chopper = (s.level + s.first) % 2;
  s.before = s.twist || 'none'; // never the same twist twice in a row
  s.twist = s.level === 1 ? 'none' : pick(s, Object.keys(TWISTS).filter((t) => t !== s.twist));
  const slow = s.twist === 'onepan' ? 1.6 : s.twist === 'secret' ? 1.25 : 1; // the harder twists get more time
  s.set.patience *= slow;
  s.set.gap *= slow;
  // Tonight's food: always something that has to be chopped and then cooked, so every shift needs both of you.
  const names = Object.keys(FOOD); const menu = [pick(s, names.filter((f) => FOOD[f].as.includes('ck')))];
  while (menu.length < s.set.foods) { const f = pick(s, names); if (!menu.includes(f)) menu.push(f); }
  for (let i = menu.length - 1; i > 0; i--) { const j = Math.floor(s.rand() * (i + 1)); [menu[i], menu[j]] = [menu[j], menu[i]]; }
  s.pantry = [menu.filter((_, i) => i % 2 === 0), menu.filter((_, i) => i % 2 === 1)];
  s.phase = 'ready';
  s.ready = [false, false];
  s.hands = [null, null];
  s.boards = [null, null];
  s.pans = s.twist === 'onepan' ? [null] : [null, null];
  s.counter = Array(SLOTS).fill(null);
  s.orders = [];
  s.done = 0;
  s.lastOrder = 0;
}

const chopsNeeded = (s) => (s.twist === 'sharp' ? 2 : CHOPS);
const cookMs = (s) => (s.twist === 'hot' ? COOK / 2 : COOK);
const burnMs = (s) => cookMs(s) + (s.twist === 'hot' ? BURN * 0.7 : BURN);

// Does making this take both of you? (the food is in one pantry and has to be prepared on the other side)
function crosses(s, it) {
  const home = s.pantry[0].includes(it.f) ? 0 : 1;
  return (it.chop && it.cook) || (it.chop && home !== s.chopper) || (it.cook && home !== chef(s));
}
function addOrder(s, now) {
  const menu = [...s.pantry[0], ...s.pantry[1]];
  let items;
  do {
    const n = 2 + Math.floor(s.rand() * (s.set.most - 1)); items = [];
    while (items.length < n) {
      const f = pick(s, menu); if (items.some((it) => it.f === f)) continue;
      const as = pick(s, FOOD[f].as); items.push({ f, chop: as !== 'k', cook: as !== 'c', done: false });
    }
  } while (!items.some((it) => crosses(s, it)));
  const work = items.reduce((t, it) => t + 12 + (it.chop ? 5 : 0) + (it.cook ? 9 : 0) + (crosses(s, it) ? 5 : 0), 25);
  const ms = Math.round(work * s.set.patience) * 1000;
  s.orders.push({ id: ++s.nextId, name: `${pick(s, HOW)} ${FOOD[items[0].f].name} ${pick(s, DISH)}`, items, at: now, ms, reader: s.nextId % 2 });
  s.lastOrder = now;
}
function supply(s, now) { // new orders walk in; true if something changed
  const left = s.set.target - s.done - s.orders.length;
  if (left <= 0 || s.orders.length >= s.set.open || (s.orders.length && now - s.lastOrder < s.set.gap)) return false;
  addOrder(s, now);
  return true;
}
const happened = (s, type, extra) => { s.event = { n: (s.event ? s.event.n : 0) + 1, type, ...extra }; };

function tick(s, now = Date.now()) {
  if (s.over || s.phase !== 'cook') return false;
  let changed = false;
  for (const o of [...s.orders]) {
    if (now - o.at < o.ms) continue;
    s.orders = s.orders.filter((q) => q !== o);
    s.hearts -= 1;
    happened(s, 'late', { name: o.name });
    changed = true;
    if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; return true; } // co-op: nobody wins or loses alone
  }
  return supply(s, now) || changed;
}

function panState(s, p, now) {
  const t = now - p.at;
  return t >= burnMs(s) ? 'burnt' : t >= cookMs(s) ? 'cooked' : 'cooking';
}
const QUIET = { quiet: true };

module.exports = {
  title: 'Tiny Kitchen',
  blurb: 'One chops, one cooks. Pass it over the counter!',
  noResign: true,
  coop: true,
  FOOD, TWISTS, CHOPS, SLOTS, newShift, crosses, panState, chopsNeeded, tick,
  rules: [
    'You run a tiny kitchen together. One of you has the chopping boards 🔪, the other has the stove 🍳. You swap jobs every shift.',
    'You can hold one thing at a time. Tap food in your pantry to pick it up, then tap where it should go.',
    'Each of you has only half of the food, so pass things to each other over the counter in the middle. It has 4 spots.',
    `🔪 Put food on a board and tap it ${CHOPS} times to chop it. Tap once more to pick it up.`,
    '🍳 Put food in a pan and wait for it to cook. Take it out in time or it burns, and burnt food goes in the bin.',
    'Orders show what they need: 🔪 means chopped, 🍳 means cooked, and both means chopped first, then cooked.',
    'With the right food in hand, tap the order to put it on the plate. Either of you can do that. A full plate is served by itself.',
    `Every order has a timer. If one runs out, you lose one of your ${HEARTS} shared hearts. Finishing a shift wins one back.`,
    'Every shift has random food, orders and pantries, and from the second one a random twist too, like a broken burner or orders only one of you can read. Shifts never run out.',
  ],

  levels: true,
  create(round = 0, _now, _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, twist: saved ? saved.before : 'none', hearts: HEARTS, first: saved ? saved.first : round % 2, served: 0, nextId: 0, event: null, winner: null, over: false };
    newShift(s, saved ? saved.seed : undefined);
    return s;
  },

  view(s, idx, now = Date.now()) {
    return {
      level: s.level, hearts: s.hearts, maxHearts: HEARTS, phase: s.phase, ready: s.ready, target: s.set.target, done: s.done, served: s.served,
      chopper: s.chopper, twist: { id: s.twist, ...TWISTS[s.twist] }, pantry: s.pantry, foods: Object.fromEntries([...s.pantry[0], ...s.pantry[1]].map((f) => [f, { e: FOOD[f].e, name: FOOD[f].name }])),
      hands: s.hands, boards: s.boards, counter: s.counter, chops: chopsNeeded(s), cookMs: cookMs(s), burnMs: burnMs(s),
      pans: s.pans.map((p) => p && { item: p.item, age: now - p.at }),
      orders: s.orders.map((o) => {
        const mine = s.twist !== 'secret' || o.reader === idx;
        return { id: o.id, name: mine ? o.name : null, left: Math.max(0, o.at + o.ms - now), ms: o.ms, items: o.items.map((it) => (mine || it.done ? it : null)) }; // hidden ones stay on the server
      }),
      event: s.event, turn: null, winner: s.winner, over: s.over,
    };
  },

  tick,

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'The kitchen is closed.';
    if (a.level !== s.level) return QUIET; // a late tap from the shift before
    if (a.type === 'ready') {
      if (s.phase !== 'ready' || s.ready[idx]) return QUIET;
      s.ready[idx] = true;
      if (s.ready[0] && s.ready[1]) { s.phase = 'cook'; supply(s, now); }
      return null;
    }
    if (s.phase !== 'cook') return 'You both need to be ready first.';
    const hand = s.hands[idx]; const i = a.i;
    const take = (item) => { s.hands[idx] = item; return null; };
    const slot = (list) => Number.isInteger(i) && i >= 0 && i < list.length;
    switch (a.type) {
      case 'pantry':
        if (!s.pantry[idx].includes(a.f)) return 'That’s not in your pantry.';
        if (hand && (hand.chopped || hand.cooked || hand.burnt || !s.pantry[idx].includes(hand.f))) return 'Your hands are full.';
        return take(hand && hand.f === a.f ? null : { f: a.f, chopped: false, cooked: false, burnt: false }); // tap again to put it back
      case 'board': {
        if (idx !== s.chopper) return 'Your partner has the chopping boards.';
        if (!slot(s.boards)) return 'No such board.';
        const b = s.boards[i];
        if (!b) {
          if (!hand) return QUIET;
          if (hand.chopped) return 'That’s already chopped.';
          if (hand.cooked || hand.burnt) return 'Too late to chop that.';
          s.boards[i] = { item: hand, cuts: 0 };
          return take(null);
        }
        if (b.cuts < chopsNeeded(s)) { b.cuts += 1; if (b.cuts >= chopsNeeded(s)) b.item.chopped = true; return null; }
        if (hand) return 'Your hands are full.';
        s.boards[i] = null;
        return take(b.item);
      }
      case 'pan': {
        if (idx !== chef(s)) return 'Your partner has the stove.';
        if (!slot(s.pans)) return 'No such pan.';
        const p = s.pans[i];
        if (!p) {
          if (!hand) return QUIET;
          if (hand.cooked || hand.burnt) return 'That’s already cooked.';
          s.pans[i] = { item: hand, at: now };
          return take(null);
        }
        const st = panState(s, p, now);
        if (st === 'cooking') return 'Still cooking…';
        if (hand) return 'Your hands are full.';
        s.pans[i] = null;
        return take({ ...p.item, cooked: st === 'cooked', burnt: st === 'burnt' });
      }
      case 'counter': {
        if (!slot(s.counter)) return 'No such spot.';
        const c = s.counter[i];
        if (!c && !hand) return QUIET;
        if (c && hand) return 'That spot is taken.';
        s.counter[i] = hand;
        return take(c);
      }
      case 'bin':
        return hand ? take(null) : QUIET;
      case 'order': {
        const o = s.orders.find((q) => q.id === a.id);
        if (!o || !hand) return QUIET;
        if (hand.burnt) return 'Nobody ordered that burnt!';
        const it = o.items.find((q) => !q.done && q.f === hand.f && q.chop === hand.chopped && q.cook === hand.cooked);
        if (!it) return 'That’s not what this order needs.';
        it.done = true;
        s.hands[idx] = null;
        if (!o.items.every((q) => q.done)) return null;
        s.orders = s.orders.filter((q) => q !== o);
        s.done += 1;
        s.served += 1;
        happened(s, 'served', { name: o.name });
        if (s.done >= s.set.target) {
          s.level += 1;
          s.hearts = Math.min(HEARTS, s.hearts + 1);
          happened(s, 'shift', { name: o.name });
          newShift(s);
        } else supply(s, now);
        return null;
      }
      default:
        return 'Unknown move.';
    }
  },
};
