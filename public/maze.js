/* Monster Maze — screen, touch pad and syncing. Mazes and movement: maze-engine.js, the monster itself: games/maze.js (server). */
(() => {
  const M = window.TowerEngine; const E = window.MazeEngine;
  const { CELL, SIZE, VIEW_W, VIEW_H } = E; const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff']; const BEAST = ['#a06bff', '#ff8a4d'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, seed: null, dirs: [], pad: [], run: false };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed });
  const clock = () => performance.now() - P.t0; // ms since the maze began, the same for both of you
  const buzz = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };

  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function startMaze(v) {
    P.seed = v.seed; P.L = E.build(v.seed, v.level); P.t0 = performance.now() - v.elapsed;
    const { you, opp } = P.ctx;
    P.me = E.newPlayer(P.L, P.L.starts[you]); P.mate = PartnerSync.make(E.at(P.L, P.L.starts[opp]), P.mate); P.mate.run = false;
    P.cam = null; P.acc = 0; P.gone = 0; P.safe = 0; P.sentKey = false; P.onExit = false; P.held = [false, false]; P.tip = null; P.slip = v.slip ? v.slip.n : 0; P.rings = []; P.heard = v.shout ? v.shout.n : 0; P.steps = v.steps; P.lift = {};
    const name = E.NEW[v.level]; const fresh = name && E.NAMES[name];
    banner(`Maze ${v.level}`, fresh ? `New: ${fresh[0]}! ${fresh[1]}.` : 'Shh… it’s asleep. Get both keys!');
  }

  // ---------------------------------------------------------------- One tick
  const mateAt = () => ({ x: P.mate.tx, y: P.mate.ty });
  function tick() {
    const { L, me, mate, ctx, v } = P; const { you, opp } = ctx;
    P.time = (P.time || 0) + TICK;
    PartnerSync.advance(mate, L, me);
    P.beasts = P.steps.map((s) => E.monsterAt(L, s, clock()));
    if (P.gone > 0) { P.gone -= TICK; if (P.gone <= 0) { P.me = E.newPlayer(L, L.starts[you]); P.safe = 2; } return; }
    P.safe = Math.max(0, P.safe - TICK);
    P.held = []; P.held[you] = E.onPlate(L, you, me); P.held[opp] = E.onPlate(L, opp, mateAt());
    E.step(L, me, { dirs: P.dirs, run: P.run }, TICK, { held: P.held, taken: v.keys, time: clock() / 1000 });
    if (me.warp) buzz(30);
    const cell = E.cellAt(L, me.x, me.y);
    if (me.moving && cell !== P.cell && L.creaks.includes(cell)) { P.rings.push({ x: me.x, y: me.y, r: L.hears * 1.5 * CELL, t: 0, c: '#ffd166' }); buzz(20); }
    P.cell = cell;
    if (!P.safe && !E.inCage(L, cell) && P.beasts.some((m) => E.caught(me, m))) {
      P.gone = 0.7; P.dirs = []; P.pad = []; buzz(120); P.onExit = false; paintPad();
      send({ type: 'caught' }); return;
    }
    const k = L.keys[you]; const at = E.at(L, k.c);
    if (!v.keys[you] && !P.sentKey && Math.hypot(me.x - at.x, me.y - at.y) < 0.6) { P.sentKey = true; buzz(40); send({ type: 'key' }); }
    const q = E.at(L, L.exit); const on = v.keys[0] && v.keys[1] && Math.abs(me.x - q.x) + Math.abs(me.y - q.y) < 0.9;
    if (on !== P.onExit) { P.onExit = on; send({ type: 'exit', on }); }
    hint();
  }
  function hint() {
    const { L, v, ctx } = P; const { you, opp } = ctx; const mine = L.keys[you]; const theirs = L.keys[opp]; const col = (i) => (i ? 'blue' : 'pink'); let tip;
    if (P.beasts.some((m) => m.mode === 'rush' && Math.hypot(m.x - P.me.x, m.y - P.me.y) < 9)) tip = 'Run! Turn corners, then walk once it has lost you.';
    else if (v.keys[0] && v.keys[1]) tip = P.onExit ? `Wait here for ${ctx.oppName}!` : 'You have both keys. Get to the exit, both of you!';
    else if (!v.keys[you] && mine.caged) tip = `Your key is in a cage. It opens while ${ctx.oppName} stands on the ${col(opp)} plate.`;
    else if (!v.keys[opp] && theirs.caged) tip = P.held[you] ? `You’re holding the cage open for ${ctx.oppName}. Watch out for the monster!` : `Stand on the ${col(you)} plate to open the cage for ${ctx.oppName}.`;
    else if (!v.keys[you]) tip = `Find the ${col(you)} key. Walk, and it won’t hear you.`;
    else tip = `${ctx.oppName} still needs the ${col(opp)} key. Lure the monster away with 📣!`;
    if (tip !== P.tip) { P.tip = tip; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${tip}`; }
  }
  const share = PartnerSync.sender();
  const sendPos = () => { P.me.vx = P.me.moving ? 1 : 0; share(P.me, P.me.moving ? [1, 0, -1, 0][P.me.look] : 0, P.mate, P.ctx.live, { seed: P.seed }); };

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const { L, me, mate, ctx, v } = P; const ms = clock();
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W;
    const hold = (p, view, full) => (full + 1 <= view ? (full - view) / 2 : Math.max(-0.5, Math.min(full + 0.5 - view, p - view / 2)));
    const want = { x: hold(me.x, VIEW_W, L.width), y: hold(me.y, VIEW_H, L.height) };
    if (!P.cam || Math.hypot(want.x - P.cam.x, want.y - P.cam.y) > 16) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.16; P.cam.y += (want.y - P.cam.y) * 0.16;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (y - P.cam.y) * u;
    const tint = (c) => M.shift(c, L.hue); const line = (w, c) => { g.lineWidth = u * w; g.strokeStyle = c; g.lineCap = 'round'; };
    const round = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(X(x), Y(y), w * u, h * u, r * u); if (c) { g.fillStyle = c; g.fill(); } };
    const disc = (x, y, r, c) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, 7); g.fillStyle = c; g.fill(); };
    const emoji = (s, x, y, size) => { g.font = `${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, y, m = 2) => x > P.cam.x - m && x < P.cam.x + VIEW_W + m && y > P.cam.y - m && y < P.cam.y + VIEW_H + m;

    const bg = g.createLinearGradient(0, 0, 0, canvas.height); bg.addColorStop(0, tint('#171b38')); bg.addColorStop(1, tint('#0e1126')); g.fillStyle = bg; g.fillRect(0, 0, canvas.width, canvas.height);
    const size = L.w * L.h;
    for (let c = 0; c < size; c++) { if (L.solid[c]) continue; const q = E.at(L, c); if (seen(q.x, q.y)) { g.fillStyle = tint('#2b3263'); g.fillRect(X(q.x - 1) - 1, Y(q.y - 1) - 1, CELL * u + 2, CELL * u + 2); } }

    // Things on the floor
    for (const c of L.creaks) { const q = E.at(L, c); for (let k = 0; k < 3; k++) round(q.x - 0.7, q.y - 0.68 + k * 0.48, 1.4, 0.4, 0.06, k % 2 ? '#7a5634' : '#8d6540'); line(0.05, '#3a2614'); g.beginPath(); g.moveTo(X(q.x - 0.3), Y(q.y - 0.6)); g.lineTo(X(q.x), Y(q.y - 0.1)); g.lineTo(X(q.x - 0.15), Y(q.y + 0.2)); g.lineTo(X(q.x + 0.3), Y(q.y + 0.6)); g.stroke(); }
    for (const c of L.holes) { const q = E.at(L, c); disc(q.x, q.y, 0.78, '#4b5170'); disc(q.x, q.y, 0.62, '#05060d'); line(0.08, '#7fe3ff'); g.beginPath(); g.arc(X(q.x), Y(q.y), u * (0.2 + ((t * 0.4) % 0.45)), 0, 7); g.stroke(); }
    const both = v.keys[0] && v.keys[1]; { const q = E.at(L, L.exit); round(q.x - 0.78, q.y - 0.78, 1.56, 1.56, 0.2, both ? '#2f9e6b' : '#454b73'); emoji(both ? '🚪' : '🔒', q.x, q.y + 0.05, both ? 1.05 : 0.8); if (both) { line(0.08, '#8dffc6'); g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 5); g.beginPath(); g.roundRect(X(q.x - 0.88), Y(q.y - 0.88), 1.76 * u, 1.76 * u, 0.25 * u); g.stroke(); g.globalAlpha = 1; } }
    for (const k of L.keys) {
      const at = E.at(L, k.c); const got = v.keys[k.who];
      if (k.caged) { const q = E.at(L, k.plate); const c = COLOR[1 - k.who]; const down = P.held[1 - k.who]; round(q.x - 0.66, q.y - 0.66, 1.32, 1.32, 0.2, '#00000055'); const w = down ? 0.5 : 0.58; g.globalAlpha = got ? 0.25 : 1; round(q.x - w, q.y - w, w * 2, w * 2, 0.16, c); g.globalAlpha = 1; }
      if (!got) { const y = at.y + 0.07 * Math.sin(t * 4); disc(at.x, at.y, 0.7, `${COLOR[k.who]}33`); line(0.15, COLOR[k.who]); g.beginPath(); g.arc(X(at.x - 0.25), Y(y), u * 0.2, 0, 7); g.moveTo(X(at.x - 0.05), Y(y)); g.lineTo(X(at.x + 0.5), Y(y)); g.lineTo(X(at.x + 0.5), Y(y + 0.22)); g.moveTo(X(at.x + 0.25), Y(y)); g.lineTo(X(at.x + 0.25), Y(y + 0.18)); g.stroke(); }
    }

    // Walls, cage doors and shutters
    const wall = (c, d, w, col, part = 1) => { const q = E.at(L, c); const mx = q.x + E.DX[d]; const my = q.y + E.DY[d]; const ax = E.DY[d]; const ay = E.DX[d]; line(w, col); g.beginPath(); for (const s of [-1, 1]) { g.moveTo(X(mx + ax * s), Y(my + ay * s)); g.lineTo(X(mx + ax * s * (1 - part)), Y(my + ay * s * (1 - part))); } g.stroke(); };
    for (const [w, col, off] of [[0.36, tint('#0b0e20'), 0.09], [0.3, tint('#7f8ae0'), 0]]) {
      line(w, col); g.beginPath();
      for (let c = 0; c < size; c++) {
        if (L.solid[c]) continue; const q = E.at(L, c); if (!seen(q.x, q.y)) continue;
        for (let d = 0; d < 4; d++) { if (E.isOpen(L, c, d) || (d > 1 && E.near(L, c, d) >= 0)) continue; if (L.shutters.some((s) => s.c === c && s.d === d)) continue; const mx = q.x + E.DX[d]; const my = q.y + E.DY[d] + off; g.moveTo(X(mx - E.DY[d]), Y(my - E.DX[d])); g.lineTo(X(mx + E.DY[d]), Y(my + E.DX[d])); }
      }
      g.stroke();
    }
    const ease = (key, on) => { P.lift[key] = Math.max(0, Math.min(1, (P.lift[key] ?? 0) + (on ? 0.12 : -0.12))); return P.lift[key]; };
    for (const s of L.shutters) { const o = ease(`s${s.c}`, E.shutterOpen(s, ms / 1000)); wall(s.c, s.d, 0.24, '#5fe0c8', 1 - o * 0.85); }
    for (const k of L.keys) if (k.caged) { const o = ease(`k${k.who}`, v.keys[k.who] || P.held[1 - k.who]); wall(k.c, k.door, 0.26, COLOR[1 - k.who], 1 - o * 0.85); }

    // Noises
    const hum = (p) => { line(0.05, '#ffffff55'); g.beginPath(); g.arc(X(p.x), Y(p.y), u * L.hears * CELL * (0.75 + 0.25 * ((t * 1.6) % 1)), 0, 7); g.stroke(); };
    if (me.run) hum(me); if (mate.run && mate.dir !== undefined && Math.hypot(mate.x - mate.tx, mate.y - mate.ty) > 0.01) hum(mate);
    P.rings = P.rings.filter((r) => r.t < 1); for (const r of P.rings) { r.t += 0.025; g.globalAlpha = 1 - r.t; line(0.14, r.c); g.beginPath(); g.arc(X(r.x), Y(r.y), u * r.r * r.t, 0, 7); g.stroke(); g.globalAlpha = 1; }

    // The two of you
    const box = (p, who, look, hidden, blink) => {
      g.globalAlpha = blink && Math.sin(t * 30) > 0 ? 0.35 : hidden ? 0.6 : 1; const b = p.moving || p.go ? Math.abs(Math.sin(t * (p.run ? 16 : 9))) * 0.07 : 0; const x = p.x - SIZE / 2; const y = p.y - SIZE / 2 - b;
      round(x, y, SIZE, SIZE, 0.16, COLOR[who]); line(0.06, who === ctx.you ? '#fff' : '#ffffff55'); g.stroke();
      const ex = E.DX[look] * 0.13; const ey = E.DY[look] * 0.12; for (const k of [-0.16, 0.16]) round(p.x + k + ex - 0.055, p.y - 0.1 + ey - b, 0.11, 0.18, 0.05, '#1c1426'); g.globalAlpha = 1;
    };
    const inGrass = (p) => L.grass.includes(E.cellAt(L, p.x, p.y));
    const mx = mate.x - (P.old ? P.old.x : mate.x); const my = mate.y - (P.old ? P.old.y : mate.y); P.old = { x: mate.x, y: mate.y }; if (Math.hypot(mx, my) > 0.004) { P.mlook = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 0 : 2) : my > 0 ? 1 : 3; P.mgo = t; }
    box({ x: mate.x, y: mate.y, run: mate.run, go: t - (P.mgo || 0) < 0.15 }, ctx.opp, P.mlook ?? 1, inGrass(mate) && !mate.run);
    if (P.gone <= 0) box(me, ctx.you, me.look, inGrass(me) && !me.run, P.safe > 0); else emoji('💥', me.x, me.y, 1.6);
    for (const c of L.grass) { const q = E.at(L, c); if (!seen(q.x, q.y)) continue; for (let k = 0; k < 9; k++) { const x = q.x - 0.72 + (k % 5) * 0.36 + (k > 4 ? 0.15 : 0); const y = q.y + (k > 4 ? 0.2 : 0.8); const s = 0.08 * Math.sin(t * 2 + x * 3); g.fillStyle = k % 2 ? '#3fae62e6' : '#57c97ae6'; g.beginPath(); g.moveTo(X(x - 0.17), Y(y)); g.quadraticCurveTo(X(x - 0.05), Y(y - 0.5), X(x + s), Y(y - 0.85)); g.quadraticCurveTo(X(x + 0.1), Y(y - 0.4), X(x + 0.17), Y(y)); g.fill(); } }

    // Lights off: only the space around the two of you (and glowing things) can be seen
    if (L.dark) {
      const d = (P.shade ||= document.createElement('canvas')); if (d.width !== canvas.width) { d.width = canvas.width; d.height = canvas.height; } const h = d.getContext('2d');
      h.globalCompositeOperation = 'source-over'; h.clearRect(0, 0, d.width, d.height); h.fillStyle = '#04050cf5'; h.fillRect(0, 0, d.width, d.height); h.globalCompositeOperation = 'destination-out';
      for (const [p, r] of [[me, L.dark], [mate, L.dark * 0.8], [E.at(L, L.exit), both ? 2 : 0]]) { if (!r) continue; const f = h.createRadialGradient(X(p.x), Y(p.y), r * u * 0.45, X(p.x), Y(p.y), r * u); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); h.fillStyle = f; h.fillRect(X(p.x - r), Y(p.y - r), r * 2 * u, r * 2 * u); }
      g.drawImage(d, 0, 0);
    }

    // The monster. Its eyes glow in the dark.
    (P.beasts || []).forEach((m, i) => {
      if (!seen(m.x, m.y)) return;
      const zz = m.mode === 'sleep'; const angry = m.mode === 'rush'; const lit = !L.dark || [[me, L.dark], [mate, L.dark * 0.8]].some(([p, r]) => Math.hypot(p.x - m.x, p.y - m.y) < r * 0.85); const b = zz ? 0.04 * Math.sin(t * 2) : 0.06 * Math.sin(t * (angry ? 16 : 8)); const s = 0.72;
      if (lit) {
        g.fillStyle = angry ? '#ff4d5e' : BEAST[i]; g.beginPath(); g.moveTo(X(m.x - s), Y(m.y + s)); g.lineTo(X(m.x - s), Y(m.y - 0.1 - b)); g.quadraticCurveTo(X(m.x - s), Y(m.y - s - b), X(m.x), Y(m.y - s - b)); g.quadraticCurveTo(X(m.x + s), Y(m.y - s - b), X(m.x + s), Y(m.y - 0.1 - b)); g.lineTo(X(m.x + s), Y(m.y + s));
        for (let k = 0; k < 4; k++) { g.lineTo(X(m.x + s - (k + 0.5) * 0.36), Y(m.y + s - 0.2 + 0.08 * Math.sin(t * 10 + k))); g.lineTo(X(m.x + s - (k + 1) * 0.36), Y(m.y + s)); } g.fill();
        g.fillStyle = '#ffffffcc'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X(m.x + k * 0.55), Y(m.y - 0.45 - b)); g.lineTo(X(m.x + k * 0.62), Y(m.y - 1 - b)); g.lineTo(X(m.x + k * 0.25), Y(m.y - 0.66 - b)); g.fill(); }
      }
      for (const k of [-0.27, 0.27]) { if (zz) { line(0.07, '#1c1426'); g.beginPath(); g.arc(X(m.x + k), Y(m.y - 0.15), u * 0.13, 0.2, 2.9); g.stroke(); } else { disc(m.x + k, m.y - 0.15 - b, 0.2, angry ? '#fff3a0' : '#fff'); disc(m.x + k + m.dx * 0.08, m.y - 0.15 - b + m.dy * 0.08, 0.1, '#1c1426'); } }
      if (lit && !zz) { g.fillStyle = '#1c1426'; g.beginPath(); g.moveTo(X(m.x - 0.35), Y(m.y + 0.18)); for (let k = 1; k <= 6; k++) g.lineTo(X(m.x - 0.35 + k * 0.117), Y(m.y + (k % 2 ? 0.32 : 0.18))); g.lineTo(X(m.x + 0.35), Y(m.y + (angry ? 0.52 : 0.4))); g.lineTo(X(m.x - 0.35), Y(m.y + (angry ? 0.52 : 0.4))); g.fill(); }
      const mark = zz ? '💤' : { rush: '❗', hunt: '👂', sniff: '❓' }[m.mode]; if (mark) emoji(mark, m.x + 0.5, m.y - 1.25 - Math.abs(0.1 * Math.sin(t * 6)), 0.7);
    });

    // A red glow when it's close, and arrows to what's off the screen
    const close = Math.min(99, ...(P.beasts || []).filter((m) => m.mode !== 'sleep').map((m) => Math.hypot(m.x - me.x, m.y - me.y)));
    if (close < 9) { const f = g.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.45, canvas.width / 2, canvas.height / 2, canvas.height * 0.62); f.addColorStop(0, '#ff2b4400'); f.addColorStop(1, '#ff2b44'); g.globalAlpha = (1 - close / 9) * (0.45 + 0.2 * Math.sin(t * (12 - close))); g.fillStyle = f; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }
    const point = (q, c, icon) => {
      const x = q.x - P.cam.x; const y = q.y - P.cam.y; if (x > 0.2 && x < VIEW_W - 0.2 && y > 0.2 && y < VIEW_H - 0.2) return;
      const cx = VIEW_W / 2; const cy = VIEW_H / 2; const k = Math.min((cx - 0.95) / Math.max(0.01, Math.abs(x - cx)), (cy - 0.95) / Math.max(0.01, Math.abs(y - cy))); const px2 = P.cam.x + cx + (x - cx) * k; const py = P.cam.y + cy + (y - cy) * k; const a = Math.atan2(y - cy, x - cx);
      disc(px2, py, 0.55, '#0b0f22cc'); g.fillStyle = c; g.beginPath(); for (const [r, o] of [[0.95, 0], [0.62, 0.5], [0.62, -0.5]]) g.lineTo(X(px2 + Math.cos(a + o) * r), Y(py + Math.sin(a + o) * r)); g.fill();
      if (icon) emoji(icon, px2, py + 0.03, 0.62); else round(px2 - 0.27, py - 0.27, 0.54, 0.54, 0.12, c);
    };
    for (const k of L.keys) { if (v.keys[k.who]) continue; point(E.at(L, k.c), COLOR[k.who], '🔑'); if (k.caged && k.who === ctx.opp) point(E.at(L, k.plate), COLOR[ctx.you], '🔘'); }
    if (both) point(E.at(L, L.exit), '#5ee0a0', '🚪');
    point(mate, COLOR[ctx.opp]);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.mm-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) { P.acc += dt; while (P.acc >= TICK) { P.acc -= TICK; tick(); } sendPos(); }
    if (P.L) draw(canvas, now);
    const wait = Math.max(0, (P.ready || 0) - now); const b = document.querySelector('.mm-shout'); if (b) { b.classList.toggle('off', wait > 0); b.style.setProperty('--w', `${wait / 50}%`); }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- Controls: a round pad, RUN (hold) and SHOUT
  const KEYS = { ArrowRight: 0, d: 0, D: 0, ArrowDown: 1, s: 1, S: 1, ArrowLeft: 2, a: 2, A: 2, ArrowUp: 3, w: 3, W: 3 };
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  const setDirs = (list) => { P.dirs = list; paintPad(); };
  function paintPad() { document.querySelectorAll('.mm-pad i').forEach((el, d) => el.classList.toggle('on', P.dirs[0] === d)); document.querySelector('.mm-run')?.classList.toggle('on', P.run); }
  function shout() { if (!P.v || P.v.over || performance.now() < (P.ready || 0) || P.gone > 0) return; P.ready = performance.now() + 5000; send({ type: 'shout' }); }
  document.addEventListener('keydown', (e) => {
    if (!document.querySelector('.mm') || typing() || e.ctrlKey || e.metaKey) return;
    if (e.key === 'Shift') { P.run = true; paintPad(); } else if (e.key === ' ') { e.preventDefault(); if (!e.repeat) shout(); } else if (e.key in KEYS) { e.preventDefault(); const d = KEYS[e.key]; if (!P.dirs.includes(d)) setDirs([d, ...P.dirs]); }
  });
  document.addEventListener('keyup', (e) => { if (e.key === 'Shift') { P.run = false; paintPad(); } else if (e.key in KEYS) setDirs(P.dirs.filter((d) => d !== KEYS[e.key])); });
  const letGo = () => { P.run = false; setDirs([]); };
  window.addEventListener('blur', letGo); document.addEventListener('visibilitychange', letGo);

  function wire(el) {
    const pad = el.querySelector('.mm-pad'); let id = null;
    const steer = (e) => { // the main direction first, and a slanted thumb also takes the next turn that way
      const r = pad.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width - 0.5; const y = (e.clientY - r.top) / r.height - 0.5; if (Math.hypot(x, y) < 0.08) return;
      const h = x > 0 ? 0 : 2; const w = y > 0 ? 1 : 3; const wide = Math.abs(x) > Math.abs(y); const second = Math.min(Math.abs(x), Math.abs(y)) > 0.4 * Math.max(Math.abs(x), Math.abs(y)); setDirs([wide ? h : w, ...(second ? [wide ? w : h] : [])]);
    };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; try { pad.setPointerCapture(id); } catch { /* fine */ } steer(e); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === id) steer(e); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; setDirs([]); } });
    const run = el.querySelector('.mm-run'); run.addEventListener('pointerdown', (e) => { e.preventDefault(); P.run = true; paintPad(); try { run.setPointerCapture(e.pointerId); } catch { /* fine */ } });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) run.addEventListener(n, () => { P.run = false; paintPad(); });
    el.querySelector('.mm-shout').addEventListener('pointerdown', (e) => { e.preventDefault(); shout(); });
    el.querySelector('.mm').addEventListener('contextmenu', (e) => e.preventDefault());
    el.querySelector('.tw-skip').addEventListener('click', (e) => { e.currentTarget.blur(); send({ type: 'skip' }); });
    el.querySelector('.tw-again').addEventListener('click', () => document.getElementById('rematchBtn')?.click());
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.maze.level')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.maze.level', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.maze = {
    live(data) {
      if (!P.mate || !data || data.seed !== P.seed) return;
      if (Array.isArray(data.m)) { // the monsters' next steps
        P.t0 = Math.min(P.t0, performance.now() - data.ms); // the fastest message tells the time best
        for (const s of data.m) if (P.steps[s.i]) P.steps[s.i] = [...P.steps[s.i].slice(-3), s];
      } else if (Array.isArray(data.p)) { PartnerSync.receive(P.mate, data, performance.now()); P.mate.run = !!(data.p[2] & 4); }
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.mm-canvas')) {
        P.seed = null; P.dirs = []; P.run = false; P.ready = 0;
        el.innerHTML = `<div class="tw mm">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="pb-cards tt-keys"></span>
            <button class="tw-skip" title="Ask for a different maze"></button></div>
          <div class="tw-view"><canvas class="mm-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Eaten! 👹</h2><p></p><button class="btn primary tw-again">Try again ↻</button></div></div>
          <p class="tw-tip"></p>
          <div class="mm-ctl"><div class="mm-pad"><i>▶</i><i>▼</i><i>◀</i><i>▲</i></div><div class="mm-act"><div class="tw-btn mm-shout"><span>📣 SHOUT</span></div><div class="tw-btn tw-jump mm-run">RUN<small>hold</small></div></div></div>
          <p class="tw-keys">Move with the <b>arrow keys</b>, hold <b>Shift</b> to run, <b>Space</b> to shout</p>
        </div>`;
        wire(el);
      }
      if (P.seed !== v.seed) startMaze(v);
      else { P.t0 = Math.min(P.t0, performance.now() - v.elapsed); P.steps = v.steps; }
      if (v.slip && v.slip.n > P.slip) { P.slip = v.slip.n; banner('Caught! 👹', `It got ${v.slip.by === ctx.you ? 'you' : ctx.oppName}. It fell asleep somewhere else.`); }
      if (v.shout && v.shout.n > P.heard) { P.heard = v.shout.n; const q = E.at(P.L, v.shout.c); for (const k of [0, 0.2]) P.rings.push({ ...q, r: P.L.shout * CELL, t: k, c: COLOR[v.shout.by] }); }
      if (!v.keys[ctx.you] && P.sentKey && v.keys.every((k) => !k)) P.sentKey = false;
      P.ready = Math.min(P.ready || 0, performance.now() + 5000);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Maze ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.pb-cards').innerHTML = v.keys.map((k, i) => `<i style="--c:${COLOR[i]}" class="${k ? 'got' : ''}">🔑</i>`).join('');
      window.BoxControls.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>maze ${v.level}</b>.<br>Best on this device: maze ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached maze ${v.level} together 👹`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — get both keys and leave together`;
    },
  };
})();
