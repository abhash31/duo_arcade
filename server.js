// Duo Arcade — a tiny private 2-player game portal.
// One Node process, Socket.IO for live play, all game rules checked on the server.

const path = require('path');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');

const { save, clean } = require('./games/fresh');

const GAMES = {
  connect4: require('./games/connect4'),
  tictactoe: require('./games/tictactoe'),
  colorclash: require('./games/colorclash'),
  bollywood: require('./games/bollywood'),
  battleship: require('./games/battleship'),
  checkers: require('./games/checkers'),
  reversi: require('./games/reversi'),
  dots: require('./games/dots'),
  memory: require('./games/memory'),
  gomoku: require('./games/gomoku'),
  wordduel: require('./games/wordduel'),
  scramble: require('./games/scramble'),
  doodle: require('./games/doodle'),
  rps: require('./games/rps'),
  snakes: require('./games/snakes'),
  wordladder: require('./games/wordladder'),
  ludo: require('./games/ludo'),
  emoji: require('./games/emoji'),
  pig: require('./games/pig'),
  quickdraw: require('./games/quickdraw'),
  tower: require('./games/tower'),
  prison: require('./games/prison'),
  tied: require('./games/tied'),
  chase: require('./games/chase'),
  maze: require('./games/maze'),
  squad: require('./games/squad'),
  lights: require('./games/lights'),
  flood: require('./games/flood'),
  worlds: require('./games/worlds'),
  heist: require('./games/heist'),
  portal: require('./games/portal'),
  kitchen: require('./games/kitchen'),
  detective: require('./games/detective'),
  npat: require('./games/npat'),
  drawtogether: require('./games/drawtogether'),
};

const PORT = process.env.PORT || 3000;
// Optional shared secret. If set, both of you must type it once on the welcome screen.
const ACCESS_CODE = (process.env.ACCESS_CODE || '').trim();
const SAME = 'The level stays the same until you beat it. If you run out of hearts, leave, or come back another day, you carry on with that very level.';
const ROOM_TTL_MS = 60 * 60 * 1000; // drop a room after an hour with nobody connected

const app = express();
app.use(express.static(path.join(__dirname, 'public')));
app.get('/healthz', (_req, res) => res.send('ok'));
app.get('/config', (_req, res) => res.json({ needsCode: !!ACCESS_CODE, games: Object.fromEntries(
  Object.entries(GAMES).map(([id, g]) => [id, { title: g.title, blurb: g.blurb, rules: [...(g.rules || []), ...(g.levels ? [SAME] : [])], levels: !!g.levels, custom: g.custom ? g.custom.help : null, noResign: !!g.noResign, coop: !!g.coop }]),
) }));

const server = http.createServer(app);
const io = new Server(server, { pingInterval: 10000, pingTimeout: 20000 });

/** code -> room */
const rooms = new Map();

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function cleanName(name) {
  return String(name || '').replace(/[<>]/g, '').trim().slice(0, 20) || 'Player';
}

function roomOf(clientId) {
  for (const room of rooms.values()) {
    if (room.players.some((p) => p.clientId === clientId)) return room;
  }
  return null;
}

function scoreIfOver(room) {
  if (room.state && room.state.over && !room.scored) {
    room.scored = true;
    if (room.state.winner === 0 || room.state.winner === 1) room.scores[room.state.winner] += 1;
  }
}

// Which level this room is on. Both phones remember it too, because this server forgets everything when it goes to sleep.
function keepLevel(room) {
  if (!GAMES[room.game].levels || !room.state) return;
  const q = save(room.state);
  if (!room.saved || room.saved.seed !== q.seed || room.saved.level !== q.level) room.saved = { ...q, at: Date.now() };
}
function bringLevel(room, saves) { // a player walks in with the level their phone remembers: the latest one counts
  if (!GAMES[room.game].levels || room.state || !saves || typeof saves !== 'object') return;
  const q = clean(saves[room.game]);
  if (q && (!room.saved || q.at > room.saved.at)) room.saved = q;
}

function startGame(room) {
  const game = GAMES[room.game];
  room.state = game.create(room.round, Date.now(), room.custom || undefined, game.levels ? room.saved : undefined);
  room.scored = false;
}

function publicPlayers(room) {
  return room.players.map((p) => ({ name: p.name, connected: !!p.socketId }));
}

function sendState(room) {
  const game = GAMES[room.game];
  keepLevel(room);
  room.players.forEach((p, idx) => {
    if (!p.socketId) return;
    io.to(p.socketId).emit('room:state', {
      code: room.code,
      game: room.game,
      title: game.title,
      you: idx,
      players: publicPlayers(room),
      scores: room.scores,
      round: room.round,
      resigned: room.state?.resigned ?? null,
      // Only the count is shared, so one of you can secretly set words for the other.
      custom: room.custom ? { count: room.custom.words.length, mode: room.custom.mode, by: room.custom.by } : null,
      saved: room.state && room.saved ? room.saved : null,
      view: room.state ? game.view(room.state, idx) : null,
    });
  });
}

