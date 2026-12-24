/* Jungle Squad — screen, shooting and partner syncing. Levels, enemies and bullets: squad-engine.js, who is where and alive: games/squad.js (server).
   Left, right and JUMP: tower.js (BoxControls). */
(() => {
  const M = window.TowerEngine; const E = window.SquadEngine; const C = window.BoxControls;
  const { SIZE, VIEW_W, VIEW_H } = E; const TICK = 1 / 60;
  const COLOR = ['#ff7eb6', '#4da3ff']; const SKIN = { grunt: '#e2603f', hopper: '#f0a53a', guard: '#9aa3b8', turret: '#8d6bd8', drone: '#35c0b0', bomber: '#7aa33c', boss: '#c2434f' };
  const GUNS = { blaster: '', rapid: 'RAPID', spread: 'SPREAD', laser: 'LASER' }; const ICON = { rapid: '⚡', spread: '🔱', laser: '🔆', medkit: '➕' };
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, L: null, run: null, fire: false };
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed, attempt: P.v.attempt });
  const clock = () => performance.now() - P.t0; // ms since the level began, the same for both of you
  const buzz = (ms) => { if (navigator.vibrate) navigator.vibrate(ms); };
  const awake = (i) => P.v.health[i] > 0;

  function banner(big, small) {
    const b = document.querySelector('.tw-banner'); if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function startRun(v) {
    const newLevel = !P.L || P.L.seed !== v.seed; P.run = `${v.seed}:${v.attempt}`;
    if (newLevel) { P.L = E.build(v.seed, v.level); P.cam = null; P.t0 = Infinity; }
    const at = E.starts(P.L, v.room); P.me = E.newPlayer(at[P.ctx.you]); P.mate = PartnerSync.make(at[P.ctx.opp], P.mate); P.mate.run = false;
    P.face = [1, 1]; P.cool = [0, 0]; P.bullets = []; P.bits = []; P.hits = {}; P.pend = {}; P.flash = {}; P.safe = 2; P.spot = { ...at[P.ctx.you] }; P.acc = 0; P.tip = null; P.dir = 0; P.shots = []; P.foes = []; P.health = v.health; P.clear = v.clear; P.put = v.put[P.ctx.you] ? v.put[P.ctx.you].n : 0; P.asked = {}; P.sendAt = 0; P.boom = new Set(v.foes.filter((f) => f[4]).map((f) => f[0])); P.at = [v.room, v.wave]; C.input.jump = false;
    const name = E.NEW[v.level]; const fresh = name && E.NAMES[name];
    if (!newLevel && v.slip) banner('Both down! 💥', 'Back to the last checkpoint'); else banner(`Level ${v.level}`, fresh ? `New: ${fresh[0]}! ${fresh[1]}.` : 'Blast your way through to the boss!');
  }
  // What the server says about the enemies: [id, wake, hp, shield, dead]
  function learn(list) {
    for (const q of list) {
      const [id, wake, hp, sh, dead] = q; const old = P.foes[id]; const f = P.foes[id] = { id, wake, hp, sh, dead };
      if (old && P.pend[id]) P.pend[id].n = Math.max(0, P.pend[id].n - (old.hp + old.sh - hp - sh));
      if (dead && !P.boom.has(id)) explode(f);
    }
  }
  function explode(f) {
    P.boom.add(f.id); const e = P.L.foes[f.id]; const q = e && f.wake !== null && E.foeAt(e, (clock() - f.wake) / 1000); if (!q) return;
    const big = e.kind === 'boss'; puff(q.x + e.w / 2, q.y + e.h / 2, SKIN[e.kind], big ? 46 : 12, big ? 9 : 5); if (big) buzz(200);
  }
  function puff(x, y, c, n, v) { for (let i = 0; i < n; i++) { const a = Math.random() * 7; const s = v * (0.3 + 0.7 * Math.random()); P.bits.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 2, t: 0, c: i % 3 ? c : '#ffe28a', r: 0.07 + Math.random() * 0.11 }); } if (P.bits.length > 260) P.bits.splice(0, P.bits.length - 260); }
  // Everything that can be shot at right now, with the hits that are still on their way to the server already counted
  function targets(ms) {
    const out = []; const now = performance.now(); let face = P.faces[0].face; for (const q of P.faces) if (ms >= q.at) face = q.face;
    for (const f of P.foes) {
      if (!f || f.dead || f.wake === null) continue; const e = P.L.foes[f.id]; const q = e && E.foeAt(e, (ms - f.wake) / 1000); if (!q) continue;
      const p = P.pend[f.id]; const n = p && now < p.until ? p.n : 0; const sh = Math.max(0, f.sh - n); const hp = f.hp - Math.max(0, n - f.sh); if (hp <= 0) { if (!P.boom.has(f.id)) explode(f); continue; }
      P.boom.delete(f.id); out.push({ e, q, sh, hp, turned: face });
    }
    return out;
  }
  const alive = (q) => { const f = P.foes[q.id]; return !f || !f.dead || f.dead > q.at; }; // an enemy that was beaten first doesn't shoot any more

  // ---------------------------------------------------------------- One physics tick
  function tick() {
    const { L, me, mate, ctx, v } = P; const { you, opp } = ctx; const ms = clock();
    P.time = (P.time || 0) + TICK; PartnerSync.advance(mate, L, me);
    const active = new Set(); for (let i = 0; i < v.room; i++) active.add(`g${i}`); if (v.clear) active.add(`g${v.room}`);
    const ok = awake(you); const dir = ok ? (C.input.right ? 1 : 0) - (C.input.left ? 1 : 0) : 0; P.dir = dir; if (dir) P.face[you] = dir; if (mate.dir) P.face[opp] = Math.sign(mate.dir);
    E.step(L, me, you, { dir, jump: ok && C.input.jump }, TICK, { active, lifts: E.glide(L, ms / 1000), partner: awake(opp) ? mate : null, partnerDx: mate.dx }); C.input.jump = false;
    P.safe = Math.max(0, P.safe - TICK);
    if (me.ground && !me.on && !me.dead && L.floors.some((q) => Math.abs(q.y - me.y) < 0.05 && me.x > q.x + 0.3 && me.x + SIZE < q.x + q.w - 0.3)) P.spot = { x: me.x, y: me.y };

    const list = targets(ms); P.list = list; P.shots = P.shots.filter((q) => ms - q.at < 5000);
    if (!ok && !me.dead) { const b = list.find((k) => k.e.kind === 'boss'); const r = L.rooms[v.room]; if (b && me.x + SIZE > b.q.x - 1.5 && me.x < b.q.x + b.e.w + 1.5) { const go = me.x + SIZE / 2 < b.q.x + b.e.w / 2 ? -1 : 1; me.x = Math.max(r.ax + 0.2, Math.min(r.ax + E.ARENA - 1.1, me.x + go * 5 * TICK)); } } // a boss shoves you aside, so your partner can get to you
    let hit = false; if (me.dead) { hit = true; P.me = E.newPlayer(P.spot); P.safe = 0; } else if (ok && !P.safe && !v.clear) hit = list.some((k) => k.q.ready && E.touches(me, k.q, k.e)) || P.shots.some((q) => alive(q) && E.shotHits(L, q, (ms - q.at) / 1000, me));
    if (hit && ok && !P.safe) { P.safe = 1.4; buzz(80); puff(me.x + 0.4, me.y + 0.4, COLOR[you], 10, 5); send({ type: 'hurt' }); }

    // Both guns. Your partner's bullets are only for show here: their own phone says what they hit.
    P.me.run = ok && P.fire;
    for (const i of [0, 1]) {
      P.cool[i] -= TICK; const p = i === you ? P.me : mate; if (!awake(i) || !(i === you ? P.fire : mate.run) || P.cool[i] > 0) continue;
      const gun = v.weapon[i]; P.cool[i] = 1 / E.WEAPONS[gun].rate; for (const s of E.fire(gun, p, P.face[i], E.aim(L, p, i, P.face[i], list))) P.bullets.push({ ...s, who: i });
      P.kick = P.kick || [0, 0]; P.kick[i] = P.time;
    }
    P.bullets = P.bullets.filter((s) => {
      for (const h of E.fly(L, s, s.who, list, TICK)) {
        P.flash[h.id] = { t: P.time, clink: !h.dmg }; P.bits.push({ x: h.x, y: h.y, vx: 0, vy: 0, t: 0.5, c: h.dmg ? '#fff3b0' : '#b9c4e0', r: 0.2 });
        if (s.who === you && h.dmg) { P.hits[h.id] = (P.hits[h.id] || 0) + h.dmg; const q = P.pend[h.id] && P.pend[h.id].until > performance.now() ? P.pend[h.id] : P.pend[h.id] = { n: 0 }; q.n += h.dmg; q.until = performance.now() + 900; }
      }
      return s.far > 0;
    });
    if (P.time > P.sendAt && Object.keys(P.hits).length) { P.sendAt = P.time + 0.09; send({ type: 'hits', l: Object.entries(P.hits).map(([id, n]) => [Number(id), n]) }); P.hits = {}; }
    if (ok) L.crates.forEach((c, i) => { if (!v.taken.includes(i) && !(P.asked[i] > P.time) && Math.hypot(c.x - me.x, c.y - me.y) < 0.95) { P.asked[i] = P.time + 1; buzz(30); send({ type: 'take', i }); } });
    for (const b of P.bits) { b.t += TICK * 1.7; b.x += b.vx * TICK; b.y += b.vy * TICK; b.vy -= 12 * TICK * (b.vx ? 1 : 0); } P.bits = P.bits.filter((b) => b.t < 1);
    hint();
  }
  function hint() {
    const { L, v, me, ctx } = P; const { you, opp, oppName } = ctx; const r = L.rooms[v.room]; const inside = E.inArena(L, v.room, me.x); const shields = P.list.filter((k) => k.sh > 0); const mine = shields.some((k) => k.e.who === you); let tip;
    if (!awake(you)) tip = `You’re down! ${oppName} has to stand next to you.`;
    else if (!awake(opp)) tip = `${oppName} is down! Stand next to them to help them up.`;
    else if (v.clear) tip = 'Boss down! Great teamwork!';
    else if (r.boss && v.wave === 0) tip = 'Its armour faces whoever is closest. One draws its fire, the other shoots the glowing back!';
    else if (v.wave < 0) { const c = L.crates.findIndex((q, i) => q.room === v.room && !v.taken.includes(i)); tip = inside && P.mate.tx < r.ax - 0.6 ? `Wait for ${oppName}. The fight starts when you’re both here.` : c >= 0 && Math.abs(me.x - L.crates[c].x) < 6 ? (L.crates[c].gives === 'medkit' ? 'A health crate! Give it to whoever needs it most.' : `A new gun: ${L.crates[c].gives}! Decide who takes it.`) : 'Keep going to the right.'; } else if (shields.length) tip = mine ? `Break the ${you ? 'blue' : 'pink'} shield, only you can!` : `${oppName} has to break that shield.`;
    else tip = 'Clear the arena. Watch each other’s back!';
    if (tip !== P.tip) { P.tip = tip; const el = document.querySelector('.tw-tip'); if (el) el.textContent = `💡 ${tip}`; }
  }
  const share = PartnerSync.sender(); const sendPos = () => share(P.me, P.dir || 0, P.mate, P.ctx.live, { seed: P.v.seed, attempt: P.v.attempt });

  // ---------------------------------------------------------------- Drawing
  function draw(canvas, now) {
    const g = canvas.getContext('2d'); const t = now / 1000; const { L, me, mate, ctx, v } = P; const ms = clock(); const { you, opp } = ctx;
    const px = Math.max(1, Math.round(canvas.clientWidth * Math.min(2, window.devicePixelRatio || 1))); if (canvas.width !== px) { canvas.width = px; canvas.height = Math.round((px * VIEW_H) / VIEW_W); }
    const u = canvas.width / VIEW_W; const r = L.rooms[v.room]; const fight = v.wave >= 0 && me.x > r.ax - 1.5; // during a fight you both see the whole arena
    const want = fight ? { x: r.ax + E.ARENA / 2 - VIEW_W / 2, y: r.ay - 5.5 } : { x: Math.max(-0.6, Math.min(L.end + 1 - VIEW_W, me.x + SIZE / 2 - 6)), y: me.y - 6.5 };
    if (!P.cam || Math.hypot(want.x - P.cam.x, want.y - P.cam.y) > 18) P.cam = want; P.cam.x += (want.x - P.cam.x) * 0.1; P.cam.y += (want.y - P.cam.y) * 0.08;
    const X = (x) => (x - P.cam.x) * u; const Y = (y) => (VIEW_H - (y - P.cam.y)) * u;
    const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X(x), Y(y + h), w * u, h * u); };
    const round = (x, y, w, h, q, c) => { g.beginPath(); g.roundRect(X(x), Y(y + h), w * u, h * u, q * u); if (c) { g.fillStyle = c; g.fill(); } };
    const disc = (x, y, q, c) => { g.beginPath(); g.arc(X(x), Y(y), q * u, 0, 7); g.fillStyle = c; g.fill(); };
    const ring = (x, y, q, c, w = 0.08) => { g.beginPath(); g.arc(X(x), Y(y), q * u, 0, 7); g.strokeStyle = c; g.lineWidth = w * u; g.stroke(); };
    const text = (s, x, y, size, c = '#fff') => { g.fillStyle = c; g.font = `800 ${size * u}px system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, X(x), Y(y)); };
    const seen = (x, w = 0) => x + w > P.cam.x - 1 && x < P.cam.x + VIEW_W + 1; const tint = (c) => M.shift(c, L.hue);

    const sky = g.createLinearGradient(0, 0, 0, canvas.height); sky.addColorStop(0, tint('#0f2b2a')); sky.addColorStop(1, tint('#2f6350')); g.fillStyle = sky; g.fillRect(0, 0, canvas.width, canvas.height);
    for (const s of L.solids) { if (!seen(s.x, s.w)) continue; box(s.x - 0.01, s.y, s.w + 0.02, s.h, tint(s.soil ? '#15302b' : '#4a6f62')); if (!s.soil) box(s.x, s.y + s.h - 0.16, s.w, 0.16, tint('#8fd6a8')); }
    for (const s of L.floors) if (seen(s.x, s.w)) box(s.x - 0.01, s.y - 0.18, s.w + 0.02, 0.18, tint('#63c98a'));
    for (const s of L.slabs) if (seen(s.x, s.w)) { round(s.x, s.y - 0.26, s.w, 0.26, 0.08, '#e9f3e6'); }
    const lifts = E.glide(L, ms / 1000); L.lifts.forEach((l, i) => { if (seen(l.x, l.w)) { round(l.x, lifts[i] - 0.3, l.w, 0.3, 0.1, '#ffd166'); text('↕', l.x + l.w / 2, lifts[i] - 0.15, 0.3, '#5c4310'); } });
    L.rooms.forEach((q, i) => {
      if (i && seen(q.x, 2)) { const on = v.room >= i; box(q.x + 0.35, q.y, 0.08, 1.7, '#e8ecff'); g.fillStyle = on ? '#5ee0a0' : '#8890b5'; g.beginPath(); g.moveTo(X(q.x + 0.43), Y(q.y + 1.7)); g.lineTo(X(q.x + 1.15), Y(q.y + 1.42 + (on ? 0.06 * Math.sin(t * 5) : 0))); g.lineTo(X(q.x + 0.43), Y(q.y + 1.12)); g.fill(); }
      const d = L.gates[i]; if (seen(d.x, d.w) && i >= v.room && !(v.clear && i === v.room)) { g.globalAlpha = 0.65 + 0.2 * Math.sin(t * 4); box(d.x + 0.1, d.y, 0.2, d.h, '#ff5c6e'); g.globalAlpha = 0.16; box(d.x - 0.25, d.y, 0.9, d.h, '#ff5c6e'); g.globalAlpha = 1; round(d.x - 0.1, d.y, 0.6, 0.35, 0.1, '#39415c'); }
    });
    L.crates.forEach((c, i) => { if (v.taken.includes(i) || !seen(c.x)) return; const y = c.y + 0.1 * Math.sin(t * 3); g.save(); g.shadowColor = '#ffe28a'; g.shadowBlur = u * 0.6; round(c.x, y, 0.85, 0.85, 0.16, c.gives === 'medkit' ? '#e8fff0' : '#ffd166'); g.restore(); text(ICON[c.gives], c.x + 0.42, y + 0.41, 0.55, '#1b8f55'); text(c.gives === 'medkit' ? 'HEALTH' : GUNS[c.gives], c.x + 0.42, y + 1.12, 0.34); });

    // Robots. They light up just before they shoot.
    const list = P.list || [];
    for (const { e, q, sh, hp, turned } of list) {
      if (!seen(q.x, e.w)) continue; const { x, y } = q; const { w, h } = e; const f = P.flash[e.id]; const hot = f && P.time - f.t < 0.07 && !f.clink; const warn = P.shots.some((k) => k.id === e.id && ms > k.at - E.WARN && ms < k.at + 60); const c = hot ? '#fff' : SKIN[e.kind]; const look = e.kind === 'boss' ? turned : q.dir || -1;
      g.save(); if (warn) { g.shadowColor = '#ffef5c'; g.shadowBlur = u * 0.9; }
      if (e.kind === 'boss') {
        for (const k of [0.25, 1.85]) round(x + k, y, 0.7, 0.7, 0.1, '#39415c'); round(x + 0.1, y + 0.5, w - 0.2, h - 0.7, 0.35, c); g.shadowBlur = 0;
        const back = turned > 0 ? x : x + w; const a = 0.6 + 0.4 * Math.sin(t * 9); g.globalAlpha = 0.35 * a; disc(back, y + 1.55, 1, '#7dffea'); g.globalAlpha = 1; disc(back, y + 1.55, 0.52, '#7dffea'); disc(back, y + 1.55, 0.28, '#fff'); // the glowing back
        round(turned > 0 ? x + w - 0.35 : x - 0.15, y + 0.2, 0.5, h - 0.3, 0.2, f && f.clink && P.time - f.t < 0.1 ? '#fff' : '#aeb8d6'); round(x + w / 2 + turned * 0.45 - 0.45, y + 1.75, 0.9, 0.42, 0.15, '#14181f'); disc(x + w / 2 + turned * 0.62, y + 1.96, 0.14, warn ? '#ffef5c' : '#ff5c5c');
      } else if (e.kind === 'drone') { round(x, y + 0.1, w, h - 0.1, 0.25, c); for (const k of [0.1, w - 0.1]) { const s = 0.4 * Math.abs(Math.cos(t * 30 + k)); box(x + k - s, y + h + 0.06, s * 2, 0.07, '#dfe7f5'); } disc(x + w / 2, y + 0.32, 0.15, warn ? '#ffef5c' : '#14181f'); } else if (e.kind === 'turret' || e.kind === 'bomber') {
        round(x, y, w, h * 0.55, 0.1, '#39415c'); g.beginPath(); g.arc(X(x + w / 2), Y(y + h * 0.5), w * 0.46 * u, 0, 7); g.fillStyle = c; g.fill(); g.shadowBlur = 0; const goal = Math.hypot(me.x - x, me.y - y) < Math.hypot(mate.x - x, mate.y - y) ? me : mate; const a = e.kind === 'bomber' ? Math.PI / 2 - 0.4 * Math.sign(goal.x - x) : Math.atan2(goal.y + 0.4 - y - h / 2, goal.x + 0.4 - x - w / 2); g.strokeStyle = warn ? '#ffef5c' : '#14181f'; g.lineWidth = u * (e.kind === 'bomber' ? 0.34 : 0.2); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(x + w / 2), Y(y + h * 0.5)); g.lineTo(X(x + w / 2 + Math.cos(a) * 0.65), Y(y + h * 0.5 + Math.sin(a) * 0.65)); g.stroke();
      } else {
        const walk = Math.sin(t * 12 + e.id) * 0.1; if (e.kind === 'hopper') { box(x + 0.1, y, 0.14, 0.22, '#39415c'); box(x + w - 0.24, y, 0.14, 0.22, '#39415c'); } else { box(x + 0.1 + walk, y, 0.22, 0.25, '#39415c'); box(x + w - 0.32 - walk, y, 0.22, 0.25, '#39415c'); }
        round(x, y + 0.18, w, h - 0.18, 0.14, c); g.shadowBlur = 0; round(x + w / 2 - 0.27 + look * 0.1, y + h * 0.56, 0.54, 0.24, 0.08, '#14181f'); disc(x + w / 2 + look * 0.2, y + h * 0.56 + 0.12, 0.08, warn ? '#ffef5c' : '#ff8a8a'); if (e.kind === 'grunt') box(look > 0 ? x + w : x - 0.3, y + 0.35, 0.3, 0.13, '#39415c');
      }
      g.restore();
      if (sh > 0) { const cx = x + w / 2; const cy = y + h / 2; g.globalAlpha = 0.28; disc(cx, cy, 0.98, COLOR[e.who]); g.globalAlpha = 1; ring(cx, cy, 0.98, f && f.clink && P.time - f.t < 0.1 ? '#fff' : COLOR[e.who], 0.05 + 0.03 * sh); }
      if (e.kind !== 'boss' && hp < e.hp) { box(x, y + h + 0.3, w, 0.1, '#0008'); box(x, y + h + 0.3, w * (hp / e.hp), 0.1, '#ffe28a'); }
    }

    // Shots: enemy bullets are big and red, yours are small and in your colour
    for (const q of P.shots) {
      if (!alive(q)) continue; const s = (ms - q.at) / 1000; if (s < 0 || s > E.lasts(L, q)) continue; const p = E.shotAt(q, s);
      if (q.k === 'b') { disc(p.x, p.y, 0.24, '#ff3b4e66'); disc(p.x, p.y, 0.16, '#ff5c4d'); disc(p.x, p.y, 0.08, '#fff3b0'); } else if (q.k === 'w') { g.fillStyle = '#ffb84d'; g.beginPath(); g.moveTo(X(p.x - 0.35), Y(p.y)); g.lineTo(X(p.x + 0.1 * Math.sign(q.vx)), Y(p.y + 0.7 + 0.08 * Math.sin(t * 40))); g.lineTo(X(p.x + 0.35), Y(p.y)); g.fill(); } else if (p.bang) { const k = (s - E.FUSE) / 0.25; g.globalAlpha = 1 - k * 0.7; disc(q.tx, q.ty + 0.2, E.BLAST, '#ffb84d'); disc(q.tx, q.ty + 0.2, E.BLAST * 0.55, '#fff3b0'); g.globalAlpha = 1; } else { ring(q.tx, q.ty + 0.2, E.BLAST, Math.sin(t * 25) > 0 ? '#ff5c4d' : '#ff5c4d88'); disc(p.x, p.y, 0.2, '#1c2616'); disc(p.x + 0.1, p.y + 0.14, 0.08, '#ff5c4d'); }
    }
    for (const s of P.bullets) { const k = s.weapon === 'laser' ? 0.05 : 0.018; g.strokeStyle = s.who ? '#a9d4ff' : '#ffc2dd'; g.lineWidth = u * (s.weapon === 'laser' ? 0.17 : 0.14); g.lineCap = 'round'; g.beginPath(); g.moveTo(X(s.x), Y(s.y)); g.lineTo(X(s.x - s.vx * k), Y(s.y - s.vy * k)); g.stroke(); }

    // The two of you
    const hero = (p, who, moving) => {
      const face = P.face[who]; const down = !awake(who); const mine = who === you; const cx = p.x + SIZE / 2;
      if (down) {
        round(p.x - 0.1, p.y, 1, 0.55, 0.14, COLOR[who]); text('✕ ✕', cx, p.y + 0.3, 0.3, '#1c1426'); const left = v.down[who] === null ? 0 : Math.max(0, v.down[who] - (now - P.viewAt)); const help = P.help[who];
        ring(cx, p.y + 0.4, 1.25, '#ffffff33', 0.12); g.beginPath(); g.arc(X(cx), Y(p.y + 0.4), 1.25 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, help)); g.strokeStyle = '#5ee0a0'; g.lineWidth = 0.16 * u; g.stroke(); text(`HELP! ${Math.ceil(left / 1000)}`, cx, p.y + 2 + 0.08 * Math.sin(t * 6), 0.5, left < 4000 && Math.sin(t * 14) > 0 ? '#ff5c6e' : '#fff'); return;
      }
      if (mine && P.safe > 0 && Math.sin(t * 34) > 0.2) g.globalAlpha = 0.35; const bob = moving && p.ground ? Math.abs(Math.sin(t * 13)) * 0.06 : 0;
      round(p.x, p.y + bob, SIZE, SIZE, 0.14, COLOR[who]); g.strokeStyle = mine ? '#fff' : '#ffffff55'; g.lineWidth = u * 0.06; g.stroke(); box(p.x + 0.2 + face * 0.08, p.y + 0.42 + bob, 0.1, 0.16, '#1c1426'); box(p.x + 0.5 + face * 0.08, p.y + 0.42 + bob, 0.1, 0.16, '#1c1426'); box(p.x - 0.02, p.y + 0.62 + bob, SIZE + 0.04, 0.1, who ? '#173a6b' : '#7a1f4a'); // headband
      const shooting = mine ? P.fire : p.run; const a = shooting ? E.aim(L, p, who, face, list) : face > 0 ? 0 : Math.PI; const back = P.kick && P.time - P.kick[who] < 0.05 ? -0.1 : 0; g.strokeStyle = '#222a38'; g.lineWidth = u * (v.weapon[who] === 'blaster' ? 0.17 : 0.24); g.lineCap = 'butt'; g.beginPath(); g.moveTo(X(cx + Math.cos(a) * back), Y(p.y + 0.36 + bob)); g.lineTo(X(cx + Math.cos(a) * (0.72 + back)), Y(p.y + 0.36 + bob + Math.sin(a) * (0.72 + back))); g.stroke(); g.globalAlpha = 1;
    };
    hero(mate, opp, Math.abs(mate.dx) > 0.01); hero(me, you, Math.abs(me.vx) > 0.5); if (awake(you)) text('▼', me.x + SIZE / 2, me.y + 1.15 + 0.06 * Math.sin(t * 5), 0.28);
    for (const b of P.bits) { g.globalAlpha = 1 - b.t; disc(b.x, b.y, b.r, b.c); } g.globalAlpha = 1;
    if (!seen(mate.x, -0.5)) { const right = mate.x > me.x; text(right ? '▶' : '◀', P.cam.x + (right ? VIEW_W - 0.6 : 0.6), Math.max(P.cam.y + 2, Math.min(P.cam.y + VIEW_H - 3, mate.y + 0.4)), 0.7, awake(opp) || Math.sin(t * 10) > 0 ? COLOR[opp] : '#fff'); }
    if (awake(you) && v.health[you] === 1 || !awake(you)) { const f = g.createRadialGradient(canvas.width / 2, canvas.height / 2, canvas.width * 0.45, canvas.width / 2, canvas.height / 2, canvas.height * 0.62); f.addColorStop(0, '#ff2b4400'); f.addColorStop(1, '#ff2b44'); g.globalAlpha = 0.3 + 0.1 * Math.sin(t * 5); g.fillStyle = f; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }

    // Health and guns at the top, pink on the left and blue on the right; the boss below them
    const top = P.cam.y + VIEW_H; for (const i of [0, 1]) { const x0 = P.cam.x + (i ? VIEW_W - 5.4 : 0.3); round(x0, top - 1.15, 5.1, 0.85, 0.42, '#0b1512b0'); disc(x0 + 0.45, top - 0.72, 0.24, COLOR[i]); for (let k = 0; k < v.maxHealth; k++) round(x0 + 0.85 + k * 0.58, top - 0.92, 0.48, 0.4, 0.1, k < v.health[i] ? '#5ee0a0' : '#ffffff26'); if (GUNS[v.weapon[i]]) text(GUNS[v.weapon[i]], x0 + 3.75, top - 0.73, 0.42, '#ffd166'); }
    const boss = list.find((k) => k.e.kind === 'boss'); if (boss) { round(P.cam.x + 1.5, top - 2.35, 11, 0.42, 0.2, '#0b1512c0'); round(P.cam.x + 1.5, top - 2.35, Math.max(0.4, 11 * (boss.hp / boss.e.hp)), 0.42, 0.2, '#ff5c6e'); text(boss.e.name.toUpperCase(), P.cam.x + 7, top - 1.65, 0.48); }
    else if (v.wave < 0 && !v.clear && Math.sin(t * 5) > -0.3 && awake(you) && !(E.inArena(L, v.room, me.x))) text('GO ▶', P.cam.x + VIEW_W - 1.6, P.cam.y + 12, 0.7, '#5ee0a0');
  }

  let running = false; let last = 0;
  function frame(now) {
    const canvas = document.querySelector('.sq-canvas'); if (!canvas) { running = false; P.fire = false; return; }
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (P.v && !P.v.over) { P.acc += dt; while (P.acc >= TICK) { P.acc -= TICK; tick(); } sendPos(); }
    if (P.L) draw(canvas, now); requestAnimationFrame(frame);
  }

  // ---------------------------------------------------------------- FIRE: hold it. Slide the same thumb onto JUMP to jump while you keep shooting.
  const setFire = (on) => { P.fire = on; document.querySelector('.sq-fire')?.classList.toggle('on', on); };
  const FIRE_KEYS = ['f', 'F', 'x', 'X', 'j', 'J']; const typing = () => ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName);
  document.addEventListener('keydown', (e) => { if (FIRE_KEYS.includes(e.key) && document.querySelector('.sq-canvas') && !typing() && !e.ctrlKey && !e.metaKey) { e.preventDefault(); setFire(true); } });
  document.addEventListener('keyup', (e) => { if (FIRE_KEYS.includes(e.key)) setFire(false); });
  window.addEventListener('blur', () => setFire(false)); document.addEventListener('visibilitychange', () => setFire(false));
  function wireFire(el) {
    const btn = el.querySelector('.sq-fire'); const jump = el.querySelector('.tw-jump'); let id = null; let over = false;
    btn.addEventListener('pointerdown', (e) => { e.preventDefault(); id = e.pointerId; over = false; try { btn.setPointerCapture(id); } catch { /* fine */ } setFire(true); });
    btn.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const q = jump.getBoundingClientRect(); const on = e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom; if (on && !over) C.input.jump = true; over = on; jump.classList.toggle('on', on); });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(n, (e) => { if (e.pointerId === id) { id = null; jump.classList.remove('on'); setFire(false); } });
  }

  function best(v) { let b = 0; try { b = Number(localStorage.getItem('duo.squad.level')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.squad.level', b); } } catch { /* private mode */ } return b; }

  window.GAME_UI.squad = {
    live(data) {
      if (!P.mate || !data || `${data.seed}:${data.attempt}` !== P.run) return;
      if (Array.isArray(data.p)) { PartnerSync.receive(P.mate, data, performance.now()); P.mate.run = !!(data.p[2] & 4); return; }
      for (const e of data.extra || []) P.L.foes[e.id] = e; if (data.f) learn(data.f); if (data.shots) P.shots.push(...data.shots); if (data.faces) P.faces = data.faces; if (data.help) P.help = data.help;
    },
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx; P.viewAt = performance.now();
      if (ctx.fresh || !el.querySelector('.sq-canvas')) {
        P.run = null; P.L = null; P.cam = null;
        el.innerHTML = `<div class="tw">
          <div class="tw-hud"><b class="tw-stage"></b><span class="tw-hearts"></span><button class="tw-skip" title="Ask for a different level"></button></div>
          <div class="tw-view"><canvas class="sq-canvas"></canvas><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Mission over 🪖</h2><p></p><button class="btn primary tw-again">Try again ↻</button></div></div>
          <p class="tw-tip"></p>${C.html.replace('JUMP</div>', 'JUMP</div><div class="tw-btn sq-fire">FIRE</div>').replace('<b>Space</b>', '<b>Space</b>, hold <b>F</b> or <b>X</b> to fire').replace('class="tw-pad"', 'class="tw-pad sq-pad"')}
        </div>`;
        C.wire(el, () => send({ type: 'skip' })); wireFire(el);
      }
      if (P.run !== `${v.seed}:${v.attempt}`) startRun(v);
      P.t0 = Math.min(P.t0, performance.now() - v.elapsed); P.faces = v.faces; P.help = v.help;
      for (const e of v.extra) P.L.foes[e.id] = e; learn(v.foes); const known = new Set(P.shots.map((q) => q.n)); P.shots.push(...v.shots.filter((q) => !known.has(q.n)));
      const put = v.put[ctx.you]; if (put && put.n !== P.put) { P.put = put.n; P.me = E.newPlayer(put); P.safe = 2; }
      for (const i of [0, 1]) { if (!P.health[i] && v.health[i]) { banner(i === ctx.you ? 'Back up! 💪' : 'Saved! 💞', i === ctx.you ? `Thanks, ${ctx.oppName}!` : `${ctx.oppName} is back in the fight`); if (i === ctx.you) P.safe = 2; } else if (P.health[i] && !v.health[i] && i === ctx.opp) buzz(150); } P.health = v.health;
      if (v.clear && !P.clear) banner('Boss down! 🎉', 'On to the next level'); else if (v.room > P.at[0]) banner('Clear! ✅', 'Move on to the right'); else if (v.wave > P.at[1] && v.wave > 0 && v.wave < P.L.rooms[v.room].waves) banner(`Wave ${v.wave + 1}`, 'More of them!'); else if (P.L.rooms[v.room].boss && v.wave === 0 && P.at[1] < 0) banner(`${P.L.foes.find((e) => e.kind === 'boss').name}!`, 'Shoot its glowing back');
      P.clear = v.clear; P.at = [v.room, v.wave];
      const top = best(v); el.querySelector('.tw-stage').textContent = `Level ${v.level}`; el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts)); C.paintSkip(el, v.skip, ctx);
      const over = el.querySelector('.tw-over'); over.hidden = !v.over; over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} reached <b>level ${v.level}</b>.<br>Best on this device: level ${top}`;
      if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); }
    },
    status(v, ctx) { return v.over ? `Out of hearts — you reached level ${v.level} together 🪖` : `You’re the <b style="color:${COLOR[ctx.you]}">${ctx.you ? 'blue' : 'pink'}</b> box — clear the jungle and beat the boss together`; },
  };
})();
