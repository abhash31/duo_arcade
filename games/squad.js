// Jungle Squad: a co-op run-and-gun. Two boxes fight their way from left to right through random jungle bases, with a boss at the end.
// Each browser moves its own box, decides whether that box was hit, and says which enemies its bullets hit. The server owns the
// enemies (when they wake up, their health, when and where they shoot), hearts, reviving, crates and checkpoints.
const E = require('../public/squad-engine');
const { clean } = require('./live');
const fresh = require('./fresh');

const HEARTS = 5; const HEALTH = 3;
const DOWN = 12; const REVIVE = 1.4; // seconds you can lie there, and seconds it takes to help you up
const QUIET = { quiet: true };
const up = (s, i) => s.health[i] > 0;
const far = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function restart(s) { // both back to the last checkpoint, and everything after it as new
  s.attempt += 1; s.health = [HEALTH, HEALTH]; s.weapon = ['blaster', 'blaster']; s.downAt = [0, 0]; s.help = [0, 0]; s.shots = []; s.wave = -1; s.turn = [{ at: 0, face: -1 }]; s.news = null;
  const at = E.starts(s.map, s.room); s.who = at.map((p) => ({ ...p, seen: 0 })); s.taken = s.taken.filter((i) => s.map.crates[i].room < s.room);
  s.foes = s.map.foes.map((e) => ({ id: e.id, wake: null, hp: e.hp, sh: e.sh, dead: e.room < s.room ? 1 : 0, next: 0 }));
}
function newLevel(s, now) {
  s.map = fresh(s, (seed) => E.build(seed, s.level));
  s.room = 0; s.skip = [false, false]; s.slip = null; s.startedAt = now; s.taken = []; s.clearAt = 0; s.put = [null, null]; restart(s);
}
const line = (f) => [f.id, f.wake, f.hp, f.sh, f.dead];
const news = (s) => (s.news = s.news || { f: new Set(), shots: [] });
function loseHeart(s, by, how) {
  s.hearts -= 1; s.slip = { by, how, n: (s.slip ? s.slip.n : 0) + 1 };
  if (s.hearts <= 0) { s.over = true; s.winner = 'draw'; } // co-op: nobody wins or loses alone
}
function shoot(s, id, shot, at) { const q = { n: ++s.count, id, at: Math.round(at), ...shot }; for (const k of ['x', 'y', 'vx', 'vy', 'tx', 'ty']) if (q[k] !== undefined) q[k] = Math.round(q[k] * 1000) / 1000; s.shots.push(q); news(s).shots.push(q); }

function wake(s, f, t, extra = 0) { const e = s.map.foes[f.id]; f.wake = Math.round(t + 500 + extra + e.late * 1000); f.next = f.wake + 600 + 1000 * e.phase * 0.5 * s.map.period; news(s).f.add(f.id); }

function bossMove(s, e, f, t) {
  const L = s.map; const at = t + E.WARN; const q = E.foeAt(e, (at - f.wake) / 1000); const ups = [0, 1].filter((i) => up(s, i)); const c = { x: q.x + e.w / 2, y: q.y + 1.5 }; const { face } = s.turn[s.turn.length - 1];
  const near = ups.map((i) => s.who[i]).sort((a, b) => far(a, c) - far(b, c))[0]; const move = e.moves[Math.floor(Math.random() * e.moves.length)]; const gun = { x: c.x + face * 1.4, y: c.y };
  if (move === 'burst') for (let k = 0; k < 3; k++) shoot(s, e.id, E.aimed(gun.x, gun.y, near, L.speed * 1.1), at + k * 220);
  if (move === 'fan') { const n = L.level > 9 ? 5 : 3; for (let k = 0; k < n; k++) shoot(s, e.id, E.aimed(gun.x, gun.y, near, L.speed, (k - (n - 1) / 2) * 0.34), at); }
  if (move === 'wave') for (const d of [-1, 1]) shoot(s, e.id, { k: 'w', x: c.x + d * 1.3, y: e.y, vx: d * E.WAVE, vy: 0, end: d < 0 ? L.rooms[e.room].ax : L.rooms[e.room].ax + E.ARENA }, at + 200);
  if (move === 'nades') for (const i of ups) shoot(s, e.id, E.lob(c.x, c.y + 1.4, s.who[i].x + 0.4, s.who[i].y + 0.1), at + i * 250);
  if (move === 'call') { // two small helpers, if there aren't any already
    const free = s.foes.filter((q2) => q2.extra && !q2.dead).length; if (!free) for (const d of [-1, 1]) { const a = L.rooms[e.room]; const id = L.foes.length; const h = { id, kind: 'hopper', w: 0.8, h: 0.8, hp: 2, sh: 0, who: null, v: 2.4, late: 0, phase: 0.3, room: e.room, wave: 9, x: d < 0 ? a.ax - 1.8 : a.ax + E.ARENA + 1, y: a.ay, x0: a.ax + 0.1, x1: a.ax + E.ARENA - 0.9, dir: -d }; L.foes.push(h); s.extra = [...s.extra, h]; const nf = { id, wake: null, hp: 2, sh: 0, dead: 0, next: 0, extra: true }; s.foes.push(nf); wake(s, nf, t); }
  }
  f.next = t + e.every * 1000 * (0.85 + 0.3 * Math.random());
}

