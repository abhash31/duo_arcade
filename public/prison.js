/* Prison Break — screen and partner syncing. Movement: tower-engine.js, levels and stealth: prison-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.PrisonEngine; const C = window.BoxControls;
  const { W, SIZE, VIEW_H } = E;
  const esc = (s) => window.esc(s);
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const TICK = 1 / 60; const PLANK_HOLD = 0.7; const PLANK_BACK = 1.8;
  const HOW = { guard: 'was spotted by a guard', light: 'was caught in the searchlight', laser: 'tripped a laser', floor: 'touched the electric floor' };
  const P = { v: null, ctx: null, L: null, run: null };
  const colorOf = (who) => (who === null || who === undefined ? '#f2efe6' : COLOR[who]);
  const runKey = (v) => `${v.seed}:${v.attempt}`;
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => (performance.now() - P.t0) / 1000; // seconds since this attempt began, about the same on both screens

  function startRun(v) {
    const sameLevel = P.L && P.L.seed === v.seed;
    P.run = runKey(v);
    if (!sameLevel) P.L = E.build(v.seed, v.level);
    const { you, opp } = P.ctx; const s = P.L.starts[opp];
    P.t0 = performance.now() - v.elapsed;
    P.me = M.newPlayer(P.L.starts[you]);
    P.mate = { x: s.x, y: s.y, tx: s.x, ty: s.y, ground: true };
    P.lifts = P.L.lifts.map((l) => l.y0);
    P.guards = E.newGuards(P.L, clock());
    P.planks = {}; P.sent = new Set(); P.active = new Set(); P.floor = 0; P.atExit = false; P.busted = false; P.seen = 0; P.acc = 0; P.cam = 0;
    C.release(); C.input.jump = false;
    if (sameLevel && v.caught) banner('🚨 LOCKDOWN!', `${v.caught.by === you ? 'You' : P.ctx.oppName} ${HOW[v.caught.how].replace(/^was/, v.caught.by === you ? 'were' : 'was')}`);
    else banner(`Level ${v.level}`, 'Get both keycards, then both reach the hatch');
    tip();
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function tip() {
    const t = document.querySelector('.tw-tip');
    if (t && P.L) t.textContent = `💡 ${P.L.tips[P.floor]}`;
  }
  const once = (key, action) => { if (!P.sent.has(key)) { P.sent.add(key); send(action); } };

  function caught(how) {
    P.busted = true; // freeze until the server announces the lockdown
    if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    send({ type: 'caught', how });
  }

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P; const t = clock();
    const mx = mate.x; const k = Math.hypot(mate.tx - mate.x, mate.ty - mate.y) > 3 ? 1 : 0.35;
    mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k;

    const active = new Set(v.latched);
    const at = { x: mate.tx, y: mate.ty, ground: mate.ground };
    for (const p of L.plates) if (M.pressing(me, ctx.you, p) || M.pressing(at, ctx.opp, p)) active.add(p.id);
    for (const id of L.weak) { // planks give way a moment after you land, then grow back
      const s = P.planks[id];
      if (s !== undefined) { P.planks[id] = s + TICK; if (s > PLANK_BACK) delete P.planks[id]; }
      if (!(P.planks[id] > PLANK_HOLD)) active.add(id);
    }
    P.active = active;
    for (const y of L.syncs) if (active.has(y.a) && active.has(y.b) && !v.latched.includes(y.id)) once(y.id, { type: 'latch', id: y.id });
    P.lifts = M.moveLifts(L, P.lifts, active, TICK);
    E.moveGuards(L, P.guards, active, t, TICK);
    if (P.busted) return;

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    M.step(L, me, ctx.you, { dir, jump: C.input.jump }, TICK, { active, lifts: P.lifts, partner: mate, partnerDx: mate.x - mx });
    C.input.jump = false;
    if (me.dead) return caught('floor');
    if (L.lasers.some((z) => E.laserHits(z, ctx.you, me))) return caught('laser');
    const byGuard = L.guards.some((g, i) => E.guardSees(g, P.guards[i], me));
    const byLight = L.lights.some((l) => E.lightSees(l, E.lightAt(l, t), me));
    P.seen = byGuard || byLight ? P.seen + TICK : Math.max(0, P.seen - TICK); // a blink of light is forgiven
    if (P.seen > 0.12) return caught(byGuard ? 'guard' : 'light');

    if (me.ground) {
      const f = L.floors.reduce((best, y, i) => (me.y >= y - 0.05 ? i : best), 0);
      if (f !== P.floor) { P.floor = f; tip(); }
      for (const b of L.buttons) if (!v.latched.includes(b.id) && M.touchingButton(me, b)) once(b.id, { type: 'latch', id: b.id });
      for (const s of L.slabs) if (s.weak && P.planks[s.need] === undefined && Math.abs(me.y - s.y) < 0.02 && M.overlap(me.x, me.x + SIZE, s.x, s.x + s.w)) P.planks[s.need] = 0;
    }
    if (!v.cards[ctx.you] && E.touchingCard(me, L.cards[ctx.you])) once('card', { type: 'card' });
    const out = M.inDoor(me, L);
    if (out !== P.atExit) { P.atExit = out; send({ type: 'exit', on: out }); }
  }

  let lastSend = 0; let lastMsg = '';
  function sendPos(now) {
    if (now - lastSend < 45) return;
    const p = [Math.round(P.me.x * 1000) / 1000, Math.round(P.me.y * 1000) / 1000, P.me.ground ? 1 : 0];
    const msg = p.join() + P.run;
    if (msg === lastMsg && now - lastSend < 400) return;
    lastMsg = msg; lastSend = now;
    P.ctx.live({ p, seed: P.v.seed, attempt: P.v.attempt });
  }

  // ---------------------------------------------------------------- Drawing
  function draw(canvas) {
    const g = canvas.getContext('2d');
    const { L, me, mate, ctx, v } = P; const t = clock();
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / W); }
    const u = canvas.width / W;
    const cam = Math.max(0, Math.min(L.H - VIEW_H, me.y - 7)); // follow the player up taller prisons
    P.cam += (cam - P.cam) * (Math.abs(cam - P.cam) > 8 ? 1 : 0.12);
    const X = (x) => x * u; const Y = (y) => (VIEW_H - (y - P.cam)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    // Brick wall background
    g.fillStyle = '#20262c'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#262d34';
    for (let r = Math.floor(P.cam); r <= P.cam + VIEW_H; r++) for (let c = 0; c < 7; c++) g.fillRect(X(c * 2 + (r % 2) + 0.05), Y(r + 0.95), 1.9 * u, 0.9 * u);
    // Your cell
    const s0 = L.starts; const cx = Math.min(s0[0].x, s0[1].x) - 0.15;
    for (let i = 0; i < 7; i++) box(cx + i * 0.33, 1, 0.07, 3, '#46515b');
    box(cx - 0.05, 3.9, 2.15, 0.12, '#46515b');

    // Searchlights and torch beams sit behind everything solid
    for (const l of L.lights) {
      const x = E.lightAt(l, t);
      const grad = g.createLinearGradient(0, Y(l.y + 5), 0, Y(l.y));
      grad.addColorStop(0, '#fff6b8cc'); grad.addColorStop(1, '#fff6b855');
      g.fillStyle = grad; g.beginPath();
      g.moveTo(X(x - 0.15), Y(l.y + 5)); g.lineTo(X(x + 0.15), Y(l.y + 5)); g.lineTo(X(x + E.BEAM), Y(l.y)); g.lineTo(X(x - E.BEAM), Y(l.y)); g.fill();
      box(x - 0.25, l.y + 4.75, 0.5, 0.25, '#cfd6dc');
      for (const c of l.covers) { box(c - 0.55, l.y, 1.1, 5, '#38424bdd'); box(c - 0.55, l.y + 1.6, 1.1, 0.1, '#56636e'); }
    }
    L.guards.forEach((q, i) => {
      const s = P.guards[i]; const ringing = P.active.has(q.id);
      box(q.booth - 0.65, q.y, 1.3, 1.9, ringing ? '#5a4a22' : '#2f3840'); box(q.booth - 0.75, q.y + 1.9, 1.5, 0.15, '#56636e');
      text('☎', q.booth, q.y + 2.4 + (ringing ? 0.08 * Math.sin(t * 40) : 0), 0.6, ringing ? '#ffd84d' : '#8896a3');
      if (!s.away) {
        const [a, b] = E.torch(q, s); const from = s.dir > 0 ? a : b; const to = s.dir > 0 ? b : a;
        g.fillStyle = '#fff6b866'; g.beginPath(); g.moveTo(X(from), Y(q.y + 0.95)); g.lineTo(X(to), Y(q.y + E.LIGHT_TOP)); g.lineTo(X(to), Y(q.y)); g.lineTo(X(from), Y(q.y + 0.7)); g.fill();
      }
      g.globalAlpha = s.away ? 0.45 : 1;
      round(s.x - 0.35, q.y, 0.7, 1.05, 0.12); g.fillStyle = '#7fae5a'; g.fill(); // guard
      box(s.x - 0.42, q.y + 1.0, 0.84, 0.16, '#33502a'); box(s.x - 0.28, q.y + 1.12, 0.56, 0.16, '#33502a');
      if (!s.away) box(s.x + s.dir * 0.18 - 0.05, q.y + 0.68, 0.1, 0.15, '#1c1426');
      g.globalAlpha = 1;
    });

    // Getaway hatch
    const d = L.door; const open = v.cards[0] && v.cards[1];
    g.save(); g.shadowColor = open ? '#5ee0a0' : '#ff5c5c'; g.shadowBlur = u * 0.4;
    round(d.x + 0.15, d.y, d.w - 0.3, d.h, 0.15); g.fillStyle = open ? '#5ee0a033' : '#2b1b20'; g.fill(); g.strokeStyle = open ? '#5ee0a0' : '#ff5c5c'; g.lineWidth = u * 0.1; g.stroke(); g.restore();
    text(open ? 'EXIT' : '🔒', d.x + d.w / 2, d.y + 1.9, 0.5, open ? '#5ee0a0' : '#ff8a8a');
    [0, 1].forEach((p) => { g.globalAlpha = v.exit[p] ? 1 : 0.25; box(d.x + 0.5 + p * 0.6, d.y + 0.95, 0.4, 0.4, COLOR[p]); g.globalAlpha = 1; });

    for (const s of L.solids) { box(s.x, s.y, s.w, s.h, '#5d6a75'); box(s.x, s.y + s.h - 0.1, s.w, 0.1, '#8795a1'); }
    for (const c of L.crates) { box(c.x, c.y, c.w, c.h, '#9a6b3f'); g.strokeStyle = '#6d4826'; g.lineWidth = u * 0.07; g.strokeRect(X(c.x + 0.04), Y(c.y + c.h - 0.04), (c.w - 0.08) * u, (c.h - 0.08) * u); }
    for (const s of L.spikes) { // electric floor
      box(s.x, s.y, s.w, 0.12, '#ffe14d'); g.strokeStyle = '#9fe8ff'; g.lineWidth = u * 0.05; g.beginPath();
      for (let i = 0; i <= s.w * 5; i++) g.lineTo(X(s.x + i / 5), Y(s.y + 0.15 + 0.3 * Math.abs(Math.sin(i * 12.9 + Math.floor(t * 14) * 7.7))));
      g.stroke();
    }
    for (const s of L.slabs) {
      const on = !s.need || P.active.has(s.need);
      const c = s.weak ? '#c98f4e' : '#c9d2da'; const wobble = s.weak && P.planks[s.need] < PLANK_HOLD ? 0.04 * Math.sin(t * 60) : 0;
      g.globalAlpha = on ? 1 : 0.3; round(s.x + wobble, s.y - 0.22, s.w, 0.22, 0.06);
      if (on) { g.fillStyle = c; g.fill(); } else { g.setLineDash([u * 0.2, u * 0.15]); g.strokeStyle = c; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); }
      g.globalAlpha = 1;
    }
    L.lifts.forEach((l, i) => {
      g.strokeStyle = '#ffffff22'; g.lineWidth = u * 0.06; g.beginPath(); g.moveTo(X(l.x + l.w / 2), Y(P.lifts[i])); g.lineTo(X(l.x + l.w / 2), Y(l.y1 + 1)); g.stroke();
      round(l.x, P.lifts[i] - 0.2, l.w, 0.25, 0.08); g.fillStyle = '#e8b84d'; g.fill();
    });
    for (const q of L.gates) {
      const isOpen = P.active.has(q.id); g.globalAlpha = isOpen ? 0.15 : 1;
      if (L.syncs.some((y) => y.id === q.id)) { box(q.x, q.y, q.w, q.h, '#7d8b98'); round(q.x + 0.1, q.y + 2.2, 0.4, 0.6, 0.1); g.fillStyle = '#ffd84d'; g.fill(); } else {
        for (let i = 0; i < 3; i++) box(q.x + 0.04 + i * 0.22, q.y, 0.09, q.h, '#aab6c0');
        box(q.x, q.y + 1.2, q.w, 0.12, '#aab6c0'); box(q.x, q.y + 3.4, q.w, 0.12, '#aab6c0');
      }
      g.globalAlpha = 1;
    }
    for (const z of L.lasers) {
      g.save(); g.shadowColor = COLOR[z.who]; g.shadowBlur = u * 0.4; g.globalAlpha = 0.75 + 0.25 * Math.sin(t * 20); box(z.x - 0.05, z.y, 0.1, z.h, COLOR[z.who]); g.restore();
      box(z.x - 0.15, z.y + z.h - 0.15, 0.3, 0.15, '#2b333a'); box(z.x - 0.15, z.y, 0.3, 0.12, '#2b333a');
    }
    for (const p of L.plates) {
      const down = P.active.has(p.id);
      round(p.x, p.y, p.w, down ? 0.08 : 0.18, 0.06); g.fillStyle = colorOf(p.who); g.fill();
      const icon = L.guards.some((q) => q.id === p.id) ? '☎' : L.syncs.some((y) => y.a === p.id || y.b === p.id) ? '🔑' : null;
      if (icon) { g.globalAlpha = down ? 0.35 : 0.9; text(icon, p.x + 0.5, p.y + 0.5, 0.42, '#ffd84d'); g.globalAlpha = 1; }
    }
    for (const b of L.buttons) {
      const down = v.latched.includes(b.id);
      box(b.x, b.y, b.w, 0.08, '#fff'); round(b.x + 0.12, b.y, b.w - 0.24, down ? 0.12 : 0.34, 0.1); g.fillStyle = down ? '#5ee0a0' : '#ff5c5c'; g.fill();
    }
    L.cards.forEach((c, i) => {
      if (v.cards[i]) return;
      const y = c.y + 0.3 + 0.06 * Math.sin(t * 3 + i);
      g.save(); g.shadowColor = COLOR[i]; g.shadowBlur = u * 0.4; round(c.x + 0.05, y, 0.7, 0.46, 0.08); g.fillStyle = COLOR[i]; g.fill(); g.restore();
      box(c.x + 0.05, y + 0.28, 0.7, 0.09, '#1c1426'); box(c.x + 0.13, y + 0.08, 0.2, 0.12, '#fff');
    });

    const inmate = (p, who, look) => { // a box in prison stripes
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      box(p.x + 0.02, p.y + 0.08, SIZE - 0.04, 0.08, '#ffffff66'); box(p.x + 0.02, p.y + 0.24, SIZE - 0.04, 0.08, '#ffffff66');
      round(p.x, p.y, SIZE, SIZE, 0.14); g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.2 + look * 0.08, p.y + 0.46, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.46, 0.1, 0.16, '#1c1426');
      if (v.cards[who]) box(p.x + 0.3, p.y + 0.84, 0.2, 0.13, '#fff');
    };
    inmate(mate, ctx.opp, Math.sign(Math.round((mate.tx - mate.x) * 20)));
    inmate(me, ctx.you, Math.sign(me.vx));
    text(P.seen > 0 || P.busted ? '❗' : '▼', me.x + SIZE / 2, me.y + 1.2 + 0.06 * Math.sin(t * 5), P.seen > 0 || P.busted ? 0.6 : 0.28, '#fff');
    // Where's my partner? Arrow at the edge when they're off the screen.
    const edge = mate.y > P.cam + VIEW_H ? 1 : mate.y + SIZE < P.cam ? -1 : 0;
    if (edge) text(edge > 0 ? '▲' : '▼', mate.x + SIZE / 2, edge > 0 ? P.cam + VIEW_H - 0.5 : P.cam + 0.5, 0.6, COLOR[ctx.opp]);
    if (P.busted) { g.fillStyle = `rgba(255,40,40,${0.18 + 0.12 * Math.sin(performance.now() / 60)})`; g.fillRect(0, 0, canvas.width, canvas.height); }
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.pb-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) {
      P.acc += dt;
      while (P.acc >= TICK) { P.acc -= TICK; tick(); }
      if (!P.busted) sendPos(now);
    }
    if (P.L) draw(canvas);
    requestAnimationFrame(frame);
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.prison.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.prison.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.prison = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      [P.mate.tx, P.mate.ty] = data.p; P.mate.ground = !!data.p[2];
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.pb')) {
        P.run = null; P.L = null;
        el.innerHTML = `<div class="tw pb">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="pb-cards"></span>
            <button class="tw-skip" title="Ask for a different prison"></button></div>
          <div class="tw-view"><canvas class="pb-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Back behind bars! 🚔</h2><p></p><button class="btn primary tw-again">Plan another escape ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== runKey(v)) startRun(v);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Level ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '🔓'.repeat(Math.max(0, v.chances)) + '🔒'.repeat(v.maxChances - Math.max(0, v.chances));
      el.querySelector('.pb-cards').innerHTML = [0, 1].map((i) => `<i class="${v.cards[i] ? 'got' : ''}" style="--c:${COLOR[i]}" title="${i ? 'Blue' : 'Pink'} keycard"></i>`).join('');
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} escaped <b>${v.level - 1}</b> prison${v.level === 2 ? '' : 's'} before you were locked up for good.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Caught for good — you reached level ${v.level} together 🚔`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — grab your keycard and get to the hatch together`;
    },
  };
})();
