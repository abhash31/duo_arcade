// Rule tests that call the game modules directly (no server needed): node test/unit.js
const assert = require('assert');
const pending = []; // checks that finish a little later
const G = (n) => require(`../games/${n}`);
const ok = (res) => assert.strictEqual(res, null, `move rejected: ${res}`);

// ---------- Every game has rules
for (const n of ['connect4', 'tictactoe', 'colorclash', 'bollywood', 'battleship', 'dots', 'memory', 'wordduel', 'scramble', 'doodle', 'rps', 'snakes', 'wordladder', 'ludo', 'emoji', 'quickdraw', 'npat', 'drawtogether', 'tower', 'prison', 'chase', 'lights', 'heist', 'detective']) {
  assert(Array.isArray(G(n).rules) && G(n).rules.length >= 3, `${n} has rules`);
}
console.log('✓ every game has rules');

// ---------- Dots & Boxes
{
  const db = G('dots');
  const s = db.create(0);
  ok(db.act(s, 0, { kind: 'h', r: 0, c: 0 }));
  ok(db.act(s, 1, { kind: 'h', r: 1, c: 0 }));
  ok(db.act(s, 0, { kind: 'v', r: 0, c: 0 }));
  ok(db.act(s, 1, { kind: 'v', r: 0, c: 1 }));
  assert.strictEqual(s.boxes[0][0], 1, 'closing player owns box');
  assert.strictEqual(s.turn, 1, 'closing player goes again');
  assert(db.act(s, 1, { kind: 'h', r: 0, c: 0 }), 'line already drawn');
  console.log('✓ dots & boxes');
}

// ---------- Memory
{
  const mm = G('memory');
  const s = mm.create(0);
  const a = 0; const b = s.cards.indexOf(s.cards[0], 1);
  const wrong = s.cards.findIndex((f) => f !== s.cards[0]);
  assert.strictEqual(mm.view(s, 1).cards[a], null, 'cards start hidden');
  ok(mm.act(s, 0, { i: a })); ok(mm.act(s, 0, { i: b }));
  assert.strictEqual(s.owner[a], 0); assert.strictEqual(s.turn, 0, 'match → go again');
  const c = s.cards.findIndex((f, i) => s.owner[i] === null);
  const d = s.cards.findIndex((f, i) => s.owner[i] === null && f !== s.cards[c]);
  ok(mm.act(s, 0, { i: c })); ok(mm.act(s, 0, { i: d }));
  assert.strictEqual(s.turn, 1); assert.deepStrictEqual(s.pending, [c, d]);
  assert(mm.view(s, 1).cards[c], 'missed pair stays visible');
  assert(wrong >= 0);
  console.log('✓ memory match');
}

// ---------- Word Duel
{
  const wd = G('wordduel');
  assert.deepStrictEqual(wd.score('APPLE', 'APPLE'), ['g', 'g', 'g', 'g', 'g']);
  assert.deepStrictEqual(wd.score('PAPER', 'APPLE'), ['y', 'y', 'g', 'y', 'x']);
  assert.deepStrictEqual(wd.score('LLAMA', 'HELLO'), ['y', 'y', 'x', 'x', 'x'], 'duplicate letters only count once each');
  const s = wd.create(0);
  s.answer = 'HAPPY';
  assert(wd.act(s, 1, { word: 'HELLO' }), 'turns enforced');
  assert(wd.act(s, 0, { word: 'HI' }), '5 letters required');
  ok(wd.act(s, 0, { word: 'hello' }));
  assert.strictEqual(s.turn, 1);
  assert.strictEqual(wd.view(s, 1).answer, null, 'answer hidden while playing');
  ok(wd.act(s, 1, { word: 'HAPPY' }));
  assert.strictEqual(s.winner, 1);
  const { FIVE } = require('../games/words');
  assert(FIVE.length > 100 && FIVE.every((w) => /^[A-Z]{5}$/.test(w)), 'word list is clean');
  console.log('✓ word duel');
}

// ---------- Word Scramble
{
  const sc = G('scramble');
  let t = 1000;
  const s = sc.create(0, t);
  const word = s.words[0].word;
  assert.notStrictEqual(s.scrambled, word, 'scrambled differs');
  assert.deepStrictEqual([...s.scrambled].sort(), [...word].sort(), 'same letters');
  assert.strictEqual(sc.act(s, 0, { text: 'nope' }, t), 'Not quite! Keep trying.');
  assert(!sc.tick(s, t + 5000));
  assert(sc.tick(s, t + 12500) && s.hint, 'hint after 12s');
  ok(sc.act(s, 1, { text: word.toLowerCase() }, t + 13000));
  assert.deepStrictEqual(s.points, [0, 1]);
  assert(sc.act(s, 0, { text: word }, t + 13100), 'no double points during reveal');
  assert(sc.tick(s, t + 16100)); assert.strictEqual(s.roundNo, 1);
  t += 16100;
  assert(sc.tick(s, t + 30001)); assert.strictEqual(s.phase, 'reveal', 'times out');
  for (let i = 0; i < 20 && !s.over; i++) { t += 40000; sc.tick(s, t); }
  assert(s.over); assert.strictEqual(s.winner, 1);
  console.log('✓ word scramble');
}

// ---------- Doodle & Guess
{
  const dg = G('doodle');
  let t = 0;
  const s = dg.create(0, t);
  assert.strictEqual(dg.view(s, 1).options, null, 'guesser cannot see options');
  assert(dg.act(s, 1, { type: 'choose', word: s.options[0] }, t), 'only drawer chooses');
  ok(dg.act(s, 0, { type: 'choose', word: s.options[1] }, t));
  const word = s.word;
  assert.strictEqual(dg.view(s, 1).word, null, 'guesser cannot see word');
  ok(dg.act(s, 0, { type: 'stroke', pts: [[0.1, 0.1], [0.5, 0.5]], color: '#222222', size: 0.014 }, t));
  assert(dg.act(s, 1, { type: 'stroke', pts: [[0.1, 0.1]], color: '#222222', size: 0.014 }, t), 'guesser cannot draw');
  assert(dg.act(s, 0, { type: 'stroke', pts: [[0.1, 0.1]], color: 'red; x', size: 0.014 }, t), 'bad colour rejected');
  ok(dg.act(s, 1, { type: 'guess', text: 'zzz' }, t + 1000));
  ok(dg.act(s, 1, { type: 'guess', text: word.toLowerCase() }, t + 5000)); // 75s left → 8 pts
  assert.deepStrictEqual(s.points, [4, 8]);
  assert(dg.tick(s, t + 9100)); assert.strictEqual(s.drawer, 1, 'roles swap');
  assert(dg.tick(s, t + 9100 + 20001)); assert.strictEqual(s.phase, 'drawing', 'auto-picks a word');
  t += 29101;
  assert(dg.tick(s, t + 40001) && s.hint, 'hint at half time');
  assert(dg.tick(s, t + 80001)); assert.strictEqual(s.result.guessed, false);
  for (let i = 0; i < 20 && !s.over; i++) { t += 100000; dg.tick(s, t); }
  assert(s.over);
  console.log('✓ doodle & guess');
}

// ---------- Rock Paper Scissors
{
  const r = G('rps');
  const s = r.create(0);
  ok(r.act(s, 0, { pick: 'rock' }));
  assert(r.act(s, 0, { pick: 'paper' }), 'cannot change pick');
  assert.strictEqual(r.view(s, 1).myPick, null); assert(r.view(s, 1).oppPicked);
  assert(!('picks' in r.view(s, 1)), 'opponent pick stays secret');
  ok(r.act(s, 1, { pick: 'scissors' }));
  assert.deepStrictEqual(s.wins, [1, 0]);
  for (let i = 0; i < 2; i++) { ok(r.act(s, 0, { pick: 'paper' })); ok(r.act(s, 1, { pick: 'rock' })); }
  assert(s.over); assert.strictEqual(s.winner, 0);
  console.log('✓ rock paper scissors');
}

// ---------- Snakes & Ladders
{
  const sl = G('snakes');
  const s = sl.create(0);
  s.nextRoll = 4; ok(sl.act(s, 0, { type: 'roll' }));
  assert.strictEqual(s.pos[0], 14, 'ladder 4 → 14');
  s.nextRoll = 6; ok(sl.act(s, 1, { type: 'roll' }));
  assert.strictEqual(s.turn, 1, 'six rolls again');
  s.pos[1] = 11; s.nextRoll = 6; ok(sl.act(s, 1, { type: 'roll' }));
  assert.strictEqual(s.pos[1], 7, 'snake 17 → 7');
  s.pos[1] = 99; s.nextRoll = 3; s.turn = 1; ok(sl.act(s, 1, { type: 'roll' }));
  assert.strictEqual(s.pos[1], 99, 'must land exactly on 100');
  s.pos[0] = 97; s.nextRoll = 3; ok(sl.act(s, 0, { type: 'roll' }));
  assert(s.over); assert.strictEqual(s.winner, 0);
  console.log('✓ snakes & ladders');
}

