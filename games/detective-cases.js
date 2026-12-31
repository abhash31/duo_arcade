/* Builds random cases for Detective Duo (thefts, murders and attempted murders), and proves each one before anybody sees it.
   During a power cut every suspect was in a different place, each with a different thing. One of them did it ("thief" in this file).
   Everybody gives one statement: the thief lies (later the thief's helper too), all others tell the truth. The other clues are always true.
   A case is only used if (1) careful thinking alone leads to one answer, without guessing, and (2) neither player can name the thief
   from their own half of the clues. */
const { random } = require('../public/tower-engine');
const { SETTINGS, ITEMS, WEAPONS, PEOPLE, TRAITS, MOTIVE, GREED, SOURCES } = require('./detective-stories');

const bits = (m) => { let n = 0; while (m) { m &= m - 1; n++; } return n; };
const single = (m) => m && !(m & (m - 1));
const near = (m, all) => ((m << 1) | (m >> 1)) & all; // the spots next to these on the map
const low = (m) => m & -m;
const below = (m) => { let h = 1; while (h <= m) h <<= 1; return (h >> 1) - 1; }; // everything left of the rightmost one

/* A fact is { k, a, b, c, neg }:
   at: person a was in place b · has: person a had thing b · in: thing a was in place b · or / orHas: person a, place/thing b or c
   next: a and b were side by side on the map · nextTo: person a was beside whoever had thing b · left: a was further left than b
   tAt / tHas: the thief was in place b / had thing b */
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
    case 'left': t = at[f.a] < at[f.b]; break;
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
        case 'left': cut(at, f.a, below(at[f.b])); cut(at, f.b, all & ~(low(at[f.a]) | (low(at[f.a]) - 1))); break;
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
  const list = orders(n); const placed = facts.filter((f) => ['at', 'or', 'next', 'left'].includes(f.k)); const rest = facts.filter((f) => !placed.includes(f));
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

const people = (level) => (level < 3 ? 4 : level < 7 ? 5 : 6);
const liarsAt = (level) => (level < 10 ? 1 : 2);

