/* Builds random cases for Detective Duo (nine kinds of crime, see detective-crimes.js), and proves each one before anybody sees it.
   During a power cut every suspect was in a different place, each with a different thing. One of them did it ("thief" in this file).
   Everybody gives one statement: the thief lies (later the thief's helper too), all others tell the truth. The other clues are always true.
   A case is only used if (1) careful thinking alone leads to one answer, without guessing, and (2) neither player can name the thief
   from their own half of the clues. In the first cases the evidence also catches the thief's lie straight away. */
const { random } = require('../public/tower-engine');
const { SETTINGS, PEOPLE, TRAITS, MOTIVE } = require('./detective-stories');
const { KINDS, EVIDENCE, SAID } = require('./detective-crimes');
const HI = require('./detective-hinglish');

const bits = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const single = (m) => m && !(m & (m - 1));
const near = (m, all) => ((m << 1) | (m >> 1)) & all; // the spots next to these on the map

/* A fact is { k, a, b, c, neg }:
   at: person a was in place b · has: person a had thing b · in: thing a was in place b · or / orHas: person a, place/thing b or c
   next: a and b were side by side on the map · nextTo: person a was beside whoever had thing b · tAt / tHas: the thief was in place b / had thing b
   tIn: the thief was in place b or c · tHow: the thief had one of the things in m */
function holds(f, at, has, thief) {
  let t;
  switch (f.k) {
    case 'at': t = at[f.a] === f.b; break;
    case 'has': t = has[f.a] === f.b; break;
    case 'in': t = at[has.indexOf(f.a)] === f.b; break;
    case 'or': t = at[f.a] === f.b || at[f.a] === f.c; break;
    case 'orHas': t = has[f.a] === f.b || has[f.a] === f.c; break;
    case 'next': t = Math.abs(at[f.a] - at[f.b]) === 1; break;
    case 'nextTo': t = Math.abs(at[f.a] - at[has.indexOf(f.b)]) === 1; break;
    case 'tIn': t = at[thief] === f.b || at[thief] === f.c; break;
    case 'tHow': t = !!(f.m & (1 << has[thief])); break;
    case 'tAt': t = at[thief] === f.b; break;
    case 'tHas': t = has[thief] === f.b; break;
    default: throw new Error(f.k);
  }
  return f.neg ? !t : t;
}

// What a careful detective can work out: at[i] / has[i] = the places / things still possible for person i. Null = it can't be.
function think(n, facts, thief) {
  const all = (1 << n) - 1; const at = Array(n).fill(all); const has = Array(n).fill(all);
  let changed = true;
  const cut = (list, i, m) => { const v = list[i] & m; if (v !== list[i]) { list[i] = v; changed = true; } };
  const yes = (list, i, b, no) => cut(list, i, no ? all & ~(1 << b) : 1 << b);
  while (changed) {
    changed = false;
    for (const f of facts) {
      switch (f.k) {
        case 'at': yes(at, f.a, f.b, f.neg); break;
        case 'has': yes(has, f.a, f.b, f.neg); break;
        case 'tAt': yes(at, thief, f.b, f.neg); break;
        case 'tHas': yes(has, thief, f.b, f.neg); break;
        case 'or': cut(at, f.a, (1 << f.b) | (1 << f.c)); break;
        case 'orHas': cut(has, f.a, (1 << f.b) | (1 << f.c)); break;
        case 'in': {
          const q = 1 << f.a; const p = 1 << f.b;
          for (let i = 0; i < n; i++) if (f.neg) { if (at[i] === p) cut(has, i, all & ~q); if (has[i] === q) cut(at, i, all & ~p); } else { if (!(at[i] & p)) cut(has, i, all & ~q); if (!(has[i] & q)) cut(at, i, all & ~p); if (has[i] === q) cut(at, i, p); if (at[i] === p) cut(has, i, q); }
          break;
        }
        case 'next': cut(at, f.a, near(at[f.b], all)); cut(at, f.b, near(at[f.a], all)); break;
        case 'nextTo': {
          const q = 1 << f.b; cut(has, f.a, all & ~q); let m = 0;
          for (let j = 0; j < n; j++) if (has[j] & q) { m |= at[j]; if (!(near(at[j], all) & at[f.a])) cut(has, j, all & ~q); if (has[j] === q) cut(at, j, near(at[f.a], all)); }
          cut(at, f.a, near(m, all)); break;
        }
        case 'tIn': cut(at, thief, (1 << f.b) | (1 << f.c)); break;
        case 'tHow': cut(has, thief, f.m); break;
        default: throw new Error(f.k);
      }
    }
    for (const list of [at, has]) {
      for (let i = 0; i < n; i++) { if (!list[i]) return null; if (single(list[i])) for (let j = 0; j < n; j++) if (j !== i) cut(list, j, all & ~list[i]); }
      for (let v = 0; v < n; v++) { let who = -1; let k = 0; for (let i = 0; i < n; i++) if (list[i] & (1 << v)) { who = i; k++; } if (!k) return null; if (k === 1) cut(list, who, 1 << v); }
    }
  }
  return { at, has };
}