// ---------- Word Conversion
{
  const wl = G('wordladder');
  const dict = require('../games/dictionary');
  const { valid, common } = dict.lists(4);
  // Every generated puzzle is solvable through everyday words.
  for (let i = 0; i < 25; i++) {
    const s = wl.create(i);
    const path = dict.route(s.from, s.to, common);
    assert(path && path.length >= 4 && path.length <= 6, `solvable in 3-5 steps: ${s.from}->${s.to}`);
    assert(path.every((w) => valid.has(w)));
  }
  const s = wl.create(0);
  s.from = 'WALK'; s.to = 'CAKE'; s.chain = [{ word: 'WALK', by: null }];
  assert.strictEqual(wl.view(s, 0).steps, 4);
  assert(wl.act(s, 1, { type: 'move', word: 'TALK' }), 'turns enforced');
  assert(wl.act(s, 0, { type: 'move', word: 'TAKE' }), 'only one letter may change');
  assert(wl.act(s, 0, { type: 'move', word: 'WALKS' }), 'length fixed');
  assert(wl.act(s, 0, { type: 'move', word: 'WAXK' }), 'must be a real word');
  ok(wl.act(s, 0, { type: 'move', word: 'talk' }));
  assert(wl.act(s, 1, { type: 'move', word: 'WALK' }), 'no reusing words');
  ok(wl.act(s, 1, { type: 'hint' }));
  const hint = wl.view(s, 1).hint;
  assert(hint && wl.view(s, 0).hint === null, 'hint is private');
  assert.strictEqual(wl.view(s, 1).hintsLeft, 1);
  ok(wl.act(s, 1, { type: 'move', word: hint }));
  // Finish along the best route.
  while (!s.over) {
    const cur = s.chain[s.chain.length - 1].word;
    const next = dict.friendlyRoute(cur, s.to, 4, new Set(s.chain.map((c) => c.word).filter((w) => w !== cur)))[1];
    ok(wl.act(s, s.turn, { type: 'move', word: next }));
  }
  assert.strictEqual(s.chain[s.chain.length - 1].word, 'CAKE');
  assert.strictEqual(s.winner, s.chain[s.chain.length - 1].by, 'whoever makes the target wins');
  // Two passes in a row = draw with a route shown.
  const p = wl.create(0);
  ok(wl.act(p, 0, { type: 'pass' })); ok(wl.act(p, 1, { type: 'pass' }));
  assert.strictEqual(p.winner, 'draw'); assert(p.solution[p.solution.length - 1] === p.to);
  console.log('✓ word conversion (solvable puzzles, one-letter rule, dictionary, hints, win, pass-draw)');
}

// ---------- Custom words
{
  const { cleanList } = require('../games/custom');
  assert.deepStrictEqual(cleanList(' mango, Goa ,x, mango, 12ab, our  dog ', { min: 3, max: 8 }), { ok: ['MANGO', 'GOA', 'OURDOG'], bad: ['x', '12ab'] });
  assert.deepStrictEqual(cleanList('our  dog, taj mahal', { min: 2, max: 24, spaces: true }).ok, ['OUR DOG', 'TAJ MAHAL']);
  const wd = G('wordduel');
  const s = wd.create(0, 0, { words: ['JAAN'], mode: 'only' });
  assert.strictEqual(s.answer, 'JAAN'); assert.strictEqual(wd.view(s, 0).len, 4);
  assert(wd.act(s, 0, { word: 'HELLO' }), 'guess must match custom length');
  ok(wd.act(s, 0, { word: 'jaan' })); assert.strictEqual(s.winner, 0);
  const sc = G('scramble').create(0, 0, { words: ['BIRYANI', 'GOA'], mode: 'only' });
  assert.strictEqual(sc.total, 2, 'fewer custom words = fewer rounds');
  assert(sc.words.every((w) => ['BIRYANI', 'GOA'].includes(w.word) && w.cat === 'Your words'));
  const mix = G('scramble').create(0, 0, { words: ['GOA'], mode: 'mix' });
  assert.strictEqual(mix.total, 7, 'mix keeps all rounds');
  const dg = G('doodle').create(0, 0, { words: ['OUR DOG'], mode: 'only' });
  assert.deepStrictEqual([...new Set(dg.options)], ['OUR DOG'], 'single custom word still playable');
  const dgm = G('doodle');
  ok(dgm.act(dg, 0, { type: 'choose', word: 'OUR DOG' }, 0));
  ok(dgm.act(dg, 1, { type: 'guess', text: 'ourdog' }, 1000));
  assert(dg.result.guessed, 'spaces ignored when guessing');
  console.log('✓ custom words (cleaning, only/mix, any length, small lists)');
}

// ---------- Ludo
{
  const L = G('ludo');
  const s = L.create(0);
  s.nextRoll = 3; ok(L.act(s, 0, { type: 'roll' }));
  assert.strictEqual(s.turn, 1, 'no 6 = no token out, turn passes');
  s.nextRoll = 6; ok(L.act(s, 1, { type: 'roll' }));
  assert.deepStrictEqual(s.tokens[1], [0, -1, -1, -1], 'identical choices auto-move');
  assert.strictEqual(s.turn, 1, '6 = roll again');
  s.nextRoll = 4; ok(L.act(s, 1, { type: 'roll' }));
  assert.strictEqual(s.tokens[1][0], 4, 'single token auto-moves');
  // Capture: put player 0 where player 1's token sits (abs 30 = p0 progress 30).
  s.turn = 0; s.tokens[0] = [26, -1, -1, -1]; s.phase = 'roll';
  s.nextRoll = 4; ok(L.act(s, 0, { type: 'roll' }));
  assert.strictEqual(s.tokens[1][0], -1, 'captured token goes home to base');
  assert.strictEqual(s.turn, 0, 'capture = extra roll');
  // Safe squares protect.
  s.tokens[1] = [8, -1, -1, -1]; s.tokens[0] = [30, -1, -1, -1]; // p1 at abs 34 (star)
  s.nextRoll = 4; ok(L.act(s, 0, { type: 'roll' }));
  assert.strictEqual(s.tokens[1][0], 8, 'no capture on a star');
  // Exact roll needed for home; choose between tokens.
  s.turn = 0; s.phase = 'roll'; s.tokens[0] = [54, 10, 20, -1];
  s.nextRoll = 3; ok(L.act(s, 0, { type: 'roll' }));
  assert.strictEqual(s.phase, 'move'); assert.deepStrictEqual(L.view(s, 0).movable, [1, 2], '54+3 overshoots home');
  assert(L.act(s, 0, { type: 'move', token: 0 }), 'cannot move overshooting token');
  ok(L.act(s, 0, { type: 'move', token: 1 }));
  s.turn = 0; s.phase = 'roll'; s.tokens[0] = [54, 56, 56, 56];
  s.nextRoll = 2; ok(L.act(s, 0, { type: 'roll' }));
  assert(s.over); assert.strictEqual(s.winner, 0);
  // Three sixes end the turn.
  const t = L.create(0);
  for (let i = 0; i < 3; i++) { t.nextRoll = 6; ok(L.act(t, 0, { type: 'roll' })); if (t.phase === 'move') ok(L.act(t, 0, { type: 'move', token: L.view(t, 0).movable[0] })); }
  assert.strictEqual(t.turn, 1, 'three 6s pass the turn');
  console.log('✓ ludo (enter on 6, extra rolls, capture, safe stars, exact home, win, three sixes)');
}

// ---------- Emoji Charades
{
  const E = G('emoji');
  const s = E.create(0, 0);
  assert(E.act(s, 0, { type: 'set', answer: 'Sholay', clue: 'two guys 🔥' }, 0), 'letters not allowed in clue');
  ok(E.act(s, 0, { type: 'set', answer: 'Sholay', clue: '🔥🐎🤠', cat: 'Bollywood movie' }, 0));
  assert.strictEqual(E.view(s, 1).answer, null, 'guesser cannot see answer');
  ok(E.act(s, 0, { type: 'clue', clue: '🏜️' }, 1000));
  ok(E.act(s, 1, { type: 'guess', text: 'deewar' }, 2000));
  assert.strictEqual(s.phase, 'guessing');
  ok(E.act(s, 1, { type: 'guess', text: 'shoolay' }, 3000)); // one typo on a 6-letter answer is ok
  assert.strictEqual(s.phase, 'reveal'); assert.deepStrictEqual(s.points, [5, 9]);
  assert(E.tick(s, 8000)); assert.strictEqual(s.setter, 1, 'roles swap');
  ok(E.act(s, 1, { type: 'random' }, 8000));
  assert(E.view(s, 1).suggestion && !E.view(s, 0).suggestion, 'suggestion only for the setter');
  console.log('✓ emoji charades');
}

