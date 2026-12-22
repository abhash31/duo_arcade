/* Two Worlds — screen and partner syncing. Movement: tower-engine.js, levels and codes: worlds-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.WorldsEngine; const C = window.BoxControls;
  const { W, SIZE, VIEW_H } = E;
  const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const THEME = [ // sun, moon
    { low: [74, 38, 44], high: [122, 72, 48], wall: '#b0774a', edge: '#ffce8a', slab: '#ffe3b8' },
    { low: [18, 22, 52], high: [44, 48, 104], wall: '#4d5796', edge: '#a9b6ff', slab: '#dfe4ff' },
  ];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, seed: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed });

  function startLevel(v) {
    P.seed = v.seed; P.L = E.build(v.seed, v.level);
    const { you, opp } = P.ctx; const s = P.L.starts[opp];
    P.mine = P.L.worlds[you]; P.theirs = P.L.worlds[opp];
    P.me = M.newPlayer(P.L.starts[you]);
    P.mate = { x: s.x, y: s.y, tx: s.x, ty: s.y };
    P.sent = new Set(); P.floor = -1; P.best = 0; P.atExit = false; P.boom = null; P.bumpOff = false; P.hit = null; P.acc = 0; P.cam = 0; P.active = new Set();
    P.codes = JSON.stringify(v.codes); C.input.jump = false;
    banner(`Level ${v.level}`, you ? 'You’re in the 🌙 moon world' : 'You’re in the ☀️ sun world');
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const once = (key, action) => { if (!P.sent.has(key)) { P.sent.add(key); send(action); } };

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, mine, me, mate, v } = P;
    const k = Math.hypot(mate.tx - mate.x, mate.ty - mate.y) > 3 ? 1 : 0.35;
    mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k;
    P.active = new Set(v.latched);
    if (P.boom) { // fell on spikes: short pause, then back to the start of this floor
      P.boom.t -= TICK;
      if (P.boom.t <= 0) { P.boom = null; P.me = M.newPlayer(P.best ? L.entries[P.best] : L.starts[P.ctx.you]); }
      return;
    }
    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    // No partner here: you can't touch each other across worlds.
    M.step(mine, me, P.ctx.you, { dir, jump: C.input.jump }, TICK, { active: P.active, lifts: [], partner: null, partnerDx: 0 });
    C.input.jump = false;
    if (me.dead) {
      P.boom = { t: 0.6, x: me.x, y: me.y }; P.atExit = false; C.release();
      if (navigator.vibrate) navigator.vibrate(80);
      send({ type: 'die' });
      return;
    }
    const block = E.bumped(mine, me);
    if (block && !P.bumpOff) { // one hit per jump
      P.bumpOff = true; P.hit = { block, t: 0.25 };
      if (!v.latched.includes(block.id)) send({ type: 'block', id: block.id, sym: block.sym, misses: v.codes[block.id].misses });
    }
    if (P.hit) { P.hit.t -= TICK; if (P.hit.t <= 0) P.hit = null; }
    if (me.ground) {
      P.bumpOff = false;
      const f = L.floors.reduce((best, y, i) => (me.y >= y - 0.05 ? i : best), 0);
      P.best = Math.max(P.best, f);
      if (f !== P.floor) { P.floor = f; const t = document.querySelector('.tw-tip'); if (t) t.textContent = `💡 ${mine.tips[f]}`; }
      for (const b of mine.buttons) if (!v.latched.includes(b.id) && M.touchingButton(me, b)) once(b.id, { type: 'button', id: b.id });
    }
    const out = M.inDoor(me, L);
    if (out !== P.atExit) { P.atExit = out; send({ type: 'exit', on: out }); }
  }

  let lastSend = 0; let lastMsg = '';
  function sendPos(now) {
    if (now - lastSend < 45) return;
    const p = [Math.round(P.me.x * 1000) / 1000, Math.round(P.me.y * 1000) / 1000, P.me.ground ? 1 : 0];
    const msg = p.join() + P.seed;
    if (msg === lastMsg && now - lastSend < 400) return;
    lastMsg = msg; lastSend = now;
    P.ctx.live({ p, seed: P.seed });
  }

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000;
    const { L, mine, theirs, me, mate, ctx, v } = P; const look = THEME[ctx.you];
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / W); }
    const u = canvas.width / W;
    const cam = Math.max(0, Math.min(L.H - VIEW_H, me.y - 7));
    P.cam += (cam - P.cam) * (Math.abs(cam - P.cam) > 8 ? 1 : 0.12);
    const X = (x) => x * u; const Y = (y) => (VIEW_H - (y - P.cam)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    // Plain background, warm in the sun world and cool in the moon world, brighter towards the top
    const shade = (y) => { const h = Math.max(0, Math.min(1, y / L.H)); return `rgb(${look.low.map((c, i) => Math.round(c + (look.high[i] - c) * h))})`; };
    const bg = g.createLinearGradient(0, canvas.height, 0, 0); bg.addColorStop(0, shade(P.cam)); bg.addColorStop(1, shade(P.cam + VIEW_H));
    g.fillStyle = bg; g.fillRect(0, 0, canvas.width, canvas.height);

    const d = L.door;
    g.save(); g.shadowColor = '#fff'; g.shadowBlur = u * 0.5; round(d.x + 0.2, d.y, d.w - 0.4, d.h, 0.7); g.fillStyle = '#ffffff26'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = u * 0.1; g.stroke(); g.restore();
    text(ctx.you ? '🌙' : '☀️', d.x + d.w / 2, d.y + 1.8, 0.6, '#fff');
    [0, 1].forEach((p) => { g.globalAlpha = v.exit[p] ? 1 : 0.25; box(d.x + 0.5 + p * 0.6, d.y + 0.85, 0.4, 0.4, COLOR[p]); g.globalAlpha = 1; });

    for (const s of mine.solids) { if (s.hidden) continue; box(s.x, s.y, s.w, s.h, look.wall); box(s.x, s.y + s.h - 0.12, s.w, 0.12, look.edge); }
    for (const s of mine.spikes) {
      g.fillStyle = '#ff5c5c'; const n = Math.round(s.w * 2); const w = s.w / n;
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.45)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); }
    }
    for (const s of mine.slabs) {
      const on = !s.need || P.active.has(s.need);
      round(s.x, s.y - 0.26, s.w, 0.26, 0.1);
      if (s.ghost) { g.globalAlpha = 0.6; g.fillStyle = COLOR[ctx.you]; g.fill(); g.globalAlpha = 1; text('?', s.x + s.w / 2, s.y - 0.12, 0.32, '#fff'); } else if (on) { g.fillStyle = look.slab; g.fill(); }
      else { g.globalAlpha = 0.35; g.setLineDash([u * 0.2, u * 0.15]); g.strokeStyle = look.slab; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    }
    // The one thing you can see of the other world: which of your partner's "?" platforms are real
    for (const s of theirs.slabs) if (s.ghost) text(s.fake ? '✗' : '✓', s.x + s.w / 2 + 0.5, s.y + 0.24, 0.44, s.fake ? '#ffffff66' : COLOR[ctx.opp]);
    for (const q of mine.gates) {
      g.globalAlpha = P.active.has(q.id) ? 0.12 : 1; box(q.x, q.y, q.w, q.h, ctx.you ? '#8e7bff' : '#e2603a');
      for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(X(q.x + q.w / 2), Y(q.y + 0.5 + i), u * 0.14, 0, 7); g.fillStyle = '#ffffffaa'; g.fill(); }
      g.globalAlpha = 1;
    }
    for (const b of mine.buttons) {
      const down = v.latched.includes(b.id);
      box(b.x, b.y, b.w, 0.08, '#fff'); round(b.x + 0.12, b.y, b.w - 0.24, down ? 0.12 : 0.34, 0.1); g.fillStyle = down ? '#5ee0a0' : '#ff5c5c'; g.fill();
    }
    // Signs by your doors: only you can read them
    for (const s of mine.signs) {
      const code = L.codes.find((c) => c.id === s.id); const st = v.codes[s.id]; const open = v.latched.includes(s.id); const style = E.STYLES[code.style];
      const cell = code.style === 'count' ? 1.25 : 0.85; const w = cell * code.len + 0.3; const x0 = Math.max(1.1, Math.min(W - 1.1 - w, s.x - w / 2));
      g.globalAlpha = open ? 0.35 : 1;
      round(x0, s.y - 0.45, w, 0.9, 0.15); g.fillStyle = '#120d1e'; g.fill(); g.strokeStyle = COLOR[ctx.you]; g.lineWidth = u * 0.05; g.stroke();
      E.answer(L, code, st.misses).forEach((sym, i) => {
        const cx = x0 + 0.15 + cell * (i + 0.5);
        if (code.style === 'colour') { round(cx - 0.28, s.y - 0.28, 0.56, 0.56, 0.1); g.fillStyle = style.wall[sym]; g.fill(); } else if (code.style === 'count') {
          for (let k = 0; k <= sym; k++) text('🍎', cx + ((k % 2) - (sym ? 0.5 : 0)) * 0.42, s.y + (sym > 1 ? 0.17 - Math.floor(k / 2) * 0.36 : 0), 0.34, '#fff');
        } else text(style.wall[sym], cx, s.y, 0.6, '#fff');
        if (i < st.done || open) text('✓', cx + 0.28, s.y - 0.26, 0.32, '#5ee0a0');
      });
      g.globalAlpha = 1;
    }
    // Blocks for your partner's doors
    for (const b of mine.blocks) {
      const code = L.codes.find((c) => c.id === b.id); const open = v.latched.includes(b.id);
      const lift = P.hit && P.hit.block === b ? 0.15 : 0; const label = E.STYLES[code.style].block[b.sym];
      g.globalAlpha = open ? 0.4 : 1;
      round(b.x + 0.04, b.y + lift, b.w - 0.08, b.h, 0.14); g.fillStyle = '#ffd84d'; g.fill(); g.strokeStyle = '#a87a14'; g.lineWidth = u * 0.06; g.stroke();
      text(open ? '✓' : label, b.x + b.w / 2, b.y + b.h / 2 + lift - 0.02, code.style === 'colour' && !open ? 0.27 : 0.5, '#3b2700');
      g.globalAlpha = 1;
    }

    const person = (p, who, dir) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff88'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.2 + dir * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + dir * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426');
    };
    g.globalAlpha = 0.32 + 0.06 * Math.sin(t * 3); person(mate, ctx.opp, Math.sign(Math.round((mate.tx - mate.x) * 20))); g.globalAlpha = 1; // a ghost from the other world
    if (P.boom) {
      g.globalAlpha = Math.max(0, P.boom.t / 0.6);
      for (let i = 0; i < 8; i++) { const q = (0.6 - P.boom.t) * 3; box(P.boom.x + 0.3 + Math.cos(i * 0.785) * q, P.boom.y + 0.3 + Math.sin(i * 0.785) * q, 0.2, 0.2, COLOR[ctx.you]); }
      g.globalAlpha = 1;
    } else { person(me, ctx.you, Math.sign(me.vx)); text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff'); }
    const edge = mate.y > P.cam + VIEW_H ? 1 : mate.y + SIZE < P.cam ? -1 : 0; // where's my partner?
    if (edge) text(edge > 0 ? '▲' : '▼', mate.x + SIZE / 2, edge > 0 ? P.cam + VIEW_H - 0.5 : P.cam + 0.5, 0.6, COLOR[ctx.opp]);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.wo-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) {
      P.acc += dt;
      while (P.acc >= TICK) { P.acc -= TICK; tick(); }
      sendPos(now);
    }
    if (P.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.worlds.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.worlds.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.worlds = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || data.seed !== P.seed) return;
      [P.mate.tx, P.mate.ty] = data.p;
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.wo-canvas')) {
        P.seed = null; P.L = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span>
            <button class="tw-skip" title="Ask for a different level"></button></div>
          <div class="tw-view"><canvas class="wo-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>The worlds drift apart 🌗</h2><p></p><button class="btn primary tw-again">Bring them together ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.seed !== v.seed) startLevel(v);
      else if (JSON.stringify(v.codes) !== P.codes) { // say what just happened to a code
        const old = JSON.parse(P.codes);
        for (const id of Object.keys(v.codes)) {
          if (v.codes[id].misses > old[id].misses) banner('Wrong block! 💔', 'The code has changed. Read it again!');
          else if (v.latched.includes(id) && v.codes[id].done > old[id].done) banner('Unlocked! ✨', 'The door is open');
        }
        P.codes = JSON.stringify(v.codes);
      }
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `${ctx.you ? '🌙' : '☀️'} Level ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>level ${v.level}</b>.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached level ${v.level} together 🌗`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box in the ${ctx.you ? 'moon' : 'sun'} world — tell your partner what you see`;
    },
  };
})();