function openRooms() {
  return [...rooms.values()]
    .filter((r) => r.players.length < 2)
    .map((r) => ({ code: r.code, game: r.game, title: GAMES[r.game].title, host: r.players[0]?.name }));
}

function broadcastLobby() {
  io.to('lobby').emit('lobby:rooms', openRooms());
}

// Validate and store a custom word list for the room's game. Returns { ok, bad } or { error }.
function setCustom(room, idx, raw, mode) {
  const game = GAMES[room.game];
  if (!game.custom) return { error: 'This game doesn’t use custom words.' };
  const { ok, bad } = game.custom.clean(raw);
  if (!ok.length) {
    room.custom = null;
    return { ok: [], bad };
  }
  room.custom = { words: ok, mode: mode === 'only' ? 'only' : 'mix', by: idx };
  return { ok, bad };
}

function joinRoom(socket, room, name) {
  const clientId = socket.data.clientId;
  let player = room.players.find((p) => p.clientId === clientId);
  if (!player) {
    if (room.players.length >= 2) return 'That room is already full.';
    player = { clientId, name, socketId: null };
    room.players.push(player);
  }
  player.name = name || player.name;
  player.socketId = socket.id;
  socket.join(room.code); // stays in 'lobby' too, so it still hears about new invites
  room.emptySince = null;
  if (room.players.length === 2 && !room.state) startGame(room);
  sendState(room);
  socket.emit('chat:history', room.chat);
  broadcastLobby();
  return null;
}

function leaveRoom(socket) {
  const room = roomOf(socket.data.clientId);
  if (!room) return;
  const idx = room.players.findIndex((p) => p.clientId === socket.data.clientId);
  const [gone] = room.players.splice(idx, 1);
  socket.leave(room.code);
  if (room.players.length === 0) {
    rooms.delete(room.code);
  } else {
    // The game can't continue with one player: reset to waiting.
    room.state = null;
    room.scores = [0, 0];
    room.round = 0;
    pushChat(room, null, `${gone.name} left the room.`);
    sendState(room);
  }
  broadcastLobby();
}

function pushChat(room, from, text) {
  const msg = { from, text, at: Date.now() };
  room.chat.push(msg);
  if (room.chat.length > 100) room.chat.shift();
  io.to(room.code).emit('chat:msg', msg);
}

io.use((socket, next) => {
  const { clientId, code } = socket.handshake.auth || {};
  if (ACCESS_CODE && String(code || '').trim() !== ACCESS_CODE) return next(new Error('bad-code'));
  if (!clientId || typeof clientId !== 'string' || clientId.length > 64) return next(new Error('no-id'));
  socket.data.clientId = clientId;
  next();
});