// ---------- Quick Draw
{
  const Q = G('quickdraw');
  let now = 0;
  const s = Q.create(0, now);
  const go = s.goAt;
  ok(Q.act(s, 0, { ms: 250 }, go + 300));
  ok(Q.act(s, 1, { ms: 310 }, go + 350));
  assert.deepStrictEqual(s.wins, [1, 0]); assert.strictEqual(s.phase, 'reveal');
  assert(Q.tick(s, go + 3000)); assert.strictEqual(s.phase, 'wait');
  ok(Q.act(s, 0, { early: true }, s.goAt - 1000));
  ok(Q.act(s, 1, { ms: 400 }, s.goAt + 450));
  assert.deepStrictEqual(s.wins, [1, 1], 'false start loses');
  Q.tick(s, s.endsAt);
  ok(Q.act(s, 1, { ms: 200 }, s.goAt - 2000)); // client says 200ms but tapped way before GO
  assert(s.taps[1].early, 'server catches early taps');
  now = s.goAt + 5000; assert(Q.tick(s, now)); assert.deepStrictEqual(s.wins, [1, 1], 'no tap + early = nobody scores');
  console.log('✓ quick draw');
}

// ---------- Name Place Animal Thing
{
  const N = G('npat');
  let t = 0;
  const s = N.create(0, t);
  s.letter = 'M';
  assert.deepStrictEqual(s.cats, ['Name', 'Place', 'Animal', 'Thing']);
  assert.deepStrictEqual(N.act(s, 0, { type: 'draft', answers: ['Meera'] }, t), { quiet: true }, 'autosave is quiet');
  assert.strictEqual(N.view(s, 1).theirs, null, 'partner answers hidden while filling');
  ok(N.act(s, 0, { type: 'done', answers: ['Meera', 'Mumbai', 'Monkey', 'Mug'] }, 5000));
  assert.strictEqual(s.endsAt, 15000, 'STOP leaves 10 seconds');
  // Partner never presses STOP; their autosaved draft is used when time runs out.
  N.act(s, 1, { type: 'draft', answers: ['Mohan', 'mumbai', 'Parrot', 'Mirror'] }, 6000);
  assert(N.tick(s, 15000)); assert.strictEqual(s.phase, 'review');
  assert.deepStrictEqual(N.view(s, 0).theirs, ['Mohan', 'mumbai', 'Parrot', 'Mirror']);
  ok(N.act(s, 0, { type: 'reject', k: 3, on: true }, 16000)); // Asha rejects "Mirror"? (just testing)
  ok(N.act(s, 0, { type: 'confirm' }, 16000));
  ok(N.act(s, 1, { type: 'confirm' }, 17000));
  assert.deepStrictEqual(s.roundPts, [[10, 5, 10, 10], [10, 5, 0, 0]], 'same = 5, unique = 10, wrong letter / rejected = 0');
  assert.deepStrictEqual(s.points, [35, 15]);
  assert(N.tick(s, 17000 + 12000)); assert.strictEqual(s.roundNo, 1); assert.strictEqual(s.phase, 'fill');
  // Custom categories.
  const c = N.custom.clean('movie, food, Food, 123, song');
  assert.deepStrictEqual(c, { ok: ['Movie', 'Food', 'Song'], bad: ['123'] });
  assert.deepStrictEqual(N.create(0, 0, { words: c.ok, mode: 'only' }).cats, ['Movie', 'Food', 'Song']);
  assert.deepStrictEqual(N.create(0, 0, { words: c.ok, mode: 'mix' }).cats, ['Name', 'Place', 'Animal', 'Thing', 'Movie', 'Food']);
  console.log('✓ name place animal thing (stop timer, autosave, review, rejects, scoring, custom categories)');
}

// ---------- Draw Together
{
  const D = G('drawtogether');
  const s = D.create(0);
  const st = { type: 'stroke', pts: [[0.1, 0.1], [0.2, 0.2]], color: '#222222', size: 0.014 };
  ok(D.act(s, 0, st)); ok(D.act(s, 1, st)); ok(D.act(s, 0, st));
  ok(D.act(s, 1, { type: 'undo' }));
  assert.deepStrictEqual(s.strokes.map((x) => x.by), [0, 0], 'undo removes only your own last stroke');
  assert(D.act(s, 1, { type: 'undo' }), 'nothing of yours left to undo');
  assert(D.act(s, 0, { ...st, color: 'url(x)' }), 'bad colour rejected');
  ok(D.act(s, 1, { type: 'clear' }));
  assert.strictEqual(s.strokes.length, 0); assert.strictEqual(s.clears, 1);
  assert(D.liveOk(s, 0) && D.liveOk(s, 1), 'both can stream live');
  const dg = G('doodle'); const d = dg.create(0, 0);
  assert(!dg.liveOk(d, 0), 'doodle: no live strokes while choosing');
  console.log('✓ draw together');
}

// ---------- Starlight Climb
{
  const Tw = G('tower');
  const E = require('../public/tower-engine');
  const { solve } = require('./tower-solver');
  assert.strictEqual(JSON.stringify(E.build(42, 3)), JSON.stringify(E.build(42, 3)), 'both browsers build the same stage');
  assert.notStrictEqual(JSON.stringify(E.build(42, 3)), JSON.stringify(E.build(43, 3)), 'different seeds differ');
  // Random stages, played by a solver with the real physics (more: node test/tower-solver.js 75).
  for (let i = 0; i < 6; i++) {
    const L = E.build(1 + Math.floor(Math.random() * 2 ** 31), 1 + i);
    const r = solve(L);
    const tag = `seed ${L.seed} stage ${L.stage} (${L.pieces})`;
    assert(r.solvable, `${tag} can be finished`); assert.strictEqual(r.stuck.length, 0, `${tag} has no dead ends`);
    assert(!r.solo, `${tag} needs both players`); assert.strictEqual(r.stars, L.stars.length, `${tag} stars reachable`);
  }
  const s = Tw.create(0);
  const go = (idx, a) => Tw.act(s, idx, { seed: s.seed, ...a });
  assert(Tw.act(s, 0, { type: 'die', seed: -1 }).quiet && s.hearts === 5, 'old-stage messages ignored');
  assert(go(0, { type: 'switch', id: 'nope' }), 'unknown switch refused');
  const k = 0; const owner = s.level.stars[k].who ?? 0;
  ok(go(owner, { type: 'star', k })); assert(go(owner, { type: 'star', k }).quiet); assert.strictEqual(s.stars, 1, 'a star counts once');
  s.latched = ['s0'];
  ok(go(0, { type: 'die' })); assert.strictEqual(s.hearts, 4); assert.deepStrictEqual(s.latched, [], 'a death resets the switches');
  ok(go(0, { type: 'door', on: true })); assert.strictEqual(s.stage, 1, 'one box is not enough');
  const seed = s.seed;
  ok(go(1, { type: 'door', on: true }));
  assert.strictEqual(s.stage, 2); assert.strictEqual(s.hearts, 5); assert.notStrictEqual(s.seed, seed, 'new random stage');
  const seed2 = s.seed;
  ok(go(0, { type: 'skip' })); assert.strictEqual(s.seed, seed2); ok(go(1, { type: 'skip' })); assert.notStrictEqual(s.seed, seed2, 'both agree = new stage');
  assert.strictEqual(Tw.cleanLive(s, { p: [1, NaN, 1], seed: s.seed }), null);
  assert.deepStrictEqual(Tw.cleanLive(s, { p: [1, 2, 1], seed: s.seed, junk: 1 }), { p: [1, 2, 1, 0, 0, 0, 0], seed: s.seed });
  assert.deepStrictEqual(Tw.cleanLive(s, { p: [1, 2, 99, 1e9, 'x', -7, 0.4], n: [5, "x"], seed: s.seed }), { p: [1, 2, 7, 20, 0, -1, 0.4], n: [5], seed: s.seed }, 'odd values are tamed');
  for (let i = 0; i < 5; i++) ok(go(i % 2, { type: 'die' }));
  assert(s.over && s.winner === 'draw', 'team game: no single winner');
  console.log('✓ starlight climb (random stages solvable, shared hearts, stars, door, skip vote)');
}

