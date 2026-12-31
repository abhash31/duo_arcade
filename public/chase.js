/* Rooftop Run — screen and partner syncing. Levels, obstacles and the police: chase-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.ChaseEngine; const C = window.BoxControls;
  const { SIZE, VIEW_W, VIEW_H } = E; const TICK = 1 / 60; const GRACE = 0.15;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => (performance.now() - P.t0) / 1000; // barrels and searchlights, the same for both of you
  const chase = () => (performance.now() - P.zero) / 1000; // where the police are on their route

  function startRun(v) {
    const newLevel = !P.L || P.L.seed !== v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (newLevel) { P.L = E.build(v.seed, v.level); P.cam = null; P.lit = {}; }
    P.t0 = performance.now() - v.elapsed; P.zero = performance.now() - v.chase;
    const at = E.starts(P.L, v.room); const s = at[P.ctx.opp];
    P.me = E.newPlayer(at[P.ctx.you]);
    P.mate = PartnerSync.make({ x: s.x, y: s.y }, P.mate);
    P.front = E.frontAt(P.L, chase(), v.latched);
    P.sent = new Set(); P.gone = false; P.acc = 0; P.here = v.room; P.tip = null; P.inVan = false; P.on = new Set(); P.seen = {}; P.planks = {}; P.alarm = 0; P.shout = null;
    C.input.jump = false;
    const fresh = E.newest(v.level);
    if (!newLevel && v.slip) { const who = v.slip.by === P.ctx.you ? 'You' : P.ctx.oppName; banner(v.slip.how === 'fell' ? 'Whoops! 💥' : 'Busted! 🚔', v.slip.how === 'fell' ? `${who} fell into the street` : `${who} got caught`); } else banner(`Level ${v.level}`, fresh ? `New: ${E.NAMES[fresh]}!` : 'Run to the van!');
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const buzz = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P; const { you, opp } = ctx;
    P.time = (P.time || 0) + TICK;
    PartnerSync.advance(mate, L, me);
    // The police: exactly on time, but a sudden gain (the alarm) is run, not teleported
    const goal = E.frontAt(L, chase(), v.latched); P.front = goal < P.front ? goal : Math.min(goal, P.front + 9 * TICK);
    if (P.gone) return; // waiting for the server to put us back at the flag

    const at = { x: mate.tx, y: mate.ty, ground: mate.tground };
    const held = [...E.pressed(L, me, you), ...E.pressed(L, at, opp)]; for (const id of held) P.seen[id] = P.time;
    for (const q of L.plates) if (P.time - (P.seen[q.id] ?? -9) < GRACE && !held.includes(q.id)) held.push(q.id);
    P.on = new Set([...held, ...v.latched, ...P.sent, ...E.crumble(L, P.planks, [me, at], TICK)]);

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    P.dir = dir;
    E.step(L, me, you, { dir, jump: C.input.jump }, TICK, { active: P.on, lifts: [], partner: mate, partnerDx: mate.dx, time: clock() });
    C.input.jump = false;
    if (me.hit) buzz(60);
    if (me.dead || E.caught(me, P.front)) {
      P.gone = true; buzz(80);
      send({ type: 'caught', how: me.dead ? 'fell' : 'police' });
      return;
    }
    if (P.time - P.alarm > 2 && E.spotted(L, me, clock())) { P.alarm = P.time; buzz(60); send({ type: 'seen' }); banner('Spotted! 🚁', 'The police are speeding up'); }
    for (const b of L.buttons) {
      if (v.latched.includes(b.id) || P.sent.has(b.id) || !E.touching(me, b)) continue;
      P.sent.add(b.id); buzz(30); send({ type: 'latch', id: b.id });
      if (b.drop) banner('Barricade! 🚧', `The police lose ${E.STALL} seconds`);
    }
    if (me.ground) {
      const i = L.rooms.findLastIndex((q) => me.x >= q.x - 0.2); // checkpoints
      if (i > P.here) { P.here = i; send({ type: 'flag', i }); }
    }
    const room = L.rooms.findLast((q) => me.x + SIZE >= q.x) || L.rooms[0];
    const tip = me.x > L.last - 1 ? 'There’s the van! Both of you, get in!' : room.tip;
    if (tip !== P.tip) { P.tip = tip; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${tip}`; }
    const inside = E.inVan(me, L);
    if (inside !== P.inVan) { P.inVan = inside; send({ type: 'van', on: inside }); }
  }

  const share = PartnerSync.sender();
  const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.v.seed, attempt: P.v.attempt });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const T = clock();
    const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W;
    // The camera looks ahead, but keeps a bit of what is behind you in view
    const want = { x: Math.max(-1, Math.min(L.end + 1 - VIEW_W, me.x + SIZE / 2 - 5.4)), y: me.y - 7.5 };
    if (!P.cam || Math.hypot(want.x - P.cam.x, want.y - P.cam.y) > 14) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.14; P.cam.y += (want.y - P.cam.y) * 0.08;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (VIEW_H - (y - P.cam.y)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const disc = (x, y, r, c) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, 7); g.fillStyle = c; g.fill(); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px Figtree, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, w = 0) => x + w > P.cam.x - 1 && x < P.cam.x + VIEW_W + 1;
    const tint = (c) => M.shift(c, L.hue);
    const gap = me.x + SIZE / 2 - P.front;

    // Night sky: a plain gradient
    const sky = g.createLinearGradient(0, 0, 0, canvas.height); sky.addColorStop(0, tint('#141a3a')); sky.addColorStop(0.65, tint('#2f3a78')); sky.addColorStop(1, tint('#4a4f94'));
    g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);

    // Searchlights come from high above
    for (const q of L.lights) {
      if (!seen(q.x0, q.x1 - q.x0)) continue;
      const x = E.sweep(q, T); const top = q.y + 11; const f = g.createLinearGradient(0, Y(top), 0, Y(q.y)); f.addColorStop(0, '#fff6c422'); f.addColorStop(1, '#fff6c4aa'); g.fillStyle = f;
      g.beginPath(); g.moveTo(X(x - 0.15), Y(top)); g.lineTo(X(x + 0.15), Y(top)); g.lineTo(X(x + E.BEAM), Y(q.y)); g.lineTo(X(x - E.BEAM), Y(q.y)); g.fill();
      round(x - 0.9, top, 1.8, 0.8, 0.4); g.fillStyle = '#0d1126'; g.fill(); box(x - 2.2, top + 0.2, 1.4, 0.2, '#0d1126'); const s = 1.5 * Math.cos(t * 40); box(x - Math.abs(s), top + 0.9, Math.abs(s) * 2, 0.08, '#aab2d8');
      disc(x + 0.6, top + 0.35, 0.12, Math.sin(t * 8) > 0 ? '#ff4d5e' : '#4d7bff');
    }

    // Buildings, crates and the street far below
    for (const s of L.solids) {
      if (!seen(s.x, s.w)) continue;
      if (s.crate) { box(s.x, s.y, s.w, s.h, '#a8764a'); g.strokeStyle = '#6e4a2c'; g.lineWidth = u * 0.08; g.strokeRect(X(s.x) + u * 0.04, Y(s.y + s.h) + u * 0.04, (s.w - 0.08) * u, (s.h - 0.08) * u); g.beginPath(); g.moveTo(X(s.x + 0.08), Y(s.y + 0.08)); g.lineTo(X(s.x + s.w - 0.08), Y(s.y + s.h - 0.08)); g.stroke(); continue; }
      box(s.x - 0.01, s.y, s.w + 0.02, s.h, tint(s.street ? '#0d1124' : '#232a55'));
      if (s.h === 1) box(s.x, s.y + 0.86, s.w, 0.14, tint('#8d99dd'));
      if (s.roof && s.w > 2) for (let wx = Math.ceil(s.x / 1.4) * 1.4; wx < s.x + s.w - 0.7; wx += 1.4) for (let k = 1; k < 7; k++) if (wx > s.x + 0.2 && Math.sin(wx * 12.9 + k * 78.2) > 0.35) box(wx, s.y + s.h - 0.6 - k * 1.5, 0.55, 0.75, tint('#3a4583')); // a few windows
    }
    for (const s of L.floors) if (seen(s.x, s.w)) box(s.x - 0.01, s.y - 0.16, s.w + 0.02, 0.16, tint('#8d99dd'));
    for (const s of L.spikes) if (seen(s.x, s.w)) for (let x = s.x + 0.4; x < s.x + s.w - 0.3; x += 1.1) box(x, s.y + 0.02, 0.5, 0.06, '#ffd16688');
    for (const q of L.lights) if (seen(q.x0, q.x1 - q.x0)) for (const c of q.covers) { box(c - 0.62, q.y, 0.1, 1.5, '#5b638f'); box(c + 0.52, q.y, 0.1, 1.5, '#5b638f'); round(c - 0.75, q.y + 1.4, 1.5, 1.1, 0.15); g.fillStyle = '#7a83b3'; g.fill(); }
    window.drawObstacles(g, L, { X, Y, u });

    for (const s of L.slabs) {
      if (!seen(s.x, s.w)) continue;
      const on = !s.need || P.on.has(s.need); const shake = s.weak && P.planks[s.need] < L.hold ? 0.04 * Math.sin(t * 60) : 0; round(s.x + shake, s.y - 0.28, s.w, 0.28, 0.08);
      if (!on) { g.setLineDash([u * 0.25, u * 0.2]); g.strokeStyle = '#ffffff55'; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); continue; }
      if (s.who !== null) { g.save(); g.shadowColor = COLOR[s.who]; g.shadowBlur = u * 0.5; g.fillStyle = COLOR[s.who]; g.fill(); g.restore(); } else { g.fillStyle = s.weak ? '#c98f4e' : '#f3f0ff'; g.fill(); }
    }
    for (const q of L.gates) {
      if (!seen(q.x, q.w)) continue;
      const on = P.on.has(q.id); const up = P.lit[q.id] = Math.max(0, Math.min(1, (P.lit[q.id] || 0) + (on ? 0.12 : -0.15)));
      g.globalAlpha = 1 - 0.8 * up; box(q.x, q.y + up * q.h, q.w, q.h * (1 - up), '#ffb84d'); for (let y = q.y + 0.3; y < q.y + q.h - 0.1; y += 0.7) if (y > q.y + up * q.h) box(q.x, y, q.w, 0.12, '#8a5a1a'); g.globalAlpha = 1;
    }
    for (const p of L.plates) if (seen(p.x, p.w)) { round(p.x, p.y, p.w, P.on.has(p.id) ? 0.07 : 0.18, 0.06); g.fillStyle = '#ffd166'; g.fill(); }
    for (const b of L.buttons) {
      if (!seen(b.x, b.w)) continue;
      const on = v.latched.includes(b.id) || P.sent.has(b.id);
      if (b.drop) { g.strokeStyle = '#ffd166'; g.lineWidth = u * 0.14; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(b.x + 0.4), Y(b.y + 0.05)); g.lineTo(X(b.x + (on ? 0.8 : 0.05)), Y(b.y + 0.75)); g.stroke(); disc(b.x + (on ? 0.8 : 0.05), b.y + 0.8, 0.17, on ? '#5ee0a0' : '#ffd166'); } else { box(b.x, b.y, b.w, 0.08, '#fff'); round(b.x + 0.12, b.y, b.w - 0.24, on ? 0.12 : 0.34, 0.1); g.fillStyle = on ? '#5ee0a0' : '#ff5c5c'; g.fill(); }
    }
    // Barricades and checkpoint flags
    L.rooms.forEach((q, i) => {
      if (q.drop && seen(q.x - 2, 3) && (v.latched.includes(q.drop) || P.sent.has(q.drop)) && P.front < q.x + 0.5) { for (let k = 0; k < 3; k++) { box(q.x + 0.05 + (k % 2) * 0.12, q.y + k * 0.85, 1, 0.8, k % 2 ? '#e8ecff' : '#ff8a4d'); } }
      if (!i || !seen(q.x)) return;
      const on = v.room >= i; const wave = on ? 0.06 * Math.sin(t * 5) : 0; box(q.x + 0.25, q.y, 0.08, 1.7, '#e8ecff'); g.fillStyle = on ? '#5ee0a0' : '#8890b5';
      g.beginPath(); g.moveTo(X(q.x + 0.33), Y(q.y + 1.7)); g.lineTo(X(q.x + 1.05), Y(q.y + 1.42 + wave)); g.lineTo(X(q.x + 0.33), Y(q.y + 1.12)); g.fill();
    });
    // Barrels
    for (const q of L.barrels) if (seen(q.x0, q.x1 - q.x0)) {
      round(q.x1 - 0.5, q.y, 1.1, 1.15, 0.12); g.fillStyle = '#12172f'; g.fill(); box(q.x0 - 0.4, q.y - 0.1, 0.9, 0.1, '#12172f');
      for (const x of E.barrelsAt(q, T)) { disc(x, q.y + E.BARREL, E.BARREL, '#d9843b'); const a = -x / E.BARREL; g.strokeStyle = '#7a4317'; g.lineWidth = u * 0.08; g.beginPath(); for (const k of [0, Math.PI / 2]) { g.moveTo(X(x + Math.cos(a + k) * 0.36), Y(q.y + E.BARREL - Math.sin(a + k) * 0.36)); g.lineTo(X(x - Math.cos(a + k) * 0.36), Y(q.y + E.BARREL + Math.sin(a + k) * 0.36)); } g.stroke(); }
    }
    // The getaway van
    if (seen(L.van.x, 5)) {
      const d = L.van; round(d.x, d.y + 0.35, d.w, 2, 0.25); g.fillStyle = '#5ee0a0'; g.fill(); round(d.x + d.w - 0.3, d.y + 0.35, 1.3, 1.3, 0.25); g.fill(); round(d.x + d.w + 0.1, d.y + 0.95, 0.7, 0.6, 0.12); g.fillStyle = '#d8f6ff'; g.fill(); round(d.x + 0.25, d.y + 0.45, 2.5, 1.7, 0.15); g.fillStyle = '#16382b'; g.fill();
      for (const x of [0.8, 3.7]) { disc(d.x + x, d.y + 0.36, 0.4, '#11152b'); disc(d.x + x, d.y + 0.36, 0.16, '#9aa3cc'); }
      text('GET IN!', d.x + d.w / 2, d.y + 2.85 + 0.08 * Math.sin(t * 5), 0.5, '#fff');
    }

    // The police: three officers running over the roofs
    for (let k = 2; k >= 0; k--) {
      const x = P.front - SIZE / 2 - k * 1.05; if (!seen(x, 1)) continue;
      const y = E.roofAt(L, x + SIZE / 2) + Math.abs(Math.sin(t * 11 + k * 1.3)) * 0.14;
      round(x, y, SIZE, SIZE, 0.14); g.fillStyle = '#26356e'; g.fill(); g.strokeStyle = '#9db2ff'; g.lineWidth = u * 0.05; g.stroke();
      box(x - 0.06, y + SIZE - 0.08, SIZE + 0.16, 0.12, '#0f1733'); round(x + 0.08, y + SIZE, SIZE - 0.16, 0.24, 0.08); g.fillStyle = '#0f1733'; g.fill(); disc(x + SIZE / 2, y + SIZE + 0.1, 0.07, '#ffd166');
      box(x + 0.32, y + 0.42, 0.1, 0.16, '#fff'); box(x + 0.6, y + 0.42, 0.1, 0.16, '#fff');
      disc(x + SIZE / 2, y + SIZE + 0.36, 0.09, Math.sin(t * 12 + k * 2) > 0 ? '#ff4d5e' : '#4d7bff');
    }
    if (gap < 9) { const a = Math.min(0.32, (9 - gap) / 24); const f = g.createLinearGradient(0, 0, canvas.width * 0.4, 0); f.addColorStop(0, Math.sin(t * 9) > 0 ? '#ff3b4e' : '#3b6bff'); f.addColorStop(1, '#00000000'); g.globalAlpha = a; g.fillStyle = f; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; } // flashing lights when they're close

    const runner = (p, who, look, ground, tumble) => {
      g.save(); if (tumble) { g.translate(X(p.x + SIZE / 2), Y(p.y + SIZE / 2)); g.rotate(-t * 14); g.translate(-X(p.x + SIZE / 2), -Y(p.y + SIZE / 2)); }
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill(); g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.2 + look * 0.08, p.y + 0.42, 0.1, ground ? 0.16 : 0.22, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.42, 0.1, ground ? 0.16 : 0.22, '#1c1426'); g.restore();
    };
    runner(mate, ctx.opp, Math.sign(mate.dir), mate.ground);
    runner(me, ctx.you, Math.sign(Math.round(me.vx)), me.ground, me.stun > 0);
    text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff');
    if (!seen(mate.x, -0.5)) { const right = mate.x > me.x; text(right ? '▶' : '◀', P.cam.x + (right ? VIEW_W - 0.6 : 0.6), Math.max(P.cam.y + 2, Math.min(P.cam.y + VIEW_H - 3, mate.y + 0.4)), 0.6, COLOR[ctx.opp]); }

    // The whole level as a bar at the top: police, both of you, and the van
    const full = L.van.x + 1; const bar = (x) => u * (0.9 + 11.8 * Math.max(0, Math.min(1, x / full))); const y = u * 0.75;
    g.fillStyle = '#0b0f22aa'; g.beginPath(); g.roundRect(u * 0.4, u * 0.3, u * 13.2, u * 0.9, u * 0.45); g.fill();
    g.fillStyle = '#ffffff33'; g.fillRect(bar(0), y - u * 0.05, bar(full) - bar(0), u * 0.1); g.fillStyle = '#ff5c6e'; g.fillRect(bar(0), y - u * 0.05, bar(P.front) - bar(0), u * 0.1);
    const spot = (x, c, r) => { g.beginPath(); g.arc(bar(x), y, u * r, 0, 7); g.fillStyle = c; g.fill(); };
    spot(mate.x, COLOR[ctx.opp], 0.2); spot(me.x, COLOR[ctx.you], 0.24); g.font = `${u * 0.55}px Figtree, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🚓', bar(P.front), y); g.fillText('🚐', bar(full) + u * 0.35, y);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.ch-canvas');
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
    try { b = Number(localStorage.getItem('duo.chase.level')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.chase.level', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.chase = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      PartnerSync.receive(P.mate, data, performance.now());
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.ch-canvas')) {
        P.run = null; P.L = null; P.cam = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span>
            <button class="tw-skip" title="Ask for a different level"></button></div>
          <div class="tw-view"><canvas class="ch-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Busted! 🚔</h2><p></p><button class="btn primary tw-again">Run again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      else { // the police may have been shaken off less far than we thought, or been alarmed. Ignore tiny differences in delivery time.
        const zero = performance.now() - v.chase; if (Math.abs(zero - P.zero) > 120) P.zero = zero;
      }
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Level ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>level ${v.level}</b>.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached level ${v.level} together 🚨`;
      return `You’re the <b style="color:var(--p${ctx.you})">${ctx.you ? 'blue' : 'pink'}</b> box — outrun the police and get into the van together`;
    },
  };
})();
