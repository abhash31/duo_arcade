/* PartnerSync — where to show your partner's box. Used by all the co-op platformers.
   Updates arrive late and unevenly. We never guess where they are going (a wrong guess has to be taken back, which
   looks jittery). Instead we replay their real movement, just far enough behind that the next update is usually here. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./tower-engine.js'));
  else root.PartnerSync = factory(root.TowerEngine);
})(typeof self !== 'undefined' ? self : this, (T) => {
  const { SIZE } = T; const TICK_MS = 1000 / 60;
  const EVERY = 33; // ms between updates while moving
  const MEMORY = 5000; // ms of recent updates that decide how far behind to stay
  const SLACK = 35; const MAX_WAIT = 150; // allow at least this much unevenness, and at most this much more than usual
  const GROUND = 1; const RIDING = 2;
  const near = (v) => Math.round(v * 1000) / 1000;

  /* x, y, ground, dir = what to show and touch; tx, ty, tground = exactly what they last reported.
     trips = how long recent updates took (their clock to ours), wait = how far behind to stay, play = their time being shown. */
  const make = (at, old) => ({
    x: at.x, y: at.y, ground: true, dir: 0, dx: 0, tx: at.x, ty: at.y, tground: true, riding: false, rel: 0, spot: 0,
    list: [], play: null, glued: false, ox: 0, oy: 0, now: 0, trips: old ? old.trips : [], wait: old ? old.wait : null,
  });

  function receive(m, data, now) {
    const [x, y, flags, , , dir, rel] = data.p;
    const t = Array.isArray(data.n) ? data.n[0] : now;
    const trip = now - t;
    const usual = m.trips.length ? m.trips[m.trips.length - 1].trip : null;
    if (usual === null || Math.abs(trip - usual) > 2000) { m.trips = []; m.list = []; m.play = null; } // first update, or they reloaded the page
    // The same move can come twice (directly and through the server), and direct ones can overtake each other: keep the newest.
    if (m.list.length && t <= m.list[m.list.length - 1].t) return;
    m.trips = m.trips.filter((q) => now - q.now < MEMORY); m.trips.push({ now, trip });
    // Stay as far behind as the slowest recent update, so the next one is nearly always here in time.
    const sorted = m.trips.map((q) => q.trip).sort((a, b) => a - b);
    m.wait = Math.max(sorted[0] + SLACK, Math.min(sorted[sorted.length - 1], sorted[sorted.length >> 1] + MAX_WAIT));
    m.now = now;
    Object.assign(m, { tx: x, ty: y, tground: !!(flags & GROUND), riding: !!(flags & RIDING) });
    if (m.riding) m.rel = rel || 0;
    m.list.push({ t, x, y, ground: m.tground, riding: m.riding, dir: dir || 0 });
    if (m.list.length > 60) m.list.shift();
  }

  // Where they were at the moment we are showing. Moves that moment on by one tick.
  function replay(m) {
    const { list } = m; const newest = list[list.length - 1];
    if (m.play === null) m.play = newest.t;
    m.now += TICK_MS;
    const goal = m.now - m.wait - EVERY - TICK_MS;
    const behind = goal - m.play; // catch up or slow down gently, so they never seem to skip
    m.play += TICK_MS * Math.max(0.8, Math.min(1.6, 1 + behind / 250));
    for (;;) {
      const [a, b] = list;
      if (!b) break;
      const far = Math.hypot(b.x - a.x, b.y - a.y);
      // Standing still (or sent back to a start): nothing to replay, so go straight to the present.
      if (far > 3) m.play = Math.max(m.play, b.t); else if (far < 0.02 && goal > m.play) m.play = Math.min(goal, Math.max(m.play, b.t));
      if (m.play < b.t) break;
      list.shift();
    }
    const [a, b] = list;
    if (!b) { m.play = Math.min(m.play, a.t); return a; }
    const k = Math.max(0, Math.min(1, (m.play - a.t) / (b.t - a.t)));
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, ground: a.ground, riding: a.riding, dir: a.dir };
  }

  // Once per physics tick. me = your own box.
  function advance(m, L, me) {
    const x0 = m.x; const y0 = m.y;
    if (m.list.length) {
      const s = replay(m); let { x, y } = s;
      // Standing on your head: they go where you go, without any delay (not when you were just sent back to a start).
      const glued = (m.riding || s.riding) && !me.dead && Math.hypot(me.x + m.rel - x0, me.y + SIZE - y0) < 2;
      m.spot = glued && m.glued ? m.spot + (m.rel - m.spot) * 0.2 : m.rel; // shuffling about on your head
      if (glued) { x = me.x + m.spot; y = T.under(L, x, y0, me.y + SIZE); }
      if (glued !== m.glued) { // getting on or off: close the gap smoothly
        m.ox = x0 - x; m.oy = y0 - y; m.glued = glued;
        if (Math.hypot(m.ox, m.oy) > 3) { m.ox = 0; m.oy = 0; }
      }
      m.ox *= 0.9; m.oy *= 0.9;
      m.x = x + m.ox; m.y = y + m.oy; m.ground = glued ? m.tground : s.ground; m.dir = s.dir;
    }
    m.dx = Math.abs(m.x - x0) < 0.5 ? m.x - x0 : 0;
  }

  // Sends your own box: often while moving, straight away when you jump, land or turn, and rarely while standing still.
  function sender(clock = () => performance.now()) {
    let last = 0; let sent = ''; let mood = '';
    return (me, dir, mate, live, tag) => {
      const now = clock(); const on = me.on === 'partner';
      const key = [dir, me.ground, on].join();
      if (now - last < (key === mood ? EVERY - 4 : 12)) return;
      const p = [near(me.x), near(me.y), (me.ground ? GROUND : 0) | (on ? RIDING : 0) | (me.run ? 4 : 0), near(me.vx), me.ground ? 0 : near(me.vy), dir, on ? near(me.x - mate.x) : 0];
      const msg = p.join() + Object.values(tag).join();
      if (msg === sent && now - last < 400) return;
      last = now; sent = msg; mood = key;
      live({ p, ...tag, n: [Math.round(now)] });
    };
  }
  return { make, receive, advance, sender, EVERY };
});