// ---------- Prison Break
{
  const Pb = G('prison');
  const E = require('../public/prison-engine');
  const { check, crossLight } = require('./prison-solver');
  assert.strictEqual(JSON.stringify(E.build(7, 4)), JSON.stringify(E.build(7, 4)), 'both browsers build the same prison');
  // Random prisons, checked by the solver (more: node test/prison-solver.js 25).
  for (let i = 0; i < 6; i++) {
    const L = E.build(1 + Math.floor(Math.random() * 2 ** 31), 1 + (i % 3));
    const r = check(L); const tag = `seed ${L.seed} level ${L.level} (${L.pieces})`;
    assert(r.solvable, `${tag} can be escaped`); assert.strictEqual(r.stuck.length, 0, `${tag} has no dead ends`); assert(!r.solo, `${tag} needs both players`);
  }
  for (const level of [1, 12]) { // the fastest searchlight can still be crossed, both ways
    const L = E.build(99, level, ['light', 'cell', 'wall']);
    assert(crossLight(L, L.lights[0]) && crossLight(L, L.lights[0], true), `searchlight crossable at level ${level}`);
  }
  // Guards: seen in front, not behind, not while he's on the phone.
  const Lg = E.build(5, 1, ['guard', 'cell', 'wall']); const g = Lg.guards[0]; const gs = E.newGuards(Lg, 0);
  gs[0].x = (g.x0 + g.x1) / 2; gs[0].dir = 1;
  const at = (x) => ({ x: x - 0.4, y: g.y });
  assert(E.guardSees(g, gs[0], at(gs[0].x + 1.2)) && !E.guardSees(g, gs[0], at(gs[0].x - 1.2)), 'torch points one way');
  for (let i = 0; i < 180; i++) E.moveGuards(Lg, gs, new Set([g.id]), i / 60, 1 / 60);
  assert(gs[0].away && !E.guardSees(g, gs[0], at(gs[0].x + 0.6)), 'the phone keeps him busy');
  // Server rules
  const s = Pb.create(0, 0);
  const go = (idx, a) => Pb.act(s, idx, { seed: s.seed, attempt: s.attempt, ...a }, 1000);
  ok(go(0, { type: 'exit', on: true })); ok(go(1, { type: 'exit', on: true })); assert.strictEqual(s.level, 1, 'the hatch needs both keycards');
  ok(go(0, { type: 'card' })); const old = { seed: s.seed, attempt: s.attempt };
  ok(go(1, { type: 'caught', how: 'laser' }));
  assert.strictEqual(s.chances, 4); assert.deepStrictEqual(s.cards, [false, false], 'lockdown puts the keycards back'); assert.strictEqual(s.seed, old.seed, 'same prison again');
  assert(Pb.act(s, 0, { ...old, type: 'caught' }).quiet && s.chances === 4, 'both caught at once costs one chance');
  assert.strictEqual(Pb.cleanLive(s, { p: [1, 2, 1], ...old }), null, 'positions from before the lockdown are dropped');
  ok(go(0, { type: 'card' })); ok(go(1, { type: 'card' })); ok(go(0, { type: 'exit', on: true })); ok(go(1, { type: 'exit', on: true }));
  assert.strictEqual(s.level, 2); assert.strictEqual(s.chances, 5); assert.notStrictEqual(s.seed, old.seed, 'new prison');
  for (let i = 0; i < 5; i++) ok(go(i % 2, { type: 'caught' }));
  assert(s.over && s.winner === 'draw');
  console.log('✓ prison break (random prisons escapable, guards, searchlights, keycards, lockdown)');
}

// ---------- Rooftop Run
{
  const Ch = G('chase'); const E = require('../public/chase-engine'); const { play, lead } = require('./chase-solver'); const any = () => 1 + Math.floor(Math.random() * 2 ** 31);
  assert.strictEqual(JSON.stringify(E.build(9, 12)), JSON.stringify(E.build(9, 12)), 'both browsers build the same level');
  // Bots with the real movement: every kind of room by two, the ones for one by each of you alone, and never the team rooms alone (more: node test/chase-solver.js 12)
  for (const name of E.ROOMS) for (const level of [1 + Math.floor(Math.random() * 9), 10 + Math.floor(Math.random() * 9)]) {
    const L = E.build(any(), level, [name]); const tag = `${name} seed ${L.seed} level ${level}`; let r = play(L, { lever: true }); if (!r.ok) r = play(L, { lever: false }); // two bots can get in each other's way
    if (E.TEAM.includes(name)) { assert(r.ok, tag + JSON.stringify(r)); for (const w of [0, 1]) assert(!play(L, { alone: w, max: 6 }).ok, `${tag} needs both`); } else for (const w of [0, 1]) assert(play(L, { alone: w }).ok, `${tag} for ${w}`);
    if (r.ok) assert(lead(L, r.secs) > 0, `${tag}: the police leave enough time`);
  }
  for (let i = 0; i < 200; i++) { // every level
    const level = 1 + (i % 20); const L = E.build(any(), level); const team = L.pieces.filter((p) => E.TEAM.includes(p)).length;
    assert(team >= 2, 'takes teamwork'); assert(L.pieces.every((p) => E.known(level).includes(p)), 'nothing before its time'); if (E.newest(level)) assert(L.pieces.includes(E.newest(level)), 'the new obstacle is there');
    let was = -99; for (let t = -4; t < 60; t += 0.5) { const x = E.frontAt(L, t); assert(x >= was, 'the police never go back'); was = x; }
    L.rooms.forEach((q, k) => assert(Math.abs(E.frontAt(L, E.timeAt(L, k) + 1e-6) - q.x) < 0.01, 'on time in every room'));
  }
  const L = E.build(5, 4, ['barrels', 'light', 'lever', 'run']); const q = L.barrels[0]; const t = 7; const bx = E.barrelsAt(q, t)[0];
  assert(E.bumped(L, { x: bx - 0.4, y: q.y }, t) && !E.bumped(L, { x: bx - 0.4, y: q.y + 1.5 }, t), 'barrels can be jumped'); const Lw = E.build(5, 1, ['wall']); const sw = Lw.buttons[0]; assert(E.touching({ x: sw.x, y: sw.y + 2.4 }, sw) && !E.touching({ x: sw.x, y: sw.y - 3 }, sw), 'nobody can jump over the ladder switch'); const z = L.lights[0]; const lx = E.sweep(z, t); const safe = z.covers.some((c) => Math.abs(c - lx) < 0.6); if (!safe) assert(E.spotted(L, { x: lx - 0.4, y: z.y }, t)); assert(!E.spotted(L, { x: z.covers[0] - 0.4, y: z.y }, t), 'hidden under a tank');
  const drop = L.rooms[2].drop; const at = E.timeAt(L, 2) + 2; assert(E.frontAt(L, at, [drop]) === L.rooms[2].x && E.frontAt(L, at) > L.rooms[2].x, 'a barricade holds them up'); assert(Math.abs(E.timeAt(L, 3, [drop]) - E.timeAt(L, 3) - E.STALL) < 1e-9);
  // Server rules
  const s = Ch.create(0, 0); s.map = L; s.seed = 5; s.room = 0; s.zero = L.grace * 1000; const go = (idx, m, now = 1000) => Ch.act(s, idx, { seed: s.seed, attempt: s.attempt, ...m }, now); const where = (now) => (now - s.zero) / 1000;
  assert(where(0) === -L.grace, 'a head start'); assert(go(0, { type: 'flag', i: 1 }).quiet && s.room === 0, 'a flag needs both'); ok(go(1, { type: 'flag', i: 1 })); assert.strictEqual(s.room, 1);
  assert(where(1000) >= E.timeAt(L, 1) - L.lead - 1e-9, 'you can only get so far ahead'); assert.strictEqual(typeof go(0, { type: 'latch', id: 'nope' }), 'string');
  const z0 = s.zero; ok(go(0, { type: 'seen' }, 5000)); assert(Math.abs(z0 - s.zero - L.alarm * 1000) < 1e-6, 'the police gain on you'); assert(go(1, { type: 'seen' }, 6000).quiet, 'not twice for the same light');
  ok(go(0, { type: 'latch', id: drop }, 6000)); assert(go(0, { type: 'latch', id: drop }).quiet);
  const old = { seed: s.seed, attempt: s.attempt }; ok(go(1, { type: 'caught', how: 'police' }, 9000)); assert.strictEqual(s.hearts, 4); assert(Math.abs(where(9000) - (E.timeAt(L, 1, s.latched) - L.grace)) < 1e-6 && s.room === 1, 'back at the flag, with a head start'); assert(Ch.act(s, 0, { ...old, type: 'caught' }, 9000).quiet && s.hearts === 4, 'caught together costs one heart');
  ok(go(0, { type: 'van', on: true })); assert.strictEqual(s.level, 1); ok(go(1, { type: 'van', on: true }, 50000)); assert.deepStrictEqual([s.level, s.hearts, s.room, s.latched], [2, 5, 0, []]); assert.strictEqual(Ch.view(s, 0, 51000).elapsed, 1000);
  const { seed } = s; ok(go(0, { type: 'skip' })); ok(go(1, { type: 'skip' })); assert(s.seed !== seed && s.level === 2); assert.strictEqual(Ch.cleanLive(s, { p: [1, 2, 1], ...old }), null);
  for (let i = 0; i < 5; i++) ok(go(i % 2, { type: 'caught', how: 'fell' })); assert(s.over && s.winner === 'draw');
  console.log('✓ rooftop run (random levels escapable, teamwork, police, barricades, barrels, searchlight, hearts)');
}