function puzzle(r, level, violent) {
  const n = people(level); const liars = liarsAt(level); const all = [...Array(n).keys()];
  const mix = (list) => { const q = [...list]; for (let i = q.length - 1; i > 0; i--) { const j = r.int(i + 1); [q[i], q[j]] = [q[j], q[i]]; } return q; };
  const at = mix(all); const has = mix(all); const thief = r.int(n); const pal = liars === 2 ? r.pick(all.filter((i) => i !== thief)) : -1;
  // Traces: two things about the thief. Together they still fit several people.
  const fitting = n === 4 ? 3 : n === 5 ? 3 : 4; const fits = [thief, ...mix(all.filter((i) => i !== thief)).slice(0, fitting - 1)].sort();
  const kinds = mix(violent ? [MOTIVE, r.pick(TRAITS)] : mix(TRAITS).slice(0, 2)); const others = mix(all.filter((i) => !fits.includes(i)));
  const traits = kinds.map((k) => ({ k, v: Array(n).fill(0), hit: r.int(k.v.length) }));
  traits.forEach((t, x) => all.forEach((i) => {
    const miss = !fits.includes(i) && (others.length === 1 ? true : others.indexOf(i) % 2 === x || r.chance(0.3));
    t.v[i] = miss ? r.pick([...t.k.v.keys()].filter((q) => q !== t.hit)) : t.hit;
  }));
  // Statements
  const plain = Math.max(0.3, 0.75 - level * 0.05); // how often somebody says straight out what was, not what wasn't
  const used = new Set(); const key = (f) => [f.k, f.a, f.b, f.c].join();
  const said = [];
  for (const i of all) {
    const lie = i === thief || i === pal; let f = null;
    for (let t = 0; t < 200 && !f; t++) {
      const x = r.next(); const j = r.pick(all.filter((q) => q !== i)); const v = r.int(n); const neg = !r.chance(plain);
      const g = x < 0.34 ? { k: 'at', a: i, b: v } : x < 0.52 ? { k: 'has', a: i, b: v } : x < 0.68 ? { k: 'at', a: j, b: v } : x < 0.82 ? { k: 'has', a: j, b: v } : { k: 'in', a: v, b: r.int(n) };
      g.neg = neg; if (holds(g, at, has) !== lie && !used.has(key(g))) f = g;
    }
    if (!f) return null;
    used.add(key(f)); said.push(f);
  }
  let state = reason(n, liars, fits, said, []);
  if (state.solved) return null; // far too easy
  // Other clues, until the case can be solved
  const draw = () => {
    for (let t = 0; t < 60; t++) {
      const x = r.next(); const i = r.int(n); const j = r.pick(all.filter((q) => q !== i)); const v = r.int(n); const w = r.pick(all.filter((q) => q !== v)); const neg = !r.chance(plain * 0.6);
      const f = x < 0.14 ? { k: 'at', a: i, b: v, neg } : x < 0.28 ? { k: 'has', a: i, b: v, neg } : x < 0.5 ? { k: 'in', a: v, b: r.int(n), neg } : x < 0.6 ? { k: 'or', a: i, b: Math.min(v, w), c: Math.max(v, w) } : x < 0.68 ? { k: 'orHas', a: i, b: Math.min(v, w), c: Math.max(v, w) }
        : x < 0.74 ? { k: 'tAt', b: v, neg: true } : x < 0.8 ? { k: 'tHas', b: v, neg: true } : level < 2 ? { k: 'or', a: i, b: Math.min(v, w), c: Math.max(v, w) } : x < 0.87 ? { k: 'next', a: i, b: j } : x < 0.94 ? { k: 'nextTo', a: i, b: v } : { k: 'left', a: i, b: j };
      if ((f.k === 'at' || f.k === 'has') && !f.neg && f.a === thief) continue; // that would give too much away
      if (!used.has(key(f)) && holds(f, at, has, thief)) return f;
    }
    return null;
  };
  let facts = []; const most = n + (n < 6 ? 3 : liars === 1 ? 5 : 7);
  while (!state.solved) {
    if (facts.length >= most) return null;
    const tries = [];
    for (let t = 0; t < 14; t++) { const f = draw(); if (f) { const s = reason(n, liars, fits, said, [...facts, f]); if (s.size < state.size || s.solved) tries.push({ f, s }); } }
    if (!tries.length) return null;
    tries.sort((p, q) => q.s.solved - p.s.solved || p.s.size - q.s.size);
    const c = tries[facts.length + 3 >= most ? 0 : Math.floor(tries.length * (liars === 2 ? 0.15 : Math.min(0.4, level * 0.06)))];
    facts.push(c.f); used.add(key(c.f)); state = c.s;
  }
  if (level > 2) for (const f of [...facts]) { const less = facts.filter((q) => q !== f); if (reason(n, liars, fits, said, less).solved) facts = less; } // nothing you don't need
  else for (let k = level === 1 ? 2 : 1; k > 0; k--) { const f = draw(); if (f) { facts.push(f); used.add(key(f)); } } // a bit of extra help at first
  if (facts.length < 2 || facts.length > n + 4) return null; // too little to talk about, or too much to read
  // Deal the clues so that nobody can name the thief alone
  for (let t = 0; t < 6; t++) {
    const s = mix(all); const e = mix(facts.keys()); const half = [s.slice(0, Math.ceil(n / 2)), s.slice(Math.ceil(n / 2))]; const ev = [e.slice(0, Math.floor(facts.length / 2)), e.slice(Math.floor(facts.length / 2))];
    if ([0, 1].every((p) => stories(n, liars, all, said.map((f, i) => (half[p].includes(i) ? f : null)), ev[p].map((k) => facts[k]), n === 4 ? 2 : 3).thieves.size >= (n === 4 ? 2 : 3))) return { n, liars, at, has, thief, pal, fits, traits, said, facts, half, ev };
  }
  return null;
}

// what the culprit is called, and the three questions
const KINDS = {
  theft: { c: 'thief', helper: 'helper', where: 'Where was the thief?', what: 'What is the loot hidden in?', things: 'The things' },
  murder: { c: 'killer', helper: 'accomplice', where: 'Where did it happen?', what: 'What was the murder weapon?', things: 'Possible weapons' },
  attempt: { c: 'attacker', helper: 'accomplice', where: 'Where did it happen?', what: 'What was the weapon?', things: 'Possible weapons' },
};
const settingOf = (seed) => random(seed).int(SETTINGS.length);

