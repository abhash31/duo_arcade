// Helpers for "custom words": a comma-separated list typed by the players.
// Returns { ok: [...unique cleaned words], bad: [...rejected entries] }.
function cleanList(raw, { min, max, spaces = false }) {
  const items = String(raw || '').split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 300);
  const ok = []; const bad = [];
  for (const item of items) {
    const w = item.toUpperCase().replace(/\s+/g, spaces ? ' ' : '');
    const letters = w.replace(/ /g, '');
    if (/^[A-Z ]+$/.test(w) && letters.length >= min && letters.length <= max) {
      if (!ok.includes(w)) ok.push(w);
    } else bad.push(item.slice(0, 30));
  }
  return { ok, bad };
}

// Pick the word pool for a game: built-in only, the players' words only, or both mixed.
function pool(builtIn, opts) {
  const mine = (opts && opts.words) || [];
  if (!mine.length) return builtIn;
  if (opts.mode === 'only') return mine;
  return [...builtIn, ...mine];
}

module.exports = { cleanList, pool };