// ---------- New obstacles: bounce pads, air jets, conveyor belts
{
  const T = require('../public/tower-engine'); const env = { active: new Set(), lifts: [], partner: null, partnerDx: 0 };
  const L = { solids: [{ x: 0, y: 0, w: 30, h: 1 }], slabs: [], gates: [], lifts: [], spikes: [], springs: [{ x: 5, y: 1, w: 0.9, power: T.bounce(4) }], winds: [{ x: 10, y: 1, w: 1.6, h: 6 }], belts: [{ x: 15, y: 1, w: 5, dir: 1 }] };
  const run = (x, dir, n) => { const p = T.newPlayer({ x, y: 1 }); let top = 1; for (let i = 0; i < n; i++) { T.step(L, p, 0, { dir, jump: false }, 1 / 60, env); top = Math.max(top, p.y); } return { p, top }; };
  assert(Math.abs(run(5.05, 0, 60).top - 5) < 0.3, 'a pad throws you as high as it says'); assert(run(3, 0, 60).top === 1, 'but only on the pad');
  const jet = run(10.4, 0, 200); assert(jet.top > 6.5 && jet.top < 9 && jet.p.y > 5, 'a jet carries you up and holds you there');
  assert(run(15.5, 0, 60).p.x > 17.2, 'a belt moves you along'); const back = run(17, -1, 30).p.x; assert(back < 16.2 && back > 15, 'and you can walk against it');
  for (const [name, styles] of [['tower', ['springs', 'winds', 'belts']], ['prison', ['springs', 'winds', 'belts']]]) {
    const E = require(`../public/${name}-engine`); const seen = new Set(); for (let i = 0; i < 150; i++) E.build(i * 37 + 1, 1 + (i % 9)).pieces.forEach((x) => seen.add(x.replace('~', ''))); for (const x of styles) assert(seen.has(x), `${name} has ${x}`);
  }
  console.log('✓ new obstacles (bounce pads, air jets, conveyor belts)');
}

// ---------- Lights Out
{
  const Lo = G('lights');
  const E = require('../public/lights-engine');
  const { solve, solveRooms } = require('./lights-solver');
  assert.strictEqual(JSON.stringify(E.build(8, 5)), JSON.stringify(E.build(8, 5)), 'both browsers build the same cave');
  // Every room, then random caves, crossed by a solver with the real light rules (more: node test/lights-solver.js 100).
  for (const room of E.ROOMS) assert(solve(E.build(1 + Math.floor(Math.random() * 1e9), 5, [room])).ok, `${room} room can be crossed`);
  for (let i = 0; i < 12; i++) {
    const L = E.build(1 + Math.floor(Math.random() * 2 ** 31), 1 + i); const tag = `seed ${L.seed} cave ${L.level}`;
    assert(solveRooms(L).ok, `${tag} can be finished`); assert(![0, 1].some((k) => solve(L, { frozen: k, limit: 1500 }).ok), `${tag} needs both boxes`);
  }
  // Light and dark
  const L = E.build(3, 1, ['light', 'shadow']);
  const cry = L.slabs.find((s) => s.kind === 'light'); const moon = L.slabs.find((s) => s.kind === 'dark');
  const near = (s) => E.activeSet(L, { x: s.x, y: s.y + 1 }, [], []); const far = E.activeSet(L, { x: -50, y: 0 }, [], []);
  assert(near(cry).has(cry.need) && !far.has(cry.need), 'crystals need light'); assert(!near(moon).has(moon.need) && far.has(moon.need), 'moonstones need darkness');
  const Ls = E.build(3, 1, ['shade']); const z = Ls.shades[0]; const p = { x: z.x + 1, y: z.y };
  assert(E.inShade(Ls, p, { x: z.x - 9, y: z.y }) && !E.inShade(Ls, p, E.mid(p)), 'shades only grab in the dark');
  // Server rules
  const s = Lo.create(0);
  const go = (idx, a) => Lo.act(s, idx, { seed: s.seed, attempt: s.attempt, ...a });
  assert(go(1, { type: 'pass', n: 0 }).quiet && s.lamp === 0, 'you can’t hand over a lantern you don’t have');
  ok(go(0, { type: 'pass', n: 0 })); assert.strictEqual(s.lamp, 1); assert(go(1, { type: 'pass', n: 0 }).quiet && s.lamp === 1, 'one hand-over per meeting');
  const old = { seed: s.seed, attempt: s.attempt };
  ok(go(1, { type: 'slip', how: 'shade' })); assert.strictEqual(s.hearts, 4); assert.strictEqual(s.seed, old.seed, 'same cave again');
  assert(Lo.act(s, 0, { ...old, type: 'slip' }).quiet && s.hearts === 4, 'falling together costs one heart');
  ok(go(0, { type: 'exit', on: true })); assert.strictEqual(s.cave, 1); ok(go(1, { type: 'exit', on: true }));
  assert.strictEqual(s.cave, 2); assert.strictEqual(s.hearts, 5); assert.notStrictEqual(s.seed, old.seed, 'new random cave');
  for (let i = 0; i < 5; i++) ok(go(i % 2, { type: 'slip' }));
  assert(s.over && s.winner === 'draw');
  console.log('✓ lights out (random caves crossable, crystals, moonstones, shades, lantern, hearts)');
}

// ---------- Museum Heist
{
  const Mh = G('heist');
  const E = require('../public/heist-engine');
  const T = require('../public/tower-engine');
  const { rob } = require('./heist-solver');
  assert.strictEqual(JSON.stringify(E.build(6, 5)), JSON.stringify(E.build(6, 5)), 'both browsers build the same museum');
  for (let i = 0; i < 120; i++) { // whole heists, in and out, with the real security (more: node test/heist-solver.js 250)
    const L = E.build(1 + Math.floor(Math.random() * 2 ** 31), 1 + (i % 20)); const r = rob(L); const tag = `seed ${L.seed} museum ${L.level} (${L.rooms.map((q) => q.name)})`;
    assert(r.ok, `${tag} can be robbed: ${r.at}`); if (i < 30) assert(!rob(L, { alone: true, patience: 8 }).ok, `${tag} needs both`);
  }
  // Security
  const at = (x, y) => ({ x: x - 0.4, y }); const none = new Set();
  const Lc = E.build(5, 1, ['camera', 'guard', 'hold']); const c = Lc.cameras[0]; const g = Lc.guards[0]; const z = Lc.lasers[0];
  assert.strictEqual(E.spotted(Lc, at(E.sweep(c, 0.3).x, c.y), 0.3, none) === null, c.covers.some((q) => Math.abs(q - E.sweep(c, 0.3).x) < E.COVER), 'the camera sees what it points at');
  for (let k = 0; k < 40; k++) assert.strictEqual(E.spotted(Lc, at(c.covers[1], c.y), k * 0.37, none), null, 'behind a statue you’re safe');
  const gt = [...Array(60).keys()].map((k) => k * 0.2).find((k) => { const s = E.sweep(g, k); return [1.2, -1.2].every((d) => { const x = s.x + d; return x > g.x0 && x < g.x1 && !g.covers.some((q) => Math.abs(q - x) < 0.5); }); });
  const gs = E.sweep(g, gt);
  assert.strictEqual(E.spotted(Lc, at(gs.x + gs.dir * 1.2, g.y), gt, none), 'guard'); assert.strictEqual(E.spotted(Lc, at(gs.x - gs.dir * 1.2, g.y), gt, none), null, 'not behind him');
  assert.strictEqual(E.spotted(Lc, at(z.x, z.y), 0, none), 'laser'); assert.strictEqual(E.spotted(Lc, at(z.x, z.y), 0, new Set([z.id])), null, 'the plate switches it off');
  // Carrying: you can't get further than REACH from your partner
  const flat = { solids: [{ x: -50, y: -1, w: 200, h: 1 }], slabs: [], gates: [], lifts: [], spikes: [] }; const p = T.newPlayer({ x: 0, y: 0 });
  for (let i = 0; i < 200; i++) E.step(flat, p, 0, { dir: 1, jump: false }, 1 / 60, { active: none, carrying: true, partner: { x: 0, y: 0 } });
  assert(p.x > 2 && p.x <= E.REACH + 0.01, 'the painting holds you back');
  assert(new Set([...Array(40).keys()].map((i) => E.art(i * 977).title)).size > 25, 'plenty of masterpieces');
  // Keys: one each, in reach, and the door is shut until both are in
  for (let i = 0; i < 30; i++) {
    const Lk = E.build(900 + i, 1, ['keys', 'camera']); assert.deepStrictEqual(Lk.keys.map((k) => k.who).sort(), [0, 1]);
    assert(Lk.keys.every((k) => k.x < Lk.doors[0].x - 1 && k.y - k.floor <= 2.6), 'both keys hang in reach, before the door');
    assert(!E.touchingKey({ x: Lk.keys[0].x - 0.4, y: Lk.keys[0].y - 0.4 }, 1 - Lk.keys[0].who, Lk.keys[0]), 'you can’t take your partner’s key');
  }
  // Server rules
  const s = Mh.create(0, 0);
  const go = (idx, a) => Mh.act(s, idx, { seed: s.seed, attempt: s.attempt, ...a }, 5000);
  s.map = E.build(s.seed, 1, ['keys', 'camera']); const door = s.map.doors[0].id;
  assert(go(0, { type: 'lock', id: door }).quiet && !s.keys[door][0], 'no key, no unlocking'); assert.strictEqual(typeof go(0, { type: 'key', id: 'nope' }), 'string');
  ok(go(0, { type: 'key', id: door })); assert(go(0, { type: 'key', id: door }).quiet); ok(go(0, { type: 'lock', id: door })); assert.deepStrictEqual([s.open, s.keys[door]], [[], [2, 0]], 'one key is not enough');
  ok(go(0, { type: 'caught', how: 'camera' })); assert.deepStrictEqual([s.open, s.keys], [[], {}], 'after an alarm the keys hang in their places again'); s.hearts = 5;
  for (const i of [1, 0]) { ok(go(i, { type: 'key', id: door })); ok(go(i, { type: 'lock', id: door })); }
  assert.deepStrictEqual(s.open, [door], 'both keys open the vault');
  ok(go(0, { type: 'at', on: true, carrying: false })); assert(!s.carrying, 'one of you can’t lift it'); ok(go(1, { type: 'at', on: true, carrying: false })); assert(s.carrying);
  assert(go(0, { type: 'at', on: true, carrying: false }).quiet, 'late message from the way in is ignored');
  const old = { seed: s.seed, attempt: s.attempt };
  ok(go(0, { type: 'caught', how: 'laser' })); assert.strictEqual(s.hearts, 4); assert(s.carrying, 'you keep the painting'); assert.deepStrictEqual(s.open, [door], 'the vault stays open for the way back'); assert(Mh.act(s, 1, { ...old, type: 'caught' }).quiet && s.hearts === 4, 'caught together costs one heart');
  ok(go(0, { type: 'at', on: true, carrying: true })); ok(go(1, { type: 'at', on: true, carrying: true }));
  assert.strictEqual(s.level, 2); assert.strictEqual(s.hearts, 5); assert.deepStrictEqual(s.loot, [E.art(old.seed).title]); assert(!s.carrying);
  for (let i = 0; i < 5; i++) ok(go(i % 2, { type: 'caught', how: 'guard' }));
  assert(s.over && s.winner === 'draw');
  console.log('✓ museum heist (random museums robbed end to end, security, carrying, hearts)');
}

