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
    const { L, ctx } = P; const { you, opp } = ctx;
    P.me = E.newPlayer(L, L.starts[you]); P.mate = PartnerSync.make(E.at(L, L.starts[opp]), P.mate); P.mate.run = false;
    P.cam = null; P.acc = 0; P.gone = 0; P.safe = 0; P.tip = null; P.slip = v.slip ? v.slip.n : 0; P.rings = []; P.lights = []; P.ping = null; P.note = null; P.heard = v.shout ? v.shout.n : 0; P.steps = v.steps; P.keys = v.keys.filter(Boolean).length; P.stepAt = 0;
    P.felt = [new Set(), new Set()]; P.known = [new Set(), new Set()]; P.together = L.has.includes('apart') ? 0 : 1; // [yours, your partner's]: where each has been, and what each has noticed
    const name = E.NEW[v.level]; const fresh = name && E.NAMES[name];
    banner(`Maze ${v.level}`, fresh ? `New: ${fresh[0]}! ${fresh[1]}.` : 'It’s dark. Find the exit together!');
  }

  // ---------------------------------------------------------------- One tick
  const mateAt = () => ({ x: P.mate.tx, y: P.mate.ty });
  const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  function feelAround(k, p) { const c = E.cellAt(P.L, p.x, p.y); if (P.felt[k].has(c)) return; P.felt[k].add(c); for (const n of E.feel(P.L, c)) P.known[k].add(n); }
  function tick() {
    const { L, me, mate, ctx } = P; const { you } = ctx;
    P.time = (P.time || 0) + TICK;
    PartnerSync.advance(mate, L, me);
    P.beasts = P.steps.map((s) => E.monsterAt(L, s, clock()));
    feelAround(1, mateAt());
    if (P.gone > 0) { P.gone -= TICK; if (P.gone <= 0) { P.me = E.newPlayer(L, L.starts[you]); P.safe = 2; } return; }
    P.safe = Math.max(0, P.safe - TICK);
    E.step(L, me, { dirs: P.dirs, run: P.run }, TICK);
    if (me.warp) buzz(30);
    feelAround(0, me);
    const cell = E.cellAt(L, me.x, me.y);
    if (me.moving && cell !== P.cell && L.creaks.includes(cell)) { P.rings.push({ x: me.x, y: me.y, r: L.hears * 1.5 * CELL, t: 0, c: '#ffd166' }); buzz(20); }
    P.cell = cell;
    if (!P.safe && P.beasts.some((m) => E.caught(me, m))) {
      P.gone = 0.7; P.dirs = []; buzz(120); paintPad();
      send({ type: 'caught' }); return;
    }
    // Meeting your partner (nothing between you): you share your maps
    const close = far(me, mateAt()) < 2.2 && E.feel(L, cell).includes(E.cellAt(L, mate.tx, mate.ty));
    if (close) {
      if (!P.together) { const news = [...P.felt[1]].some((c) => !P.felt[0].has(c)); banner('Found you! 💞', news ? 'You share your maps' : 'Stay close'); buzz(40); }
      P.ping = null; for (const list of [P.felt, P.known]) { const all = new Set([...list[0], ...list[1]]); list[0] = all; list[1] = new Set(all); }
    }
    if (close) P.together = 1; else if (far(me, mateAt()) > 6) P.together = 0;
    hint();
  }
  const danger = () => Math.min(99, ...(P.beasts || []).filter((m) => m.mode !== 'sleep').map((m) => far(m, P.me)));
  const SAY = { here: ['📣', 'I’M HERE', 'I’m here!'], exit: ['🚪', 'EXIT!', 'I found the exit!'], help: ['👹', 'HELP!', 'Help, it’s after me!'] };
  function message() { // what your shout would say right now
    const { L, me } = P; if (P.beasts?.some((m) => (m.mode === 'rush' || m.mode === 'hunt') && far(m, me) < 7)) return 'help';
    return P.known[0].has(L.exit) && far(me, E.at(L, L.exit)) < 3 ? 'exit' : 'here';
  }
  function hint() {
    const { L, v, ctx } = P; const open = v.keys.every(Boolean); const exit = P.known[0].has(L.exit); const left = v.keys.filter((k) => !k).length; let tip;
    if (P.beasts.some((m) => m.mode === 'rush' && far(m, P.me) < 7)) tip = 'It’s after you! Run, turn corners, then walk.';
    else if (v.out[ctx.you]) tip = `You’re on the exit. Shout so ${ctx.oppName} can find you!`;
    else if (exit && !open) tip = `This is the exit, but it’s locked. Find the ${left > 1 ? `${left} keys` : 'key'} 🔑`;
    else if (exit) tip = `You know where the exit is. Get there with ${ctx.oppName}!`;
    else if (P.ping) tip = `Follow the arrow to ${ctx.oppName}.`;
    else if (P.together) tip = open ? 'Find the exit together.' : `Look for the ${left > 1 ? `${left} golden keys` : 'golden key'} and the exit.`;
    else tip = `Where is ${ctx.oppName}? Shout, but the monster hears it too.`;
    if (tip !== P.tip) { P.tip = tip; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${tip}`; }
    const say = message(); if (say !== P.say) { P.say = say; const el = document.querySelector('.mm-shout span'); if (el) el.textContent = `${SAY[say][0]} ${SAY[say][1]}`; }
  }
  const share = PartnerSync.sender();
  const sendPos = () => { P.me.vx = P.me.moving ? 1 : 0; share(P.me, P.me.moving ? [1, 0, -1, 0][P.me.look] : 0, P.mate, P.ctx.live, { seed: P.seed }); };
  function hearShout(q) {
    const { L, ctx } = P; const at = E.at(L, q.c); const mine = q.by === ctx.you;
    for (const k of [0, 0.2]) P.rings.push({ ...at, r: L.shout * CELL, t: k, c: COLOR[q.by] });
    P.lights.push({ ...at, t: 0, r: mine ? 8.5 : 3 }); // the echo lights up the walls for a moment
    if (mine) return;
    buzz(q.say === 'help' ? 120 : 50); P.ping = { ...at, until: performance.now() + 7000 - (q.age || 0), say: q.say }; P.note = { text: `${ctx.oppName}: ${SAY[q.say]?.[2] || SAY.here[2]}`, until: performance.now() + 4000 };
    if (q.say === 'exit') P.known[0].add(L.exit);
  }

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const { L, me, mate, ctx, v } = P; const ms = clock();
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W; const want = { x: me.x - VIEW_W / 2, y: me.y - VIEW_H / 2 }; // you're always in the middle: no clue where in the maze you are
    if (!P.cam || Math.hypot(want.x - P.cam.x, want.y - P.cam.y) > 6) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.2; P.cam.y += (want.y - P.cam.y) * 0.2;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (y - P.cam.y) * u;
    const tint = (c) => M.shift(c, L.hue); const line = (w, c) => { g.lineWidth = u * w; g.strokeStyle = c; g.lineCap = 'round'; };
    const round = (x, y, w, h, r, c) => { g.beginPath(); g.roundRect(X(x), Y(y), w * u, h * u, r * u); if (c) { g.fillStyle = c; g.fill(); } };
    const disc = (x, y, r, c) => { g.beginPath(); g.arc(X(x), Y(y), r * u, 0, 7); g.fillStyle = c; g.fill(); };
    const emoji = (s, x, y, size) => { g.font = `${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, y, m = 2) => x > P.cam.x - m && x < P.cam.x + VIEW_W + m && y > P.cam.y - m && y < P.cam.y + VIEW_H + m;
    const size = L.w * L.h; const open = v.keys.every(Boolean);

    g.fillStyle = '#030409'; g.fillRect(0, 0, canvas.width, canvas.height);
    for (let c = 0; c < size; c++) { if (L.solid[c]) continue; const q = E.at(L, c); if (seen(q.x, q.y)) { g.fillStyle = tint('#3a427c'); g.fillRect(X(q.x - 1) - 1, Y(q.y - 1) - 1, CELL * u + 2, CELL * u + 2); } }

    // Things on the floor
    const hole = (c) => { const q = E.at(L, c); disc(q.x, q.y, 0.78, '#4b5170'); disc(q.x, q.y, 0.62, '#05060d'); line(0.08, '#7fe3ff'); g.beginPath(); g.arc(X(q.x), Y(q.y), u * (0.2 + ((t * 0.4) % 0.45)), 0, 7); g.stroke(); };
    const door = () => { const q = E.at(L, L.exit); round(q.x - 0.78, q.y - 0.78, 1.56, 1.56, 0.2, open ? '#2f9e6b' : '#454b73'); emoji(open ? '🚪' : '🔒', q.x, q.y + 0.05, open ? 1.05 : 0.8); if (open) { line(0.08, '#8dffc6'); g.globalAlpha *= 0.5 + 0.5 * Math.sin(t * 5); g.beginPath(); g.roundRect(X(q.x - 0.88), Y(q.y - 0.88), 1.76 * u, 1.76 * u, 0.25 * u); g.stroke(); } };
    const key = (c) => { const q = E.at(L, c); disc(q.x, q.y, 0.7, '#ffd16633'); emoji('🔑', q.x, q.y + 0.07 * Math.sin(t * 4), 0.95); };
    for (const c of L.creaks) { const q = E.at(L, c); for (let k = 0; k < 3; k++) round(q.x - 0.7, q.y - 0.68 + k * 0.48, 1.4, 0.4, 0.06, k % 2 ? '#7a5634' : '#8d6540'); line(0.05, '#3a2614'); g.beginPath(); g.moveTo(X(q.x - 0.3), Y(q.y - 0.6)); g.lineTo(X(q.x), Y(q.y - 0.1)); g.lineTo(X(q.x - 0.15), Y(q.y + 0.2)); g.lineTo(X(q.x + 0.3), Y(q.y + 0.6)); g.stroke(); }
    L.holes.forEach(hole); door(); g.globalAlpha = 1; L.keys.forEach((c, i) => { if (!v.keys[i]) key(c); });

    const walls = (test, off = 0) => { g.beginPath(); for (let c = 0; c < size; c++) { if (L.solid[c] || !test(c)) continue; const q = E.at(L, c); if (!seen(q.x, q.y)) continue; for (let d = 0; d < 4; d++) { if (E.isOpen(L, c, d)) continue; const mx = q.x + E.DX[d]; const my = q.y + E.DY[d] + off; g.moveTo(X(mx - E.DY[d]), Y(my - E.DX[d])); g.lineTo(X(mx + E.DY[d]), Y(my + E.DX[d])); } } g.stroke(); };
    line(0.36, tint('#0b0e20')); walls(() => true, 0.09); line(0.3, tint('#93a0ff')); walls(() => true);

    // The two of you
    const box = (p, who, look, hidden, blink) => {
      g.globalAlpha = blink && Math.sin(t * 30) > 0 ? 0.35 : hidden ? 0.6 : 1; const b = p.moving ? Math.abs(Math.sin(t * (p.run ? 16 : 9))) * 0.07 : 0; const x = p.x - SIZE / 2; const y = p.y - SIZE / 2 - b;
      round(x, y, SIZE, SIZE, 0.16, COLOR[who]); line(0.06, who === ctx.you ? '#fff' : '#ffffff55'); g.stroke();
      const ex = E.DX[look] * 0.13; const ey = E.DY[look] * 0.12; for (const k of [-0.16, 0.16]) round(p.x + k + ex - 0.055, p.y - 0.1 + ey - b, 0.11, 0.18, 0.05, '#1c1426'); g.globalAlpha = 1;
    };
    const inGrass = (p) => L.grass.includes(E.cellAt(L, p.x, p.y));
    const mx = mate.x - (P.old ? P.old.x : mate.x); const my = mate.y - (P.old ? P.old.y : mate.y); P.old = { x: mate.x, y: mate.y }; if (Math.hypot(mx, my) > 0.004) { P.mlook = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? 0 : 2) : my > 0 ? 1 : 3; P.mgo = t; }
    box({ x: mate.x, y: mate.y, run: mate.run, moving: t - (P.mgo || 0) < 0.15 }, ctx.opp, P.mlook ?? 1, inGrass(mate) && !mate.run);

    // The monster
    (P.beasts || []).forEach((m, i) => {
      if (!seen(m.x, m.y)) return; const zz = m.mode === 'sleep'; const angry = m.mode === 'rush'; const b = zz ? 0.04 * Math.sin(t * 2) : 0.06 * Math.sin(t * (angry ? 16 : 8)); const s = 0.72;
      g.fillStyle = angry ? '#ff4d5e' : BEAST[i]; g.beginPath(); g.moveTo(X(m.x - s), Y(m.y + s)); g.lineTo(X(m.x - s), Y(m.y - 0.1 - b)); g.quadraticCurveTo(X(m.x - s), Y(m.y - s - b), X(m.x), Y(m.y - s - b)); g.quadraticCurveTo(X(m.x + s), Y(m.y - s - b), X(m.x + s), Y(m.y - 0.1 - b)); g.lineTo(X(m.x + s), Y(m.y + s));
      for (let k = 0; k < 4; k++) { g.lineTo(X(m.x + s - (k + 0.5) * 0.36), Y(m.y + s - 0.2 + 0.08 * Math.sin(t * 10 + k))); g.lineTo(X(m.x + s - (k + 1) * 0.36), Y(m.y + s)); } g.fill();
      g.fillStyle = '#ffffffcc'; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(X(m.x + k * 0.55), Y(m.y - 0.45 - b)); g.lineTo(X(m.x + k * 0.62), Y(m.y - 1 - b)); g.lineTo(X(m.x + k * 0.25), Y(m.y - 0.66 - b)); g.fill(); }
      if (!zz) { g.fillStyle = '#1c1426'; g.beginPath(); g.moveTo(X(m.x - 0.35), Y(m.y + 0.18)); for (let k = 1; k <= 6; k++) g.lineTo(X(m.x - 0.35 + k * 0.117), Y(m.y + (k % 2 ? 0.32 : 0.18))); g.lineTo(X(m.x + 0.35), Y(m.y + (angry ? 0.52 : 0.4))); g.lineTo(X(m.x - 0.35), Y(m.y + (angry ? 0.52 : 0.4))); g.fill(); } else emoji('💤', m.x + 0.5, m.y - 1.2, 0.7);
    });
    for (const c of L.grass) { const q = E.at(L, c); if (!seen(q.x, q.y)) continue; for (let k = 0; k < 9; k++) { const x = q.x - 0.72 + (k % 5) * 0.36 + (k > 4 ? 0.15 : 0); const y = q.y + (k > 4 ? 0.2 : 0.8); const s = 0.08 * Math.sin(t * 2 + x * 3); g.fillStyle = k % 2 ? '#3fae62e6' : '#57c97ae6'; g.beginPath(); g.moveTo(X(x - 0.17), Y(y)); g.quadraticCurveTo(X(x - 0.05), Y(y - 0.5), X(x + s), Y(y - 0.85)); g.quadraticCurveTo(X(x + 0.1), Y(y - 0.4), X(x + 0.17), Y(y)); g.fill(); } }

    // The dark: only what's right next to you, and what an echo lights up for a moment
    const d = (P.shade ||= document.createElement('canvas')); if (d.width !== canvas.width || d.height !== canvas.height) { d.width = canvas.width; d.height = canvas.height; } const h = d.getContext('2d');
    h.globalCompositeOperation = 'source-over'; h.globalAlpha = 1; h.fillStyle = '#030409'; h.fillRect(0, 0, d.width, d.height); h.globalCompositeOperation = 'destination-out';
    const light = (p, r, a) => { const f = h.createRadialGradient(X(p.x), Y(p.y), r * u * 0.3, X(p.x), Y(p.y), r * u); f.addColorStop(0, '#000'); f.addColorStop(1, '#0000'); h.globalAlpha = a; h.fillStyle = f; h.fillRect(X(p.x - r), Y(p.y - r), r * 2 * u, r * 2 * u); };
    light(me, L.glow + 0.08 * Math.sin(t * 3), 0.92); P.lights = P.lights.filter((q) => q.t < 1); for (const q of P.lights) { q.t += 0.009; light(q, q.r * Math.min(1, 0.25 + q.t * 5), 0.85 * (1 - q.t) ** 0.7); }
    g.drawImage(d, 0, 0);

    // Your own map: faint lines where you've been, and what you noticed there
    g.globalAlpha = 0.3; line(0.09, tint('#93a0ff')); walls((c) => P.felt[0].has(c)); const know = P.known[0];
    g.globalAlpha = 0.45; for (const c of L.holes) if (know.has(c)) hole(c); for (const c of L.grass) if (know.has(c)) { const q = E.at(L, c); emoji('🌿', q.x, q.y, 0.8); } L.keys.forEach((c, i) => { if (!v.keys[i] && know.has(c)) { g.globalAlpha = 0.9; key(c); } }); if (know.has(L.exit)) { g.globalAlpha = 0.85; door(); } g.globalAlpha = 1;
    if (P.gone <= 0) box(me, ctx.you, me.look, inGrass(me) && !me.run, P.safe > 0); else emoji('💥', me.x, me.y, 1.6);

    // What you hear: running, shouts, and the monster's heavy steps
    const near = (P.beasts || []).filter((m) => m.mode !== 'sleep'); if (t - P.stepAt > 0.5) { P.stepAt = t; for (const m of near) if (far(m, me) < 9 && (m.dx || m.dy)) P.rings.push({ x: m.x, y: m.y, r: 1.5, t: 0, c: '#ff5c6e' }); if (mate.run && t - (P.mgo || 0) < 0.15 && far(mate, me) < L.hears * CELL) P.rings.push({ x: mate.x, y: mate.y, r: 1.2, t: 0, c: COLOR[ctx.opp] }); }
    if (me.run) { line(0.05, '#ffffff44'); g.beginPath(); g.arc(X(me.x), Y(me.y), u * L.hears * CELL * (0.75 + 0.25 * ((t * 1.6) % 1)), 0, 7); g.stroke(); }
    P.rings = P.rings.filter((r) => r.t < 1); for (const r of P.rings) { r.t += 0.025; g.globalAlpha = 1 - r.t; line(0.12, r.c); g.beginPath(); g.arc(X(r.x), Y(r.y), u * r.r * r.t, 0, 7); g.stroke(); g.globalAlpha = 1; }
    for (const m of near) { const a = Math.min(1, (6 - far(m, me)) / 2); if (a <= 0) continue; g.globalAlpha = a; for (const k of [-0.27, 0.27]) { disc(m.x + k, m.y - 0.15, 0.2, m.mode === 'rush' ? '#ff5c4d' : '#fff3a0'); disc(m.x + k + m.dx * 0.08, m.y - 0.15 + m.dy * 0.08, 0.1, '#1c1426'); } const mark = { rush: '❗', hunt: '👂', sniff: '❓' }[m.mode]; if (mark) emoji(mark, m.x + 0.5, m.y - 1.2, 0.65); g.globalAlpha = 1; }
    const close = danger(); if (close < 9) { const f = g.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.4, canvas.width / 2, canvas.height / 2, canvas.height * 0.62); f.addColorStop(0, '#ff2b4400'); f.addColorStop(1, '#ff2b44'); g.globalAlpha = (1 - close / 9) * (0.6 + 0.25 * Math.sin(t * (13 - close))); g.fillStyle = f; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }

    // Where a shout came from, and the breeze from the exit when you've been lost for long
    const point = (q, c, icon, reach) => {
      const x = q.x - P.cam.x; const y = q.y - P.cam.y; const cx = VIEW_W / 2; const cy = VIEW_H / 2; const len = Math.max(0.01, Math.hypot(x - cx, y - cy)); const inside = !reach && x > 1 && x < VIEW_W - 1 && y > 1 && y < VIEW_H - 1;
      if (inside) { line(0.1, c); for (const k of [0, 0.5]) { const w = (t + k) % 1; g.globalAlpha = 1 - w; g.beginPath(); g.arc(X(q.x), Y(q.y), u * (0.4 + w * 0.9), 0, 7); g.stroke(); } g.globalAlpha = 1; emoji(icon, q.x, q.y, 0.7); return; }
      const k = reach ? reach / len : Math.min((cx - 1) / Math.max(0.01, Math.abs(x - cx)), (cy - 1) / Math.max(0.01, Math.abs(y - cy))); const ax = P.cam.x + cx + (x - cx) * k; const ay = P.cam.y + cy + (y - cy) * k; const a = Math.atan2(y - cy, x - cx); const s = 1 + 0.08 * Math.sin(t * 8);
      disc(ax, ay, 0.62 * s, '#0b0f22'); g.fillStyle = c; g.beginPath(); for (const [r, o] of [[1.05, 0], [0.68, 0.55], [0.68, -0.55]]) g.lineTo(X(ax + Math.cos(a + o) * r * s), Y(ay + Math.sin(a + o) * r * s)); g.fill(); emoji(icon, ax, ay + 0.03, 0.7);
    };
    if (P.ping) { if (now > P.ping.until) P.ping = null; else point(P.ping, COLOR[ctx.opp], (SAY[P.ping.say] || SAY.here)[0]); }
    if (ms > 60000 && !know.has(L.exit) && ms % 10000 < 3000) { g.globalAlpha = Math.sin(((ms % 10000) / 3000) * Math.PI); const q = E.at(L, L.exit); if (far(q, me) > 0.1) point(q, '#8dffc6', '🍃', 3.4 + (ms % 10000) / 6000); g.globalAlpha = 1; }
    if (P.note) { if (now > P.note.until) P.note = null; else { g.font = `800 ${0.62 * u}px system-ui, sans-serif`; const w = Math.min(VIEW_W - 0.6, g.measureText(P.note.text).width / u + 0.9); g.beginPath(); g.roundRect((VIEW_W / 2 - w / 2) * u, 0.45 * u, w * u, 1.15 * u, 0.55 * u); g.fillStyle = COLOR[ctx.opp]; g.fill(); g.fillStyle = '#140d22'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(P.note.text, (VIEW_W / 2) * u, 1.05 * u, (w - 0.5) * u); } }
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.mm-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) { P.acc += dt; while (P.acc >= TICK) { P.acc -= TICK; tick(); } sendPos(); }
    if (P.L) draw(canvas, now);
    const wait = Math.max(0, (P.ready || 0) - now); const b = document.querySelector('.mm-shout'); if (b) { b.classList.toggle('off', wait > 0); b.style.setProperty('--w', `${wait / 40}%`); }
    requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- Controls: a round pad, RUN (hold) and SHOUT
  const KEYS = { ArrowRight: 0, d: 0, D: 0, ArrowDown: 1, s: 1, S: 1, ArrowLeft: 2, a: 2, A: 2, ArrowUp: 3, w: 3, W: 3 };
  const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  const setDirs = (list) => { P.dirs = list; paintPad(); };
  function paintPad() { document.querySelectorAll('.mm-pad i').forEach((el, d) => el.classList.toggle('on', P.dirs[0] === d)); document.querySelector('.mm-run')?.classList.toggle('on', P.run); }
  function shout() { if (!P.v || P.v.over || performance.now() < (P.ready || 0) || P.gone > 0) return; P.ready = performance.now() + 4000; send({ type: 'shout', say: message() }); }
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
        P.seed = null; P.say = null; P.dirs = []; P.run = false; P.ready = 0;
        el.innerHTML = `<div class="tw mm">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="pb-cards tt-keys"></span>
            <button class="tw-skip" title="Ask for a different maze"></button></div>
          <div class="tw-view"><canvas class="mm-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Eaten! 👹</h2><p></p><button class="btn primary tw-again">Try again ↻</button></div></div>
          <p class="tw-tip"></p>
          <div class="mm-ctl"><div class="mm-pad"><i>▶</i><i>▼</i><i>◀</i><i>▲</i></div><div class="mm-act"><div class="tw-btn mm-shout"><span>📣 I’M HERE</span></div><div class="tw-btn tw-jump mm-run">RUN<small>hold</small></div></div></div>
          <p class="tw-keys">Move with the <b>arrow keys</b>, hold <b>Shift</b> to run, <b>Space</b> to shout</p>
        </div>`;
        wire(el);
      }
      if (P.seed !== v.seed) startMaze(v);
      else { P.t0 = Math.min(P.t0, performance.now() - v.elapsed); P.steps = v.steps; }
      if (v.slip && v.slip.n > P.slip) { P.slip = v.slip.n; banner('Caught! 👹', `It got ${v.slip.by === ctx.you ? 'you' : ctx.oppName}. It naps somewhere else now.`); }
      if (v.shout && v.shout.n > P.heard) { P.heard = v.shout.n; hearShout(v.shout); }
      const got = v.keys.filter(Boolean).length; if (got > P.keys) { P.keys = got; buzz(40); banner('Key found! 🔑', got === v.keys.length ? 'The exit is open' : 'One more to find'); }
      P.ready = Math.min(P.ready || 0, performance.now() + 4000);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Maze ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.pb-cards').innerHTML = v.keys.map((k, i) => `<i style="--c:#ffd166" class="${k ? 'got' : ''}" data-k="${i}">🔑</i>`).join('');
      window.BoxControls.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>maze ${v.level}</b>.<br>Best on this device: maze ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached maze ${v.level} together 👹`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — find each other and the exit in the dark`;
    },
  };
})();