const flip = (f) => ({ ...f, neg: !f.neg });
// "Suppose it was X": try everybody the traces fit, throw out what can't be, and see whether one answer is left.
function reason(n, liars, fits, said, facts) {
  const open = []; let size = 0;
  for (const thief of fits) for (let pal = 0; pal < (liars === 2 ? n : 1); pal++) {
    if (liars === 2 && pal === thief) continue;
    const lies = (i) => i === thief || (liars === 2 && i === pal);
    const r = think(n, [...facts, ...said.map((f, i) => (lies(i) ? flip(f) : f))], thief);
    if (!r) continue;
    open.push({ thief, at: r.at[thief], has: r.has[thief] }); size += 12 + r.at.reduce((t, m) => t + bits(m), 0) + r.has.reduce((t, m) => t + bits(m), 0);
  }
  const o = open[0];
  return { size, solved: !!o && single(o.at) && single(o.has) && open.every((q) => q.thief === o.thief && q.at === o.at && q.has === o.has) };
}

const perms = {};
function orders(n) {
  if (perms[n]) return perms[n];
  const out = []; const go = (p, left) => { if (!left.length) out.push(p); left.forEach((x, k) => go([...p, x], left.filter((_, j) => j !== k))); };
  go([], [...Array(n).keys()]); perms[n] = out; return out;
}
/* Tries every possible story against some of the clues. Gives the possible answers ("thief,place,thing"), or stops after
   `enough` different thieves. said[i] = null: you haven't heard this statement. */
function stories(n, liars, fits, said, facts, enough = Infinity) {
  const list = orders(n); const placed = facts.filter((f) => ['at', 'or', 'next'].includes(f.k)); const rest = facts.filter((f) => !placed.includes(f));
  const thieves = new Set(); const answers = new Set(); const deaf = said.filter((f) => !f).length; const step = 7919 % list.length || 1;
  for (let a = 0, x = 0; a < list.length; a++, x = (x + step) % list.length) {
    const at = list[x]; if (!placed.every((f) => holds(f, at))) continue;
    for (const has of list) {
      let lies = 0; let k = 0;
      for (let i = 0; i < n; i++) if (said[i] && !holds(said[i], at, has)) { lies |= 1 << i; if (++k > liars) break; }
      if (k > liars || k + deaf < liars) continue;
      for (const t of fits) {
        if (said[t] && !(lies & (1 << t))) continue;
        if (!said[t] && k + 1 > liars) continue;
        if (!rest.every((f) => holds(f, at, has, t))) continue;
        thieves.add(t); answers.add(`${t},${at[t]},${has[t]}`); if (thieves.size >= enough) return { thieves, answers };
      }
    }
  }
  return { thieves, answers };
}

/* How hard a case is. Each step adds one new thing, and every step starts with a clue or two more than you need.
   n = suspects · extra = spare clues · no = how often a clue says what was NOT so · me = how often people talk about themselves · clues: what kinds there are, and how often
   caught = the evidence alone proves the thief's story wrong, and it takes at most this many clues to see it. Without it you have to think "suppose it was X". */