// ---------- Difficulty: every platformer gets harder, little by little
{
  const E = Object.fromEntries(['tower', 'prison', 'lights', 'heist', 'chase'].map((n) => [n, require(`../public/${n}-engine`)]));
  const levels = [1, 4, 8, 12, 15]; const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
  const curve = (name, get) => levels.map((l) => mean([...Array(60).keys()].flatMap((i) => get(E[name].build(i * 97 + 5, l)))));
  const rises = (tag, list, flat = 0) => { for (let i = 1; i < list.length - flat; i++) assert(list[i] > list[i - 1], `${tag} gets harder every time: ${list.map((v) => v.toFixed(2))}`); };
  const h = E.tower.heat; assert(h(1) === 0 && h(15) === 1 && h(40) === 1); for (let l = 1; l < 15; l++) assert(h(l + 1) - h(l) < 0.08, 'no sudden jumps');
  rises('tower height', curve('tower', (L) => [L.H]), 1); rises('tower ledges', curve('tower', (L) => L.slabs.filter((s) => s.who !== null && !s.trust).map((s) => -s.w)));
  rises('guards', curve('prison', (L) => L.guards.map((g) => g.speed))); rises('searchlights', curve('prison', (L) => L.lights.map((g) => g.speed)));
  rises('lantern', curve('lights', (L) => [-L.light])); rises('cameras', curve('heist', (L) => L.cameras.map((c) => c.speed))); rises('laser rhythm', curve('heist', (L) => L.lasers.filter((z) => !z.wire).map((z) => -z.period)));
  rises('police', curve('chase', (L) => L.rooms.map((q) => -q.secs / q.par))); rises('police start', curve('chase', (L) => [-L.grace])); rises('chase length', curve('chase', (L) => [L.end]));
  console.log('✓ difficulty (every platformer gets harder step by step)');
}

// ---------- Detective Duo: every case has exactly one answer, needs both players, and never leaks it
{
  const C = require('../games/detective-cases'); const { check } = require('./detective-solver'); const g = G('detective'); const settings = new Set(); const kinds = {}; let n = 0; let shown = 0;
  for (let k = 0; k < 216; k++) { // checked by trying every possible story (more: node test/detective-solver.js 100)
    const level = 1 + (k % 24); const c = C.build(1 + Math.floor(Math.random() * 2 ** 31), level); const q = check(c); const tag = `case ${c.seed} level ${level}`; settings.add(c.id); n++;
    assert(q.one, `${tag} has exactly one answer`); assert(Math.min(...q.alone) >= (c.who.length < 5 ? 2 : 3), `${tag} can't be solved alone`);
    assert.strictEqual(c.who.length, level < 3 ? 3 : level < 8 ? 4 : level < 15 ? 5 : 6); assert.strictEqual(c.lies.length, level < 20 ? 1 : 2);
    if (level < 11) assert(c.puzzle.caught, `${tag}: the evidence catches the lie`); if (level < 3) assert(!c.puzzle.said.some((f) => f.neg) && c.puzzle.said.every((f, i) => f.a === i && f.k !== 'in'), `${tag}: everybody just says where they were or what they had`); if (c.giveaway.length) shown++; if (level < 11) assert(c.giveaway.length > 0 && c.giveaway.length <= (level < 6 ? 2 : level < 8 ? 3 : 4), `${tag}: the lie is easy enough to see`);
    assert(new Set(c.who.map((p) => p.name[0])).size === c.who.length && new Set([...c.places, ...c.items].map((p) => p.i)).size === 2 * c.who.length, `${tag}: names and pictures can be told apart`);
    assert(Math.max(...q.clues) <= 11, `${tag}: not too much to read`); assert(!/undefined|null|NaN/.test(JSON.stringify([c.hands, c.intro, c.lies])), tag); kinds[c.kind] = (kinds[c.kind] || 0) + 1;
    const all = JSON.stringify([c.hands, c.intro, c.confession, c.words]); assert(!/[{][a-zA-Z]+[}?]|undefined|null/.test(all + JSON.stringify(c.title) + JSON.stringify([c.ending, c.giveaway, c.items, c.places, c.who])), `${tag}: every name filled in`);
    if (c.victim) assert(!c.who.some((p) => p.name === c.victim.name) && !c.places.some((p) => p.n === c.victim.found.n)); if (C.KINDS[c.kind].motive) assert(c.hands.some((h) => h.notes.name.en === 'Motives' && new Set(h.notes.list.map((t) => t.en)).size === c.who.length), `${tag}: everybody has their own motive`); assert(c.kind === 'theft' || !/thief|\bchor\b/i.test(all), `${tag}: ${all}`);
  }
  assert(Object.keys(C.KINDS).every((k) => kinds[k] > 1) && kinds.murder > 20, `all kinds of crime: ${JSON.stringify(kinds)}`); assert(shown > n * 0.5, `the end shows how the lie falls apart (${shown}/${n})`);
  assert(settings.size > 8, 'many different settings'); assert.strictEqual(JSON.stringify(C.build(77, 9)), JSON.stringify(C.build(77, 9)));
  { // Every English text has its Hinglish twin
    const HI = require('../games/detective-hinglish'); const E = require('../games/detective-crimes'); const St = require('../games/detective-stories');
    const like = (a, b, at) => { if (Array.isArray(a)) { assert(Array.isArray(b) && a.length === b.length, at); a.forEach((x, i) => like(x, b[i], `${at}/${i}`)); } else if (a !== null) { assert(typeof b === 'string' && b.length > 1, at); const v = (t) => [...new Set([...t.matchAll(/[{]([ABpqtuv])[}]/g)].map((m) => m[1]))].sort().join(); if (/evidence|said/.test(at)) assert.strictEqual(v(b), v(a), `${at}: the same people, places and things`); } };
    for (const k of Object.keys(E.EVIDENCE)) { const only = E.EVIDENCE[k].map((l) => l && l.map((q) => q[1])); like(only, HI.EVIDENCE[k], `evidence ${k}`); for (const l of E.EVIDENCE[k]) for (const [src] of l || []) assert(HI.SRC[src], src); } for (const k of Object.keys(E.SAID)) like(E.SAID[k], HI.SAID[k], `said ${k}`);
    for (const q of St.SETTINGS) { const h = HI.SETTINGS[q.id]; like(q.victims, h.victims, q.id); like(q.loot, h.loot, q.id); assert(/[{]m[}]/.test(h.scene) && /[{]m[}]/.test(q.scene)); for (const p of q.places) assert(HI.at(p.at), p.at); }
    for (const t of [...St.TRAITS, St.MOTIVE]) like(t.v, HI.TRAITS[t.n][1], t.n);
    for (const [k, q] of Object.entries(E.KINDS)) { const h = HI.KINDS[k]; for (const f of ['c', 'helper', 'title', 'head', 'why', 'where', 'what', 'ask', 'intro', 'end']) assert(h[f], `${k} ${f}`); for (const f of ['confess', 'goods', 'lab']) if (q[f]) like(q[f], h[f], `${k} ${f}`); for (const it of q.things) assert(HI.ITEMS[it.n] && (!it.how || HI.HOW[it.how]), it.n); }
    assert.strictEqual(HI.RULES.length, g.rules.length + 1, 'all rules, and the one about keeping the level');
  }
  // Server rules
  const s = g.create(0, 0); const go = (i, a, now = 60000) => g.act(s, i, { seed: s.seed, ...a }, now); const ans = s.map.answer; const pick = (i, a) => { for (const slot of ['who', 'place', 'item']) ok(go(i, { type: 'pick', slot, v: a[slot] })); };
  const [v0, v1] = [g.view(s, 0), g.view(s, 1)]; for (const v of [v0, v1]) assert(!/answer|truth|lied|puzzle|hands|confession/.test(Object.keys(v).join()) && v.result === null, 'the answer stays on the server');
  assert(v0.clues.every((c) => !v1.clues.some((d) => d.text.en === c.text.en || d.text.hi === c.text.hi)), 'different clues'); assert.notStrictEqual(v0.about.name.en, v1.about.name.en);
  assert.strictEqual(typeof go(0, { type: 'sure', on: true }), 'string', 'pick first'); assert.strictEqual(typeof go(0, { type: 'pick', slot: 'toString', v: 0 }), 'string'); assert.strictEqual(typeof go(0, { type: 'pick', slot: 'who', v: 9 }), 'string'); assert.strictEqual(typeof go(0, { type: 'note', grid: 'p', row: 0, col: 9, v: 1 }), 'string');
  ok(go(0, { type: 'note', grid: 'p', row: 0, col: 1, v: 2 })); assert.strictEqual(g.view(s, 1).notes.p01, 2, 'one notebook'); ok(go(1, { type: 'note', grid: 'p', row: 0, col: 1, v: 0 })); assert.deepStrictEqual(s.notes, {});
  const wrong = { ...ans, item: (ans.item + 1) % 3 }; pick(0, ans); pick(1, wrong); ok(go(0, { type: 'sure', on: true })); ok(go(1, { type: 'sure', on: true })); assert(s.hearts === 5 && s.event.type === 'differ', 'you have to agree');
  pick(0, wrong); ok(go(0, { type: 'sure', on: true })); assert.strictEqual(s.hearts, 5); ok(go(1, { type: 'sure', on: true })); assert(s.hearts === 4 && s.level === 1, 'wrong: a heart'); assert.deepStrictEqual(s.sure, [false, false]);
  ok(go(0, { type: 'hint' })); assert(s.hearts === 3 && !s.map.truth[s.hints[0]].lied, 'a hint clears somebody innocent'); ok(go(0, { type: 'hint' })); assert.strictEqual(typeof go(1, { type: 'hint' }), 'string', 'nobody left to clear'); s.hearts = 1; assert.strictEqual(typeof go(1, { type: 'hint' }), 'string'); assert.strictEqual(s.hearts, 1, 'the last heart is for the accusation'); assert.strictEqual(new Set(s.hints).size, 2);
  const old = s.seed; pick(0, ans); pick(1, ans); ok(go(0, { type: 'sure', on: true })); ok(go(1, { type: 'sure', on: true }, 200000)); assert(s.level === 2 && s.seed !== old, 'solved: the next case is ready');
  assert.strictEqual(g.view(s, 0).result.answer.who, ans.who); ok(g.act(s, 0, { type: 'read' })); assert(g.view(s, 0).result === null && g.view(s, 1).result && g.view(s, 0).waiting, 'each reads at their own pace'); assert(g.act(s, 0, { type: 'pick', slot: 'who', v: 0, seed: old }).quiet);
  s.hearts = 1; const a2 = s.map.answer; const w2 = { ...a2, place: (a2.place + 1) % 3 }; pick(0, w2); pick(1, w2); ok(go(0, { type: 'sure', on: true })); ok(go(1, { type: 'sure', on: true })); assert(s.over && s.winner === 'draw');
  console.log(`✓ detective duo (${n} random cases with one answer each, never solvable alone, notebook, hints, accusing, hearts)`);
}