module.exports = {
  title: 'Jungle Squad',
  blurb: 'Run, jump and blast your way through a robot jungle. Watch each other’s back!',
  noResign: true,
  coop: true,
  rules: [
    'You’re the pink box and the blue box, on a mission through a jungle full of robots. Run from left to right, clear every arena and beat the boss at the end.',
    'Buttons: ◀ ▶, JUMP and FIRE (hold it). On a computer: arrow keys, Space to jump and F or X to fire.',
    'You aim by yourself at the nearest robot in front of you. Just face the right way.',
    `You each have ${HEALTH} health. At zero you’re down: your partner has ${DOWN} seconds to come and stand next to you to help you up.`,
    `You share ${HEARTS} hearts. If nobody helps in time you lose one, and if you’re both down you lose one and go back to the last checkpoint 🚩.`,
    'Robots light up just before they shoot. Bullets are slow, so jump or step aside.',
    'Pink shields can only be broken by pink, blue shields only by blue.',
    'Crates hold a new gun (spread, laser or rapid) or health. There’s only one, so decide who takes it. You lose a special gun when you go down.',
    'A boss turns its armour to whoever is closest. One of you draws its fire, the other goes round and shoots the glowing back!',
    'Robots come from both sides, so watch each other’s back. The gate opens when an arena is clear.',
    'Every level is random and a little harder than the last, with something new on every level up to level 7. Beating a boss gives a heart back.',
    'If you both tap 🔀, you get a different level.',
  ],

  levels: true,
  create(_round, now = Date.now(), _custom, saved = null) {
    const s = { level: saved ? saved.level : 1, keep: saved, hearts: HEARTS, attempt: 0, winner: null, over: false, count: 0, extra: [] };
    newLevel(s, now);
    return s;
  },

  view(s, _idx, now = Date.now()) {
    return {
      seed: s.seed, attempt: s.attempt, level: s.level, room: s.room, wave: s.wave, hearts: s.hearts, maxHearts: HEARTS, health: s.health, maxHealth: HEALTH, weapon: s.weapon, taken: s.taken,
      down: s.downAt.map((t) => (t ? Math.max(0, DOWN * 1000 - (now - s.startedAt - t)) : null)), help: s.help, put: s.put, foes: s.foes.map(line), extra: s.extra, shots: s.shots, faces: s.turn, clear: !!s.clearAt,
      elapsed: now - s.startedAt, skip: s.skip, slip: s.slip, turn: null, winner: s.winner, over: s.over,
    };
  },

  liveOk(s) { return !s.over; },
  cleanLive(s, data, idx, now = Date.now()) {
    if (!data || data.seed !== s.seed || data.attempt !== s.attempt) return null;
    const live = clean(data); if (!live) return null;
    if (idx === 0 || idx === 1) s.who[idx] = { x: live.p[0], y: live.p[1], seen: now };
    return { ...live, seed: s.seed, attempt: s.attempt };
  },

  // Every 60 ms: wakes enemies up, lets them shoot and helps players up. Returns what both browsers should know straight away.
  beat(s, now = Date.now()) {
    if (s.over) return null;
    const L = s.map; const t = now - s.startedAt; const dt = Math.min(0.2, (now - (s.beatAt || now)) / 1000); s.beatAt = now;
    if (s.who.every((w) => w.seen)) {
      if (s.clearAt) { if (now > s.clearAt) { s.level += 1; s.hearts = Math.min(HEARTS, s.hearts + 1); s.extra = []; newLevel(s, now); s.dirty = true; return null; } } else {
        // The next wave: once everybody has arrived and the last wave is gone
        const room = L.rooms[s.room]; const here = s.foes.filter((f) => L.foes[f.id].room === s.room && L.foes[f.id].wave >= 0);
        if (s.wave < 0 ? s.who.every((w, i) => !up(s, i) || E.inArena(L, s.room, w.x)) : here.every((f) => f.dead || (L.foes[f.id].wave > s.wave && !f.extra))) {
          s.wave += 1; s.dirty = true;
          if (s.wave < room.waves) here.filter((f) => L.foes[f.id].wave === s.wave).forEach((f) => wake(s, f, t, 300));
          else if (room.boss) { s.clearAt = now + 3500; s.shots = []; s.health = s.health.map((h) => h || 1); s.downAt = [0, 0]; } else { s.room += 1; s.wave = -1; s.health = s.health.map((h) => (h ? Math.min(HEALTH, h + 1) : h)); }
        }
        for (const f of s.foes) {
          const e = L.foes[f.id]; if (f.dead) continue;
          if (f.wake === null) { if (e.wave < 0 && e.room === s.room && s.who.some((w) => w.x > e.x - 9)) wake(s, f, t); continue; }
          if (t + E.WARN < f.wake + 1000 || t < f.next) continue;
          const ups = s.who.filter((_, i) => up(s, i)); if (!ups.length) continue;
          if (e.kind === 'boss') { bossMove(s, e, f, t); continue; }
          const kind = E.KINDS[e.kind].shoots; if (!kind) continue;
          const at = t + E.WARN; const q = E.foeAt(e, (at - f.wake) / 1000); const c = { x: q.x + e.w / 2, y: q.y + e.h * 0.6 }; const goal = ups.sort((a, b) => far(a, c) - far(b, c))[0];
          f.next = t + 1000 * L.period * (e.kind === 'grunt' ? 1.3 : 1) * (0.8 + 0.4 * Math.random());
          if (far(goal, c) > 10) continue;
          shoot(s, f.id, kind === 'nade' ? E.lob(c.x, c.y + 0.5, goal.x + 0.4, goal.y + 0.1) : E.aimed(c.x, c.y, goal, L.speed), at);
        }
        const boss = s.foes.find((f) => L.foes[f.id].kind === 'boss' && f.wake !== null && !f.dead); // it turns its armour to whoever is closest
        if (boss) { const q = E.foeAt(L.foes[boss.id], Math.max(0, (t - boss.wake) / 1000)); const c = q.x + 1.4; const last = s.turn[s.turn.length - 1]; const ups = s.who.filter((_, i) => up(s, i)).sort((a, b) => Math.abs(a.x + 0.4 - c) - Math.abs(b.x + 0.4 - c)); if (ups.length && t > last.at + 1100) { const [a, b] = ups; const face = a.x + 0.4 < c ? -1 : 1; if (face !== last.face && (!b || Math.abs(b.x + 0.4 - c) - Math.abs(a.x + 0.4 - c) > 0.8 || (b.x + 0.4 < c ? -1 : 1) === face)) { s.turn = [last, { at: t + 450, face }]; news(s).faces = s.turn; } } }
        // Helping each other up
        for (const i of [0, 1]) if (!up(s, i)) {
          const by = up(s, 1 - i) && Math.abs(s.who[0].x - s.who[1].x) < 1.3 && Math.abs(s.who[0].y - s.who[1].y) < 1.3; const was = s.help[i]; s.help[i] = by ? was + dt / REVIVE : Math.max(0, was - dt);
          if (s.help[i] !== was) news(s).help = [...s.help];
          if (s.help[i] >= 1) { s.health = [...s.health]; s.health[i] = 2; s.downAt[i] = 0; s.help[i] = 0; s.dirty = true; } else if (t - s.downAt[i] > DOWN * 1000) { loseHeart(s, i, 'late'); s.health = [...s.health]; s.health[i] = HEALTH; s.downAt[i] = 0; s.help[i] = 0; s.put = [...s.put]; s.put[i] = { n: ++s.count, x: s.who[1 - i].x, y: s.who[1 - i].y }; s.dirty = true; if (s.over) return null; }
        }
      }
    }
    if (s.shots.length && t - s.shots[0].at > 5000) s.shots = s.shots.filter((q) => t - q.at < 5000);
    const n = s.news; s.news = null; if (!n) return null;
    const out = { seed: s.seed, attempt: s.attempt }; if (n.f.size) out.f = [...n.f].map((id) => line(s.foes[id])); if (n.shots.length) out.shots = n.shots; if (n.faces) out.faces = n.faces; if (n.help) out.help = n.help;
    const extra = [...n.f].map((id) => L.foes[id]).filter((e) => e.wave === 9); if (extra.length) out.extra = extra;
    return out;
  },
  changed(s) { const d = s.dirty; s.dirty = false; return !!d; },

  // For the bots in test/: starts the level that is in s.map from the beginning
  reset(s, now) { s.room = 0; s.taken = []; s.clearAt = 0; s.put = [null, null]; s.startedAt = now; restart(s); },

  act(s, idx, a = {}, now = Date.now()) {
    if (s.over) return 'This game is over.';
    if (a.seed !== s.seed || a.attempt !== s.attempt) return QUIET; // from before the last restart
    const t = now - s.startedAt;
    switch (a.type) {
      case 'hits': { // my bullets hit these: [[enemy, damage], ...]
        if (!Array.isArray(a.l)) return QUIET;
        for (const q of a.l.slice(0, 40)) {
          const f = Array.isArray(q) && s.foes[q[0]]; let dmg = Array.isArray(q) ? Math.max(0, Math.min(40, Math.floor(Number(q[1]) || 0))) : 0; if (!f || !dmg || f.dead || f.wake === null) continue;
          if (f.sh > 0) { if (s.map.foes[f.id].who !== idx) continue; const k = Math.min(f.sh, dmg); f.sh -= k; dmg -= k; }
          f.hp -= dmg; if (f.hp <= 0) { f.hp = 0; f.dead = Math.max(1, t); if (s.map.foes[f.id].kind === 'boss') for (const h of s.foes) if (h.extra && !h.dead) { h.dead = Math.max(1, t); news(s).f.add(h.id); } }
          news(s).f.add(f.id);
        }
        return QUIET;
      }
      case 'hurt':
        if (!up(s, idx) || s.clearAt) return QUIET;
        s.health = [...s.health]; s.health[idx] -= 1;
        if (s.health[idx] <= 0) {
          s.weapon = [...s.weapon]; s.weapon[idx] = 'blaster'; s.downAt[idx] = Math.max(1, t); s.help[idx] = 0;
          if (!up(s, 1 - idx)) { loseHeart(s, idx, 'both'); if (!s.over) restart(s); }
        }
        return null;
      case 'take': {
        const c = s.map.crates[a.i]; if (!c || s.taken.includes(a.i) || !up(s, idx)) return QUIET;
        s.taken = [...s.taken, a.i];
        if (c.gives === 'medkit') { s.health = [...s.health]; s.health[idx] = HEALTH; } else { s.weapon = [...s.weapon]; s.weapon[idx] = c.gives; }
        return null;
      }
      case 'skip':
        s.skip = [...s.skip]; s.skip[idx] = !s.skip[idx];
        if (s.skip[0] && s.skip[1]) { s.extra = []; newLevel(s, now); }
        return null;
      default:
        return 'Unknown move.';
    }
  },
};