function build(seed, level = 1) {
  const r = random(seed); const S = SETTINGS[r.int(SETTINGS.length)]; let q = null; let tries = 0;
  const x = r.next(); const kind = x < 0.45 ? 'murder' : x < 0.72 ? 'attempt' : 'theft'; const violent = kind !== 'theft'; const K = KINDS[kind];
  while (!q) { q = puzzle(r, level, violent); if (++tries > 3000) throw new Error(`no case for ${seed}/${level}`); }
  const take = (list, k) => { const from = [...list]; const out = []; while (out.length < k) out.push(from.splice(r.int(from.length), 1)[0]); return out; };
  const n = q.n; const places = take(S.places, n); const items = take((violent ? WEAPONS : ITEMS).filter((it) => !places.some((p) => p.i === it.i)), n); const roles = take(S.roles, n);
  const who = []; const faces = { f: [...PEOPLE.faces.f], m: [...PEOPLE.faces.m] };
  while (who.length < n) { const g = r.pick(['f', 'm']); const name = r.pick(PEOPLE[g]); if (who.some((p) => p.name[0] === name[0])) continue; who.push({ name, face: faces[g].splice(r.int(faces[g].length), 1)[0], role: roles[who.length], age: 19 + r.int(56) }); }
  let victim = null;
  while (violent && !victim) { const g = r.pick(['f', 'm']); const name = r.pick(PEOPLE[g]); if (!who.some((p) => p.name[0] === name[0])) victim = { name, face: r.pick(faces[g].length ? faces[g] : PEOPLE.faces[g]), about: r.pick(S.victims), found: r.pick(S.places.filter((p) => !places.includes(p))) }; }
  const fill = (t) => t.replace(/\{v\}/g, victim ? victim.name : '').replace(/\{c\}/g, K.c);
  const loot = r.pick(S.loot); const N = (i) => who[i].name; const thing = (b) => `the ${items[b].n} ${items[b].i}`; const place = (b) => `${places[b].at} ${places[b].i}`;
  const text = (f, me = -1) => {
    const I = f.a === me; const was = f.neg ? (I ? 'wasn’t' : 'was not') : 'was'; const had = f.neg ? (I ? 'didn’t have' : 'did not have') : 'had'; const A = I ? 'I' : who[f.a]?.name;
    switch (f.k) {
      case 'at': return `${A} ${was} ${place(f.b)}.`;
      case 'has': return `${A} ${had} ${thing(f.b)}.`;
      case 'in': return `${thing(f.a).replace(/^t/, 'T')} ${was} ${place(f.b)}.`;
      case 'or': return `${N(f.a)} was either ${place(f.b)} or ${place(f.c)}.`;
      case 'orHas': return `${N(f.a)} had either ${thing(f.b)} or ${thing(f.c)}.`;
      case 'next': return `${N(f.a)} and ${N(f.b)} were right next to each other on the map.`;
      case 'nextTo': return `Whoever had ${thing(f.b)} was right next to ${N(f.a)} on the map.`;
      case 'left': return `${N(f.a)} was somewhere to the left of ${N(f.b)} on the map.`;
      case 'tAt': return `The ${K.c} was not ${place(f.b)}.`;
      default: return `The ${K.c} did not have ${thing(f.b)}.`;
    }
  };
  // "in" isn't about a person, so nobody says "I" there
  const statement = (i) => ({ id: `s${i}`, by: i, src: `${who[i].face} ${N(i)} says`, text: `“${q.said[i].k === 'in' ? text(q.said[i]) : text(q.said[i], i)}”` });
  const src = take(SOURCES, SOURCES.length); const useful = (k) => ({ id: `e${k}`, src: src[k % src.length], text: text(q.facts[k]) });
  const traces = q.traits.map((t, x) => ({ id: `t${x}`, src: '🔍 At the scene', text: fill(t.k.v[t.hit][violent ? 2 : 1]) }));
  // Your notes about everybody go with your partner's trace, and the other way round
  const hands = [0, 1].map((p) => ({ clues: [traces[1 - p], ...q.half[p].sort((a, b) => a - b).map(statement), ...q.ev[p].map(useful)], notes: { name: q.traits[p].k.n, icon: q.traits[p].k.i, list: q.traits[p].v.map((v) => fill(q.traits[p].k.v[v][0])) } }));
  const minutes = 5 + r.int(11);
  return {
    seed, level, id: S.id, icon: S.i, kind, words: K, victim, title: kind === 'murder' ? `Murder ${S.at}` : kind === 'attempt' ? `Attempted Murder ${S.at}` : `The Case of ${S.title}`, puzzle: q, tries,
    intro: `${S.scene} ${S.id === 'train' ? 'on' : 'at'} ${S.city}, when the power went out for ${minutes} minutes. When the lights came back, ${!violent ? `${loot} ${/sunglasses|ghungroos/.test(loot) ? 'were' : 'was'} gone!` : kind === 'murder' ? `${victim.name}, ${victim.about}, was found dead ${victim.found.at}. The body had been moved there, so nobody knows where it really happened.` : `${victim.name}, ${victim.about}, was found unconscious ${victim.found.at}. The doctor got there just in time. ${victim.name} will live, but remembers nothing, and was carried there from somewhere else.`}`,
    loot, who, places, items, hands, answer: { who: q.thief, place: q.at[q.thief], item: q.has[q.thief] },
    confession: violent ? fill(q.traits.find((t) => t.k === MOTIVE).k.v[q.traits.find((t) => t.k === MOTIVE).hit][3]) : r.pick(GREED),
    truth: who.map((p, i) => ({ place: q.at[i], item: q.has[i], lied: i === q.thief || i === q.pal })), lies: [q.thief, ...(q.pal >= 0 ? [q.pal] : [])].map((i) => ({ who: i, text: statement(i).text })),
  };
}
module.exports = { build, settingOf, stories, reason, holds, SETTINGS };