// ---------- The same level until it's beaten: a saved level builds exactly the same one again, and then goes on as usual
{
  const { save, clean } = require('../games/fresh'); const now = 1e6; const list = ['tower', 'prison', 'chase', 'lights', 'heist', 'detective'];
  const look = (s) => JSON.stringify(s.map || s.level);
  for (const game of list) {
    const g = G(game); assert(g.levels, `${game} keeps its level`);
    for (let k = 0; k < 8; k++) {
      const at = game === 'tower' ? 'stage' : game === 'lights' ? 'cave' : 'level'; const a = g.create(k, now, undefined, { ...save(g.create(k, now)), level: 1 + k * 2 }); assert.strictEqual(a[at], 1 + k * 2);
      const q = clean(JSON.parse(JSON.stringify({ ...save(a), at: now })), now); assert(q, `${game}: ${JSON.stringify(save(a))}`);
      const b = g.create(k + 1, now + 5e6, undefined, q); assert.strictEqual(b[at], a[at]); assert.strictEqual(b.seed, a.seed); assert.strictEqual(look(b), look(a), `${game}: exactly the same level`); assert.deepStrictEqual(save(b), save(a), 'and it can be saved again');
      assert(!b.over && (b.hearts || b.chances) === 5, `${game}: with all hearts back`);
      { for (const i of [0, 1]) ok(g.act(b, i, { type: 'skip', seed: b.seed, attempt: b.attempt }, now)); assert.notStrictEqual(b.seed, a.seed, `${game}: 🔀 still gives a new one`); }
    }
  }
  for (const bad of [null, 5, {}, { level: 0, seed: 1, at: 1 }, { level: 2, seed: 'x', at: 1 }, { level: 9999, seed: 1, at: 1 }, { level: 2, seed: 1, at: 2e6 }]) assert.strictEqual(clean(bad, now), null);
  console.log(`✓ kept levels (same level until it is beaten, in all ${list.length} games)`);
}

// ---------- Fresh levels: the next one is never much like the last few
{
  const share = (a, b) => a.filter((p) => b.includes(p)).length / a.length; const { parts } = require('../games/fresh');
  for (const [game, at, map, sky] of [['tower', 'stage', 'level'], ['chase', 'level', 'map'], ['prison', 'level', 'map'], ['lights', 'cave', 'map'], ['heist', 'level', 'map']]) {
    const g = G(game); let same = 0; let hue = 0; const n = 40;
    for (let k = 0; k < n; k++) {
      const s = g.create(0, 0); s[at] = 4; const skip = () => { for (const i of [0, 1]) g.act(s, i, { type: 'skip', seed: s.seed, attempt: s.attempt }, 0); };
      skip(); const a = s[map]; skip(); const b = s[map]; same += share(parts(b), parts(a)); hue += a.hue === b.hue ? 1 : 0;
    }
    assert(same / n < 0.62, `${game}: ${Math.round((same / n) * 100)}% the same as the level before`); assert(hue / n < 0.2, `${game}: a new colour nearly every time`);
  }
  console.log('✓ fresh levels (each one differs from the last)');
}

// ---------- Lobby: every game is listed once, on the right side
{
  const fs = require('fs'); const path = require('path');
  const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
  const ids = [...read('server.js').matchAll(/^  (\w+): require\('\.\/games\/(\w+)'\)/gm)].map((m) => m[1]);
  const groups = new Function(`return ${read('public/app.js').match(/const GROUPS = (\{[\s\S]*?\n  \});/)[1]}`)();
  const listed = (m) => groups[m].flatMap(([, list]) => list);
  assert.strictEqual(listed('coop').length + listed('versus').length, ids.length, 'every game is listed');
  for (const id of ids) {
    assert(listed(G(id).coop ? 'coop' : 'versus').includes(id), `${id} is under the right tab`);
    assert.strictEqual(!!G(id).coop, !!G(id).noResign, `${id}: nobody can give up in a co-op game`);
  }
  console.log(`✓ lobby (${listed('coop').length} co-op and ${listed('versus').length} versus games)`);
}

