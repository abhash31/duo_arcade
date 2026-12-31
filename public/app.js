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
    document.body.classList.toggle('in-room', screen === 'room');
    if (screen !== 'room') { document.body.classList.remove('tw-mode'); $('away').hidden = true; setChatOpen(false); setMore(false); }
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
    socket = io({ transports: ['websocket', 'polling'], tryAllTransports: true, auth: { clientId: store.id, code: store.code } });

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

    socket.on('room:none', () => { 
      current = null; direct.stop(); show('lobby'); renderOpenRooms();
      if (history.state?.room) history.back(); // drop the entry that catches the back button
    });
    socket.on('lobby:rooms', renderOpenRooms);
    socket.on('room:state', onState);
    socket.on('chat:history', (list) => { $('messages').innerHTML = ''; list.forEach((m) => addMessage(m, true)); });
    socket.on('chat:msg', (m) => addMessage(m));
    socket.on('react', floatEmoji);
    socket.on('game:live', onLive);
    socket.on('direct', (m) => direct.onSignal(m));
  }
  function onLive(data) {
    const ui = current && window.GAME_UI[current.game];
    if (ui && ui.live) ui.live(data);
  }
  // Moves in the co-op platformers go straight to the partner's phone when possible, else through the server (direct.js).
  const direct = window.DirectLink.create({
    RTC: window.RTCPeerConnection,
    signal: (m) => socket && socket.emit('direct', m),
    viaServer: (data) => socket && socket.volatile.emit('game:live', data),
    deliver: onLive,
  });
  setInterval(() => {
    const el = $('linkInfo'); const i = direct.info();
    el.hidden = !(current?.view && document.querySelector('.tw-view canvas'));
    if (!el.hidden) el.textContent = i.direct ? `⚡ Direct to partner · ${i.ms} ms` : '☁️ Through the server';
  }, 1000);

  // ---------- Lobby ----------
  const ICONS = {
    connect4: '🔴', tictactoe: '❌', colorclash: '🃏', bollywood: '🎬', battleship: '🚢',
    wordladder: '🪜', ludo: '🎯', emoji: '😜', quickdraw: '⚡', detective: '🔎', npat: '📝', tower: '🌟', prison: '🚔', chase: '🚨', lights: '🏮', heist: '🖼️', drawtogether: '🖌️', wordduel: '🔤', scramble: '🔀', doodle: '🎨', rps: '✊', snakes: '🐍', dots: '🔲', memory: '🧠', 
  };

  // How the lobby is sorted. Which side a game is on comes from the game itself (coop: true); this only sets the headings and order.
  const GROUPS = {
    coop: [['Adventures', ['chase', 'tower', 'prison', 'lights', 'heist']], ['Talk & create', ['detective', 'drawtogether']]],
    versus: [
      ['Board games', ['connect4', 'tictactoe', 'ludo', 'snakes', 'battleship', 'dots']],
      ['Words & guessing', ['wordduel', 'scramble', 'wordladder', 'npat', 'bollywood', 'doodle', 'emoji']],
      ['Quick fun', ['colorclash', 'memory', 'rps', 'quickdraw']],
    ],
  };
  const MODES = { coop: ['🤝 Co-op', 'Play as a team'], versus: ['⚔️ Versus', 'Head to head'] };
  let mode = localStorage.getItem('duo.mode') === 'versus' ? 'versus' : 'coop';

  function showRules(gameId) {
    const g = config.games[gameId];
    if (!g) return;
    const hi = !!g.rulesHi && localStorage.getItem('duo.lang') === 'hi';
    $('rulesLang').hidden = !g.rulesHi; $('rulesLang').textContent = hi ? '🗣️ English' : '🗣️ Hinglish'; $('rulesLang').dataset.game = gameId;
    $('rulesTitle').textContent = `${ICONS[gameId] || ''} ${g.title} — ${hi ? 'kaise khelein' : 'how to play'}`;
    $('rulesList').innerHTML = ((hi ? g.rulesHi : g.rules) || []).map((r) => `<li>${esc(r)}</li>`).join('');
    $('rulesNote').textContent = hi ? 'Is game mein tum dono ek team ho: saath jeetoge, saath haaroge.' : g.coop ? 'You’re a team in this one: you win or lose together.' : '“Give up” hands the round to your partner. “Play again” starts a new round with the other player going first.';
    $('rulesPlay').hidden = !!current;
    $('rulesPlay').dataset.play = gameId;
    $('rulesModal').hidden = false;
    $('rulesModal').querySelector('.modal-box').scrollTop = 0;
  }
  $('rulesPlay').addEventListener('click', (e) => { $('rulesModal').hidden = true; startRoom(e.currentTarget.dataset.play); });
  $('rulesLang').addEventListener('click', (e) => { const id = e.currentTarget.dataset.game; window.setLang(localStorage.getItem('duo.lang') === 'hi' ? 'en' : 'hi'); showRules(id); });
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

  // The level you're on in every co-op game. The server forgets it when it goes to sleep, so both phones remember it.
  function savedLevels() {
    try { return JSON.parse(localStorage.getItem('duo.levels')) || {}; } catch { return {}; }
  }
  function rememberLevel(st) {
    const all = savedLevels();
    if (!st.saved || all[st.game]?.at === st.saved.at) return;
    try { localStorage.setItem('duo.levels', JSON.stringify({ ...all, [st.game]: st.saved })); } catch { /* private mode: the server still knows it */ }
  }
  function levelButtons(st, box) { // out of hearts: the same level again, or right back to the first one
    const n = st.saved.level;
    const hi = st.game === 'detective' && localStorage.getItem('duo.lang') === 'hi';
    box.querySelector('.btn.primary').textContent = hi ? `Case ${n} phir se try karo ↻` : `Try level ${n} again ↻`;
    let first = box.querySelector('.tw-first');
    if (!first) {
      first = document.createElement('button'); first.className = 'btn small tw-first'; first.textContent = 'Start over from level 1';
      first.addEventListener('click', () => { if (confirm('Go back to level 1? You will both lose the level you’re on.')) socket.emit('game:rematch', { first: true }); });
      box.append(first);
    }
    first.textContent = hi ? 'Case 1 se shuru karo' : 'Start over from level 1'; first.hidden = n < 2;
  }

  function startRoom(game) {
    if (!socket) return;
    socket.emit('room:create', { game, name: store.name, custom: savedWords(game), saves: savedLevels() }, (res) => {
      if (res.error) $('lobbyError').textContent = res.error;
    });
  }
  function renderGameGrid() {
    const ids = (m) => Object.keys(config.games).filter((id) => !!config.games[id].coop === (m === 'coop'));
    $('modeTabs').innerHTML = Object.entries(MODES).map(([m, [title, sub]]) => `
      <button class="tab" role="tab" data-mode="${m}" aria-selected="${m === mode}"><b>${title}</b><small>${sub} · ${ids(m).length} games</small></button>`).join('');
    const mine = ids(mode); const listed = GROUPS[mode].flatMap(([, list]) => list);
    const groups = [...GROUPS[mode], ['More games', mine.filter((id) => !listed.includes(id))]];
    $('gameGrid').innerHTML = groups.map(([title, list]) => {
      const cards = list.filter((id) => mine.includes(id)).map((id) => {
        const g = config.games[id];
        return `<div class="game-card">
          <button class="g-play" data-game="${id}"><span class="g-art">${window.ART[id] || ''}</span><span class="g-title">${esc(g.title)}</span><span class="g-blurb">${esc(g.blurb)}</span></button>
          <button class="rules-link" data-rules="${id}" aria-label="Rules for ${esc(g.title)}">📖</button></div>`;
      }).join('');
      return cards && `<h3 class="g-group">${title}</h3><div class="game-grid">${cards}</div>`;
    }).join('');
  }
  $('modeTabs').addEventListener('click', (e) => {
    const tab = e.target.closest('[data-mode]');
    if (!tab || tab.dataset.mode === mode) return;
    mode = tab.dataset.mode;
    localStorage.setItem('duo.mode', mode);
    renderGameGrid();
    document.querySelector(`[data-mode=${mode}]`).focus({ preventScroll: true });
    const top = $('modeTabs').getBoundingClientRect().top + scrollY; // back to the start of the list if you had scrolled
    if (scrollY > top) scrollTo(0, top);
  });
  $('gameGrid').addEventListener('click', (e) => {
    const rules = e.target.closest('[data-rules]'); const play = e.target.closest('[data-game]');
    if (rules) showRules(rules.dataset.rules);
    else if (play) startRoom(play.dataset.game);
  });

  $('lamp').addEventListener('click', () => {
    const dark = document.documentElement.dataset.theme !== 'dark';
    window.setTheme(dark);
    localStorage.setItem('duo.theme', dark ? 'dark' : 'light');
  });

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
    socket.emit('room:join', { code, name: store.name, saves: savedLevels() }, (res) => {
      if (res.error) { $('lobbyError').textContent = res.error; toast(res.error); }
    });
  }

  $('joinForm').addEventListener('submit', (e) => {
    e.preventDefault();
    const code = $('joinCode').value.trim().toUpperCase();
    if (code.length === 4) join(code);
  });

  // ---------- Room ----------
  function leave() {
    if (current?.view && !current.view.over && !confirm('Leave this game?')) return false;
    socket.emit('room:leave');
    current = null;
    return true;
  }
  $('leaveBtn').addEventListener('click', leave);

  const inviteUrl = () => `${location.origin}/?join=${current.code}`;
  async function copyInvite() {
    try { await navigator.clipboard.writeText(inviteUrl()); toast('Invite link copied!'); } catch { toast(`Room code: ${current.code}`); }
  }
  async function sendInvite() { // the phone's own share sheet (WhatsApp, Messages…) if there is one
    if (!navigator.share) return copyInvite();
    try { await navigator.share({ title: 'Duo Arcade', text: `Come play ${current.title} with me!`, url: inviteUrl() }); } catch (e) { if (e.name !== 'AbortError') copyInvite(); }
  }
  $('roomCode').addEventListener('click', () => { setMore(false); copyInvite(); });

  // The ⋯ menu (phones only; on wide screens its buttons are always visible)
  function setMore(open) {
    $('headMore').classList.toggle('open', open);
    $('moreBtn').setAttribute('aria-expanded', open);
  }
  $('moreBtn').addEventListener('click', (e) => { e.stopPropagation(); setMore(!$('headMore').classList.contains('open')); });
  document.addEventListener('click', (e) => { if (!e.target.closest('.head-btns')) setMore(false); });
  for (const id of ['wordsBtn', 'resignBtn', 'chatBtn', 'rulesBtn']) $(id).addEventListener('click', () => setMore(false));

  // The phone's back button closes whatever is open, then asks before leaving the game, instead of quitting the site.
  addEventListener('popstate', () => {
    if (!current) return;
    const panel = ['rulesModal', 'wordsModal'].find((id) => !$(id).hidden);
    if (panel) $(panel).hidden = true;
    else if (chatOpen && !wide.matches) setChatOpen(false);
    else if ($('headMore').classList.contains('open')) setMore(false);
    else if (leave()) return;
    history.pushState({ room: 1 }, '');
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
    rememberLevel(st);
    direct.setRoom(st.view ? st.code : null, st.you === 0);
    if ($('room').hidden) { scrollTo(0, 0); if (!history.state?.room) history.pushState({ room: 1 }, ''); }
    show('room');
    $('lobbyError').textContent = '';
    const ui = window.GAME_UI[st.game];
    const names = st.players.map((p) => p.name);
    const you = st.you;
    const opp = 1 - you;
    const coop = !!config.games[st.game]?.coop;
    const ctx = {
      you, opp, names,
      oppName: names[opp] || 'your partner',
      act,
      // In-progress points may be dropped if the line is busy; pen-up / clear messages must always arrive.
      live: (data) => socket && (data.p ? direct.send(data) : data.end || data.reset ? socket.emit('game:live', data) : socket.volatile.emit('game:live', data)),
      fresh: prevKey !== `${st.code}:${st.game}:${st.round}`,
    };

    $('roomTitle').innerHTML = `<span class="t-icon">${ICONS[st.game] || ''} </span>${esc(st.title)}`;
    $('wordsBtn').hidden = !config.games[st.game]?.custom;
    $('wordsBtn').textContent = st.custom ? `✏️ Our words (${st.custom.count})` : '✏️ Our words';
    $('roomCode').textContent = `🔗 Copy invite (${st.code})`;
    const gone = st.players[opp] && !st.players[opp].connected;
    $('away').hidden = !gone;
    if (gone) $('away').textContent = `${names[opp]} lost connection…`;

    $('scoreboard').innerHTML = [0, 1].map((i) => {
      const p = st.players[i];
      const turn = st.view && !st.view.over && whoseTurn(st) === i;
      return `<div class="player p${i} ${turn ? 'turn' : ''}">
        <span class="dot ${p ? (p.connected ? 'on' : 'off') : 'wait'}"></span>
        <span class="pname">${p ? esc(p.name) : 'Waiting…'}${i === you ? ' (you)' : ''}</span>
        ${coop ? '' : `<span class="pscore">${st.scores[i]}</span>`}
      </div>`;
    }).join(`<span class="vs">${coop ? '🤝' : 'vs'}</span>`);

    const game = $('game');
    document.body.classList.toggle('tw-mode', ['tower', 'prison', 'chase', 'lights', 'heist'].includes(st.game) && !!st.view); // full-screen layout on phones
    if (!st.view) {
      game.innerHTML = `<div class="waiting">
        <div class="wait-art game-card"><div class="g-art">${window.ART[st.game] || ''}</div></div>
        <p>Waiting for your partner to join…</p>
        <button class="btn primary" id="inviteBtn">Send invite 💌</button>
        <p class="muted">or tell them the room code <b class="big-code">${st.code}</b></p>
        <p class="muted small">If they already have the site open, your game pops up on their screen.</p>
      </div><div id="roomInvites"></div>`;
      $('inviteBtn').addEventListener('click', sendInvite);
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
    const end = st.view.over && st.saved && game.querySelector('.tw-over');
    if (end) levelButtons(st, end);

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
    if (open) { $('toast').classList.remove('show'); unread = 0; $('chatBadge').hidden = true; $('messages').scrollTop = $('messages').scrollHeight; }
  }
  $('chatBtn').addEventListener('click', () => setChatOpen(!chatOpen));
  $('chatClose').addEventListener('click', () => setChatOpen(false));
  $('chat').addEventListener('click', (e) => { if (e.target === $('chat')) setChatOpen(false); }); // tap outside the panel
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setChatOpen(false); setMore(false); } });
  // Keep the chat box above the on-screen keyboard (iPhones draw the keyboard over the page).
  const vv = window.visualViewport;
  if (vv) {
    const place = () => { const st = document.documentElement.style; st.setProperty('--vh', `${vv.height}px`); st.setProperty('--vt', `${vv.offsetTop}px`); };
    vv.addEventListener('resize', place); vv.addEventListener('scroll', place); place();
  }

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
        if (!chatOpen && !wide.matches) { unread += 1; $('chatBadge').textContent = unread; $('chatBadge').hidden = false; toast(`${who}: ${m.text.length > 60 ? `${m.text.slice(0, 60)}…` : m.text}`); }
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
