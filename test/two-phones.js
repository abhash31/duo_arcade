// Two phones playing over a slow connection: each moves its own box and only hears about the other one late.
// Used by unit.js to check standing on each other. play() returns what each screen showed.
const T = require('../public/tower-engine'); const Sync = require('../public/partner'); const { clean } = require('../games/live');
const TICK = 1 / 60;
const flat = () => ({ solids: [{ x: 0, y: 0, w: 1, h: 30 }, { x: 40, y: 0, w: 1, h: 30 }, { x: 0, y: 0, w: 41, h: 1 }], slabs: [], gates: [], lifts: [], spikes: [], plates: [], buttons: [], stars: [] });

function play({ L = flat(), starts, input, ticks = 240, delay = 100, jitter = 30, loss = 0.05, seed = 1, engine = T, legacy = false, direct = null }) {
  const r = T.rng(seed); const mail = [];
  const phones = [0, 1].map((i) => ({
    i, skew: i * 5000 + 1000, me: T.newPlayer(starts[i]), jumps: 0, step: 0, mateStep: 0, last: -99,
    mate: legacy ? { ...starts[1 - i], tx: starts[1 - i].x, ty: starts[1 - i].y } : Sync.make(starts[1 - i]),
  }));
  let now = 0; const track = [];
  for (const p of phones) p.share = Sync.sender(() => now + p.skew);
  // direct(ms) = delay of the phone-to-phone shortcut at that moment, or null while it is down
  const post = (to, data) => { const quick = direct && direct(now); if (quick != null) mail.push({ to, quick: true, at: now + quick + r() * 10, data }); if (r() >= loss) mail.push({ to, at: now + delay + r() * jitter, data }); };
  for (let n = 0; n < ticks; n++) {
    now = n * TICK * 1000;
    // A web socket keeps messages in order: a late one holds up the ones behind it.
    for (const to of [0, 1]) { let due = true; for (const m of mail.filter((q) => q.to === to)) { if (!m.quick) due = due && m.at <= now; if (m.quick ? m.at <= now : due) { mail.splice(mail.indexOf(m), 1); const q = phones[to]; if (legacy) { [q.mate.tx, q.mate.ty] = m.data.p; } else Sync.receive(q.mate, m.data, now + q.skew); } } }
    for (const p of phones) {
      const { me, mate } = p; const cmd = { dir: 0, jump: false, ...input(p.i, n, phones) };
      const was = { x: me.x, y: me.y, vy: me.vy }; const saw = { x: mate.x, y: mate.y }; let dx;
      if (legacy) { const k = Math.hypot(mate.tx - mate.x, mate.ty - mate.y) > 3 ? 1 : 0.35; mate.x += (mate.tx - mate.x) * k; mate.y += (mate.ty - mate.y) * k; dx = mate.x - saw.x; }
      else { Sync.advance(mate, L, me); dx = mate.dx; }
      engine.step(L, me, p.i, cmd, TICK, { active: new Set(), lifts: [], partner: mate, partnerDx: dx });
      if (me.vy > 13 && was.vy < 5) p.jumps++;
      p.step = Math.max(p.step, Math.hypot(me.x - was.x, me.y - was.y));
      p.mateStep = Math.max(p.mateStep, Math.hypot(mate.x - saw.x, mate.y - saw.y));
      if (legacy) { if (now - p.last >= 45) { p.last = now; post(1 - p.i, { p: [me.x, me.y, me.ground ? 1 : 0] }); } }
      else p.share(me, cmd.dir, mate, (d) => post(1 - p.i, clean(d)), {});
    }
    track.push(phones.map((p) => ({ x: p.me.x, y: p.me.y, on: p.me.on, seenX: p.mate.x, seenY: p.mate.y })));
  }
  return { phones, track };
}
module.exports = { play, flat };
