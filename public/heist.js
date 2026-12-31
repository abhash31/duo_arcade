/* Museum Heist — screen and partner syncing. Movement: tower-engine.js, museums, security and carrying: heist-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.HeistEngine; const C = window.BoxControls;
  const { SIZE } = E;
  const VIEW_W = 11; const VIEW_H = (VIEW_W * 19) / 14; const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const HOW = { laser: 'touched a laser', camera: 'on camera', guard: 'seen by a guard' };
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => (performance.now() - P.t0) / 1000; // the security clock, about the same on both screens

  function startRun(v) {
    const newMuseum = !P.L || P.L.seed !== v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (newMuseum) { P.L = E.build(v.seed, v.level); P.art = E.art(v.seed); }
    const { you, opp } = P.ctx; const { L } = P;
    const at = v.carrying ? [{ x: L.painting.x + 1.2, y: L.painting.y }, { x: L.painting.x, y: L.painting.y }] : L.starts;
    P.t0 = performance.now() - v.elapsed;
    P.me = M.newPlayer(at[you]);
    P.mate = PartnerSync.make({ x: at[opp].x, y: at[opp].y }, P.mate);
    P.held = new Set(); P.sent = new Set(); P.up = Object.fromEntries(v.open.map((id) => [id, 1])); P.step = null; P.atGoal = false; P.carrying = v.carrying; P.busted = false; P.seen = 0; P.room = null; P.acc = 0; P.cam = null;
    C.input.jump = false;
    if (!newMuseum && v.caught) banner('🚨 ALARM!', `${v.caught.by === you ? 'You' : P.ctx.oppName} ${v.caught.how === 'laser' ? '' : v.caught.by === you ? 'were ' : 'was '}${HOW[v.caught.how]}`);
    else if (v.loot.length > P.stolen) banner('Got away! 🚐', `“${v.loot[v.loot.length - 1]}” is yours. Next: “${P.art.title}”`);
    else banner(`Museum ${v.level}`, `Tonight’s target: “${P.art.title}”`);
    P.stolen = v.loot.length;
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  const setTip = (text) => { const t = document.querySelector('.tw-tip'); if (t) t.textContent = `💡 ${text}`; };
  const once = (key, action) => { if (!P.sent.has(key)) { P.sent.add(key); send(action); } };

  // Your key for this vault: 0 = still hanging there, 1 = you're carrying it, 2 = in the lock. Yours counts straight away.
  function keyState(door, who) {
    const k = P.v.keys[door] ? P.v.keys[door][who] : 0;
    if (who !== P.ctx.you) return k;
    return P.sent.has(`lock${door}`) ? 2 : P.sent.has(`key${door}`) ? Math.max(1, k) : k;
  }
  const colour = (who) => (who ? 'blue' : 'pink');
  function vaultTip(step, v) {
    const me = colour(P.ctx.you);
    if (step === 'open') return v.carrying ? 'This vault is still open. Carry the painting straight through.' : 'The vault is open. Go through!';
    if (step === 0) return `Grab the ${me} key, that one is yours. Jump if it hangs too high.`;
    if (step === 1) return `You’ve got the ${me} key! Take it to the ${me} lock on the vault door.`;
    return `Your key is in. Now ${P.ctx.oppName} needs to bring the ${colour(P.ctx.opp)} key.`;
  }

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P;
    if (P.busted) return;
    const at = { x: mate.tx, y: mate.ty, ground: mate.tground };
    const press = (p, who) => L.plates.filter((q) => M.pressing(p, who, q)).map((q) => q.id);
    const mine = press(me, ctx.you); const theirs = press(at, ctx.opp);
    P.held = new Set([...mine, ...theirs]);
    PartnerSync.advance(mate, L, me);

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    P.dir = dir;
    E.step(L, me, ctx.you, { dir, jump: C.input.jump }, TICK, { active: new Set([...v.open, ...P.held]), carrying: v.carrying, partner: at });
    C.input.jump = false;
    for (const k of L.keys) {
      const at2 = keyState(k.door, ctx.you);
      if (at2 === 0 && E.touchingKey(me, ctx.you, k)) { once(`key${k.door}`, { type: 'key', id: k.door }); if (navigator.vibrate) navigator.vibrate(30); }
      if (at2 === 1 && E.atDoor(me, L.doors.find((d) => d.id === k.door))) { once(`lock${k.door}`, { type: 'lock', id: k.door }); if (navigator.vibrate) navigator.vibrate(30); }
    }
    for (const d of L.doors) if (v.open.includes(d.id) && P.up[d.id] === undefined) { P.up[d.id] = 0; banner('🔓 Vault open!', 'Both keys are in'); }
    for (const id in P.up) P.up[id] = Math.min(1, P.up[id] + TICK / 0.7); // sliding up
    const how = E.spotted(L, me, clock(), P.held);
    P.seen = how ? P.seen + TICK : Math.max(0, P.seen - TICK); // a blink of light is forgiven
    if (P.seen > (how === 'laser' ? 0.05 : 0.15)) {
      P.busted = true;
      if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
      send({ type: 'caught', how });
      return;
    }
    const goal = v.carrying ? L.van : L.painting; const m = me.x + SIZE / 2;
    const there = me.ground && m > goal.x - (v.carrying ? 0 : 0.6) && m < goal.x + goal.w + (v.carrying ? 0 : 0.6);
    if (v.carrying !== P.carrying) { P.carrying = v.carrying; P.atGoal = false; P.room = null; banner('Got it! 🖼️', 'It’s heavy. Carry it back to the van together!'); }
    if (there !== P.atGoal) { P.atGoal = there; send({ type: 'at', on: there, carrying: v.carrying }); }
    const room = L.rooms.find((q) => m >= q.x && m < q.x + q.w) || (m < 5 ? 'van' : m > L.painting.x - 2.2 ? 'art' : 'hall');
    const vault = room.name === 'keys' && L.doors.find((d) => d.x > room.x && d.x < room.x + room.w);
    const step = vault ? (v.open.includes(vault.id) ? 'open' : keyState(vault.id, ctx.you)) : null;
    if (room !== P.room || step !== P.step) {
      P.room = room; P.step = step;
      if (room === 'van') setTip(v.carrying ? 'Get the painting into the van, both of you!' : 'Sneak to the far right to find the painting.');
      else if (room === 'art') setTip(v.carrying ? 'Walk back in step: you can’t go further than your partner keeps up.' : 'There it is! Stand by the painting together to lift it.');
      else if (room === 'hall') setTip(v.carrying ? 'Mind the steps! Jump them one at a time, close together.' : 'A quiet hallway. Nobody’s watching here.');
      else if (vault) setTip(vaultTip(step, v));
      else setTip(room.tip);
    }
  }

  const share = PartnerSync.sender();
  const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.v.seed, attempt: P.v.attempt });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const tt = now / 1000; const t = clock();
    const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W;
    const want = { x: Math.max(0, Math.min(L.end + 1 - VIEW_W, me.x + SIZE / 2 - VIEW_W / 2)), y: me.y - 5 };
    if (!P.cam) P.cam = want;
    P.cam.x += (want.x - P.cam.x) * 0.15; P.cam.y += (want.y - P.cam.y) * 0.08;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (VIEW_H - (y - P.cam.y)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px Figtree, system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, w = 0) => x + w > P.cam.x - 1 && x < P.cam.x + VIEW_W + 1;
    const painting = (a, x, y, s) => { // framed, drawn from the museum's seed
      box(x, y, s, s * 0.8, '#d9a441'); const i = s * 0.09; const w = s - 2 * i; const h = s * 0.8 - 2 * i;
      g.save(); g.beginPath(); g.rect(X(x + i), Y(y + i + h), w * u, h * u); g.clip();
      g.fillStyle = `hsl(${a.hue},45%,72%)`; g.fillRect(X(x + i), Y(y + i + h), w * u, h * u);
      for (const q of a.shapes) {
        g.fillStyle = `hsl(${q.hue},65%,50%)`; const cx = X(x + i + q.x * w); const cy = Y(y + i + q.y * h); const r = q.s * w * u;
        g.beginPath(); if (q.kind === 0) g.arc(cx, cy, r, 0, 7); else if (q.kind === 1) g.rect(cx - r, cy - r / 2, r * 2, r); else { g.moveTo(cx, cy - r); g.lineTo(cx + r, cy + r); g.lineTo(cx - r, cy + r); } g.fill();
      }
      g.restore();
    };

    // Plain wall, darker the deeper you go in
    const deep = Math.max(0, Math.min(1, P.cam.x / Math.max(1, L.end - VIEW_W)));
    g.fillStyle = M.tone([64 - 26 * deep, 56 - 24 * deep, 84 - 24 * deep], L.hue); g.fillRect(0, 0, canvas.width, canvas.height);
    for (const r of L.rooms) if (seen(r.x, 0.3)) box(r.x - 0.08, r.y, 0.16, 7, '#00000033');

    // Van
    if (seen(L.van.x, 4)) {
      const q = L.van; round(q.x, q.y + 0.35, 3.2, 1.9, 0.25); g.fillStyle = '#3d8f6a'; g.fill(); round(q.x + 2.35, q.y + 1.2, 0.75, 0.75, 0.12); g.fillStyle = '#bfe8ff'; g.fill();
      text('PIZZA', q.x + 1.2, q.y + 1.4, 0.5, '#fff');
      for (const w of [0.7, 2.5]) { g.beginPath(); g.arc(X(q.x + w), Y(q.y + 0.35), u * 0.34, 0, 7); g.fillStyle = '#1c1426'; g.fill(); }
    }
    // Hiding places
    for (const c of L.cameras) for (const q of c.covers) if (seen(q - 1, 2)) { // statue on a plinth
      box(q - 0.6, c.y, 1.2, 0.5, '#8d86a8'); round(q - 0.38, c.y + 0.5, 0.76, 1.1, 0.3); g.fillStyle = '#b9b3cf'; g.fill(); g.beginPath(); g.arc(X(q), Y(c.y + 1.85), u * 0.3, 0, 7); g.fill();
    }
    for (const c of L.guards) for (const q of c.covers) if (seen(q - 1, 2)) { // curtain
      for (let i = 0; i < 4; i++) box(q - 0.6 + i * 0.3, c.y, 0.28, 2.3, i % 2 ? '#8e2b45' : '#a83a56'); box(q - 0.7, c.y + 2.3, 1.4, 0.12, '#d9a441');
    }

    for (const s of L.solids) if (seen(s.x, s.w)) box(s.x - 0.01, s.y, s.w + 0.02, s.h, M.shift('#2a2338', L.hue));
    for (const s of L.floors) if (seen(s.x, s.w)) box(s.x, s.y - 0.14, s.w, 0.14, M.shift('#a9793f', L.hue / 2));

    // Security
    for (const c of L.cameras) {
      const x = E.sweep(c, t).x; if (!seen(c.x0, c.x1 - c.x0)) continue;
      g.fillStyle = 'rgba(255,90,90,0.28)'; g.beginPath(); g.moveTo(X(x - E.BEAM * 0.8), Y(c.y + 6)); g.lineTo(X(x + E.BEAM * 0.8), Y(c.y + 6)); g.lineTo(X(x + E.BEAM), Y(c.y)); g.lineTo(X(x - E.BEAM), Y(c.y)); g.fill();
      box(c.x0, c.y + 6.35, c.x1 - c.x0, 0.08, '#1c1426'); round(x - 0.35, c.y + 6, 0.7, 0.4, 0.1); g.fillStyle = '#d6dbe6'; g.fill(); box(x - 0.08, c.y + 6.05, 0.16, 0.12, '#ff4d4d');
    }
    for (const q of L.guards) {
      const s = E.sweep(q, t); if (!seen(s.x - 3, 6)) continue;
      const to = s.dir > 0 ? Math.min(q.x1, s.x + E.TORCH) : Math.max(q.x0, s.x - E.TORCH);
      g.fillStyle = 'rgba(255,246,184,0.42)'; g.beginPath(); g.moveTo(X(s.x), Y(q.y + 0.95)); g.lineTo(X(to), Y(q.y + 1.8)); g.lineTo(X(to), Y(q.y)); g.lineTo(X(s.x), Y(q.y + 0.7)); g.fill();
      round(s.x - 0.35, q.y, 0.7, 1.05, 0.12); g.fillStyle = '#4c5fa8'; g.fill(); box(s.x - 0.42, q.y + 1, 0.84, 0.16, '#28336b'); box(s.x - 0.28, q.y + 1.12, 0.56, 0.16, '#28336b'); box(s.x + s.dir * 0.18 - 0.05, q.y + 0.68, 0.1, 0.15, '#fff');
    }
    window.drawObstacles(g, L, { X, Y, u });
    for (const z of L.lasers) {
      if (!seen(z.x)) continue;
      const on = E.laserOn(z, t, P.held); const soon = !z.id && !on && !E.laserOn(z, t - 0.0001, P.held) && E.laserOn(z, t + 0.35, P.held);
      box(z.x - 0.16, z.y + z.h, 0.32, 0.2, '#1c1426'); box(z.x - 0.16, z.y, 0.32, 0.08, '#1c1426');
      if (on || soon) { g.save(); g.globalAlpha = on ? 1 : 0.25 + 0.2 * Math.sin(tt * 40); g.shadowColor = '#ff4d4d'; g.shadowBlur = u * 0.4; box(z.x - 0.05, z.y, 0.1, z.h, '#ff4d4d'); g.restore(); }
    }
    const key = (x, y, who, s = 1, glow = false) => { // lying flat, ring on the left
      g.save();
      if (glow) { g.shadowColor = COLOR[who]; g.shadowBlur = u * 0.5; }
      g.strokeStyle = '#1c1426'; g.fillStyle = COLOR[who]; g.lineJoin = 'round';
      const path = () => { g.beginPath(); g.arc(X(x - 0.24 * s), Y(y), 0.17 * s * u, 0, 7); g.moveTo(X(x - 0.07 * s), Y(y)); g.lineTo(X(x + 0.4 * s), Y(y)); g.moveTo(X(x + 0.2 * s), Y(y)); g.lineTo(X(x + 0.2 * s), Y(y - 0.17 * s)); g.moveTo(X(x + 0.37 * s), Y(y)); g.lineTo(X(x + 0.37 * s), Y(y - 0.17 * s)); };
      path(); g.lineWidth = 0.2 * s * u; g.stroke(); g.shadowBlur = 0; path(); g.strokeStyle = COLOR[who]; g.lineWidth = 0.1 * s * u; g.stroke();
      g.restore();
    };
    for (const q of L.doors) {
      if (!seen(q.x - 0.5, 2)) continue;
      const up = P.up[q.id] === undefined ? 0 : P.up[q.id]; const lift = up * 4.6; const h = q.h - lift; // slides up into the wall
      box(q.x - 0.12, q.y + 6.9, q.w + 0.24, 0.3, '#4a5162');
      box(q.x, q.y + lift, q.w, h, '#8c96a8'); for (let i = 0; i < 6; i++) if (i + 0.4 < h) box(q.x + 0.1, q.y + lift + 0.4 + i, q.w - 0.2, 0.12, '#5b6474');
      round(q.x - 0.22, q.y + lift + 0.62, q.w + 0.44, 1.9, 0.14); g.fillStyle = '#39404f'; g.fill(); // the lock plate
      for (const who of [0, 1]) {
        const y = q.y + lift + 2.05 - who * 0.95; const inside = up > 0 || keyState(q.id, who) === 2;
        g.beginPath(); g.arc(X(q.x + 0.3), Y(y), u * 0.36, 0, 7); g.fillStyle = inside ? COLOR[who] : '#1c1426'; g.fill(); g.strokeStyle = COLOR[who]; g.lineWidth = u * 0.08; g.stroke();
        if (inside) text('✓', q.x + 0.3, y, 0.46, '#1c1426'); else { g.beginPath(); g.arc(X(q.x + 0.3), Y(y + 0.07), u * 0.1, 0, 7); g.fillStyle = COLOR[who]; g.fill(); box(q.x + 0.26, y - 0.2, 0.08, 0.26, COLOR[who]); }
      }
    }
    for (const k of L.keys) {
      if (!seen(k.x - 1, 2) || keyState(k.door, k.who) !== 0 || v.open.includes(k.door)) continue;
      const y = k.y + 0.07 * Math.sin(tt * 3 + k.x); const mine = k.who === ctx.you;
      if (k.y - k.floor > 1.5) box(k.x - 0.02, y + 0.15, 0.04, k.floor + 7 - y, '#ffffff22'); else { box(k.x - 0.3, k.floor, 0.6, 0.3, '#8d86a8'); box(k.x - 0.4, k.floor + 0.3, 0.8, 0.08, '#b9b3cf'); }
      key(k.x, y, k.who, 1.15, true);
      if (mine) text('yours', k.x, y + 0.5, 0.3, '#fff');
    }
    for (const p of L.plates) {
      if (!seen(p.x, 1)) continue;
      const down = P.held.has(p.id); round(p.x, p.y, p.w, down ? 0.07 : 0.16, 0.05); g.fillStyle = down ? '#5ee0a0' : '#fff'; g.fill();
    }

    // The painting: on its easel, or between the two of you
    const a = P.art; const spot = L.painting;
    if (seen(spot.x, 2)) { box(spot.x + 0.45, spot.y, 0.1, 1.3, '#7c5220'); box(spot.x + 1.45, spot.y, 0.1, 1.3, '#7c5220'); if (!v.carrying) text(`“${a.title}”`, spot.x + 1, spot.y + 3.35, 0.32, '#ffe3b8'); }
    if (!v.carrying) painting(a, spot.x + 0.1, spot.y + 1.2, 1.8);

    const thief = (p, who, dir) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.05; g.stroke();
      box(p.x + 0.02, p.y + 0.38, SIZE - 0.04, 0.24, '#1c1426'); // mask
      box(p.x + 0.2 + dir * 0.08, p.y + 0.43, 0.12, 0.13, '#fff'); box(p.x + 0.5 + dir * 0.08, p.y + 0.43, 0.12, 0.13, '#fff');
    };
    thief(mate, ctx.opp, Math.sign(mate.dir));
    thief(me, ctx.you, Math.sign(Math.round(me.vx)));
    for (const [p, who] of [[mate, ctx.opp], [me, ctx.you]]) for (const k of L.keys) if (k.who === who && keyState(k.door, who) === 1) key(p.x + SIZE / 2, p.y + (who === ctx.you ? 1.55 : 1.2), who, 1.05, true); // carried over your head
    if (v.carrying) {
      const mx = (me.x + mate.x) / 2 + SIZE / 2; const my = (me.y + mate.y) / 2 + SIZE + 0.08; const pull = Math.max(0, Math.abs(me.x - mate.x) - E.REACH + 0.5);
      g.strokeStyle = pull > 0 ? '#ff8a6b' : '#ffffffaa'; g.lineWidth = u * 0.08; g.lineCap = 'round';
      for (const p of [me, mate]) { const c = p.x + SIZE / 2; g.beginPath(); g.moveTo(X(c), Y(p.y + SIZE - 0.1)); g.lineTo(X(Math.max(mx - 0.6, Math.min(mx + 0.6, c))), Y(my + 0.1)); g.stroke(); }
      painting(a, mx - 0.75, my, 1.5);
      if (me.held) text('Wait for your partner!', me.x + SIZE / 2, me.y - 0.45, 0.34, '#ffd0c2');
    }
    text(P.seen > 0 || P.busted ? '❗' : '▼', me.x + SIZE / 2, me.y + (v.carrying ? 2.7 : 1.15) + 0.05 * Math.sin(tt * 5), P.seen > 0 || P.busted ? 0.55 : 0.24, '#fff');
    const mc = mate.x + SIZE / 2; const side = mc < P.cam.x ? -1 : mc > P.cam.x + VIEW_W ? 1 : 0; // where's my partner?
    if (side) text(side < 0 ? '◀' : '▶', side < 0 ? P.cam.x + 0.4 : P.cam.x + VIEW_W - 0.4, Math.max(P.cam.y + 1, Math.min(P.cam.y + VIEW_H - 1, mate.y + 0.4)), 0.5, COLOR[ctx.opp]);
    if (P.busted) { g.fillStyle = `rgba(255,40,40,${0.18 + 0.12 * Math.sin(now / 60)})`; g.fillRect(0, 0, canvas.width, canvas.height); }
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.mh-canvas');
    if (!canvas) { running = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) {
      P.acc += dt;
      while (P.acc >= TICK) { P.acc -= TICK; tick(); }
      if (!P.busted) sendPos();
    }
    if (P.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.heist.best')) || 0; if (v.loot.length > b) { b = v.loot.length; localStorage.setItem('duo.heist.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.heist = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      PartnerSync.receive(P.mate, data, performance.now());
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.mh-canvas')) {
        P.run = null; P.L = null; P.stolen = v.loot.length;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="tw-stars"></span>
            <button class="tw-skip" title="Ask for a different museum"></button></div>
          <div class="tw-view"><canvas class="mh-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Busted! 🚓</h2><p></p><button class="btn primary tw-again">Plan another heist ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Museum ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.tw-stars').textContent = `🖼️ ${v.loot.length}`;
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      const list = v.loot.slice(-5).map((x) => `“${esc(x)}”`).join('<br>');
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} got away with <b>${v.loot.length}</b> painting${v.loot.length === 1 ? '' : 's'}.${list ? `<br><br>${list}${v.loot.length > 5 ? '<br>…and more' : ''}<br>` : ''}<br>Best on this device: ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Busted — you got away with ${v.loot.length} painting${v.loot.length === 1 ? '' : 's'} 🖼️`;
      return `You’re the <b style="color:var(--p${ctx.you})">${ctx.you ? 'blue' : 'pink'}</b> thief — ${v.carrying ? 'carry the painting back to the van' : 'sneak to the painting together'}`;
    },
  };
})();
