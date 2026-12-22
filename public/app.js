/* Duo Arcade — app shell: identity, lobby, room, chat, reactions. Game screens live in games.js. */
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  window.esc = esc;

  const store = {
    get id() {
      let id = localStorage.getItem('duo.id');
      if (!id) { id = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now(); localStorage.setItem('duo.id', id); }
      return id;
    },
    get name() { return localStorage.getItem('duo.name') || ''; },
    set name(v) { localStorage.setItem('duo.name', v); },
    get code() { return localStorage.getItem('duo.code') || ''; },
    set code(v) { localStorage.setItem('duo.code', v); },
  };

  let config = { needsCode: false, games: {} };
  let socket = null;
  let current = null; // latest room:state
  // On phones the chat starts closed and only opens when the Chat button is tapped.
  // (On wide screens the chat panel is always shown beside the game, whatever this says.)
  const wide = window.matchMedia('(min-width: 900px)');
  let chatOpen = false;
  let unread = 0;
  let lastTurnKey = '';

  function show(screen) {
    for (const s of ['welcome', 'lobby', 'room']) $(s).hidden = s !== screen;
    if (screen !== 'room') document.body.classList.remove('tw-mode');
    $('meLabel').textContent = screen === 'welcome' ? '' : `Playing as ${store.name}`;
  }

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  }
  window.toast = toast;

  // ---------- Welcome ----------
  async function boot() {
    try { config = await (await fetch('/config')).json(); } catch { /* offline: keep defaults */ }
    $('codeLabel').hidden = !config.needsCode;
    $('nameInput').value = store.name;
    $('codeInput').value = store.code;
    renderGameGrid();
    if (store.name && (!config.needsCode || store.code)) connect();
    else show('welcome');
  }

  $('welcomeForm').addEventListener('submit', (e) => {
    e.preventDefault();
    store.name = $('nameInput').value.trim().slice(0, 20);
    store.code = $('codeInput').value.trim();
    if (!store.name) return;
    $('welcomeError').textContent = '';
    connect();
  });

  $('brand').addEventListener('click', (e) => {
    e.preventDefault();
    if (current) return; // stay in the room; use Leave to go back
    show(socket ? 'lobby' : 'welcome');
  });

  $('meLabel').addEventListener('click', () => {
    if (current) return;
    if (socket) { socket.disconnect(); socket = null; }
    show('welcome');
  });

  // ---------- Socket ----------
  function connect() {
    if (socket) socket.disconnect();
    socket = io({ auth: { clientId: store.id, code: store.code } });

    socket.on('connect', () => { $('conn').hidden = true; });
    socket.on('disconnect', () => { $('conn').hidden = false; });
    socket.on('connect_error', (err) => {
      if (err.message === 'bad-code') {
        socket.disconnect(); socket = null;
        show('welcome');
        $('welcomeError').textContent = 'That access code is not right.';
      } else {
        $('conn').hidden = false;
      }
    });

    socket.on('room:none', () => { current = null; show('lobby'); renderOpenRooms(); });
    socket.on('lobby:rooms', renderOpenRooms);
    socket.on('room:state', onState);
    socket.on('chat:history', (list) => { $('messages').innerHTML = ''; list.forEach((m) => addMessage(m, true)); });
    socket.on('chat:msg', (m) => addMessage(m));
    socket.on('react', floatEmoji);
    socket.on('game:live', (data) => {
      const ui = current && window.GAME_UI[current.game];
      if (ui && ui.live) ui.live(data);
    });
  }

  // ---------- Lobby ----------
  const ICONS = {
    connect4: '🔴', tictactoe: '❌', colorclash: '🃏', bollywood: '🎬', battleship: '🚢',
    checkers: '⛀',
    wordladder: '🪜', ludo: '🎯', emoji: '😜', pig: '🎲', quickdraw: '⚡', npat: '📝', tower: '🌟', prison: '🚔', tied: '🪢', lights: '🏮', flood: '🌊', worlds: '🌗', heist: '🖼️', kitchen: '🍳', drawtogether: '🖌️', wordduel: '🔤', scramble: '🔀', doodle: '🎨', rps: '✊', snakes: '🐍', reversi: '⚫', dots: '🔲', memory: '🧠', gomoku: '⚪',
  };

  function showRules(gameId) {
    const g = config.games[gameId];
    if (!g) return;
    $('rulesTitle').textContent = `${ICONS[gameId] || ''} ${g.title} — how to play`;
    $('rulesList').innerHTML = (g.rules || []).map((r) => `<li>${esc(r)}</li>`).join('');
    $('rulesModal').hidden = false;
  }
  $('rulesClose').addEventListener('click', () => { $('rulesModal').hidden = true; });
  $('rulesModal').addEventListener('click', (e) => { if (e.target === $('rulesModal')) $('rulesModal').hidden = true; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('rulesModal').hidden = true; });
  $('rulesBtn').addEventListener('click', () => current && showRules(current.game));
  $('resignBtn').addEventListener('click', () => {
    if (confirm('Give up this round? Your partner gets the point.')) act({ type: 'resign' });
  });

  // ---------- Custom words ----------
  function savedWords(game) {
    try { return JSON.parse(localStorage.getItem(`duo.custom.${game}`)) || null; } catch { return null; }
  }
  function openWords() {
    if (!current) return;
    const g = config.games[current.game];
    const saved = savedWords(current.game) || { words: '', mode: 'only' };
    $('wordsTitle').textContent = `✏️ Our words — ${g.title}`;
    $('wordsHelp').textContent = g.custom || '';
    $('wordsInput').value = saved.words;
    document.querySelector(`input[name=wordsMode][value=${saved.mode === 'mix' ? 'mix' : 'only'}]`).checked = true;
    $('wordsError').textContent = '';
    $('wordsRestart').hidden = !current.view; // nothing to restart while waiting for your partner
    $('wordsModal').hidden = false;
    setTimeout(() => $('wordsInput').focus(), 30);
  }
  function saveWords(restart) {
    const words = $('wordsInput').value;
    const mode = document.querySelector('input[name=wordsMode]:checked').value;
    if (restart && current.view && !current.view.over && !confirm('Start a new round now? The current game will end without a winner.')) return;
    socket.emit('room:custom', { words, mode, restart }, (res) => {
      if (res.error) { $('wordsError').textContent = res.error; return; }
      localStorage.setItem(`duo.custom.${current.game}`, JSON.stringify({ words, mode }));
      if (res.bad && res.bad.length) {
        $('wordsError').textContent = `Saved ${res.ok} word${res.ok === 1 ? '' : 's'}. Skipped (wrong length or not letters): ${res.bad.join(', ')}`;
        return; // keep the panel open so they can see what was skipped
      }
      $('wordsModal').hidden = true;
      toast(res.ok ? `Saved ${res.ok} word${res.ok === 1 ? '' : 's'} ${restart ? '— new round!' : '— used from the next round'}` : 'Back to the built-in words');
    });
  }
  $('wordsBtn').addEventListener('click', openWords);
  $('wordsClose').addEventListener('click', () => { $('wordsModal').hidden = true; });
  $('wordsModal').addEventListener('click', (e) => { if (e.target === $('wordsModal')) $('wordsModal').hidden = true; });
  $('wordsSave').addEventListener('click', () => saveWords(false));
  $('wordsRestart').addEventListener('click', () => saveWords(true));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $('wordsModal').hidden = true; });

  function renderGameGrid() {
    const grid = $('gameGrid');
    grid.innerHTML = Object.entries(config.games).map(([id, g]) => `
      <button class="game-card" data-game="${id}">
        <span class="rules-link" role="button" tabindex="0" data-rules="${id}">📖 Rules</span>
        <span class="icon">${ICONS[id] || '🎮'}</span>
        <span class="g-title">${esc(g.title)}</span>
        <span class="g-blurb">${esc(g.blurb)}</span>
      </button>`).join('');
    grid.querySelectorAll('.rules-link').forEach((r) => r.addEventListener('click', (e) => {
      e.stopPropagation();
      showRules(r.dataset.rules);
    }));
    grid.querySelectorAll('.game-card').forEach((b) => b.addEventListener('click', () => {
      socket.emit('room:create', { game: b.dataset.game, name: store.name, custom: savedWords(b.dataset.game) }, (res) => {
        if (res.error) $('lobbyError').textContent = res.error;
      });
    }));
  }

  let openList = [];
  function renderOpenRooms(list) {
    if (list) openList = list;
    const mine = current?.code;
    const html = openList.filter((r) => r.code !== mine).map((r) => `
      <div class="invite">
        <span>${ICONS[r.game] || '🎮'} <b>${esc(r.host)}</b> is waiting in <b>${esc(r.title)}</b></span>
        <button class="btn primary small" data-code="${r.code}">Join</button>
      </div>`).join('');
    for (const box of [$('openRooms'), $('roomInvites')]) {
      if (!box) continue;
      box.innerHTML = html;
      box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => join(b.dataset.code)));
    }
  }

  function join(code) {
    socket.emit('room:join', { code, name: store.name }, (res) => {
      if (res.error) { $('lobbyError').textContent = res.error; toast(res.error); }
    });
  }

  $('joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('joinCode').value.trim().toUpperCase();
    if (code.length === 4) join(code);
  });

  // ---------- Room ----------
  $('leaveBtn').addEventListener('click', () => {
    if (current?.view && !current.view.over && !confirm('Leave this game?')) return;
    socket.emit('room:leave');
    current = null;
  });

  $('roomCode').addEventListener('click', async () => {
    const url = `${location.origin}/?join=${current.code}`;
    try { await navigator.clipboard.writeText(url); toast('Invite link copied!'); } catch { toast(`Room code: ${current.code}`); }
  });

  function act(action) {
    return new Promise((resolve) => {
      socket.emit('game:action', action, (res) => {
        if (res?.error) toast(res.error);
        resolve(res || {});
      });
    });
  }

  function onState(st) {
    const prevKey = current?.view ? `${current.code}:${current.game}:${current.round}` : null;
    current = st;
    show('room');
    $('lobbyError').textContent = '';
    const ui = window.GAME_UI[st.game];
    const names = st.players.map((p) => p.name);
    const you = st.you;
    const opp = 1 - you;
    const ctx = {
      you, opp, names,
      oppName: names[opp] || 'your partner',
      act,
      // In-progress points may be dropped if the line is busy; pen-up / clear messages must always arrive.
      live: (data) => socket && (data.end || data.reset ? socket.emit('game:live', data) : socket.volatile.emit('game:live', data)),
      fresh: prevKey !== `${st.code}:${st.game}:${st.round}`,
    };

    $('roomTitle').textContent = `${ICONS[st.game] || ''} ${st.title}`;
    $('wordsBtn').hidden = !config.games[st.game]?.custom;
    $('wordsBtn').textContent = st.custom ? `✏️ Our words (${st.custom.count})` : '✏️ Our words';
    $('roomCode').textContent = `Room ${st.code} · copy invite`;

    $('scoreboard').innerHTML = [0, 1].map((i) => {
      const p = st.players[i];
      const turn = st.view && !st.view.over && whoseTurn(st) === i;
      return `<div class="player p${i} ${turn ? 'turn' : ''}">
        <span class="dot ${p ? (p.connected ? 'on' : 'off') : 'wait'}"></span>
        <span class="pname">${p ? esc(p.name) : 'Waiting…'}${i === you ? ' (you)' : ''}</span>
        <span class="pscore">${st.scores[i]}</span>
      </div>`;
    }).join('<span class="vs">vs</span>');

    const game = $('game');
    document.body.classList.toggle('tw-mode', ['tower', 'prison', 'tied', 'lights', 'flood', 'worlds', 'heist', 'kitchen'].includes(st.game) && !!st.view); // full-screen layout on phones
    if (!st.view) {
      game.innerHTML = `<div class="waiting">
        <div class="pulse">💌</div>
        <p>Waiting for your partner to join…</p>
        <p class="muted">Share room code <b class="big-code">${st.code}</b> or tap “copy invite” above.</p>
      </div><div id="roomInvites"></div>`;
      $('status').textContent = '';
      $('after').innerHTML = '';
      $('resignBtn').hidden = true;
      renderOpenRooms();
      return;
    }

    // Keep typed text in inputs across re-renders.
    const kept = {};
    game.querySelectorAll('[data-keep]').forEach((el) => { kept[el.dataset.keep] = el.value; });
    const focused = document.activeElement?.dataset?.keep;

    ui.render(game, st.view, ctx);

    game.querySelectorAll('[data-keep]').forEach((el) => {
      if (!ctx.fresh && kept[el.dataset.keep] != null) el.value = kept[el.dataset.keep];
      if (focused && el.dataset.keep === focused) el.focus();
    });

    $('status').innerHTML = st.resigned === null
      ? ui.status(st.view, ctx)
      : (st.resigned === you ? 'You gave up this round 🏳️' : `${esc(names[st.resigned])} gave up — you win this round! 🎉`);
    $('resignBtn').hidden = !!st.view.over || !!config.games[st.game]?.noResign;

    if (st.view.over) {
      $('after').innerHTML = '<button class="btn primary" id="rematchBtn">Play again ↻</button>';
      $('rematchBtn').addEventListener('click', () => socket.emit('game:rematch'));
    } else {
      $('after').innerHTML = '';
    }

    // Nudge when it becomes your turn.
    const myTurn = !st.view.over && whoseTurn(st) === you;
    const key = `${st.code}:${st.round}:${JSON.stringify(st.view.turn ?? st.view.phase)}:${myTurn}`;
    if (myTurn && key !== lastTurnKey) nudge();
    lastTurnKey = key;
  }

  function whoseTurn(st) {
    const v = st.view;
    if (!v) return null;
    if (st.game === 'bollywood') return v.phase === 'setting' ? v.setter : v.guesser;
    if (st.game === 'battleship' && v.phase === 'placing') return null;
    return v.turn;
  }

  let titleTimer;
  function nudge() {
    if (navigator.vibrate) navigator.vibrate(60);
    if (!document.hidden) return;
    clearInterval(titleTimer);
    let on = false;
    titleTimer = setInterval(() => { document.title = (on = !on) ? '🔔 Your turn!' : 'Duo Arcade'; }, 1000);
  }
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) { clearInterval(titleTimer); document.title = 'Duo Arcade'; }
  });

  // Countdown timers: any element with data-deadline shows the seconds left.
  setInterval(() => {
    document.querySelectorAll('[data-deadline]').forEach((el) => {
      const left = Math.max(0, Math.ceil((+el.dataset.deadline - Date.now()) / 1000));
      el.textContent = `⏱ ${left}s`;
      el.classList.toggle('low', left <= 10);
    });
  }, 250);

  // ---------- Chat & reactions ----------
  const EMOJI = ['❤️', '😘', '😂', '😮', '😤', '🔥', '👏', '🥺'];
  $('reactions').innerHTML = EMOJI.map((e) => `<button data-e="${e}">${e}</button>`).join('');
  $('reactions').querySelectorAll('button').forEach((b) => b.addEventListener('click', () => socket.emit('react', b.dataset.e)));

  function setChatOpen(open) {
    chatOpen = open;
    $('chat').classList.toggle('open', open);
    if (open) { unread = 0; $('chatBadge').hidden = true; }
  }
  setChatOpen(chatOpen);
  $('chatToggle').addEventListener('click', () => setChatOpen(!chatOpen));

  $('chatForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $('chatInput').value.trim();
    if (!text) return;
    socket.emit('chat:send', text);
    $('chatInput').value = '';
  });

  function addMessage(m, quiet) {
    const box = $('messages');
    const div = document.createElement('div');
    if (m.from === null || m.from === undefined) {
      div.className = 'msg system';
      div.textContent = m.text;
    } else {
      const mine = current && m.from === current.you;
      const who = current?.players[m.from]?.name || 'Partner';
      div.className = `msg ${mine ? 'mine' : 'theirs'}`;
      div.innerHTML = `${mine ? '' : `<span class="who">${esc(who)}</span>`}${esc(m.text)}`;
      if (!mine && !quiet) {
        if (!chatOpen && !wide.matches) { unread += 1; $('chatBadge').textContent = unread; $('chatBadge').hidden = false; }
        if (document.hidden) nudge();
      }
    }
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
  }

  function floatEmoji(e) {
    const layer = $('floatLayer');
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.className = 'floaty';
      s.textContent = e;
      s.style.left = `${10 + Math.random() * 80}%`;
      s.style.animationDelay = `${i * 0.12}s`;
      s.style.fontSize = `${28 + Math.random() * 22}px`;
      layer.appendChild(s);
      setTimeout(() => s.remove(), 3200);
    }
  }

  // ?join=CODE links
  const params = new URLSearchParams(location.search);
  const joinParam = params.get('join');
  if (joinParam) {
    history.replaceState(null, '', '/');
    const tryJoin = () => {
      if (!socket) return setTimeout(tryJoin, 400);
      if (socket.connected) join(joinParam.toUpperCase());
      else socket.once('connect', () => setTimeout(() => join(joinParam.toUpperCase()), 200));
    };
    tryJoin();
  }

  boot();
})();
