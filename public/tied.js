/* Tied Together — screen and partner syncing. Rope physics and the endless mountain: tied-engine.js,
   touch and keyboard controls: tower.js (BoxControls). */
(() => {
  const E = window.TiedEngine; const C = window.BoxControls;
  const { W, SIZE } = E;
  const VIEW_H = 19; const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, map: null, run: null };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const mistY = () => E.campY(P.map, P.camp) - E.MIST;

  function useCamp(i) { // keep only the sections around the players
    P.camp = i;
    P.L = E.slice(P.map, i - 2, i + 2);
    P.tips = P.L.secs.flatMap((s) => s.tips);
  }
  function startRun(v) {
    const newMap = !P.map || P.map.seed !== v.seed;
    P.run = `${v.seed}:${v.attempt}`;
    if (newMap) P.map = E.mountain(v.seed);
    useCamp(v.camp);
    const at = E.campStarts(P.map, v.camp); const s = at[P.ctx.opp];
    P.me = E.newPlayer(at[P.ctx.you]);
    P.mate = { x: s.x, y: s.y, tx: s.x, ty: s.y, ground: true };
    P.sent = new Set(); P.gone = false; P.acc = 0; P.tip = null;
    P.mist = mistY();
    if (newMap) P.cam = null;
    C.input.jump = false;
    if (!newMap && v.slip) {
      const you = v.slip.by === P.ctx.you;
      banner('Whoops! 💨', `${you ? 'You' : P.ctx.oppName} ${v.slip.how === 'thorns' ? 'hit the thorns' : 'fell into the mist'}`);
    } else banner(v.camp ? `Camp ${v.camp}` : 'Up we go! 🏔️', 'Find your own key, then climb to the next camp');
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
    const mx = mate.x; const k = Math.hypot(mate.tx - mate.x, mate.ty - mate.y) > 4 ? 1 : 0.35;
    mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k;
    P.mist += (mistY() - P.mist) * 0.02;
    if (P.gone) return; // waiting for the server to put us back at the camp

    const dir = (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0);
    E.step(L, me, ctx.you, { dir, jump: C.input.jump, hold: C.input.hold }, TICK, { active: E.openCamps(P.camp, v.keys), lifts: [], partner: mate, partnerDx: mate.x - mx });
    C.input.jump = false;
    if (me.dead || me.y < P.mist - SIZE) {
      P.gone = true;
      if (navigator.vibrate) navigator.vibrate(80);
      send({ type: 'slip', how: me.dead ? 'thorns' : 'mist' });
      return;
    }
    if (me.ground) {
      if (v.keys[0] && v.keys[1] && me.y >= E.campY(P.map, P.camp + 1) - 0.05) once(`camp${P.camp + 1}`, { type: 'camp', i: P.camp + 1 });
      const t = P.tips.reduce((best, x) => (me.y >= x.y - 0.05 ? x : best), P.tips[0]);
      if (t !== P.tip) { P.tip = t; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${t.text}`; }
    }
    if (!v.keys[ctx.you] && E.touchingKey(me, P.map.get(P.camp).keys[ctx.you])) once(`key${P.camp}`, { type: 'key' });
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
  const mix = (a, b, t) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
  // Background colour by height: green valley, blue, violet, plum, then night, and round again. Always dark, so ledges stand out.
  const HEIGHTS = [[30, 66, 62], [30, 52, 96], [62, 42, 108], [98, 44, 86], [20, 22, 46]]; const BAND = 28; // tiles per colour
  const skyAt = (y) => {
    const h = Math.max(0, y) / BAND; const i = Math.floor(h);
    return `rgb(${mix(HEIGHTS[i % HEIGHTS.length], HEIGHTS[(i + 1) % HEIGHTS.length], h - i)})`;
  };
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000;
    const { L, me, mate, ctx, v } = P;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1)));
    if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / W); }
    const u = canvas.width / W;
    const cam = Math.max(0, (me.y + mate.y) / 2 - 7);
    P.cam = P.cam === null || Math.abs(cam - P.cam) > 12 ? cam : P.cam + (cam - P.cam) * 0.1;
    const X = (x) => x * u; const Y = (y) => (VIEW_H - (y - P.cam)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, r) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, r * u); };
    const text = (s, x, y, size, c) => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };

    const sky = g.createLinearGradient(0, canvas.height, 0, 0);
    for (let k = 0; k <= 4; k++) sky.addColorStop(k / 4, skyAt(P.cam + (k / 4) * VIEW_H));
    g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);

    // Rock walls and ground
    const rock = '#4b4560';
    box(0, P.cam - 1, 1, VIEW_H + 2, rock); box(W - 1, P.cam - 1, 1, VIEW_H + 2, rock);
    for (let y = Math.floor(P.cam); y <= P.cam + VIEW_H; y++) { box(0.75, y + 0.2, 0.25, 0.5, '#6a6285'); box(W - 1, y + 0.6, 0.25, 0.5, '#6a6285'); }
    if (P.cam < 1.5) { box(1, 0, W - 2, 1, '#5f7d4e'); box(1, 0.85, W - 2, 0.15, '#8fbf6b'); }

    const key = (x, y, c) => {
      g.strokeStyle = c; g.lineWidth = u * 0.13; g.lineCap = 'round'; g.beginPath(); g.arc(X(x - 0.22), Y(y), u * 0.17, 0, 7); g.stroke();
      g.beginPath(); g.moveTo(X(x - 0.05), Y(y)); g.lineTo(X(x + 0.4), Y(y)); g.moveTo(X(x + 0.38), Y(y)); g.lineTo(X(x + 0.38), Y(y - 0.18)); g.moveTo(X(x + 0.2), Y(y)); g.lineTo(X(x + 0.2), Y(y - 0.14)); g.stroke();
    };
    const open = E.openCamps(P.camp, v.keys);
    for (const s of L.slabs) {
      if (s.y < P.cam - 1 || s.y > P.cam + VIEW_H + 3) continue;
      if (s.camp && !open.has(s.need)) { // locked: you can see it, but it won't hold you yet
        const cx = s.x + s.w / 2;
        round(s.x, s.y - 0.4, s.w, 0.4, 0.12); g.setLineDash([u * 0.25, u * 0.18]); g.strokeStyle = '#f3f6ffaa'; g.lineWidth = u * 0.06; g.stroke(); g.setLineDash([]);
        if (s.need === `camp${P.camp}`) {
          text('🔒', cx, s.y + 0.45, 0.6, '#fff');
          [0, 1].forEach((p) => { g.globalAlpha = v.keys[p] ? 1 : 0.35; key(cx - 1.1 + p * 2.2, s.y + 0.45, COLOR[p]); g.globalAlpha = 1; });
        }
        continue;
      }
      round(s.x, s.y - 0.4, s.w, 0.4, 0.12); g.fillStyle = s.who === null ? '#8c84a8' : COLOR[s.who]; g.fill();
      box(s.x + 0.08, s.y - 0.1, s.w - 0.16, 0.1, s.who === null ? '#f3f6ff' : '#ffffff88'); // snow
      if (s.camp) {
        const done = s.y <= E.campY(P.map, P.camp) + 0.05; const cx = s.x + s.w / 2 + 2.4;
        g.fillStyle = done ? '#ffb84d' : '#7a7396'; g.beginPath(); g.moveTo(X(cx - 0.9), Y(s.y)); g.lineTo(X(cx), Y(s.y + 1.3)); g.lineTo(X(cx + 0.9), Y(s.y)); g.fill();
        g.fillStyle = '#2b2440'; g.beginPath(); g.moveTo(X(cx - 0.25), Y(s.y)); g.lineTo(X(cx), Y(s.y + 0.8)); g.lineTo(X(cx + 0.25), Y(s.y)); g.fill();
        if (done) text('🔥', cx - 1.5, s.y + 0.35 + 0.03 * Math.sin(t * 12), 0.6, '#fff');
      }
    }
    for (const s of L.spikes) {
      g.fillStyle = '#d6455d'; const n = 3; const w = s.w / n;
      for (let i = 0; i < n; i++) { g.beginPath(); g.moveTo(X(s.x + i * w), Y(s.y)); g.lineTo(X(s.x + (i + 0.5) * w), Y(s.y + 0.45)); g.lineTo(X(s.x + (i + 1) * w), Y(s.y)); g.fill(); }
    }
    for (const s of L.secs) {
      if (s.i < P.camp) continue;
      s.keys.forEach((q) => { // the next level's keys show faintly
        if (s.i === P.camp && v.keys[q.who]) return;
        g.save(); g.globalAlpha = s.i === P.camp ? 1 : 0.35; g.shadowColor = '#fff'; g.shadowBlur = u * 0.5;
        key(q.x, q.y + 0.08 * Math.sin(t * 3 + q.who), COLOR[q.who]); g.restore();
      });
    }

    // The rope: hangs loose when you're close, pulls straight and turns red when it's tight
    const ax = me.x + SIZE / 2; const ay = me.y + SIZE / 2; const bx = mate.x + SIZE / 2; const by = mate.y + SIZE / 2;
    const d = Math.hypot(ax - bx, ay - by); const tight = Math.max(0, Math.min(1, (d - E.ROPE * 0.8) / (E.ROPE * 0.2)));
    const flat = me.ground && mate.ground && Math.abs(ay - by) < 0.2; // lying on a ledge: don't sag through it
    const sag = flat ? 0.7 : Math.sqrt(Math.max(0, E.ROPE ** 2 - d ** 2)) * 0.32;
    for (const [w, c] of [[0.2, '#2b2440'], [0.12, `rgb(${mix([240, 215, 160], [255, 90, 80], tight)})`]]) {
      g.strokeStyle = c; g.lineWidth = u * w; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(ax), Y(ay));
      g.quadraticCurveTo(X((ax + bx) / 2), Y((ay + by) / 2 - sag), X(bx), Y(by)); g.stroke();
    }

    const climber = (p, who, look, ground) => {
      round(p.x, p.y, SIZE, SIZE, 0.14); g.fillStyle = COLOR[who]; g.fill();
      g.strokeStyle = who === ctx.you ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke();
      box(p.x + 0.04, p.y + 0.18, SIZE - 0.08, 0.12, '#2b2440aa'); // harness
      box(p.x + 0.2 + look * 0.08, p.y + 0.44, 0.1, ground ? 0.16 : 0.22, '#1c1426'); box(p.x + 0.5 + look * 0.08, p.y + 0.44, 0.1, ground ? 0.16 : 0.22, '#1c1426');
    };
    [[mate, ctx.opp], [me, ctx.you]].forEach(([p, who]) => { if (v.keys[who]) key(p.x + (p.x > W / 2 ? -0.35 : SIZE + 0.35), p.y + 0.4, COLOR[who]); });
    climber(mate, ctx.opp, Math.sign(Math.round((mate.tx - mate.x) * 20)), mate.ground);
    climber(me, ctx.you, Math.sign(Math.round(me.vx)), me.ground);
    const hanging = !me.ground && me.taut && mate.ground;
    if (hanging && !C.input.hold) text('hold JUMP to climb', me.x + SIZE / 2, me.y - 0.4, 0.42, '#fff');
    else text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28, '#fff');

    // Mist
    if (P.camp > 0 && P.mist > P.cam - 2) {
      const top = P.mist; const m = g.createLinearGradient(0, Y(top + 1), 0, Y(top - 2));
      m.addColorStop(0, '#ffffff00'); m.addColorStop(0.5, '#ffffffb0'); m.addColorStop(1, '#ffffff');
      g.fillStyle = m; g.fillRect(0, Y(top + 1), canvas.width, canvas.height);
      g.fillStyle = '#ffffff90';
      for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(X(i * 2.3), Y(top + 0.1 + 0.15 * Math.sin(t + i * 2)), u * 0.9, 0, 7); g.fill(); }
    }
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.tt-canvas');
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
    try { b = Number(localStorage.getItem('duo.tied.best')) || 0; if (v.camp > b) { b = v.camp; localStorage.setItem('duo.tied.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.tied = {
    live(data) {
      if (!P.mate || !data || !Array.isArray(data.p) || `${data.seed}:${data.attempt}` !== P.run) return;
      [P.mate.tx, P.mate.ty] = data.p; P.mate.ground = !!data.p[2];
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.tt-canvas')) {
        P.run = null; P.map = null; P.cam = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><span class="pb-cards tt-keys"></span>
            <button class="tw-skip" title="Ask for a different mountain"></button></div>
          <div class="tw-view"><canvas class="tt-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>What a view! 🏔️</h2><p></p><button class="btn primary tw-again">Climb again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html}
        </div>`;
        C.wire(el, () => send({ type: 'skip' }));
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      else if (v.camp !== P.camp) { useCamp(v.camp); banner(`Camp ${v.camp} ⛺`, 'Saved! Now find the next two keys'); }
      const top = best(v);
      el.querySelector('.tw-stage').textContent = v.camp ? `Camp ${v.camp}` : 'Base camp';
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.tt-keys').innerHTML = [0, 1].map((i) => `<i class="${v.keys[i] ? 'got' : ''}" style="--c:${COLOR[i]}" title="${i ? 'Blue' : 'Pink'} key">🔑</i>`).join('');
      C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>camp ${v.camp}</b>.<br>Best on this device: camp ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts — you reached camp ${v.camp} together 🏔️`;
      return `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — each find your key, then climb to the next camp`;
    },
  };
})();