const EASY = { at: 3, has: 4, in: 4, tHow: 4 }; const FAIR = { ...EASY, tAt: 2, tHas: 2 }; const TRICKY = { at: 2, has: 3, in: 4, tHow: 3, tAt: 2, tHas: 2, or: 3, orHas: 2, tIn: 2 }; const HARD = { ...TRICKY, at: 1, has: 2, next: 2, nextTo: 3 };
const STEPS = [
  { from: 1, n: 3, extra: [2, 1], no: 0, me: 1, caught: 2, clues: EASY },
  { from: 3, n: 4, extra: [2, 1, 1], no: 0.15, me: 0.9, caught: 2, clues: FAIR },
  { from: 6, n: 4, extra: [1, 0], no: 0.3, me: 0.75, caught: 3, clues: TRICKY },
  { from: 8, n: 5, extra: [2, 1, 0], no: 0.35, me: 0.7, caught: 4, clues: TRICKY },
  { from: 11, n: 5, extra: [1, 0], no: 0.45, me: 0.6, clues: HARD },
  { from: 15, n: 6, extra: [2, 1, 0], no: 0.45, me: 0.55, clues: HARD },
  { from: 20, n: 6, extra: [1, 0], no: 0.5, me: 0.5, pal: true, clues: HARD },
];
const stepAt = (level) => { const s = STEPS.filter((q) => q.from <= level).pop(); return { ...s, extra: s.extra[Math.min(level - s.from, s.extra.length - 1)], no: s.no && Math.min(0.62, s.no + (level - s.from) * 0.02) }; };
const aboutThief = (f) => f.k[0] === 't';

