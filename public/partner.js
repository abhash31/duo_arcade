/* PartnerSync — where your partner's box is right now. Used by all the co-op platformers.
   Positions arrive a little late, so each update also says how the box was moving. We replay that movement with the
   real physics to catch up with the present, and blend away any small mistake instead of jumping. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.PartnerSync = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T; const TICK = 1 / 60;
  const EVERY = 33; // ms between updates while moving
  const LOOK = 0.15; // never guess further ahead than this (seconds)
  const GROUND = 1; const RIDING = 2; const LOOSE = 4; // LOOSE = moving in a way the plain physics can't replay (on a rope)
  const near = (v) => Math.round(v * 1000) / 1000;

  // x, y = where to draw and touch them; tx, ty = exactly what they last reported
  const make = (at, old) => ({ x: at.x, y: at.y, tx: at.x, ty: at.y, ground: true, riding: false, loose: false, rel: 0, dir: 0, vx: 0, vy: 0, sim: T.newPlayer(at), ox: 0, oy: 0, dx: 0, fresh: false, age: 0, lag: old ? old.lag : 0, heard: old ? old.heard : null });

  function receive(m, data, now) {
    const [x, y, flags, vx, vy, dir, rel] = data.p;
    Object.assign(m, { tx: x, ty: y, ground: !!(flags & GROUND), riding: !!(flags & RIDING), loose: !!(flags & LOOSE), vx: vx || 0, vy: vy || 0, dir: dir || 0, rel: rel || 0, fresh: true, age: 0 });
    if (Array.isArray(data.n)) {
      const [sent, echo, held] = data.n; // their clock now, the last time of ours they saw, and how long ago that was
      if (echo) { const way = Math.max(0, Math.min(1000, now - echo - held)) / 2000; m.lag = m.lag ? m.lag + (way - m.lag) * 0.1 : way; }
      m.heard = { sent, now };
    }
  }

  // Once per physics tick. me = your own box, env = { active, lifts } for the partner's side of the level.
  function advance(m, L, who, env, me) {
    const x0 = m.x; const y0 = m.y; let x; let y;
    const mine = { active: env.active, lifts: env.lifts || [], partner: null, partnerDx: 0 };
    const up = m.riding && !me.dead && Math.hypot(me.x + m.rel - x0, me.y + SIZE - y0) < 2; // (not when you were just sent back to a start)
    if (up) { // standing on your head: they go where you go, without any delay
      x = me.x + m.rel; y = T.under(L, x, y0, me.y + SIZE);
    } else if (m.loose || m.riding) { x = m.tx; y = m.ty; } else {
      const s = m.sim; let steps = 1;
      if (m.fresh) { Object.assign(s, { x: m.tx, y: m.ty, vx: m.vx, vy: m.vy, ground: m.ground, on: null, dead: false }); steps += Math.round(Math.min(LOOK, m.lag) / TICK); }
      if (m.age > LOOK) steps = 0; // nothing heard for a while: wait there
      for (let i = 0; i < steps; i++) {
        T.step(L, s, who, { dir: m.dir, jump: false }, TICK, mine);
        s.dead = false;
        if (m.ground && !m.dir && !s.ground) { s.y = m.ty; s.vy = 0; s.ground = true; } // on something that moves or that only they can see
      }
      x = s.x; y = s.y;
    }
    if (m.fresh) { // start from where we were showing them, then close the gap
      m.ox = x0 - x; m.oy = y0 - y; m.fresh = false;
      if (Math.hypot(m.ox, m.oy) > 3) { m.ox = 0; m.oy = 0; } // sent back to a start: don't slide across the level
    }
    m.ox *= 0.8; m.oy *= 0.8; m.age += TICK;
    m.x = x + m.ox; m.y = y + m.oy;
    m.dx = Math.abs(m.x - x0) < 0.5 ? m.x - x0 : 0;
  }

  // Sends your own box: often while moving, straight away when you jump, land or turn, and rarely while standing still.
  function sender(clock = () => performance.now()) {
    let last = 0; let sent = ''; let mood = '';
    return (me, dir, mate, live, tag, frozen) => { // frozen = caught, or waiting to start again
      const now = clock(); const on = me.on === 'partner'; const loose = frozen || me.dead || !me.ground && !!(me.taut || me.climbing || me.rest);
      const key = [dir, me.ground, on, loose, me.vy > 0].join();
      if (now - last < (key === mood ? EVERY - 4 : 12)) return;
      const p = [near(me.x), near(me.y), (me.ground ? GROUND : 0) | (on ? RIDING : 0) | (loose ? LOOSE : 0), near(me.vx), me.ground ? 0 : near(me.vy), dir, on ? near(me.x - mate.x) : 0];
      const msg = p.join() + Object.values(tag).join();
      if (msg === sent && now - last < 400) return;
      last = now; sent = msg; mood = key;
      const h = mate.heard;
      live({ p, ...tag, n: [Math.round(now), h ? h.sent : 0, h ? Math.round(now - h.now) : 0] });
    };
  }
  return { make, receive, advance, sender, EVERY };
});
