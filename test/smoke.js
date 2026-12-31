// Plays through a bit of every game with two socket clients against a running server.
// Usage: start the server (npm start), then: npm test
const { io } = require('socket.io-client');
const assert = require('assert');

const URL = process.env.URL || 'http://localhost:3000';
const auth = (id) => ({ auth: { clientId: id, code: process.env.ACCESS_CODE || '' }, forceNew: true });

function client(id) {
  const s = io(URL, auth(id));
  s.latest = null;
  s.on('room:state', (st) => { s.latest = st; });
  return s;
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const emit = (s, ev, data) => new Promise((r) => s.emit(ev, data, r));
async function act(s, action) {
  const res = await emit(s, 'game:action', action);
  await wait(80);
  return res;
}

(async () => {
  const a = client('test-a-' + Date.now());
  const b = client('test-b-' + Date.now());
  await wait(300);
  const byIdx = () => (a.latest.you === 0 ? [a, b] : [b, a]);

  // ---- Tic Tac Toe
  let { code } = await emit(a, 'room:create', { game: 'tictactoe', name: 'Asha' });
  assert(code, 'room created');
  assert((await emit(b, 'room:join', { code, name: 'Bunty' })).code === code);
  await wait(100);
  assert(a.latest.view && b.latest.view, 'game started for both');
  let [p0, p1] = byIdx();
  for (const [p, cell] of [[p0, 0], [p1, 3], [p0, 1], [p1, 4], [p0, 2]]) assert.deepStrictEqual(await act(p, { cell }), { ok: true });
  assert.strictEqual(a.latest.view.winner, 0);
  assert.deepStrictEqual(a.latest.scores, [1, 0]);
  assert((await act(p1, { cell: 8 })).error, 'no moves after game over');
  a.emit('game:rematch'); await wait(80);
  assert.strictEqual(a.latest.round, 1);
  assert.strictEqual(a.latest.view.turn, 1, 'other player starts round 2');
  console.log('✓ tic tac toe');

  // ---- Connect 4
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'connect4', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  [p0, p1] = byIdx();
  assert((await act(p1, { col: 0 })).error, 'not your turn');
  for (let i = 0; i < 3; i++) { await act(p0, { col: 3 }); await act(p1, { col: 4 }); }
  await act(p0, { col: 3 });
  assert.strictEqual(b.latest.view.winner, 0);
  assert.strictEqual(b.latest.view.line.length, 4);
  console.log('✓ connect 4');

  // ---- Color Clash
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'colorclash', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  assert.strictEqual(a.latest.view.hand.length, 7);
  assert.strictEqual(a.latest.view.oppCount, 7);
  assert(!('hands' in a.latest.view), 'opponent hand is hidden');
  // Play 40 sensible moves to exercise the rules engine.
  for (let i = 0; i < 200 && !a.latest.view.over; i++) {
    const me = a.latest.view.turn === a.latest.you ? a : b;
    const v = me.latest.view;
    if (v.canCatch) { await act(me, { type: 'catch' }); continue; }
    if (v.hand.length <= 2 && !v.called[me.latest.you]) { await act(me, { type: 'call' }); continue; }
    const ok = v.hand.find((c) => (v.drawn === null || c.id === v.drawn)
      && (c.color === 'wild' || c.color === v.color || c.value === v.top.value));
    if (ok) {
      const res = await act(me, { type: 'play', cardId: ok.id, color: 'red' });
      assert(res.ok, `play failed: ${res.error}`);
    } else if (v.drawn !== null) {
      assert((await act(me, { type: 'pass' })).ok);
    } else {
      assert((await act(me, { type: 'draw' })).ok);
    }
  }
  console.log(`✓ color clash (${a.latest.view.over ? 'finished a full game' : 'played 200 moves'})`);

  // ---- Bollywood
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'bollywood', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  [p0, p1] = byIdx();
  assert((await act(p1, { type: 'set', title: 'Sholay' })).error, 'guesser cannot set');
  assert((await act(p0, { type: 'set', title: 'Jab We Met', hint: '2007' })).ok);
  assert.strictEqual(p1.latest.view.board, '_A_ _E _E_');
  assert.strictEqual(p1.latest.view.movie, null, 'guesser cannot see answer');
  assert.strictEqual(p0.latest.view.movie, 'JAB WE MET');
  await act(p1, { type: 'guess', letter: 'J' });
  await act(p1, { type: 'guess', letter: 'Z' });
  assert.strictEqual(p1.latest.view.board, 'JA_ _E _E_');
  assert.strictEqual(p1.latest.view.strikes, 1);
  await act(p1, { type: 'solve', text: 'jab we met!' });
  assert.strictEqual(p1.latest.view.winner, 1);
  console.log('✓ bollywood');

  // ---- Battleship
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'battleship', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  [p0, p1] = byIdx();
  const fleet = [
    { name: 'Carrier', r: 0, c: 0, dir: 'h' }, { name: 'Battleship', r: 1, c: 0, dir: 'h' },
    { name: 'Cruiser', r: 2, c: 0, dir: 'h' }, { name: 'Submarine', r: 3, c: 0, dir: 'h' },
    { name: 'Destroyer', r: 4, c: 0, dir: 'h' },
  ];
  assert((await act(p0, { type: 'place', ships: [...fleet.slice(0, 4), { name: 'Destroyer', r: 0, c: 0, dir: 'v' }] })).error, 'overlap rejected');
  assert((await act(p0, { type: 'place', ships: fleet })).ok);
  assert((await act(p1, { type: 'place', ships: fleet })).ok);
  assert.strictEqual(p0.latest.view.phase, 'battle');
  assert.strictEqual(p1.latest.view.oppFleet, null, 'enemy fleet hidden');
  const targets = fleet.flatMap((s) => Array.from({ length: { Carrier: 5, Battleship: 4, Cruiser: 3, Submarine: 3, Destroyer: 2 }[s.name] }, (_, i) => [s.r, s.c + i]));
  let miss = 0;
  for (const [r, c] of targets) {
    await act(p0, { type: 'fire', r, c });
    if (p0.latest.view.over) break;
    await act(p1, { type: 'fire', r: 9 - Math.floor(miss / 10), c: miss % 10 });
    miss += 1;
  }
  assert.strictEqual(p0.latest.view.winner, 0);
  console.log('✓ battleship');

  // ---- New games start and accept a move over the wire; Give up works everywhere
  const firstMove = {
    checkers: (v) => ({ from: v.moves[0].from, to: v.moves[0].to }),
    reversi: (v) => ({ r: v.moves[0][0], c: v.moves[0][1] }),
    dots: () => ({ kind: 'h', r: 0, c: 0 }),
    memory: () => ({ i: 0 }),
    gomoku: () => ({ r: 7, c: 7 }),
    wordduel: () => ({ word: 'HELLO' }),
    doodle: (v) => ({ type: 'choose', word: v.options[0] }),
    rps: () => ({ pick: 'rock' }),
    snakes: () => ({ type: 'roll' }),
    ludo: () => ({ type: 'roll' }),
    emoji: () => ({ type: 'set', answer: 'Sholay', clue: '🔥🐎', cat: 'Bollywood movie' }),
    pig: () => ({ type: 'roll' }),
    quickdraw: () => ({ early: true }),
    npat: () => ({ type: 'done', answers: ['Asha', 'Agra', 'Ant', 'Apple'] }),
    drawtogether: () => ({ type: 'stroke', pts: [[0.1, 0.1], [0.3, 0.4]], color: '#e5484d', size: 0.014 }),
    wordladder: (v) => {
      const dict = require('../games/dictionary');
      return { type: 'move', word: dict.friendlyRoute(v.current, v.to, v.current.length, new Set())[1] };
    },
    scramble: null, // answer is secret; covered by unit tests, just check it starts
  };
  for (const [game, mv] of Object.entries(firstMove)) {
    a.emit('room:leave'); b.emit('room:leave'); await wait(80);
    ({ code } = await emit(a, 'room:create', { game, name: 'Asha' }));
    await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
    const mover = a.latest.view.turn === a.latest.you ? a : b;
    if (mv) {
      const res = await act(mover, mv(mover.latest.view, mover.latest.you));
      assert(res.ok, `${game} first move: ${res.error}`);
    }
    if (game === 'drawtogether') {
      assert.strictEqual(a.latest.view.strokes.length, 1, 'stroke shared');
      assert((await act(a, { type: 'resign' })).error, 'no giving up in draw together');
      console.log('✓ drawtogether (live stroke, no give up)');
      continue;
    }
    assert((await act(a, { type: 'resign' })).ok, `${game} resign`);
    assert.strictEqual(b.latest.resigned, a.latest.you);
    assert.strictEqual(b.latest.view.winner, b.latest.you);
    assert.strictEqual(b.latest.scores[b.latest.you], 1);
    console.log(`✓ ${game} (live move + give up)`);
  }

  // ---- Custom words: saved, only the count is shared, restart applies them
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'wordduel', name: 'Asha', custom: { words: 'jaan, x', mode: 'only' } }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  assert.strictEqual(b.latest.custom.count, 1, 'remembered words applied on create');
  assert.strictEqual(b.latest.view.len, 4);
  assert(!JSON.stringify(b.latest).includes('JAAN'), 'partner never receives the custom words');
  const cres = await emit(b, 'room:custom', { words: 'sunset, mango, ab', mode: 'only', restart: true });
  assert.strictEqual(cres.ok, 2); assert.deepStrictEqual(cres.bad, ['ab']);
  await wait(80);
  assert.strictEqual(a.latest.custom.count, 2);
  assert([5, 6].includes(a.latest.view.len), 'new round uses new words');
  assert((await emit(a, 'room:custom', { words: '', mode: 'only' })).ok === 0);
  await wait(50);
  assert.strictEqual(a.latest.custom, null, 'empty list = built-in words');
  console.log('✓ custom words over the wire');

  // ---- Live strokes reach the partner in Draw Together
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'drawtogether', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  let liveGot = null;
  b.on('game:live', (d) => { liveGot = d; });
  a.emit('game:live', { id: 'x1', color: '#222222', size: 0.01, pts: [[0.5, 0.5]] }); await wait(80);
  assert.strictEqual(liveGot && liveGot.id, 'x1', 'live stroke relayed');
  console.log('✓ live drawing relay');

  // ---- Starlight Climb: positions reach the partner, both in the door = next stage
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'tower', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const { seed } = a.latest.view;
  assert.strictEqual(seed, b.latest.view.seed, 'same stage for both');
  liveGot = null;
  a.emit('game:live', { p: [3, 1, 1], seed }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [3, 1, 1], 'position relayed');
  await act(a, { type: 'door', on: true, seed }); await act(b, { type: 'door', on: true, seed });
  assert.strictEqual(b.latest.view.stage, 2); assert.notStrictEqual(b.latest.view.seed, seed);
  assert.deepStrictEqual(b.latest.scores, [0, 0], 'co-op: no points against each other');
  let hand = null; b.once('direct', (m) => { hand = m; });
  a.emit('direct', { sid: 'big', junk: 'x'.repeat(30000) }); a.emit('direct', 'junk'); a.emit('direct', { sid: 's1', hello: true }); await wait(80);
  assert.deepStrictEqual(hand, { sid: 's1', hello: true }, 'phones can find each other through the server; junk is dropped');
  console.log('✓ starlight climb (live positions, next stage)');

  // ---- Prison Break: positions reach the partner, being caught locks both down
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'prison', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const run = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [2, 1, 1], ...run }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [2, 1, 1], 'position relayed');
  await act(b, { type: 'caught', how: 'guard', ...run });
  assert.strictEqual(a.latest.view.chances, 4); assert.strictEqual(a.latest.view.attempt, run.attempt + 1);
  console.log('✓ prison break (live positions, lockdown)');

  // ---- Tied Together: positions reach the partner, both at a flag = saved
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'tied', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const rope = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [5, 1, 1], ...rope }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [5, 1, 1], 'position relayed');
  await act(a, { type: 'key', ...rope }); assert.deepStrictEqual(b.latest.view.keys, [a.latest.you === 0, a.latest.you === 1]); await act(b, { type: 'key', ...rope });
  await act(a, { type: 'flag', i: 1, ...rope }); assert.strictEqual(b.latest.view.room, 0);
  await act(b, { type: 'flag', i: 1, ...rope }); assert.strictEqual(a.latest.view.room, 1);
  console.log('✓ tied together (live positions, keys, flag saved)');

  // ---- Rooftop Run: positions reach the partner, a flag needs both, being caught sends both back
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'chase', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const flee = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [5, 1, 1], ...flee }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [5, 1, 1], 'position relayed');
  await act(a, { type: 'flag', i: 1, ...flee }); await act(b, { type: 'flag', i: 1, ...flee }); assert.strictEqual(a.latest.view.room, 1);
  await act(b, { type: 'caught', how: 'police', ...flee }); assert.strictEqual(a.latest.view.hearts, 4); assert.strictEqual(a.latest.view.attempt, flee.attempt + 1);
  console.log('✓ rooftop run (live positions, flag, caught)');

  // ---- Monster Maze: positions reach the partner, and both hear the same steps of the monster
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'maze', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const mz = { seed: a.latest.view.seed }; const steps = [[], []]; liveGot = null; const hear = [a, b].map((c, i) => { const f = (d) => { if (d.m) steps[i].push(...d.m); }; c.on('game:live', f); return f; });
  a.emit('game:live', { p: [5, 1, 5], ...mz }); await wait(80); assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [5, 1, 5], 'position relayed');
  for (let k = 0; k < 70; k++) { for (const c of [a, b]) c.emit('game:live', { p: [5, 1, 1], ...mz }); await wait(100); }
  assert(steps[0].length > 1, 'the monster wakes up and walks'); assert.deepStrictEqual(steps[0], steps[1], 'the same for both'); [a, b].forEach((c, i) => c.off('game:live', hear[i]));
  await act(b, { type: 'caught', ...mz }); assert.strictEqual(a.latest.view.hearts, 4);
  console.log('✓ monster maze (live positions, the monster walks the same way for both)');

  // ---- Jungle Squad: positions, waves and hits reach both players
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'squad', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  { const v = a.latest.view; const tag = { seed: v.seed, attempt: v.attempt }; const r = require('../public/squad-engine').build(v.seed, v.level).rooms[0]; const heard = [[], []]; const on = [a, b].map((q, i) => (d) => heard[i].push(d)); a.on('game:live', on[0]); b.on('game:live', on[1]);
    for (let k = 0; k < 6; k++) { a.emit('game:live', { p: [r.ax + 1, r.ay, 5], n: [k * 60], ...tag }); b.emit('game:live', { p: [r.ax + 2, r.ay, 1], n: [k * 60], ...tag }); await wait(60); }
    assert(heard[1].some((d) => d.p && d.p[2] === 5), 'position and firing relayed'); assert.strictEqual(a.latest.view.wave, 0, 'the fight starts'); const f = heard.map((h) => h.filter((d) => d.f).flatMap((d) => d.f)); assert(f[0].length && JSON.stringify(f[0]) === JSON.stringify(f[1]), 'both hear the same about the robots');
    await act(a, { type: 'hurt', ...tag }); assert.deepStrictEqual(b.latest.view.health, [2, 3]); a.off('game:live', on[0]); b.off('game:live', on[1]); }
  console.log('✓ jungle squad (live positions, the same robots for both, health)');

  // ---- Lights Out: positions and the lantern reach the partner
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'lights', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const trip = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [2, 6, 1], ...trip }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [2, 6, 1], 'position relayed');
  await act(a.latest.you === 0 ? a : b, { type: 'pass', n: 0, ...trip });
  assert.strictEqual(a.latest.view.lamp, 1); assert.strictEqual(b.latest.view.lamp, 1);
  console.log('✓ lights out (live positions, lantern hand-over)');

  // ---- Flood Escape: positions reach the partner, drowning resets the water for both
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'flood', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const dive = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [2, 1, 1], ...dive }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [2, 1, 1], 'position relayed');
  await act(b, { type: 'drown', ...dive });
  assert.strictEqual(a.latest.view.hearts, 4); assert(a.latest.view.elapsed < 200, 'water starts over');
  console.log('✓ flood escape (live positions, water reset)');

  // ---- A level stays until it's beaten: out of hearts, leaving, and a server that has forgotten everything
  const same = (why, L) => assert.deepStrictEqual([a.latest.view.level, a.latest.view.seed, b.latest.view.seed, a.latest.view.hearts], [L.level, L.seed, L.seed, 5], why);
  const beat = async () => { for (const p of [a, b]) await act(p, { type: 'exit', on: true, seed: a.latest.view.seed, attempt: a.latest.view.attempt }); };
  const lose = async () => { for (let i = 0; i < 9 && !a.latest.view.over; i++) await act(b, { type: 'drown', seed: a.latest.view.seed, attempt: a.latest.view.attempt }); assert(a.latest.view.over); };
  await beat(); assert.strictEqual(a.latest.view.level, 2, 'beaten: on to the next one');
  const L2 = { level: 2, seed: a.latest.view.seed }; const memory = { flood: a.latest.saved }; assert.strictEqual(memory.flood.seed, L2.seed); assert.deepStrictEqual(a.latest.saved, b.latest.saved, 'both phones remember the same level');
  await lose(); a.emit('game:rematch'); await wait(80); same('out of hearts: the same level again', L2);
  b.emit('room:leave'); await wait(80); await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80); same('partner left and came back', L2);
  for (const [who, mine, theirs] of [['host', memory, undefined], ['guest', undefined, memory], ['the latest of two', { flood: { level: 9, seed: 9, at: 5 } }, memory]]) {
    a.emit('room:leave'); b.emit('room:leave'); await wait(80);
    ({ code } = await emit(a, 'room:create', { game: 'flood', name: 'Asha', saves: mine })); await emit(b, 'room:join', { code, name: 'Bunty', saves: theirs }); await wait(80); same(`new room, remembered by ${who}`, L2);
  }
  await lose(); a.emit('game:rematch', { first: true }); await wait(80); assert.strictEqual(a.latest.view.level, 1, 'or start over, if you ask for it'); assert.strictEqual(b.latest.saved.level, 1);
  console.log('✓ kept levels (out of hearts, leaving, new room, starting over)');

  // ---- Two Worlds: ghosts reach the partner, a code entered by one opens the other's door
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'worlds', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const we = require('../public/worlds-engine'); const place = a.latest.view; const map = we.build(place.seed, place.level);
  liveGot = null;
  a.emit('game:live', { p: [2, 1, 1], seed: place.seed }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [2, 1, 1], 'ghost relayed');
  const [w0, w1] = map.worlds; const press = w0.buttons[0] ? [0, w0.buttons[0].id] : w1.buttons[0] ? [1, w1.buttons[0].id] : null;
  if (press) { await act(a.latest.you === press[0] ? a : b, { type: 'button', id: press[1], seed: place.seed }); assert(a.latest.view.latched.includes(press[1]) && b.latest.view.latched.includes(press[1])); }
  console.log('✓ two worlds (ghosts, buttons reach the other world)');

  // ---- Museum Heist: positions reach the partner, lifting takes two
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'heist', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const job = { seed: a.latest.view.seed, attempt: a.latest.view.attempt };
  liveGot = null;
  a.emit('game:live', { p: [3, 6, 1], ...job }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [3, 6, 1], 'position relayed');
  await act(a, { type: 'at', on: true, carrying: false, ...job }); assert(!b.latest.view.carrying);
  await act(b, { type: 'at', on: true, carrying: false, ...job }); assert(a.latest.view.carrying && b.latest.view.carrying);
  console.log('✓ museum heist (live positions, lifting together)');

  // ---- Portal Pals: positions and portals reach the partner, both at the exit = next room
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'portal', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const pr = a.latest.view.seed; liveGot = null;
  a.emit('game:live', { p: [3, 1, 1], seed: pr }); await wait(80);
  assert.deepStrictEqual(liveGot && liveGot.p.slice(0, 3), [3, 1, 1], 'position relayed');
  await act(a, { type: 'portal', k: 0, seed: pr }); await act(b, { type: 'portal', k: 1, seed: pr });
  assert(a.latest.view.portals.every((k) => k !== null)); assert.deepStrictEqual(a.latest.view.portals, b.latest.view.portals, 'both see both ends');
  await act(a, { type: 'door', on: true, seed: pr }); await act(b, { type: 'door', on: true, seed: pr });
  assert.strictEqual(b.latest.view.level, 2); assert.deepStrictEqual(b.latest.view.portals, [null, null]);
  console.log('✓ portal pals (shared portals, next room)');

  // ---- Tiny Kitchen: food reaches the partner over the counter
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'kitchen', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  await act(a, { type: 'ready', level: 1 }); await act(b, { type: 'ready', level: 1 });
  assert(a.latest.view.phase === 'cook' && b.latest.view.orders.length === 1);
  const [mine] = a.latest.view.pantry[0];
  await act(a, { type: 'pantry', f: mine, level: 1 }); await act(a, { type: 'counter', i: 0, level: 1 }); await act(b, { type: 'counter', i: 0, level: 1 });
  assert(a.latest.view.hands[1].f === mine && a.latest.view.hands[0] === null && !a.latest.view.counter[0]);
  console.log('✓ tiny kitchen (both ready, passing over the counter)');

  // ---- Detective Duo: each phone only gets its own clues; the notebook is shared
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'detective', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const secret = JSON.stringify(a.latest); assert(a.latest.view.clues.length > 3 && b.latest.view.clues.every((c) => !secret.includes(JSON.stringify(c.text))), 'clues are secret'); assert(!/"answer"|"truth"|"lied"/.test(secret));
  await act(a, { type: 'note', grid: 'i', row: 1, col: 2, v: 1, seed: a.latest.view.seed }); assert.strictEqual(b.latest.view.notes.i12, 1);
  console.log('✓ detective duo (secret clues, shared notebook)');

  // ---- Reconnect keeps you in the room
  const id = 'test-r-' + Date.now();
  const r1 = client(id);
  await wait(200);
  const made = await emit(r1, 'room:create', { game: 'tictactoe', name: 'Re' });
  r1.disconnect();
  const r2 = client(id);
  await wait(300);
  assert.strictEqual(r2.latest?.code, made.code, 'rejoined same room after reconnect');
  r2.emit('room:leave');
  console.log('✓ reconnect');

  // ---- Chat
  let got = null;
  b.on('chat:msg', (m) => { got = m; });
  a.emit('chat:send', 'miss you <3'); await wait(80);
  assert.strictEqual(got.text, 'miss you <3');
  console.log('✓ chat');

  console.log('\nAll smoke tests passed.');
  a.close(); b.close(); r2.close();
  process.exit(0);
})().catch((e) => { console.error('✗', e); process.exit(1); });