{ // Standing on each other over a slow connection (see two-phones.js)
  const { play } = require('./two-phones'); const T = require('../public/tower-engine');
  const starts = [{ x: 10, y: 1 }, { x: 10.1, y: 1.8 }]; const TOP = 1 + 14 * 14 / 80; // as high as one jump goes
  for (const delay of [20, 60, 120, 250]) for (let seed = 1; seed <= 15; seed++) {
    const g = play({ starts, delay, seed, ticks: 400, input: (i, n) => ({ jump: i === 0 && n % 45 === 30 && n < 300 }) });
    const end = g.track.at(-1);
    assert(g.track.every((t) => t[0].y <= TOP && t[1].y <= TOP + 0.8 + 0.01), 'a stacked jump is never higher than one jump');
    assert(g.track.every((t) => !(t[0].on === 'partner' && t[1].on === 'partner')), 'you never both stand on each other');
    assert.strictEqual(g.phones[1].jumps, 0, 'the one on top does not jump by themselves');
    assert(g.phones.every((p) => p.step < 0.6 && p.mateStep < 0.6), 'nobody teleports');
    assert.strictEqual(end[1].on, 'partner', 'still on their head afterwards');
    assert(Math.hypot(end[0].x - end[1].seenX, end[0].y - end[1].seenY) < 0.1 && Math.hypot(end[1].x - end[0].seenX, end[1].y - end[0].seenY) < 0.1, 'both screens agree');
    const up = play({ starts, delay, seed, ticks: 120, input: (i, n) => ({ jump: i === 1 && n === 60 }) });
    assert(up.phones[1].jumps === 1 && Math.max(...up.track.map((t) => t[1].y)) > 1 + 3, 'jumping off a partner still clears 3 tiles');
  }
  for (let seed = 1; seed <= 25; seed++) { // mashing buttons in real stages
    const L = T.build(seed, 1 + (seed % 5)); L.spikes = []; const r = T.rng(seed * 7); const dir = [0, 0]; const at = L.starts[0];
    const g = play({ L, starts: [at, { x: at.x, y: 1.8 }], delay: 30 + (seed % 4) * 60, seed, ticks: 1200, input: (i, n) => { if (n % 20 === 0) dir[i] = [-1, 0, 0, 1][Math.floor(r() * 4)]; return { dir: dir[i], jump: r() < 0.04 }; } });
    assert(g.phones.every((p) => p.step < 0.6), 'nobody teleports');
    for (const t of g.track) for (const p of t) assert(!L.solids.some((w) => p.x + 0.75 > w.x && p.x + 0.05 < w.x + w.w && p.y + 0.75 > w.y && p.y + 0.05 < w.y + w.h), 'nobody is pushed into a wall');
  }
  // Your partner's box moves as smoothly on your screen as on theirs: no running ahead, sliding back or stuttering.
  const walk = (i, n) => (i ? {} : { dir: n < 30 ? 0 : n < 90 ? 1 : n < 130 ? 0 : n < 170 ? -1 : 0, jump: n === 60 });
  for (const delay of [40, 100, 150, 220]) for (let seed = 1; seed <= 15; seed++) {
    const g = play({ starts: [{ x: 10, y: 1 }, { x: 30, y: 1 }], input: walk, ticks: 300, delay, jitter: 40, loss: 0, seed });
    const real = g.track.map((t) => t[0].x); const seen = g.track.map((t) => t[1].seenX);
    assert(Math.max(...seen) <= Math.max(...real) + 0.001, 'never shown further than they went');
    for (let n = 2; n < 300; n++) {
      assert(n >= 130 || seen[n] >= seen[n - 1] - 0.001, 'never slides back');
      assert(Math.abs(seen[n] - 2 * seen[n - 1] + seen[n - 2]) < 0.07, 'no sudden change of speed');
    }
    assert(Math.abs(seen[299] - real[299]) < 0.01, 'ends up in the right place');
  }
  console.log('✓ standing on each other over a slow connection');
}

{ // The phone-to-phone shortcut: whatever happens to it, every move still goes through the server
  const D = require('../public/direct'); const { play } = require('./two-phones');
  const world = (opts = {}) => {
    const w = { now: 0, timers: [], sides: [], made: 0, cut: false, refuse: false, ...opts };
    const realSet = global.setInterval; const realClear = global.clearInterval;
    global.setInterval = (f) => { w.timers.push(f); return f; }; global.clearInterval = (f) => { w.timers = w.timers.filter((q) => q !== f); };
    w.end = () => { global.setInterval = realSet; global.clearInterval = realClear; };
    class RTC { // a stand-in for the browser's RTCPeerConnection
      constructor() { w.made++; if (w.throws) throw new Error('not allowed'); }
      createDataChannel() { this.ch = { readyState: 'connecting', bufferedAmount: 0 }; return this.ch; }
      async createOffer() { return { type: 'offer', pc: this }; }
      async createAnswer() { return { type: 'answer', pc: this }; }
      async setLocalDescription(d) { this.localDescription = d; }
      async addIceCandidate() {}
      async setRemoteDescription(d) {
        if (d.type === 'offer') { this.other = d.pc; return; }
        if (w.refuse) return; // a network that blocks direct connections: it simply never opens
        const [a, b] = [this.ch, { readyState: 'connecting', bufferedAmount: 0 }];
        a.send = (x) => { if (!w.cut) b.onmessage && b.onmessage({ data: x }); }; b.send = (x) => { if (!w.cut) a.onmessage && a.onmessage({ data: x }); };
        a.readyState = 'open'; b.readyState = 'open'; d.pc.ondatachannel({ channel: b }); a.onopen();
      }
      close() {}
    }
    w.add = (i) => {
      const s = { server: 0, got: 0 };
      s.link = D.create({ RTC: 'RTC' in opts ? opts.RTC : RTC, clock: () => w.now, signal: (m) => Promise.resolve().then(() => w.sides[1 - i] && w.sides[1 - i].link.onSignal(m)), viaServer: () => { s.server++; }, deliver: () => { s.got++; } });
      s.link.setRoom('ABCD', i === 0); w.sides[i] = s; return s;
    };
    w.run = async (ms) => { for (let t = 0; t < ms; t += 100) { w.now += 100; for (const s of w.sides) s.link.send({ p: [1, 2, 1, 0, 0, 0, 0], n: [w.now], seed: 1 }); [...w.timers].forEach((f) => f()); for (let k = 0; k < 12; k++) await Promise.resolve(); } };
    w.add(0); w.add(1); return w;
  };
  pending.push((async () => {
    let w = world(); await w.run(2000);
    assert(w.sides.every((s) => s.link.info().direct && s.got > 10 && s.server === 20), 'connects, and the server still gets every move');
    w.cut = true; await w.run(1000); // the shortcut dies without a word
    assert(w.sides.every((s) => !s.link.info().direct && s.server === 30), 'noticed, and no move is missing from the server path');
    w.cut = false; await w.run(20000);
    assert(w.sides.every((s) => s.link.info().direct), 'comes back by itself');
    const made = w.made; w.sides[1].link.stop(); w.add(1); await w.run(4000); // one phone reloads the page
    assert(w.sides.every((s) => s.link.info().direct) && w.made - made <= 6, 'reconnects after a reload');
    w.sides[0].link.onSignal('junk'); w.sides[0].link.onSignal({ sid: 'old', sdp: {} }); w.sides[1].link.onSignal({ sid: 'x', sdp: null }); w.sides[0].link.stop(); w.sides[1].link.stop();
    assert.strictEqual(w.timers.length, 0, 'leaving the game switches it off'); w.end();
    for (const opts of [{ refuse: true }, { throws: true }, { RTC: undefined }]) {
      w = world(opts); await w.run(120000);
      assert(w.sides.every((s) => s.server === 1200 && s.got === 0 && !s.link.info().direct), 'blocked or unsupported: everything goes through the server');
      assert(w.made < 30, 'and it does not keep hammering'); w.end();
    }
    console.log('✓ phone-to-phone shortcut (connects, dies, comes back, blocked networks)');
  })());

  // What you see when the shortcut comes and goes: always smooth enough, never wrong, and quicker while it works.
  const input = (i, n) => (i ? {} : { dir: n % 80 < 30 ? 1 : n % 80 >= 40 && n % 80 < 70 ? -1 : 0, jump: n % 100 === 50 });
  const lateness = (g, from, to) => { let best = [Infinity, 0]; for (let k = 0; k < 40; k++) { let e = 0; for (let n = from; n < to; n++) e += Math.abs(g.track[n][1].seenX - g.track[n - k][0].x); if (e < best[0]) best = [e, k]; } return (best[1] * 1000) / 60; };
  for (let seed = 1; seed <= 15; seed++) {
    const base = { starts: [{ x: 10, y: 1 }, { x: 30, y: 1 }], input, ticks: 1500, delay: 110, jitter: 40, loss: 0, seed };
    const up = play({ ...base, direct: () => 20 }); const off = play(base); const flaky = play({ ...base, direct: (ms) => (ms > 8000 && ms < 14000 ? null : 20) });
    assert(lateness(up, 1000, 1480) < lateness(off, 1000, 1480) - 50, 'quicker with the shortcut');
    assert(Math.abs(lateness(flaky, 700, 830) - lateness(off, 700, 830)) < 60, 'while it is down it is as good as the server');
    const x = flaky.track.map((t) => t[1].seenX); const real = flaky.track.map((t) => t[0].x);
    assert(Math.max(...x) <= Math.max(...real) + 0.01 && Math.min(...x) >= Math.min(...real) - 0.01, 'never shown where they never were');
    for (let n = 1; n < 1500; n++) assert(Math.abs(x[n] - x[n - 1]) < 0.16, 'no teleport while switching');
  }
}

Promise.all(pending).then(() => console.log('\nAll unit tests passed.'), (e) => { console.error(e); process.exit(1); });