function puzzle(r, level, traces, how) {
  const S = stepAt(level); const n = S.n; const liars = S.pal ? 2 : 1; const all = [...Array(n).keys()];
  const mix = (list) => { const q = [...list]; for (let i = q.length - 1; i > 0; i--) { const j = r.int(i + 1); [q[i], q[j]] = [q[j], q[i]]; } return q; };
  const at = mix(all); const has = mix(all); const thief = r.int(n); const pal = liars === 2 ? r.pick(all.filter((i) => i !== thief)) : -1;
  // Traces: two things about the thief. Together they still fit several people.
  const fitting = n === 3 ? 2 : n < 6 ? 3 : 4; const fits = [thief, ...mix(all.filter((i) => i !== thief)).slice(0, fitting - 1)].sort();
  const others = mix(all.filter((i) => !fits.includes(i)));
  const traits = traces.map((k) => ({ k, v: Array(n).fill(0), hit: r.int(k.v.length) }));
  traits.forEach((t, x) => all.forEach((i) => {
    const miss = !fits.includes(i) && (others.length === 1 ? true : others.indexOf(i) % 2 === x || r.chance(0.3));
    t.v[i] = miss ? r.pick([...t.k.v.keys()].filter((q) => q !== t.hit)) : t.hit;
  }));
  // Statements: mostly an alibi, about yourself. The thief's lie is nearly always one too.
  const used = new Set(); const key = (f) => [f.k, f.a, f.b, f.c].join();
  const said = [];
  for (const i of all) {
    const lie = i === thief || i === pal; let f = null;
    for (let t = 0; t < 200 && !f; t++) {
      const me = r.chance(lie ? Math.max(S.me, 0.8) : S.me); const x = r.next(); const j = r.pick(all.filter((q) => q !== i)); const v = r.int(n); const neg = r.chance(lie && S.caught ? 0 : S.no);
      const g = me ? { k: x < 0.68 ? 'at' : 'has', a: i, b: v } : x < 0.42 ? { k: 'at', a: j, b: v } : x < 0.76 ? { k: 'has', a: j, b: v } : { k: 'in', a: v, b: r.int(n) };
      g.neg = neg; if (holds(g, at, has) !== lie && !used.has(key(g))) f = g;
    }
    if (!f) return null;
    used.add(key(f)); said.push(f);
  }
  let state = reason(n, liars, fits, said, []);
  if (state.solved) return null; // far too easy
  // Other clues, until the case can be solved
  const kinds = Object.entries(S.clues).flatMap(([k, w]) => Array(w).fill(k));
  const draw = () => {
    for (let t = 0; t < 60; t++) {
      const k = r.pick(kinds); const i = r.int(n); const j = r.pick(all.filter((q) => q !== i)); const v = r.int(n); const w = r.pick(all.filter((q) => q !== v)); const neg = r.chance(S.no); const b = Math.min(v, w); const c = Math.max(v, w);
      const f = k === 'at' || k === 'has' ? { k, a: i, b: v, neg } : k === 'in' ? { k, a: v, b: r.int(n), neg } : k === 'or' || k === 'orHas' ? { k, a: i, b, c } : k === 'tAt' || k === 'tHas' ? { k, b: v, neg: true } : k === 'tIn' ? { k, b, c }
        : k === 'tHow' ? { k, m: all.reduce((m, q) => m | (how[q] && how[q] === how[has[thief]] ? 1 << q : 0), 0) } : k === 'next' ? { k, a: Math.min(i, j), b: Math.max(i, j) } : { k, a: i, b: v };
      if ((f.k === 'at' || f.k === 'has') && !f.neg && f.a === thief) continue; // that would give too much away
      if (f.k === 'tHow' && (bits(f.m) < 2 || bits(f.m) === n)) continue; // has to leave a choice, and has to rule something out
      if (!used.has(key(f)) && holds(f, at, has, thief)) return f;
    }
    return null;
  };
  let facts = []; const most = n + (n < 6 ? 3 : liars === 1 ? 5 : 7);
  const caught = (list) => think(n, [...list.filter((f) => !aboutThief(f)), said[thief]], thief) === null; // somebody saw it differently
  while (!state.solved || (S.caught && !caught(facts))) {
    if (facts.length >= most) return null;
    const tries = [];
    for (let t = 0; t < 14; t++) { const f = draw(); if (f) { const s = reason(n, liars, fits, said, [...facts, f]); if (s.size < state.size || (S.caught && caught([...facts, f]))) tries.push({ f, s }); } }
    if (!tries.length) return null;
    if (S.caught && state.solved) tries.splice(0, tries.length, ...tries.filter((q) => caught([...facts, q.f])));
    if (!tries.length) return null;
    tries.sort((p, q) => q.s.solved - p.s.solved || p.s.size - q.s.size);
    const c = tries[facts.length + 3 >= most ? 0 : Math.floor(tries.length * (liars === 2 ? 0.15 : Math.min(0.4, level * 0.06)))];
    facts.push(c.f); used.add(key(c.f)); state = c.s;
  }
  for (const f of [...facts]) { const less = facts.filter((q) => q !== f); if ((!S.caught || caught(less)) && reason(n, liars, fits, said, less).solved) facts = less; } // nothing you don't need
  for (let k = S.extra; k > 0; k--) { const f = draw(); if (f) { facts.push(f); used.add(key(f)); } } // a bit of extra help when something is new
  if (facts.length < 2 || facts.length > n + 4) return null; // too little to talk about, or too much to read
  if (S.caught) { const k = giveaway({ n, thief, pal, said, facts }).length; if (!k || k > S.caught) return null; }
  // Deal the clues so that nobody can name the thief alone
  for (let t = 0; t < 6; t++) {
    const s = mix(all); const e = mix(facts.keys()); const half = [s.slice(0, Math.ceil(n / 2)), s.slice(Math.ceil(n / 2))]; const ev = [e.slice(0, Math.floor(facts.length / 2)), e.slice(Math.floor(facts.length / 2))];
    if ([0, 1].every((p) => stories(n, liars, all, said.map((f, i) => (half[p].includes(i) ? f : null)), ev[p].map((k) => facts[k]), n < 5 ? 2 : 3).thieves.size >= (n < 5 ? 2 : 3))) return { n, liars, at, has, thief, pal, fits, traits, said, facts, half, ev, caught: caught(facts) };
  }
  return null;
}

