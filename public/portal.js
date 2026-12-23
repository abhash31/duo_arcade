/* Portal Pals — screen and partner syncing. Movement: tower-engine.js, rooms, portals and aiming: portal-engine.js,
   touch and keyboard controls: tower.js (BoxControls), plus the 🌀 button. */
(() => {
  const E = window.PortalEngine; const C = window.BoxControls;
  const { W, H, SIZE, PANEL } = E; const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, seed: null, shoot: false };
  const send = (a) => P.ctx.act({ ...a, seed: P.seed });

  function startRoom(v) {
    const { you, opp } = P.ctx;
    P.seed = v.seed; P.L = E.build(v.seed, v.level, null, false, v.wild);
    P.me = E.newPlayer(P.L.starts[you]); P.mate = PartnerSync.make(P.L.starts[opp], P.mate);
    P.face = P.L.door.x + 1 > P.me.x ? 1 : -1; P.mine = null; P.shots = []; P.puffs = []; P.boom = null; P.inDoor = false; P.acc = 0; P.shoot = false; P.aim = null; P.tip = null; P.shown = [null, null];
    C.input.jump = false;
    if (v.door[you]) send({ type: 'door', on: false }); // the page was reloaded at the exit: you're back at the start
    banner(`Room ${v.level}`, you ? 'You shoot the blue portal' : 'You shoot the pink portal');
  }
  // Finds new wild rooms in the background while the server wants more. Without workers there's always the built-in list.
  let finder = null;
  function search(on) {
    if (!finder) {
      if (!on || !window.Worker) return;
      try { finder = new Worker('/portal-worker.js'); } catch { return; }
      finder.onmessage = (e) => { if (P.v && document.querySelector('.po-canvas')) P.ctx.act({ type: 'found', wild: e.data }); };
    }
    finder.postMessage(on);
  }
  function banner(big, small) {
    const b = document.querySelector('.tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  // Both ends right now. Your own shot counts straight away, before the server has heard of it.
  function portals() {
    const p = [...P.v.portals]; const { you, opp } = P.ctx;
    if (P.mine !== null) p[you] = P.mine;
    if (p[you] !== null && p[you] === p[opp]) p[you] = null; // you both picked the same panel: theirs was first
    return p;
  }

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx } = P;
    PartnerSync.advance(mate, L, me);
    for (const s of P.shots) s.t += TICK;
    P.shots = P.shots.filter((s) => s.t < 0.25);
    for (const s of P.puffs) s.t += TICK;
    P.puffs = P.puffs.filter((s) => s.t < 0.4);
    const now = portals();
    now.forEach((k, who) => { // show the shot when a portal moves
      if (k === P.shown[who]) return;
      P.shown[who] = k; const from = who === ctx.you ? me : mate;
      if (k !== null) P.shots.push({ who, k, x: from.x + SIZE / 2, y: from.y + SIZE / 2, t: 0 });
    });
    if (P.boom) {
      P.boom.t -= TICK; P.shoot = false; P.aim = null;
      if (P.boom.t <= 0) { P.boom = null; P.me = E.newPlayer(L.starts[ctx.you]); }
      return;
    }
    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    P.dir = dir; if (dir) P.face = dir;
    P.aim = E.target(L, me, ctx.you, P.face, now);
    if (P.shoot) {
      P.shoot = false;
      if (P.aim !== null) { P.mine = P.aim; send({ type: 'portal', k: P.aim }); if (navigator.vibrate) navigator.vibrate(20); } else P.miss = 0.5;
    }
    P.miss = Math.max(0, (P.miss || 0) - TICK);
    P.held = [...E.heldBy(L, me, ctx.you), ...E.heldBy(L, { x: mate.tx, y: mate.ty, ground: mate.tground }, ctx.opp)];
    const was = me.warps; const at = { x: me.x, y: me.y };
    E.step(L, me, ctx.you, { dir, jump: C.input.jump }, TICK, { active: new Set(P.held), portals: portals() });
    C.input.jump = false;
    if (me.warps !== was) { P.puffs.push({ ...at, who: ctx.you, t: 0 }, { x: me.x, y: me.y, who: ctx.opp, t: 0 }); if (navigator.vibrate) navigator.vibrate(25); }
    if (me.dead) {
      P.boom = { t: 0.6, x: me.x, y: me.y }; P.inDoor = false; C.release();
      send({ type: 'die' });
      if (navigator.vibrate) navigator.vibrate(80);
      return;
    }
    const door = E.inDoor(me, L);
    if (door !== P.inDoor) { P.inDoor = door; send({ type: 'door', on: door }); }
    const tip = door && !P.v.door[ctx.opp] ? `You’re at the exit! Help ${ctx.oppName} get here too. You can still shoot.` : L.tip;
    if (tip !== P.tip) { P.tip = tip; const t = document.querySelector('.tw-tip'); if (t) t.textContent = `💡 ${tip}`; }
  }
  const share = PartnerSync.sender();
  const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.seed });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    const tall = Math.round((px * H) / W); if (canvas.width !== px || canvas.height !== tall) { canvas.width = px; canvas.height = tall; }
    const u = canvas.width / W; const X = (x) => x * u; const up = (H - 1 - L.ceiling) / 2; const Y = (y) => (H - y - up) * u; // low rooms sit in the middle
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    const sky = g.createLinearGradient(0, 0, 0, canvas.height); const tint = (c) => TowerEngine.shift(c, L.hue); sky.addColorStop(0, tint('#16283d')); sky.addColorStop(1, tint('#25405a'));
    g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);
    box(0, -H, W, H + 0.02, tint('#0d1826')); box(0, H - 0.02, W, H, tint('#0d1826'));
    for (const s of L.solids) if (!s.glass) box(s.x - 0.01, s.y - 0.01, s.w + 0.02, s.h + 0.02, tint('#0d1826'));
    for (const s of L.solids) if (!s.glass && s.y + s.h < H - 0.5 && s.y >= 0 && s.w > 1) box(s.x, s.y + s.h - 0.1, s.w, 0.1, tint('#4d6b88'));
    for (const s of L.glass) { box(s.x, s.y, s.w, s.h, 'rgba(150,225,255,0.24)'); g.strokeStyle = 'rgba(200,240,255,0.65)'; g.lineWidth = u * 0.05; g.strokeRect(X(s.x), Y(s.y + s.h), s.w * u, s.h * u); }
    for (const s of L.slabs) box(s.x, s.y - 0.2, s.w, 0.2, tint('#6f8ba6'));
    window.drawObstacles(g, L, { X, Y, u });

    // Exit
    const d = L.door; g.save(); g.shadowColor = '#7dffb0'; g.shadowBlur = u * (0.4 + 0.15 * Math.sin(t * 3)); round(d.x + 0.1, d.y, d.w - 0.2, d.h, 0.3); g.fillStyle = '#7dffb026'; g.fill(); g.strokeStyle = '#7dffb0'; g.lineWidth = u * 0.09; g.stroke(); g.restore();
    text('EXIT', d.x + d.w / 2, d.y + 2, 0.44, '#7dffb0');
    [0, 1].forEach((w) => { g.globalAlpha = v.door[w] ? 1 : 0.25; box(d.x + d.w / 2 - 0.5 + w * 0.6, d.y + 1.25, 0.4, 0.4, COLOR[w]); g.globalAlpha = 1; });

    for (const s of L.spikes) { const n = Math.max(1, Math.round(s.w / 0.5)); g.fillStyle = '#ff6464'; for (let i = 0; i < n; i++) { const w = s.w / n; g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.55)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); } }
    const held = P.held || [];
    for (const q of L.gates) { if (q.dir < 0) continue; g.globalAlpha = held.includes(q.id) ? 0.15 : 1; for (let y = q.y; y < q.y + q.h - 0.1; y += 0.5) box(q.x, y, q.w, 0.2, '#ffc861'); box(q.x + q.w / 2 - 0.06, q.y, 0.12, q.h, '#ffc861'); g.globalAlpha = 1; }
    for (const p of L.plates) { const down = held.includes(p.id); round(p.x, p.y, p.w, down ? 0.07 : 0.17, 0.05); g.fillStyle = down ? '#7dffb0' : '#ffc861'; g.fill(); }

    // White panels, and the portals on them
    const ends = portals(); const on = ends[0] !== null && ends[1] !== null; const half = PANEL / 2;
    const strip = (q, len, deep, out, c) => { const a = q.nx ? [q.nx > 0 ? q.x - deep + out : q.x - out, q.y - len, deep, len * 2] : [q.x - len, q.ny > 0 ? q.y - deep + out : q.y - out, len * 2, deep]; round(...a, 0.08); g.fillStyle = c; g.fill(); };
    L.panels.forEach((q, i) => {
      strip(q, half, 0.24, 0.04, '#eef5ff');
      const who = ends.indexOf(i); if (who < 0) return;
      g.save(); g.shadowColor = COLOR[who]; g.shadowBlur = u * 0.6; g.translate(X(q.x + q.nx * 0.08), Y(q.y + q.ny * 0.08)); if (q.nx) g.rotate(Math.PI / 2);
      g.beginPath(); g.ellipse(0, 0, half * u, (on ? 0.24 + 0.04 * Math.sin(t * 6 + who * 3) : 0.12) * u, 0, 0, 7); g.fillStyle = on ? '#0a0f1c' : COLOR[who]; g.fill(); g.strokeStyle = COLOR[who]; g.lineWidth = u * 0.13; g.stroke(); g.restore();
      if (on) for (let k = 0; k < 4; k++) { // little sparks coming out
        const z = (t * 0.9 + k / 4) % 1; const side = Math.sin(k * 2.4 + t) * half * 0.7; g.globalAlpha = 1 - z; box(q.x + q.nx * z * 0.9 + (q.nx ? 0 : side) - 0.04, q.y + q.ny * z * 0.9 + (q.nx ? side : 0) - 0.04, 0.08, 0.08, COLOR[1 - who]); g.globalAlpha = 1;
      }
    });
    if (P.aim !== null && !P.boom) { // where your next shot goes
      const q = L.panels[P.aim]; g.save(); g.setLineDash([u * 0.16, u * 0.2]); g.lineDashOffset = -t * u; g.strokeStyle = COLOR[ctx.you]; g.lineWidth = u * 0.07; g.globalAlpha = 0.75;
      g.beginPath(); g.moveTo(X(me.x + SIZE / 2), Y(me.y + SIZE / 2)); g.lineTo(X(q.x), Y(q.y)); g.stroke(); g.setLineDash([]); g.globalAlpha = 0.7 + 0.3 * Math.sin(t * 6);
      const a = q.nx ? [q.x - 0.32, q.y - half - 0.1, 0.64, PANEL + 0.2] : [q.x - half - 0.1, q.y - 0.32, PANEL + 0.2, 0.64]; round(...a, 0.2); g.stroke(); g.restore();
    }
    for (const s of P.shots) { const q = L.panels[s.k]; const z = Math.min(1, s.t / 0.12); g.globalAlpha = 1 - s.t / 0.25; g.strokeStyle = COLOR[s.who]; g.lineWidth = u * 0.16; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.lineTo(X(s.x + (q.x - s.x) * z), Y(s.y + (q.y - s.y) * z)); g.stroke(); g.globalAlpha = 1; }
    for (const s of P.puffs) { g.globalAlpha = 1 - s.t / 0.4; g.strokeStyle = COLOR[s.who]; g.lineWidth = u * 0.1; g.beginPath(); g.arc(X(s.x + SIZE / 2), Y(s.y + SIZE / 2), u * (0.4 + s.t * 2.2), 0, 7); g.stroke(); g.globalAlpha = 1; }

    const boxy = (p, who, look) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill(); g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.2 + look * 0.1, p.y + 0.42, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + look * 0.1, p.y + 0.42, 0.1, 0.16, '#1c1426');
    };
    boxy(mate, ctx.opp, Math.sign(mate.dir));
    if (P.boom) { g.globalAlpha = Math.max(0, P.boom.t / 0.6); for (let i = 0; i < 8; i++) { const q = (0.6 - P.boom.t) * 3; box(P.boom.x + 0.3 + Math.cos(i * 0.785) * q, P.boom.y + 0.3 + Math.sin(i * 0.785) * q, 0.2, 0.2, COLOR[ctx.you]); } g.globalAlpha = 1; } else {
      boxy(me, ctx.you, P.face);
      text(P.miss ? '✕' : '▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), P.miss ? 0.45 : 0.28, '#fff');
    }
    const pad = document.querySelector('.po-shoot'); if (pad) pad.classList.toggle('off', P.aim === null);
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.po-canvas');
    if (!canvas) { running = false; search(false); return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) { P.acc += dt; while (P.acc >= TICK) { P.acc -= TICK; tick(); } if (!P.boom) sendPos(); }
    if (P.L) draw(canvas, now);
    requestAnimationFrame(frame);
  }
  document.addEventListener('keydown', (e) => {
    if (e.repeat || !['e', 'E', 'ArrowDown', 'Enter'].includes(e.key) || !document.querySelector('.po-canvas') || /INPUT|TEXTAREA|BUTTON/.test(e.target.tagName)) return;
    e.preventDefault(); P.shoot = true;
  });

  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.portal.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.portal.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.portal = {
    live(data) {
      if (!P.mate || !data || data.seed !== P.seed || !Array.isArray(data.p)) return;
      PartnerSync.receive(P.mate, data, performance.now());
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.po-canvas')) {
        P.seed = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="tw-stars"></span>
            <button class="tw-skip" title="Ask for a different room"></button></div>
          <div class="tw-view"><canvas class="po-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Out of hearts 💫</h2><p></p><button class="btn primary tw-again">Play again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        const shoot = document.createElement('div'); shoot.className = 'tw-btn po-shoot'; shoot.textContent = '🌀'; shoot.style.setProperty('--mine', COLOR[ctx.you]);
        el.querySelector('.tw-jump').before(shoot);
        shoot.addEventListener('pointerdown', (e) => { e.preventDefault(); P.shoot = true; shoot.classList.add('on'); });
        for (const n of ['pointerup', 'pointercancel', 'pointerleave']) shoot.addEventListener(n, () => shoot.classList.remove('on'));
        el.querySelector('.tw-keys').innerHTML = '<b>←</b> <b>→</b> move · <b>Space</b> jump · <b>E</b> or <b>↓</b> portal';
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.seed !== v.seed) startRoom(v);
      if (P.mine !== null && (v.portals[ctx.you] === P.mine || v.portals[ctx.opp] === P.mine)) P.mine = null; // the server knows now
      search(v.search && !v.over && !document.hidden && v.level);
      const top = best(v);
      el.querySelector('.tw-stage').textContent = `Room ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over'); over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>room ${v.level}</b>.<br>Best on this device: room ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached room ${v.level} together 💫`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — get to the exit together`;
    },
  };
})();
