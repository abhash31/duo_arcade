/* Lights Out — screen and partner syncing. Movement: tower-engine.js, caves and light: lights-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.LightsEngine; const C = window.BoxControls;
  const { SIZE } = E;
  const VIEW_W = 11; const VIEW_H = (VIEW_W * 19) / 14; const TICK = 1 / 60;
  const GRACE = 0.2; // a ledge lingers this long after the light changes, which also hides network lag
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const lantern = () => E.mid(P.v.lamp === P.ctx.you ? P.me : P.mate);

  function startRun(v) {
    const newCave = !P.L || P.L.seed !== v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (newCave) P.L = E.build(v.seed, v.cave);
    const s = P.L.starts[P.ctx.opp];
    P.me = M.newPlayer(P.L.starts[P.ctx.you]);
    P.mate = { x: s.x, y: s.y, tx: s.x, ty: s.y, ground: true };
    P.on = new Set(); P.seen = {}; P.sent = new Set(); P.loose = true; P.passes = v.passes; P.dark = 0; P.gone = false; P.atExit = false;
    P.room = null; P.acc = 0; P.time = 0; P.cam = null;
    C.input.jump = false;
    if (!newCave && v.slip) {
      const you = v.slip.by === P.ctx.you;
      banner('Lights out! 💀', `${you ? 'You' : P.ctx.oppName} ${v.slip.how === 'shade' ? (you ? 'were grabbed by a shade' : 'was grabbed by a shade') : 'fell on the spikes'}`);
    } else banner(`Cave ${v.cave}`, 'Walk into your partner to hand over the lantern');
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const once = (key, action) => { if (!P.sent.has(key)) { P.sent.add(key); send(action); } };
  function slip(how) {
    P.gone = true;
    if (navigator.vibrate) navigator.vibrate(80);
    send({ type: 'slip', how });
  }

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P;
    P.time += TICK;
    const mx = mate.x; const k = Math.hypot(mate.tx - mate.x, mate.ty - mate.y) > 3 ? 1 : 0.35;
    mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k;

    const at = { x: mate.tx, y: mate.ty, ground: mate.ground };
    const held = L.plates.filter((q) => M.pressing(me, ctx.you, q) || M.pressing(at, ctx.opp, q)).map((q) => q.id);
    const on = E.activeSet(L, lantern(), held, v.latched);
    for (const s of L.slabs) if (s.kind) { if (on.has(s.need)) P.seen[s.need] = P.time; else if (P.time - (P.seen[s.need] ?? -9) < GRACE) on.add(s.need); }
    P.on = on;
    if (P.gone) return;

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    M.step(L, me, ctx.you, { dir, jump: C.input.jump }, TICK, { active: on, lifts: [], partner: mate, partnerDx: mate.x - mx });
    C.input.jump = false;
    if (me.dead) return slip('spikes');
    P.dark = E.inShade(L, me, lantern()) ? P.dark + TICK : 0;
    if (P.dark > 0.35) return slip('shade');

    if (v.passes !== P.passes) { P.passes = v.passes; P.loose = false; }
    if (E.apart(me, mate)) P.loose = true;
    else if (P.loose && v.lamp === ctx.you && E.touching(me, mate)) once(`pass${v.passes}`, { type: 'pass', n: v.passes });
    if (me.ground) for (const b of L.buttons) if (!v.latched.includes(b.id) && M.touchingButton(me, b)) once(b.id, { type: 'switch', id: b.id });
    const room = L.rooms.findLast((q) => me.x + SIZE > q.x - 1) || L.rooms[0];
    if (room !== P.room) { P.room = room; const t = document.querySelector('.tw-tip'); if (t) t.textContent = `💡 ${room.tip}`; }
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
  const shadeCanvas = document.createElement('canvas');
  function draw(canvas, now) {
    const { L, me, mate, ctx, v } = P; const t = now / 1000;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W;
    const want = { x: Math.max(0, Math.min(L.end + 1 - VIEW_W, me.x + SIZE / 2 - VIEW_W / 2)), y: me.y - 5.2 };
    if (!P.cam) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.15; P.cam.y += (want.y - P.cam.y) * 0.08;
    let g = canvas.getContext('2d');
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (VIEW_H - (y - P.cam.y)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, w) => x + w > P.cam.x - 1 && x < P.cam.x + VIEW_W + 1;

    // The cave, fully lit
    g.fillStyle = '#6a5242'; g.fillRect(0, 0, canvas.width, canvas.height);
    for (const s of L.solids) if (seen(s.x, s.w)) box(s.x - 0.01, s.y, s.w + 0.02, s.h, '#33262b');
    for (const s of L.floors) if (seen(s.x, s.w)) box(s.x, s.y - 0.12, s.w, 0.12, '#c79a63');
    for (const s of L.solids) if (s.h < 10 && seen(s.x, s.w)) box(s.x, s.y + s.h - 0.12, s.w, 0.12, '#c79a63');
    for (const s of L.spikes) {
      if (!seen(s.x, s.w)) continue;
      g.fillStyle = '#ff5c5c'; const n = Math.round(s.w * 2); const w = s.w / n;
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.45)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); }
    }
    for (const s of L.slabs) {
      if (!seen(s.x, s.w) || s.kind === 'dark') continue;
      const on = !s.need || P.on.has(s.need);
      round(s.x, s.y - 0.28, s.w, 0.28, 0.1);
      if (on) { g.fillStyle = s.kind ? '#ffd84d' : '#e9e2ff'; g.fill(); } else if (!s.kind) { g.setLineDash([u * 0.2, u * 0.15]); g.strokeStyle = '#e9e2ff88'; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); }
    }
    for (const q of L.gates) {
      g.globalAlpha = P.on.has(q.id) ? 0.15 : 1;
      for (let i = 0; i < 3; i++) box(q.x + 0.05 + i * 0.2, q.y, 0.1, q.h, '#ffb84d');
      for (let i = 0; i < 7; i++) box(q.x, q.y + 0.4 + i, q.w, 0.12, '#ffb84d');
      g.globalAlpha = 1;
    }
    for (const p of L.plates) { round(p.x, p.y, p.w, P.on.has(p.id) ? 0.08 : 0.18, 0.06); g.fillStyle = '#fff'; g.fill(); }
    for (const b of L.buttons) {
      const down = v.latched.includes(b.id);
      box(b.x, b.y, b.w, 0.08, '#fff'); round(b.x + 0.12, b.y, b.w - 0.24, down ? 0.12 : 0.34, 0.1); g.fillStyle = down ? '#5ee0a0' : '#ff5c5c'; g.fill();
    }
    const walker = (p, who, look) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.05; g.stroke();
      box(p.x + 0.2 + look * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.42, 0.1, 0.16, '#1c1426');
    };
    walker(mate, ctx.opp, Math.sign(Math.round((mate.tx - mate.x) * 20)));
    walker(me, ctx.you, Math.sign(me.vx));

    // Darkness, with a hole burnt in it by the lantern and a faint glow around each of you
    const c = lantern(); const d = shadeCanvas; const main = g;
    if (d.width !== canvas.width || d.height !== canvas.height) { d.width = canvas.width; d.height = canvas.height; }
    const k = d.getContext('2d');
    k.globalCompositeOperation = 'source-over'; k.clearRect(0, 0, d.width, d.height); k.fillStyle = 'rgba(8,6,16,0.96)'; k.fillRect(0, 0, d.width, d.height);
    k.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const q = k.createRadialGradient(X(x), Y(y), r * u * 0.55, X(x), Y(y), r * u); q.addColorStop(0, `rgba(0,0,0,${a})`); q.addColorStop(1, 'rgba(0,0,0,0)');
      k.fillStyle = q; k.beginPath(); k.arc(X(x), Y(y), r * u, 0, 7); k.fill();
    };
    hole(c.x, c.y, E.LIGHT + 0.06 * Math.sin(t * 9), 1);
    for (const p of [me, mate]) hole(p.x + SIZE / 2, p.y + SIZE / 2, 1.3, 0.75);
    main.drawImage(d, 0, 0);

    // Things that glow by themselves
    for (const s of L.slabs) {
      if (!s.kind || !seen(s.x, s.w)) continue;
      const on = P.on.has(s.need);
      if (s.kind === 'light') { if (!on) { g.globalAlpha = 0.35; for (let i = 0; i < 3; i++) box(s.x + s.w * (0.2 + i * 0.3), s.y - 0.16, 0.08, 0.08, '#ffd84d'); g.globalAlpha = 1; } continue; }
      const col = s.who === null ? '#a98bff' : COLOR[s.who];
      round(s.x, s.y - 0.28, s.w, 0.28, 0.1);
      if (on) { g.save(); g.shadowColor = col; g.shadowBlur = u * 0.5; g.fillStyle = col; g.fill(); g.restore(); } else { g.setLineDash([u * 0.15, u * 0.15]); g.strokeStyle = `${col}99`; g.lineWidth = u * 0.04; g.stroke(); g.setLineDash([]); }
    }
    for (const s of L.suns) {
      const lit = P.on.has(s.id) && Math.hypot(c.x - s.x, c.y - s.y) < E.SUN;
      g.save(); g.shadowColor = '#ffd84d'; g.shadowBlur = u * (lit ? 0.8 : 0.2); g.fillStyle = lit ? '#fff2a8' : '#8a7430';
      g.beginPath(); g.moveTo(X(s.x), Y(s.y + 0.55)); g.lineTo(X(s.x + 0.3), Y(s.y)); g.lineTo(X(s.x), Y(s.y - 0.4)); g.lineTo(X(s.x - 0.3), Y(s.y)); g.fill(); g.restore();
    }
    for (const s of L.shades) { // eyes that keep out of the light
      for (let i = 0; i < s.w * 1.4; i++) {
        const x = s.x + 0.4 + ((i * 1.7 + Math.sin(t * 0.7 + i * 5) * 0.4) % (s.w - 0.6)); const y = s.y + 0.7 + ((i * 1.3) % 2.6) + 0.1 * Math.sin(t * 2 + i);
        if (Math.hypot(x - c.x, y - c.y) < E.LIGHT || (t * 0.4 + i * 0.37) % 1 > 0.93) continue;
        box(x - 0.16, y, 0.1, 0.13, '#ff4d6d'); box(x + 0.08, y, 0.1, 0.13, '#ff4d6d');
      }
    }
    const o = L.door;
    g.save(); g.shadowColor = '#5ee0a0'; g.shadowBlur = u * 0.6; round(o.x + 0.2, o.y, o.w - 0.4, o.h, 0.7); g.fillStyle = '#5ee0a033'; g.fill(); g.strokeStyle = '#5ee0a0'; g.lineWidth = u * 0.08; g.stroke(); g.restore();
    [0, 1].forEach((p) => { g.globalAlpha = v.exit[p] ? 1 : 0.3; box(o.x + 0.5 + p * 0.6, o.y + 1.4, 0.4, 0.4, COLOR[p]); g.globalAlpha = 1; });
    const lx = c.x + (c.x > (me.x + mate.x) / 2 + 0.4 ? 0.68 : -0.68); // the lantern itself
    g.save(); g.shadowColor = '#ffb84d'; g.shadowBlur = u * 0.8; round(lx - 0.15, c.y - 0.2, 0.3, 0.38, 0.08); g.fillStyle = '#ffe08a'; g.fill(); g.restore();
    box(lx - 0.18, c.y + 0.18, 0.36, 0.07, '#a8763a');
    text(P.dark > 0.05 ? '❗' : '▼', me.x + SIZE / 2, me.y + 1.15 + 0.05 * Math.sin(t * 5), P.dark > 0.05 ? 0.5 : 0.24, '#fff');
    const mc = mate.x + SIZE / 2; const side = mc < P.cam.x ? -1 : mc > P.cam.x + VIEW_W ? 1 : 0; // where's my partner?
    if (side) text(side < 0 ? '◀' : '▶', side < 0 ? P.cam.x + 0.4 : P.cam.x + VIEW_W - 0.4, Math.max(P.cam.y + 1, Math.min(P.cam.y + VIEW_H - 1, mate.y + 0.4)), 0.5, COLOR[ctx.opp]);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.lo-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) {
      P.acc += dt;
      while (P.acc >= TICK) { P.acc -= TICK; tick(); }
      if (!P.gone) sendPos(now);
    }
    if (P.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.lights.best')) || 0; if (v.cave > b) { b = v.cave; localStorage.setItem('duo.lights.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.lights = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      [P.mate.tx, P.mate.ty] = data.p; P.mate.ground = !!data.p[2];
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.lo-canvas')) {
        P.run = null; P.L = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="lo-lamp"></span>
            <button class="tw-skip" title="Ask for a different cave"></button></div>
          <div class="tw-view"><canvas class="lo-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>The lantern went out 🕯️</h2><p></p><button class="btn primary tw-again">Light it again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Cave ${v.cave}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.lo-lamp').innerHTML = `🏮 <b style="color:${COLOR[v.lamp]}">${v.lamp === ctx.you ? 'You' : esc(ctx.oppName)}</b>`;
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} made it to <b>cave ${v.cave}</b>.<br>Best on this device: cave ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached cave ${v.cave} together 🕯️`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — share the lantern and reach the exit together`;
    },
  };
})();