// Which facts and statements show that the thief lied? The fewest that will do, for the end of the case.
function giveaway(q) {
  const all = [...Array(q.n).keys()].filter((i) => i !== q.thief && i !== q.pal).map((i) => ({ f: q.said[i], s: i })); let list = [...all, ...q.facts.map((f, e) => ({ f, e })).filter((c) => !aboutThief(c.f))];
  const clash = (l) => think(q.n, [...l.map((c) => c.f), q.said[q.thief]], q.thief) === null;
  if (!clash(list)) return [];
  for (const c of [...list]) { const less = list.filter((x) => x !== c); if (clash(less)) list = less; }
  return list.length <= 4 ? list : [];
}

const names = Object.keys(KINDS); const weights = names.reduce((t, k) => t + KINDS[k].w, 0);
const kindBy = (x) => { let t = x * weights; return names.find((k) => (t -= KINDS[k].w) < 0) || names[0]; };
const about = (seed) => { const r = random(seed); const id = SETTINGS[r.int(SETTINGS.length)].id; return { id, kind: kindBy(r.next()) }; }; // a quick look, without building it
const old = (face) => /👵|👴|🦳/u.test(face);
const plural = /gifts from|ornaments|(wages|papers|dollars|cards|phones|laptop and phone)\b/;

function build(seed, level = 1) {
  const r = random(seed); const S = SETTINGS[r.int(SETTINGS.length)]; const kind = kindBy(r.next()); const K = KINDS[kind]; const n = stepAt(level).n;
  const take = (list, k) => { const from = [...list]; const out = []; while (out.length < k) out.push(from.splice(r.int(from.length), 1)[0]); return out; };
  const H = HI.KINDS[kind]; const place = (p) => ({ n: p.n, i: p.i, at: { en: p.at, hi: HI.at(p.at) } });
  const places = take(S.places, n).map(place); const things = K.things.filter((it) => !places.some((p) => p.i === it.i)); let items;
  for (let t = 0; t < 60; t++) { items = take(things, n); if (!K.lab || new Set(items.map((q) => q.how)).size < n) break; } // two of a kind, so that "stabbed" leaves a choice
  items = items.map((it) => ({ i: it.i, how: it.how, n: { en: it.n, hi: HI.ITEMS[it.n].n } , hi: HI.ITEMS[it.n] }));
  let q = null; let tries = 0;
  while (!q) { q = puzzle(r, level, K.motive ? take([MOTIVE, take(TRAITS, 1)[0]], 2) : take(TRAITS, 2), items.map((it) => it.how)); if (++tries > 4000) throw new Error(`no case for ${seed}/${level}`); }
  const roles = take(S.roles, n);
  const who = []; const faces = { f: [...PEOPLE.faces.f], m: [...PEOPLE.faces.m] };
  while (who.length < n) { const g = r.pick(['f', 'm']); const name = r.pick(PEOPLE[g]); if (who.some((p) => p.name[0] === name[0])) continue; const role = roles[who.length];
    const young = /intern|student|junior|newly/.test(role); const fit = faces[g].filter((f) => (/retired|priest/.test(role) ? old(f) : !young || !old(f))); if (!fit.length) continue; const face = r.pick(fit); faces[g] = faces[g].filter((f) => f !== face); // picture, age and job belong together
    who.push({ name, g, face, role: { en: role, hi: HI.role(role) }, age: young ? 21 + r.int(6) : /retired/.test(role) ? 61 + r.int(6) : old(face) ? 51 + r.int(8) : 27 + r.int(20) }); }
  const found = place(r.pick(S.places.filter((p) => !places.some((o) => o.n === p.n)))); let victim = null; const HS = HI.SETTINGS[S.id];
  while (K.victim && !victim) { const g = r.pick(['f', 'm']); const name = r.pick(PEOPLE[g]); const k = r.int(S.victims.length); if (!who.some((p) => p.name[0] === name[0])) victim = { name, g, face: r.pick(faces[g].length ? faces[g] : PEOPLE.faces[g]), about: K.guard ? { en: 'the guard on duty', hi: H.guard } : { en: S.victims[k], hi: HS.victims[k] }, label: { en: K.victim, hi: H.victim }, found }; }

  /* Both languages say the same thing, side by side: { en, hi }. {name} = a word from the list, and in Hinglish {A?tha/thi} = by A's gender. */
  const cap = (t) => t.replace(/(^|[.?!] )([“(]?)(?!iPhone)(\p{Ll})/gu, (_, dot, q1, ch) => dot + q1 + ch.toUpperCase());
  const lootAt = r.int((K.goods || S.loot).length); const loot = { en: (K.goods || S.loot)[lootAt], hi: (H.goods || HS.loot)[lootAt] }; const guests = 4 + r.int(9);
  const did = who[q.thief]; const tool = items[q.has[q.thief]]; const spot = places[q.at[q.thief]]; const minutes = 35 + 5 * r.int(6);
  const thing = (it) => it && { en: `${it.n.en} ${it.i}`, hi: `${it.n.hi} ${it.i}`, bent: `${HI.bend(it.hi)} ${it.i}`, g: it.hi.g }; const spotted = (p) => p && { en: `${p.at.en} ${p.i}`, hi: `${p.at.hi} ${p.i}` };
  const same = (t, g) => ({ en: t, hi: t, g }); const person = (p) => p && same(p.name, p.g); const how = HI.HOW[tool.how] || [''];
  const known = { v: person(victim), about: victim && victim.about, c: { en: K.c, hi: H.c, bent: H.c.replace(/wala$/, 'wale') }, loot, Loot: { en: cap(loot.en), hi: loot.hi }, was: same(plural.test(loot.en) ? 'were' : 'was'), found: found.at, num: same(String(guests)), at: same(S.at), title: { en: S.title, hi: S.at.replace(/^(at|on) (the )?/, '') }, how: same(tool.how), me: person(did) };
  const fill = (en, hi, x = {}) => {
    const w = { ...known, ...x };
    return {
      en: cap(en.replace(/\{(\w+)\}/g, (_, k) => w[k].en)),
      hi: cap(hi.replace(/\{hint\}/, how[0]).replace(/\{done\}/, how[1]).replace(/\{(\w+)\?([^/}]+)\/([^}]+)\}/g, (_, k, m, fem) => (w[k].g === 'f' ? fem : m)).replace(/\{(\w+)\}(?= (ko|se|ki|ke|ka|ne|mein)\b)/g, (_, k) => w[k].bent || w[k].hi).replace(/\{(\w+)\}/g, (_, k) => w[k].hi)),
    };
  };
  const words = (f) => ({ A: person(who[f.a]), B: person(who[f.b]), p: spotted(places[f.b]), q: spotted(places[f.c]), t: thing(items[f.k === 'in' ? f.a : f.b]), u: thing(items[f.c]) });
  // The same wording doesn't come back until the others have been used
  const seen = new Map(); const pick = (list) => { const least = Math.min(...list.map((t) => seen.get(t) || 0)); const k = r.pick([...list.keys()].filter((l) => (seen.get(list[l]) || 0) === least)); seen.set(list[k], least + 1); return k; };
  const quote = (t) => ({ en: `“${t.en}”`, hi: `“${t.hi}”` });
  const spoken = q.said.map((f, i) => { const k = f.a === i && f.k !== 'in' ? `${f.k}Me` : f.k; const no = f.neg ? 1 : 0; const j = pick(SAID[k][no]); return quote(fill(SAID[k][no][j], HI.SAID[k][no][j], { ...words(f), me: person(who[i]) })); });
  const statement = (i) => ({ id: `s${i}`, by: i, src: { en: `${who[i].face} ${who[i].name} says`, hi: `${who[i].face} ${who[i].name} ka bayaan` }, text: spoken[i] });
  const proof = q.facts.map((f, e) => {
    if (f.k === 'tHow') {
      const fit = items.filter((_, b) => f.m & (1 << b)).map(thing); const t = fill(K.lab[1], H.lab[1]); const list = (l, the, or) => `${fit.slice(0, -1).map((x) => the + x[l]).join(', ')} ${or} ${the}${fit[fit.length - 1][l]}`;
      return { id: `e${e}`, src: { en: K.lab[0], hi: H.lab[0] }, text: { en: `${t.en} So it was ${list('en', 'the ', 'or')}.`, hi: `${t.hi} Yaani ye ho sakta hai: ${list('hi', '', 'ya')}.` } };
    }
    const no = f.neg ? 1 : 0; const j = pick(EVIDENCE[f.k][no]); const [src, text] = EVIDENCE[f.k][no][j]; return { id: `e${e}`, src: { en: src, hi: HI.SRC[src] }, text: fill(text, HI.EVIDENCE[f.k][no][j], words(f)) };
  });
  // With motives, people of the same sort still each have their own story: own[i] = which one
  const mixed = take([0, 1, 2, 3, 4], 5); const own = (t, i) => mixed[t.v.slice(0, i).filter((v) => v === t.v[i]).length];
  const trait = (t, v, k, x, i) => { const [en, hi] = [t.k.v[v][k], HI.TRAITS[t.k.n][1][v][k]]; return Array.isArray(en) ? fill(en[own(t, i)], hi[own(t, i)], x) : fill(en, hi, x); };
  const traces = q.traits.map((t, x) => ({ id: `t${x}`, src: { en: '🔍 At the scene', hi: HI.SRC['🔍 At the scene'] }, text: trait(t, t.hit, K.traces) }));
  // Your notes about everybody go with your partner's trace, and the other way round. (They follow a name, so they start small.)
  const small = (t) => ({ en: t.en[0].toLowerCase() + t.en.slice(1), hi: t.hi }); const notes = (t) => ({ name: { en: t.k.n, hi: HI.TRAITS[t.k.n][0] }, icon: t.k.i, list: t.v.map((v, i) => small(trait(t, v, 0, { n: person(who[i]) }, i))) });
  const hands = [0, 1].map((p) => ({ clues: [traces[1 - p], ...q.half[p].sort((x, y) => x - y).map(statement), ...q.ev[p].map((k) => proof[k])], notes: notes(q.traits[p]) }));
  const why = q.traits.find((t) => t.k === MOTIVE); const last = why ? 0 : r.int(K.confess.length); const both = (k) => ({ en: K[k], hi: H[k] });
  const tale = { en: K.intro, hi: H.intro }; const ending = fill(K.end, H.end.replace('{done}', how[1] || ''), { t: thing(tool), p: spotted(spot) });
  return {
    seed, level, id: S.id, icon: S.i, kind, victim, title: fill(K.title, H.title), puzzle: q, tries,
    words: { c: both('c'), helper: both('helper'), where: both('where'), what: both('what'), things: both('head'), why: both('why'), ask: both('ask'), dead: !!K.dead },
    intro: fill(`${S.scene} When the lights came back, ${tale.en}`, `${HS.scene} Jab light aayi, ${tale.hi}`, { m: same(String(minutes)) }),
    loot, who, places, items: items.map(({ hi, ...it }) => it), hands, answer: { who: q.thief, place: q.at[q.thief], item: q.has[q.thief] },
    ending, giveaway: giveaway(q).map((c) => { const { src, text } = c.s !== undefined ? statement(c.s) : proof[c.e]; return { src, text }; }),
    confession: why ? trait(why, why.hit, 4, {}, q.thief) : fill(K.confess[last], H.confess[last]),
    truth: who.map((p, i) => ({ place: q.at[i], item: q.has[i], lied: i === q.thief || i === q.pal })), lies: [q.thief, ...(q.pal >= 0 ? [q.pal] : [])].map((i) => ({ who: i, text: spoken[i] })),
  };
}
module.exports = { build, about, stepAt, stories, reason, holds, SETTINGS, KINDS };
