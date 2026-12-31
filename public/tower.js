/* Starlight Climb — screen, controls and partner syncing. Physics and stages live in tower-engine.js. */
(() => {
  const E = window.TowerEngine;
  const { W, H, SIZE } = E; // H = rows on screen; taller stages scroll
  const esc = (s) => window.esc(s);
  const COLOR = ['#ff7eb6', '#4da3ff']; const STAR = '#ffd84d';
  const TICK = 1 / 60;
  const T = { v: null, ctx: null, L: null, seed: null, me: null, mate: null, input: { left: false, right: false, jump: false, hold: false } };
  const colorOf = (who) => (who === null || who === undefined ? '#e9e2ff' : COLOR[who]);

  function loadStage(v) {
    T.seed = v.seed;
    T.L = E.build(v.seed, v.stage);
    const { you, opp } = T.ctx;
    T.me = E.newPlayer(T.L.starts[you]);
    const s = T.L.starts[opp];
    T.mate = PartnerSync.make({ x: s.x, y: s.y }, T.mate);
    T.lifts = T.L.lifts.map((l) => l.y0);
    T.cam = 0; T.floor = 0; T.tipFloor = -1; T.inDoor = false; T.sent = new Set(); T.boom = null; T.acc = 0; T.active = new Set(); T.input.jump = false;
    banner(`Stage ${v.stage}`);
  }
  function banner(text) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const once = (key, action) => { if (!T.sent.has(key)) { T.sent.add(key); T.ctx.act({ ...action, seed: T.seed }); } };

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = T;
    // Smooth the partner towards their last reported position.

    const active = new Set(v.latched);
    const mateAt = { x: mate.tx, y: mate.ty, ground: mate.tground };
    for (const p of L.plates) if (E.pressing(me, ctx.you, p) || E.pressing(mateAt, ctx.opp, p)) active.add(p.id);
    T.active = active;
    T.lifts = E.moveLifts(L, T.lifts, active, TICK);
    PartnerSync.advance(mate, L, me);

    if (T.boom) { // just hit spikes: short pause, then back to the start of the stage
      T.boom.t -= TICK;
      if (T.boom.t <= 0) { T.boom = null; T.me = E.newPlayer(L.starts[ctx.you]); T.floor = 0; T.tipFloor = -1; }
      return;
    }
    const dir = (T.input.right ? 1 : 0) - (T.input.left ? 1 : 0);
    T.dir = dir;
    E.step(L, me, ctx.you, { dir, jump: T.input.jump }, TICK, { active, lifts: T.lifts, partner: mate, partnerDx: mate.dx });
    T.input.jump = false;
    if (me.dead) {
      T.boom = { t: 0.6, x: me.x, y: me.y };
      T.inDoor = false;
      release(); // press again after coming back, so a held button can't cost a second heart
      ctx.act({ type: 'die', seed: T.seed });
      if (navigator.vibrate) navigator.vibrate(80);
      return;
    }
    if (me.ground) {
      L.floors.forEach((f, i) => { if (me.y >= f - 0.05 && i > T.floor) T.floor = i; });
      for (const b of L.buttons) if (!v.latched.includes(b.id) && E.touchingButton(me, b)) once(b.id, { type: 'switch', id: b.id });
    }
    if (T.tipFloor !== T.floor) {
      T.tipFloor = T.floor;
      const tip = document.querySelector('.tw-tip');
      if (tip) tip.textContent = `💡 ${L.tips[T.floor]}`;
    }
    L.stars.forEach((s, i) => { if (!v.taken.includes(i) && E.touchingStar(me, ctx.you, s)) once(`star${i}`, { type: 'star', k: i }); });
    const at = E.inDoor(me, L);
    if (at !== T.inDoor) { T.inDoor = at; ctx.act({ type: 'door', on: at, seed: T.seed }); }
  }

  const share = PartnerSync.sender();
  const sendPos = () => share(T.me, T.dir || 0, T.mate, T.ctx.live, { seed: T.seed });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d');
    const { L, me, mate, ctx, v } = T;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * H) / W); }
    const u = canvas.width / W; const t = now / 1000;
    const cam = Math.max(0, Math.min(L.H - H, me.y - 7)); // follow the player up
    T.cam += (cam - T.cam) * (Math.abs(cam - T.cam) > 8 ? 1 : 0.12);
    const X = (x) => x * u; const Y = (y) => (H - (y - T.cam)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px Figtree, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    const sky = g.createLinearGradient(0, 0, 0, canvas.height);
    const up = T.cam / Math.max(1, L.H); const tint = (c) => E.shift(c, L.hue); // darker and starrier the higher you get
    sky.addColorStop(0, tint('#0e1236')); sky.addColorStop(Math.min(1, 0.6 + up * 0.4), tint('#2a1d55')); if (up < 0.9) sky.addColorStop(1, tint('#4a2660'));
    g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);
    const r = E.rng(L.seed); // twinkling background, different for each stage
    for (let i = 0; i < 45; i++) {
      const a = 0.25 + 0.25 * Math.sin(t * (0.5 + r()) + i);
      g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(X(1 + r() * 12), (1 + r() * 17) * u, u * 0.07, u * 0.07);
    }

    // Star door
    const d = L.door;
    g.save(); g.shadowColor = STAR; g.shadowBlur = u * (0.5 + 0.2 * Math.sin(t * 3));
    round(d.x + 0.2, d.y, d.w - 0.4, d.h, 0.7); g.fillStyle = '#ffd84d33'; g.fill(); g.strokeStyle = STAR; g.lineWidth = u * 0.1; g.stroke(); g.restore();
    text('★', d.x + d.w / 2, d.y + 1.85, 0.7, STAR);
    [0, 1].forEach((p) => { g.globalAlpha = v.door[p] ? 1 : 0.25; box(d.x + 0.5 + p * 0.6, d.y + 0.95, 0.4, 0.4, COLOR[p]); g.globalAlpha = 1; });

    for (const s of L.solids) { box(s.x, s.y, s.w, s.h, tint('#5b4a8a')); box(s.x, s.y + s.h - 0.12, s.w, 0.12, tint('#8d78c9')); }
    for (const s of L.spikes) {
      g.fillStyle = '#ff5c5c';
      const n = Math.round(s.w * 2); const w = s.w / n;
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.45)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); }
    }
    for (const s of L.slabs) {
      const on = !s.need || T.active.has(s.need);
      const c = colorOf(s.who);
      if (s.trust && s.who === ctx.you) { // you can't tell which of your own are real
        g.globalAlpha = 0.55; round(s.x, s.y - 0.28, s.w, 0.28, 0.1); g.fillStyle = c; g.fill(); g.globalAlpha = 1;
        text('?', s.x + s.w / 2, s.y - 0.13, 0.32, '#fff');
      } else if (s.trust) { // your partner's: you can
        const cx = s.x + s.w / 2;
        text(s.fake ? '✗' : '✓', cx + (s.who ? 0.25 : -0.25), s.y + 0.22, 0.42, s.fake ? '#8a7fa8' : c);
      } else {
        g.globalAlpha = on ? 1 : 0.3;
        round(s.x, s.y - 0.25, s.w, 0.25, 0.1);
        if (on) { g.fillStyle = c; g.fill(); } else { g.setLineDash([u * 0.2, u * 0.15]); g.strokeStyle = c; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); }
        g.globalAlpha = 1;
      }
    }
    window.drawObstacles(g, L, { X, Y, u });
    L.lifts.forEach((l, i) => {
      g.strokeStyle = '#ffffff22'; g.lineWidth = u * 0.06; g.setLineDash([u * 0.15, u * 0.15]);
      g.beginPath(); g.moveTo(X(l.x + l.w / 2), Y(l.y0)); g.lineTo(X(l.x + l.w / 2), Y(l.y1)); g.stroke(); g.setLineDash([]);
      round(l.x, T.lifts[i] - 0.2, l.w, 0.25, 0.1); g.fillStyle = '#5ee0a0'; g.fill();
    });
    for (const q of L.gates) {
      const open = T.active.has(q.id);
      g.globalAlpha = open ? 0.15 : 1;
      for (let i = 0; i < 3; i++) box(q.x + 0.05 + i * 0.2, q.y, 0.1, q.h, '#ffb84d');
      for (let i = 0; i < 5; i++) box(q.x, q.y + 0.4 + i, q.w, 0.12, '#ffb84d');
      g.globalAlpha = 1;
    }
    for (const p of L.plates) {
      const down = T.active.has(p.id);
      round(p.x, p.y, p.w, down ? 0.08 : 0.18, 0.06); g.fillStyle = p.who === null ? '#fff' : COLOR[p.who]; g.fill();
    }
    for (const b of L.buttons) {
      const down = v.latched.includes(b.id);
      box(b.x, b.y, b.w, 0.08, '#fff'); round(b.x + 0.12, b.y, b.w - 0.24, down ? 0.12 : 0.34, 0.1); g.fillStyle = down ? '#5ee0a0' : '#ff5c5c'; g.fill();
    }
    L.stars.forEach((s, i) => {
      if (v.taken.includes(i)) return;
      g.save(); g.shadowColor = '#fff'; g.shadowBlur = u * 0.3;
      text('★', s.x, s.y + 0.08 * Math.sin(t * 3 + i), 0.75, s.who === null ? STAR : COLOR[s.who]); g.restore();
    });

    const boxy = (p, who, blink) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      const look = blink * 0.08;
      box(p.x + 0.2 + look, p.y + 0.42, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + look, p.y + 0.42, 0.1, 0.16, '#1c1426');
    };
    boxy(mate, ctx.opp, Math.sign(mate.dir));
    if (T.boom) {
      g.globalAlpha = Math.max(0, T.boom.t / 0.6);
      for (let i = 0; i < 8; i++) { const q = (0.6 - T.boom.t) * 3; box(T.boom.x + 0.3 + Math.cos(i * 0.785) * q, T.boom.y + 0.3 + Math.sin(i * 0.785) * q, 0.2, 0.2, COLOR[ctx.you]); }
      g.globalAlpha = 1;
    } else {
      boxy(me, ctx.you, Math.sign(me.vx));
      text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff');
    }
    const edge = mate.y > T.cam + H ? 1 : mate.y + SIZE < T.cam ? -1 : 0; // where's my partner?
    if (edge) text(edge > 0 ? '▲' : '▼', mate.x + SIZE / 2, edge > 0 ? T.cam + H - 0.5 : T.cam + 0.5, 0.6, COLOR[ctx.opp]);
  }

  // ---------------------------------------------------------------- Loop
  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.tw-canvas');
    if (!canvas) { running = false; return; } // left the game
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (T.v && !T.v.over) {
      T.acc += dt;
      while (T.acc >= TICK) { T.acc -= TICK; tick(); }
      sendPos();
    }
    if (T.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- Controls
  const release = () => { T.input.left = false; T.input.right = false; paintPad(); };
  function paintPad() {
    document.querySelector('.tw-left')?.classList.toggle('on', T.input.left);
    document.querySelector('.tw-right')?.classList.toggle('on', T.input.right);
  }
  const KEYS = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'jump', w: 'jump', W: 'jump', ' ': 'jump' };
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  document.addEventListener('keydown', (e) => {
    const k = KEYS[e.key];
    if (!k || !document.querySelector('.tw') || typing() || e.ctrlKey || e.metaKey) return;
    e.preventDefault();
    if (k === 'jump') { if (!e.repeat) { T.input.jump = true; T.input.hold = true; } } else { T.input[k] = true; paintPad(); }
  });
  document.addEventListener('keyup', (e) => { const k = KEYS[e.key]; if (k === 'jump') T.input.hold = false; else if (k) { T.input[k] = false; paintPad(); } });
  const letGo = () => { T.input.hold = false; release(); };
  window.addEventListener('blur', letGo);
  document.addEventListener('visibilitychange', letGo);

  function wire(el, onSkip) {
    // Left and right are one touch area, so a thumb can slide between them.
    const pad = el.querySelector('.tw-dir'); let id = null;
    const steer = (e) => {
      const r = pad.getBoundingClientRect(); const right = e.clientX > r.left + r.width / 2;
      T.input.left = !right; T.input.right = right; paintPad();
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* fine */ } steer(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) steer(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; release(); } });
    const jump = el.querySelector('.tw-jump');
    jump.addEventListener('pointerdown', (e) => {
      e.preventDefault(); T.input.jump = true; T.input.hold = true; jump.classList.add('on');
      try { jump.setPointerCapture(e.pointerId); } catch { /* fine */ } // so a thumb that drifts off keeps holding
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) jump.addEventListener(n, () => { T.input.hold = false; jump.classList.remove('on'); });
    el.querySelector('.tw').addEventListener('contextmenu', (e) => e.preventDefault());
    el.querySelector('.tw-skip').addEventListener('click', (e) => { e.currentTarget.blur(); onSkip(); });
    el.querySelector('.tw-again').addEventListener('click', () => document.getElementById('rematchBtn')?.click());
  }

  const CONTROLS = `<div class="tw-pad"><div class="tw-dir"><div class="tw-btn tw-left">◀</div><div class="tw-btn tw-right">▶</div></div><div class="tw-btn tw-jump">JUMP</div></div>
          <p class="tw-keys">Move with <b>←</b> <b>→</b> and jump with <b>↑</b> or <b>Space</b></p>`;
  function paintSkip(el, votes, ctx) {
    const skip = el.querySelector('.tw-skip');
    skip.textContent = votes[ctx.you] ? '🔀 1/2' : votes[ctx.opp] ? '🔀 1/2 — agree?' : '🔀';
    skip.classList.toggle('on', votes[ctx.opp] && !votes[ctx.you]);
  }
  // The other platformers use the same three buttons (hold = JUMP is being held down).
  // Bounce pads, air jets and conveyor belts look the same in every game.
  window.drawObstacles = (g, L, { X, Y, u }) => {
    const t = performance.now() / 1000;
    for (const q of L.winds || []) {
      const top = Y(q.y + q.h); const f = g.createLinearGradient(0, Y(q.y), 0, top); f.addColorStop(0, '#bff3ff66'); f.addColorStop(1, '#bff3ff00'); g.fillStyle = f; g.fillRect(X(q.x), top, q.w * u, q.h * u);
      g.strokeStyle = '#e6fbffaa'; g.lineWidth = u * 0.07; g.lineCap = 'round';
      for (let i = 0; i < Math.ceil(q.h * 1.4); i++) { const y = ((i / 1.4 + t * 3) % q.h); const x = q.x + 0.25 + ((i * 0.618) % 1) * (q.w - 0.5); g.globalAlpha = 1 - y / q.h; g.beginPath(); g.moveTo(X(x), Y(q.y + y)); g.lineTo(X(x), Y(q.y + Math.min(q.h, y + 0.5))); g.stroke(); }
      g.globalAlpha = 1; g.fillStyle = '#cfd8e6'; g.fillRect(X(q.x + 0.1), Y(q.y + 0.1), (q.w - 0.2) * u, 0.1 * u);
    }
    for (const q of L.belts || []) {
      g.fillStyle = '#20232e'; g.fillRect(X(q.x), Y(q.y), q.w * u, 0.2 * u); g.save(); g.beginPath(); g.rect(X(q.x), Y(q.y), q.w * u, 0.2 * u); g.clip(); g.strokeStyle = '#ffc44d'; g.lineWidth = u * 0.07; g.lineCap = 'round';
      const o = ((t * 2 * q.dir) % 0.6 + 0.6) % 0.6; for (let x = q.x - 0.6 + o; x < q.x + q.w + 0.3; x += 0.6) { g.beginPath(); g.moveTo(X(x), Y(q.y - 0.03)); g.lineTo(X(x + 0.1 * q.dir), Y(q.y - 0.1)); g.lineTo(X(x), Y(q.y - 0.17)); g.stroke(); } g.restore();
    }
    for (const q of L.springs || []) {
      g.strokeStyle = '#d8dcea'; g.lineWidth = u * 0.06; g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(X(q.x + 0.15 + (i / 6) * (q.w - 0.3)), Y(q.y + (i % 2 ? 0.2 : 0.02))); g.stroke();
      g.fillStyle = '#7dff9b'; g.beginPath(); g.roundRect(X(q.x), Y(q.y + 0.3), q.w * u, 0.13 * u, 0.06 * u); g.fill();
    }
  };
  window.BoxControls = { input: T.input, release, wire, paintSkip, html: CONTROLS };

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.tower.best')) || 0; if (v.stage > b) { b = v.stage; localStorage.setItem('duo.tower.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.tower = {
    live(data) {
      if (!T.mate || !data || data.seed !== T.seed || !Array.isArray(data.p)) return;
      PartnerSync.receive(T.mate, data, performance.now());
    },
    render(el, v, ctx) {
      T.v = v; T.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.tw-canvas')) {
        T.seed = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="tw-stars"></span>
            <button class="tw-skip" title="Ask for a different stage"></button></div>
          <div class="tw-view"><canvas class="tw-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>What a climb! 🌟</h2><p></p><button class="btn primary tw-again">Climb again ↻</button></div></div>
          <p class="tw-tip"></p>
          ${CONTROLS}
        </div>`;
        wire(el, () => T.ctx.act({ type: 'skip', seed: T.seed }));
      }
      if (T.seed !== v.seed) loadStage(v);
      // A death resets the switches, so they can be pressed (and reported) again.
      for (const b of T.L.buttons) if (!v.latched.includes(b.id)) T.sent.delete(b.id);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Stage ${v.stage}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.tw-stars').textContent = `⭐ ${v.stars}`;
      paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>stage ${v.stage}</b> with <b>${v.stars}</b> star${v.stars === 1 ? '' : 's'}.<br>Best on this device: stage ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached stage ${v.stage} together 💫`;
      return `You’re the <b style="color:var(--p${ctx.you})">${ctx.you ? 'blue' : 'pink'}</b> box — reach the star door together`;
    },
  };
})();
