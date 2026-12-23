/* Flood Escape — screen and partner syncing. Movement: tower-engine.js, levels and water: flood-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.FloodEngine; const C = window.BoxControls;
  const { W, SIZE, VIEW_H } = E;
  const TICK = 1 / 60; const BREATH = 1.5; // seconds you can stay under
  const PLANK_HOLD = 0.7; const PLANK_BACK = 2.2; // rotten planks: when they drop, and when they're back
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null };
  const colorOf = (who) => (who === null || who === undefined ? '#e4eef2' : COLOR[who]);
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => (performance.now() - P.t0) / 1000; // seconds since this attempt began, about the same on both screens

  function startRun(v) {
    const sameLevel = P.L && P.L.seed === v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (!sameLevel) P.L = E.build(v.seed, v.level);
    const { you, opp } = P.ctx; const s = P.L.starts[opp];
    P.t0 = performance.now() - v.elapsed;
    P.me = M.newPlayer(P.L.starts[you]);
    P.mate = PartnerSync.make({ x: s.x, y: s.y }, P.mate);
    P.lifts = P.L.lifts.map((l) => l.y0);
    P.planks = {}; P.water = E.START; P.air = BREATH; P.sent = new Set(); P.active = new Set(); P.floor = -1; P.atExit = false; P.gone = false; P.acc = 0; P.cam = 0;
    C.input.jump = false;
    if (sameLevel && v.drowned !== null) banner('Glub glub… 🫧', `${v.drowned === you ? 'You' : P.ctx.oppName} ran out of air. Back to the bottom!`);
    else banner(`Level ${v.level}`, 'The water is already rising. Go!');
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
    const { L, me, mate, ctx, v } = P;

    P.water = E.waterAt(L, clock());
    const active = new Set([...v.latched, ...P.sent]); // rope ladders that are down
    for (const id of L.weak) { // planks give way a moment after you land, then come back
      const s = P.planks[id];
      if (s !== undefined) { P.planks[id] = s + TICK; if (s > PLANK_BACK) delete P.planks[id]; }
      if (!(P.planks[id] > PLANK_HOLD)) active.add(id);
    }
    P.active = active;
    P.lifts = M.glide(L, clock());
    PartnerSync.advance(mate, L, me);
    if (P.gone) return;

    const deep = P.water - me.y; // how much of you is under water
    const dir = ((C.input.right ? 1 : 0) - (C.input.left ? 1 : 0)) * (deep > 0.35 ? 0.6 : 1); // wading is slow
    P.dir = dir;
    M.step(L, me, ctx.you, { dir, jump: C.input.jump }, TICK, { active, lifts: P.lifts, partner: mate, partnerDx: mate.dx });
    C.input.jump = false;
    P.air = deep > SIZE ? P.air - TICK : Math.min(BREATH, P.air + 2 * TICK);
    if (P.air <= 0) {
      P.gone = true;
      if (navigator.vibrate) navigator.vibrate([60, 40, 60]);
      send({ type: 'drown' });
      return;
    }
    if (me.ground) {
      const f = L.floors.reduce((best, y, i) => (me.y >= y - 0.05 ? i : best), 0);
      if (f !== P.floor) { P.floor = f; const t = document.querySelector('.tw-tip'); if (t) t.textContent = `💡 ${L.tips[f]}`; }
      for (const b of L.buttons) if (!v.latched.includes(b.id) && M.touchingButton(me, b)) once(b.id, { type: 'latch', id: b.id });
      for (const s of L.slabs) if (s.weak && P.planks[s.need] === undefined && Math.abs(me.y - s.y) < 0.02 && M.overlap(me.x, me.x + SIZE, s.x, s.x + s.w)) P.planks[s.need] = 0;
    }
    const out = M.inDoor(me, L);
    if (out !== P.atExit) { P.atExit = out; send({ type: 'exit', on: out }); }
  }

  const share = PartnerSync.sender();
  const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.v.seed, attempt: P.v.attempt });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000;
    const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / W); }
    const u = canvas.width / W;
    const cam = Math.max(0, Math.min(L.H - VIEW_H, me.y - 7));
    P.cam += (cam - P.cam) * (Math.abs(cam - P.cam) > 8 ? 1 : 0.12);
    const X = (x) => x * u; const Y = (y) => (VIEW_H - (y - P.cam)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    // Plain background that gets lighter towards the airlock
    const tone = (rgb) => M.tone(rgb, L.hue); const wall = M.shift('#4c6a78', L.hue); const rim = M.shift('#86abb9', L.hue); const rivet = M.shift('#34505c', L.hue);
    const shade = (y) => { const h = Math.max(0, Math.min(1, y / L.H)); return tone([14 + h * 34, 30 + h * 44, 40 + h * 48]); };
    const bg = g.createLinearGradient(0, canvas.height, 0, 0); bg.addColorStop(0, shade(P.cam)); bg.addColorStop(1, shade(P.cam + VIEW_H));
    g.fillStyle = bg; g.fillRect(0, 0, canvas.width, canvas.height);

    // Airlock
    const d = L.door;
    g.save(); g.shadowColor = '#5ee0a0'; g.shadowBlur = u * 0.5; round(d.x + 0.1, d.y, d.w - 0.2, d.h, 0.9); g.fillStyle = '#5ee0a02e'; g.fill(); g.strokeStyle = '#5ee0a0'; g.lineWidth = u * 0.12; g.stroke(); g.restore();
    text('EXIT', d.x + d.w / 2, d.y + 1.85, 0.42, '#5ee0a0');
    [0, 1].forEach((p) => { g.globalAlpha = v.exit[p] ? 1 : 0.25; box(d.x + 0.5 + p * 0.6, d.y + 0.9, 0.4, 0.4, COLOR[p]); g.globalAlpha = 1; });

    for (const s of L.solids) { box(s.x, s.y, s.w, s.h, wall); box(s.x, s.y + s.h - 0.12, s.w, 0.12, rim); }
    for (let y = Math.floor(P.cam); y <= P.cam + VIEW_H; y++) { box(0.42, y + 0.45, 0.16, 0.16, rivet); box(W - 0.58, y + 0.45, 0.16, 0.16, rivet); } // rivets
    for (const s of L.slabs) {
      const on = !s.need || P.active.has(s.need); const c = s.weak ? '#c98f4e' : colorOf(s.who);
      if (s.rope) { // a rope ladder, rolled up on the shelf until somebody gets there
        const b = L.buttons.find((q) => q.id === s.need); const x = s.x + s.w / 2; g.globalAlpha = on ? 1 : 0.25;
        for (const dx of [-0.35, 0.35]) box(x + dx - 0.04, b.rope.y + 0.1, 0.08, 3, '#e3c08a');
        for (let k = 0; k < 6; k++) box(x - 0.4, b.rope.y + 0.4 + k * 0.5, 0.8, 0.1, '#e3c08a');
        g.globalAlpha = 1; continue;
      }
      round(s.x + (s.weak && P.planks[s.need] < PLANK_HOLD ? 0.04 * Math.sin(t * 60) : 0), s.y - 0.24, s.w, 0.24, 0.08);
      if (on) { g.fillStyle = c; g.fill(); } else { g.globalAlpha = 0.4; g.setLineDash([u * 0.2, u * 0.15]); g.strokeStyle = c; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    }
    window.drawObstacles(g, L, { X, Y, u });
    L.lifts.forEach((l, i) => {
      g.strokeStyle = '#ffffff2a'; g.lineWidth = u * 0.06; g.beginPath(); g.moveTo(X(l.x + l.w / 2), Y(l.y0)); g.lineTo(X(l.x + l.w / 2), Y(l.y1)); g.stroke();
      round(l.x, P.lifts[i] - 0.2, l.w, 0.25, 0.08); g.fillStyle = '#ffb84d'; g.fill();
    });
    const sailor = (p, who, look) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.2 + look * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426');
    };
    sailor(mate, ctx.opp, Math.sign(mate.dir));
    sailor(me, ctx.you, Math.sign(me.vx));

    // Water, in front of everything
    const top = P.water;
    if (top > P.cam - 1) {
      g.beginPath(); g.moveTo(0, canvas.height + 2);
      for (let i = 0; i <= 28; i++) g.lineTo((i / 28) * canvas.width, Y(top + 0.09 * Math.sin(i * 0.9 + t * 3) + 0.05 * Math.sin(i * 2.1 - t * 2)));
      g.lineTo(canvas.width, canvas.height + 2); g.fillStyle = 'rgba(40,140,220,0.55)'; g.fill();
      g.fillStyle = 'rgba(255,255,255,0.4)';
      for (let i = 0; i < 12; i++) { const y = P.cam + ((i * 1.7 + t * (0.6 + (i % 3) * 0.3)) % Math.max(0.5, top - P.cam)); if (y < top - 0.2) { g.beginPath(); g.arc(X(1.2 + ((i * 3.7) % 11.6)), Y(y), u * (0.05 + (i % 3) * 0.03), 0, 7); g.fill(); } }
    } else { // still below the screen: show how close it is
      text(`🌊 ${Math.max(1, Math.round(me.y - top))}m`, W / 2, P.cam + 0.45, 0.5, me.y - top < 9 ? '#ffb3a8' : '#bfe3ff');
    }
    if (P.air < BREATH) { box(me.x - 0.1, me.y + 1.05, 1, 0.16, '#00000088'); box(me.x - 0.1, me.y + 1.05, Math.max(0, P.air / BREATH), 0.16, P.air < 0.6 ? '#ff5c5c' : '#9fe0ff'); } else text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff');
    const edge = mate.y > P.cam + VIEW_H ? 1 : mate.y + SIZE < P.cam ? -1 : 0; // where's my partner?
    if (edge) text(edge > 0 ? '▲' : '▼', mate.x + SIZE / 2, edge > 0 ? P.cam + VIEW_H - 0.5 : P.cam + 0.5, 0.6, COLOR[ctx.opp]);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.fe-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) {
      P.acc += dt;
      while (P.acc >= TICK) { P.acc -= TICK; tick(); }
      if (!P.gone) sendPos();
    }
    if (P.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.flood.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.flood.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.flood = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      PartnerSync.receive(P.mate, data, performance.now());
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.fe-canvas')) {
        P.run = null; P.L = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span>
            <button class="tw-skip" title="Ask for a different level"></button></div>
          <div class="tw-view"><canvas class="fe-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>The sea wins this time 🌊</h2><p></p><button class="btn primary tw-again">Dive again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Level ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} escaped <b>${v.level - 1}</b> level${v.level === 2 ? '' : 's'}.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached level ${v.level} together 🌊`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — get to the airlock together`;
    },
  };
})();