io.on('connection', (socket) => {
  socket.join('lobby');

  // Seamless reconnect: if this browser was in a room, put it straight back.
  const existing = roomOf(socket.data.clientId);
  if (existing) {
    const me = existing.players.find((p) => p.clientId === socket.data.clientId);
    joinRoom(socket, existing, me.name);
  } else {
    socket.emit('room:none');
  }
  socket.emit('lobby:rooms', openRooms());

  socket.on('room:create', ({ game, name, custom, saves } = {}, ack = () => {}) => {
    if (!GAMES[game]) return ack({ error: 'Unknown game.' });
    if (roomOf(socket.data.clientId)) leaveRoom(socket);
    const room = {
      code: makeCode(), game, players: [], state: null, scores: [0, 0], round: 0, chat: [], emptySince: null, custom: null, saved: null,
    };
    bringLevel(room, saves);
    // Words remembered by this browser from last time are applied straight away.
    if (custom && custom.words) setCustom(room, 0, String(custom.words).slice(0, 5000), custom.mode);
    rooms.set(room.code, room);
    const error = joinRoom(socket, room, cleanName(name));
    ack(error ? { error } : { code: room.code });
  });

  socket.on('room:join', ({ code, name, saves } = {}, ack = () => {}) => {
    const room = rooms.get(String(code || '').toUpperCase().trim());
    if (!room) return ack({ error: 'No room with that code.' });
    const current = roomOf(socket.data.clientId);
    if (current && current !== room) leaveRoom(socket);
    if (room.players.length < 2) bringLevel(room, saves);
    const error = joinRoom(socket, room, cleanName(name));
    ack(error ? { error } : { code: room.code });
  });

  socket.on('room:leave', () => {
    leaveRoom(socket);
    socket.emit('room:none');
  });

  socket.on('game:action', (action = {}, ack = () => {}) => {
    const room = roomOf(socket.data.clientId);
    if (!room || !room.state) return ack({ error: 'Game has not started.' });
    const idx = room.players.findIndex((p) => p.clientId === socket.data.clientId);
    const game = GAMES[room.game];
    let error;
    try {
      if (action.type === 'resign') {
        // Works for every game: the other player wins this round.
        if (game.noResign) error = 'Nothing to give up here 🙂';
        else if (room.state.over) error = 'Game is already over.';
        else if (room.players.length < 2) error = 'Nobody to resign to.';
        else { room.state.over = true; room.state.winner = 1 - idx; room.state.resigned = idx; }
      } else {
        error = game.act(room.state, idx, action);
      }
      if (error && error.quiet) return ack({ ok: true });
    } catch (e) {
      console.error(e);
      error = 'Something went wrong with that move.';
    }
    if (error) return ack({ error });
    scoreIfOver(room);
    ack({ ok: true });
    sendState(room);
  });

  // Live drawing: pass the in-progress stroke straight to the partner (not stored).
  socket.on('game:live', (data) => {
    const room = roomOf(socket.data.clientId);
    if (!room || !room.state) return;
    const game = GAMES[room.game];
    const idx = room.players.findIndex((p) => p.clientId === socket.data.clientId);
    if (!game.liveOk || !game.liveOk(room.state, idx)) return;
    if (game.cleanLive) { // position updates (the co-op platformers)
      const clean = game.cleanLive(room.state, data, idx);
      if (clean) socket.to(room.code).volatile.emit('game:live', clean);
      return;
    }
    if (!data || typeof data.id !== 'string') return;
    if (!data.end && !data.reset && (!Array.isArray(data.pts) || data.pts.length > 400)) return;
    socket.to(room.code).emit('game:live', data);
  });

  // Helps the two phones find each other for a direct connection (see public/direct.js). Only passed on, never stored.
  socket.on('direct', (m) => {
    const room = roomOf(socket.data.clientId);
    if (!room || !room.state || !GAMES[room.game].cleanLive || !m || typeof m !== 'object') return;
    if (JSON.stringify(m).length > 20000) return;
    socket.to(room.code).emit('direct', m);
  });

  socket.on('room:custom', ({ words, mode, restart } = {}, ack = () => {}) => {
    const room = roomOf(socket.data.clientId);
    if (!room) return ack({ error: 'Not in a room.' });
    const idx = room.players.findIndex((p) => p.clientId === socket.data.clientId);
    const res = setCustom(room, idx, String(words || '').slice(0, 5000), mode);
    if (res.error) return ack(res);
    const who = room.players[idx].name;
    pushChat(room, null, res.ok.length
      ? `${who} set ${res.ok.length} custom word${res.ok.length === 1 ? '' : 's'} (${room.custom.mode === 'only' ? 'only these' : 'mixed with built-in'}).`
      : `${who} switched back to the built-in words.`);
    if (restart && room.players.length === 2) { room.round += 1; startGame(room); }
    sendState(room);
    ack({ ok: res.ok.length, bad: res.bad });
  });

  socket.on('game:rematch', ({ first } = {}) => { // first: back to level 1
    const room = roomOf(socket.data.clientId);
    if (!room || room.players.length < 2 || !room.state || !room.state.over) return;
    if (first === true) room.saved = null;
    room.round += 1;
    startGame(room);
    sendState(room);
  });

  socket.on('chat:send', (text) => {
    const room = roomOf(socket.data.clientId);
    if (!room) return;
    const clean = String(text || '').trim().slice(0, 300);
    if (!clean) return;
    const idx = room.players.findIndex((p) => p.clientId === socket.data.clientId);
    pushChat(room, idx, clean);
  });

  socket.on('react', (emoji) => {
    const room = roomOf(socket.data.clientId);
    if (!room) return;
    const allowed = ['❤️', '😘', '😂', '😮', '😤', '🔥', '👏', '🥺'];
    if (!allowed.includes(emoji)) return;
    io.to(room.code).emit('react', emoji);
  });

  socket.on('disconnect', () => {
    const room = roomOf(socket.data.clientId);
    if (!room) return;
    const me = room.players.find((p) => p.clientId === socket.data.clientId);
    if (me && me.socketId === socket.id) me.socketId = null;
    if (room.players.every((p) => !p.socketId)) room.emptySince = Date.now();
    sendState(room);
  });
});

// Timed games (Word Scramble, Doodle & Guess) move on by themselves.
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const game = GAMES[room.game];
    if (!game.tick || !room.state || room.state.over || room.players.length < 2) continue;
    try {
      if (game.tick(room.state, now)) { scoreIfOver(room); sendState(room); }
    } catch (e) { console.error(e); }
  }
}, 500).unref();

// Games with something that moves by itself (Monster Maze) tell both players about it as it happens.
setInterval(() => {
  const now = Date.now();
  for (const room of rooms.values()) {
    const game = GAMES[room.game];
    if (!game.beat || !room.state || room.players.length < 2) continue;
    try { const news = game.beat(room.state, now); if (news) io.to(room.code).emit('game:live', news); if (game.changed && game.changed(room.state, now)) sendState(room); } catch (e) { console.error(e); }
  }
}, 60).unref();

setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (room.emptySince && now - room.emptySince > ROOM_TTL_MS) rooms.delete(code);
  }
}, 5 * 60 * 1000).unref();

server.listen(PORT, () => {
  console.log(`Duo Arcade listening on http://localhost:${PORT}${ACCESS_CODE ? ' (access code on)' : ''}`);
});
