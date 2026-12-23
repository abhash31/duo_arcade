/* Tied Together — screen and partner syncing. Rope physics and random levels: tied-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.TiedEngine; const C = window.BoxControls;
  const { SIZE, VIEW_W, VIEW_H } = E; const TICK = 1 / 60; const GRACE = 0.15;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => (performance.now() - P.t0) / 1000; // the blades run on the same clock for both of you

  function startRun(v) {
    const newLevel = !P.L || P.L.seed !== v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (newLevel) { P.L = E.build(v.seed, v.level); P.cam = null; P.lit = {}; }
    P.t0 = performance.now() - v.elapsed;
    const at = E.starts(P.L, v.room); const s = at[P.ctx.opp];
    P.me = E.newPlayer(at[P.ctx.you]);
    P.mate = PartnerSync.make({ x: s.x, y: s.y }, P.mate);
    P.sent = new Set(); P.gone = false; P.acc = 0; P.here = v.room; P.tip = null; P.atDoor = false; P.on = new Set(); P.seen = {};
    C.input.jump = false;
    if (!newLevel && v.slip) banner('Whoops! 💥', `${v.slip.by === P.ctx.you ? 'You' : P.ctx.oppName} ${v.slip.how === 'blade' ? 'touched a blade' : 'fell into the thorns'}`);
    else banner(`Level ${v.level}`, 'Find both keys, then the door');
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const once = (key, action) => { if (!P.sent.has(key)) { P.sent.add(key); send(action); if (navigator.vibrate) navigator.vibrate(30); } };

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P; const { you, opp } = ctx;
    P.time = (P.time || 0) + TICK;
    PartnerSync.advance(mate, L, me);
    if (P.gone) return; // waiting for the server to put us back at the flag

    const at = { x: mate.tx, y: mate.ty, ground: mate.tground };
    const mine = [v.keys[0] || P.sent.has('key0'), v.keys[1] || P.sent.has('key1')];
    const held = [...E.pressed(L, me, you), ...E.pressed(L, at, opp)]; for (const id of held) P.seen[id] = P.time;
    for (const q of L.plates) if (P.time - (P.seen[q.id] ?? -9) < GRACE && !held.includes(q.id)) held.push(q.id);
    P.on = E.openSet(mine, v.latched, held);

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    P.dir = dir;
    E.step(L, me, you, { dir, jump: C.input.jump, hold: C.input.hold }, TICK, { active: P.on, lifts: [], partner: mate, partnerDx: mate.dx });
    C.input.jump = false;
    const blade = !me.dead && E.cut(L, me, clock());
    if (me.dead || blade) {
      P.gone = true;
      if (navigator.vibrate) navigator.vibrate(80);
      send({ type: 'slip', how: blade ? 'blade' : 'thorns' });
      return;
    }
    if (L.keys[you] && !mine[you] && E.touching(me, L.keys[you])) { once(`key${you}`, { type: 'key' }); banner('Got your key! 🔑', mine[opp] ? 'That’s both. To the door!' : `Now ${ctx.oppName} needs theirs`); }
    for (const b of L.buttons) if (!v.latched.includes(b.id) && E.touching(me, b)) once(b.id, { type: 'latch', id: b.id });
    if (me.ground) {
      const i = L.rooms.findLastIndex((q) => me.x >= q.x - 0.2); // checkpoints
      if (i > P.here) { P.here = i; send({ type: 'flag', i }); }
    }
    const room = L.rooms.findLast((q) => me.x + SIZE >= q.x) || L.rooms[0]; const end = me.x > L.door.x - 4;
    const tip = end ? (mine[0] && mine[1] ? 'Both of you into the door!' : 'The door needs both keys.') : room.tip;
    if (tip !== P.tip) { P.tip = tip; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${tip}`; }
    const inside = E.atDoor(me, L) && mine[0] && mine[1];
    if (inside !== P.atDoor) { P.atDoor = inside; send({ type: 'door', on: inside }); }
  }

  const share = PartnerSync.sender();
  const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.v.seed, attempt: P.v.attempt });

  // ---------------------------------------------------------------- Drawing
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const T = clock();
    const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W;
    // The camera looks a little more at you than at your partner, and shows a good part of the pit
    const want = { x: Math.max(-1, Math.min(L.end + 1 - VIEW_W, me.x * 0.65 + mate.x * 0.35 + SIZE / 2 - VIEW_W / 2)), y: me.y * 0.5 + mate.y * 0.5 - 9 };
    if (!P.cam || Math.hypot(want.x - P.cam.x, want.y - P.cam.y) > 14) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.12; P.cam.y += (want.y - P.cam.y) * 0.07;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (VIEW_H - (y - P.cam.y)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, w = 0) => x + w > P.cam.x - 1 && x < P.cam.x + VIEW_W + 1;
    const tint = (c) => M.shift(c, L.hue);

    // Plain gradient, darker towards the bottom of the pits
    const sky = g.createLinearGradient(0, 0, 0, canvas.height); sky.addColorStop(0, tint('#3a4f86')); sky.addColorStop(0.6, tint('#22305c')); sky.addColorStop(1, tint('#10162e'));
    g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);

    // Thorns, ground, bridges
    for (const s of L.spikes) {
      if (!seen(s.x, s.w)) continue;
      g.fillStyle = '#e0526b'; const n = Math.max(1, Math.round(s.w * 1.8)); const w = s.w / n;
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.6)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); }
    }
    for (const s of L.solids) if (seen(s.x, s.w)) box(s.x - 0.01, s.y, s.w + 0.02, s.h, tint('#46507e'));
    for (const s of L.solids) if (s.h < 20 && s.h !== 18 && seen(s.x, s.w)) box(s.x, s.y + s.h - 0.14, s.w, 0.14, tint('#94a4e0'));
    for (const s of L.floors) if (seen(s.x, s.w)) box(s.x - 0.01, s.y - 0.16, s.w + 0.02, 0.16, tint('#94a4e0'));
    for (const s of L.slabs) {
      if (!seen(s.x, s.w)) continue;
      const on = !s.need || P.on.has(s.need); round(s.x, s.y - 0.32, s.w, 0.32, 0.1);
      if (!on) { g.setLineDash([u * 0.25, u * 0.2]); g.strokeStyle = '#ffffff55'; g.lineWidth = u * 0.05; g.stroke(); g.setLineDash([]); continue; }
      g.fillStyle = s.who === null ? '#f3f0ff' : COLOR[s.who]; g.fill(); if (s.who !== null) box(s.x + 0.08, s.y - 0.1, s.w - 0.16, 0.08, '#ffffff88');
    }

    const key = (x, y, c, size = 1) => {
      g.strokeStyle = c; g.lineWidth = u * 0.14 * size; g.lineCap = 'round'; const q = (a, b) => [X(x + a * size), Y(y + b * size)];
      g.beginPath(); g.arc(...q(-0.22, 0), u * 0.17 * size, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(...q(-0.05, 0)); g.lineTo(...q(0.4, 0)); g.moveTo(...q(0.38, 0)); g.lineTo(...q(0.38, -0.18)); g.moveTo(...q(0.2, 0)); g.lineTo(...q(0.2, -0.14)); g.stroke();
    };
    // Bars (with the key they wait for), plates, buttons
    for (const q of L.gates) {
      if (!seen(q.x, q.w)) continue;
      const on = P.on.has(q.id); const c = q.key === null ? '#ffd166' : COLOR[q.key]; const lift = P.lit[q.id] = Math.max(0, Math.min(1, (P.lit[q.id] || 0) + (on ? 0.08 : -0.12)));
      g.globalAlpha = 1 - 0.8 * lift;
      for (let i = 0; i < 2; i++) box(q.x + 0.04 + i * 0.22, q.y + lift * q.h, 0.1, q.h * (1 - lift), c);
      for (let y = q.y + 0.4; y < q.y + q.h; y += 1) if (y > q.y + lift * q.h) box(q.x, y, q.w, 0.1, c);
      if (q.key !== null && lift < 0.5) { round(q.x - 0.35, q.y + 1.1, 1.1, 0.8, 0.2); g.fillStyle = '#1b2140'; g.fill(); g.strokeStyle = c; g.lineWidth = u * 0.06; g.stroke(); key(q.x + 0.12, q.y + 1.5, c, 0.8); }
      g.globalAlpha = 1;
    }
    for (const p of L.plates) if (seen(p.x, p.w)) { round(p.x, p.y, p.w, P.on.has(p.id) ? 0.07 : 0.18, 0.06); g.fillStyle = '#ffd166'; g.fill(); }
    for (const b of L.buttons) {
      if (!seen(b.x)) continue;
      const on = v.latched.includes(b.id); g.beginPath(); g.arc(X(b.x), Y(b.y), u * 0.42, 0, 7); g.fillStyle = '#1b2140'; g.fill();
      g.beginPath(); g.arc(X(b.x), Y(b.y), u * (on ? 0.24 : 0.3 + 0.03 * Math.sin(t * 5)), 0, 7); g.fillStyle = on ? '#5ee0a0' : '#ff5c5c'; g.fill();
    }
    // Checkpoint flags
    L.rooms.forEach((q, i) => {
      if (!i || !seen(q.x)) return;
      const on = v.room >= i; box(q.x + 0.25, q.y, 0.08, 1.7, '#e8ecff'); g.fillStyle = on ? '#5ee0a0' : '#8890b5'; const wave = on ? 0.06 * Math.sin(t * 5) : 0;
      g.beginPath(); g.moveTo(X(q.x + 0.33), Y(q.y + 1.7)); g.lineTo(X(q.x + 1.05), Y(q.y + 1.42 + wave)); g.lineTo(X(q.x + 0.33), Y(q.y + 1.12)); g.fill();
    });
    // Door with two locks
    if (seen(L.door.x, 3)) {
      const d = L.door; const open = v.keys[0] && v.keys[1]; g.save(); if (open) { g.shadowColor = '#ffe08a'; g.shadowBlur = u * 0.6; }
      round(d.x, d.y, d.w, d.h, 0.25); g.fillStyle = open ? '#ffe9a8' : '#6b4a35'; g.fill(); g.strokeStyle = '#ffcf5a'; g.lineWidth = u * 0.12; g.stroke(); g.restore();
      [0, 1].forEach((p) => { if (open) { round(d.x + 0.3 + p * 0.8, d.y + 0.25, 0.6, 0.6, 0.1); g.fillStyle = v.door[p] ? COLOR[p] : '#00000022'; g.fill(); } else { g.globalAlpha = v.keys[p] ? 1 : 0.35; key(d.x + 0.55 + p * 0.95, d.y + 1.5, COLOR[p], 0.9); g.globalAlpha = 1; } });
      text(open ? 'EXIT' : '🔒', d.x + d.w / 2, d.y + d.h + 0.4, 0.5, '#fff');
    }
    for (const q of L.keys) if (q && !v.keys[q.who] && !P.sent.has(`key${q.who}`) && seen(q.x)) { g.save(); g.shadowColor = '#fff'; g.shadowBlur = u * 0.5; key(q.x, q.y + 0.08 * Math.sin(t * 3 + q.who), COLOR[q.who], 1.15); g.restore(); }
    // Blades, on their rails
    for (const q of L.blades) {
      if (!seen(Math.min(q.from[0], q.to[0]), Math.abs(q.to[0] - q.from[0]))) continue;
      g.strokeStyle = '#ffffff22'; g.lineWidth = u * 0.08; g.beginPath(); g.moveTo(X(q.from[0]), Y(q.from[1])); g.lineTo(X(q.to[0]), Y(q.to[1])); g.stroke();
      const c = E.bladeAt(q, T); g.save(); g.translate(X(c.x), Y(c.y)); g.rotate(t * 9); g.fillStyle = '#dfe5ff'; g.beginPath();
      for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const r = (i % 2 ? 0.36 : E.BLADE) * u; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill();
      g.beginPath(); g.arc(0, 0, u * 0.13, 0, 7); g.fillStyle = '#e0526b'; g.fill(); g.restore();
    }

    // The rope: hangs loose when you're close, pulls straight and turns red when it's tight
    const ax = me.x + SIZE / 2; const ay = me.y + SIZE / 2; const bx = mate.x + SIZE / 2; const by = mate.y + SIZE / 2;
    const d = Math.hypot(ax - bx, ay - by); const tight = Math.max(0, Math.min(1, (d - E.ROPE * 0.8) / (E.ROPE * 0.2)));
    const flat = me.ground && mate.ground && Math.abs(ay - by) < 0.2; // lying on the ground: don't sag through it
    const sag = flat ? 0.7 : Math.sqrt(Math.max(0, E.ROPE ** 2 - d ** 2)) * 0.32;
    for (const [w, c] of [[0.2, '#151a33'], [0.12, `rgb(${mix([240, 215, 160], [255, 90, 80], tight)})`]]) {
      g.strokeStyle = c; g.lineWidth = u * w; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(ax), Y(ay));
      g.quadraticCurveTo(X((ax + bx) / 2), Y((ay + by) / 2 - sag), X(bx), Y(by)); g.stroke();
    }

    const walker = (p, who, look, ground) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.04, p.y + 0.18, SIZE - 0.08, 0.12, '#151a33aa'); // harness
      box(p.x + 0.2 + look * 0.08, p.y + 0.44, 0.1, ground ? 0.16 : 0.22, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.44, 0.1, ground ? 0.16 : 0.22, '#1c1426');
    };
    walker(mate, ctx.opp, Math.sign(mate.dir), mate.ground);
    walker(me, ctx.you, Math.sign(Math.round(me.vx)), me.ground);
    const hanging = !me.ground && me.taut && mate.ground;
    if (hanging && !C.input.hold) text('hold JUMP to climb', me.x + SIZE / 2, me.y - 0.4, 0.42, '#fff');
    else text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff');
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.tt-canvas');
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
    try { b = Number(localStorage.getItem('duo.tied.level')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.tied.level', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.tied = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      PartnerSync.receive(P.mate, data, performance.now());
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.tt-canvas')) {
        P.run = null; P.L = null; P.cam = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="pb-cards tt-keys"></span>
            <button class="tw-skip" title="Ask for a different level"></button></div>
          <div class="tw-view"><canvas class="tt-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>What a team! 🪢</h2><p></p><button class="btn primary tw-again">Play again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Level ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.tt-keys').innerHTML = [0, 1].map((i) => `<i class="${v.keys[i] ? 'got' : ''}" style="--c:${COLOR[i]}" title="${i ? 'Blue' : 'Pink'} key">🔑</i>`).join('');
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>level ${v.level}</b>.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached level ${v.level} together 🪢`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — find both keys and reach the door together`;
    },
  };
})();
