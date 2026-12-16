// English word lists for Word Conversion, from the SCOWL-based `wordlist-english` package.
// VALID = words a player may play (common to fairly common). COMMON = everyday words used to
// build puzzles, so the start, the target and at least one full route are all familiar words.
const VALID_TIERS = [10, 20, 35, 40];
const COMMON_TIERS = [10, 20];
const DIALECTS = ['english', 'american', 'british'];
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
// Never accepted, suggested or shown.
const BLOCK = new Set(`rape raped rapes anal anus piss shit crap cock dick slut whore fuck cunt twat tits homo dyke
fags spic kike gook coon wank arse nazi porn kill dead died dies bomb gun guns`.split(/\s+/).map((w) => w.toUpperCase()));

function load(tiers, len) {
  const out = new Set();
  for (const d of DIALECTS) {
    for (const t of tiers) {
      for (const w of require(`wordlist-english/${d}-words-${t}.json`)) {
        if (w.length === len && /^[a-z]+$/.test(w) && !BLOCK.has(w.toUpperCase())) out.add(w.toUpperCase());
      }
    }
  }
  return out;
}

const cache = {};
function lists(len) {
  if (!cache[len]) {
    const valid = load(VALID_TIERS, len);
    const common = load(COMMON_TIERS, len);
    // Start/target words: common, and not plurals, -s verbs or past tenses (CATS, WALKS, SUED…).
    const ends = new Set([...common].filter((w) => !/[^S]S$/.test(w) && !/ED$/.test(w)));
    cache[len] = { valid, common, ends };
  }
  return cache[len];
}

function neighbours(word, set) {
  const out = [];
  const w = word.toLowerCase();
  for (let i = 0; i < w.length; i++) {
    for (const ch of ALPHA) {
      if (ch === w[i]) continue;
      const cand = (w.slice(0, i) + ch + w.slice(i + 1)).toUpperCase();
      if (set.has(cand)) out.push(cand);
    }
  }
  return out;
}

// Distances (in moves) from every reachable word to `target`, never passing through `blocked`.
function distancesTo(target, set, blocked = new Set()) {
  const dist = new Map([[target, 0]]);
  const queue = [target];
  for (let i = 0; i < queue.length; i++) {
    const w = queue[i];
    for (const n of neighbours(w, set)) {
      if (dist.has(n) || blocked.has(n)) continue;
      dist.set(n, dist.get(w) + 1);
      queue.push(n);
    }
  }
  return dist;
}

// A random puzzle whose shortest route (through common words only) is minSteps..maxSteps long.
function makePuzzle(len = 4, minSteps = 3, maxSteps = 5) {
  const { common, ends } = lists(len);
  const words = [...ends];
  for (let tries = 0; tries < 200; tries++) {
    const to = words[Math.floor(Math.random() * words.length)];
    const dist = distancesTo(to, common);
    const starts = [...dist].filter(([w, d]) => d >= minSteps && d <= maxSteps && ends.has(w)).map(([w]) => w);
    if (starts.length) return { from: starts[Math.floor(Math.random() * starts.length)], to };
  }
  throw new Error('Could not build a puzzle');
}

// One shortest route from `from` to `to` (inclusive), avoiding `blocked`.
function route(from, to, set, blocked = new Set()) {
  const dist = distancesTo(to, set, blocked);
  if (!dist.has(from)) return null;
  const path = [from];
  let cur = from;
  while (cur !== to) {
    cur = neighbours(cur, set).find((n) => dist.get(n) === dist.get(cur) - 1);
    path.push(cur);
  }
  return path;
}

// Best route for hints/solutions: through everyday words if possible, otherwise any valid words.
function friendlyRoute(from, to, len, blocked) {
  const { valid, common } = lists(len);
  if (common.has(from)) {
    const p = route(from, to, common, blocked);
    if (p) return p;
  }
  return route(from, to, valid, blocked);
}

module.exports = { lists, neighbours, distancesTo, makePuzzle, route, friendlyRoute };
