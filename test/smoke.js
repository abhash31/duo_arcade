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
    dots: () => ({ kind: 'h', r: 0, c: 0 }),
    memory: () => ({ i: 0 }),
    wordduel: () => ({ word: 'HELLO' }),
    doodle: (v) => ({ type: 'choose', word: v.options[0] }),
    rps: () => ({ pick: 'rock' }),
    snakes: () => ({ type: 'roll' }),
    ludo: () => ({ type: 'roll' }),
    emoji: () => ({ type: 'set', answer: 'Sholay', clue: '🔥🐎', cat: 'Bollywood movie' }),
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

  // ---- A level stays until it's beaten: out of hearts, leaving, and a server that has forgotten everything
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'chase', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const same = (why, L) => assert.deepStrictEqual([a.latest.view.level, a.latest.view.seed, b.latest.view.seed, a.latest.view.hearts], [L.level, L.seed, L.seed, 5], why);
  const beat = async () => { for (const p of [a, b]) await act(p, { type: 'van', on: true, seed: a.latest.view.seed, attempt: a.latest.view.attempt }); };
  const lose = async () => { for (let i = 0; i < 9 && !a.latest.view.over; i++) await act(b, { type: 'caught', how: 'police', seed: a.latest.view.seed, attempt: a.latest.view.attempt }); assert(a.latest.view.over); };
  await beat(); assert.strictEqual(a.latest.view.level, 2, 'beaten: on to the next one');
  const L2 = { level: 2, seed: a.latest.view.seed }; const memory = { chase: a.latest.saved }; assert.strictEqual(memory.chase.seed, L2.seed); assert.deepStrictEqual(a.latest.saved, b.latest.saved, 'both phones remember the same level');
  await lose(); a.emit('game:rematch'); await wait(80); same('out of hearts: the same level again', L2);
  b.emit('room:leave'); await wait(80); await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80); same('partner left and came back', L2);
  for (const [who, mine, theirs] of [['host', memory, undefined], ['guest', undefined, memory], ['the latest of two', { chase: { level: 9, seed: 9, at: 5 } }, memory]]) {
    a.emit('room:leave'); b.emit('room:leave'); await wait(80);
    ({ code } = await emit(a, 'room:create', { game: 'chase', name: 'Asha', saves: mine })); await emit(b, 'room:join', { code, name: 'Bunty', saves: theirs }); await wait(80); same(`new room, remembered by ${who}`, L2);
  }
  await lose(); a.emit('game:rematch', { first: true }); await wait(80); assert.strictEqual(a.latest.view.level, 1, 'or start over, if you ask for it'); assert.strictEqual(b.latest.saved.level, 1);
  console.log('✓ kept levels (out of hearts, leaving, new room, starting over)');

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

  // ---- Detective Duo: each phone only gets its own clues; the notebook is shared
  a.emit('room:leave'); b.emit('room:leave'); await wait(80);
  ({ code } = await emit(a, 'room:create', { game: 'detective', name: 'Asha' }));
  await emit(b, 'room:join', { code, name: 'Bunty' }); await wait(80);
  const secret = JSON.stringify(a.latest); assert(a.latest.view.clues.length > 2 && b.latest.view.clues.every((c) => !secret.includes(JSON.stringify(c.text))), 'clues are secret'); assert(!/"answer"|"truth"|"lied"/.test(secret));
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
