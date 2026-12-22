/* DirectLink — a shortcut for movement: straight from phone to phone (WebRTC) when the network allows it.
   Every move ALSO goes through the server, always. Whichever copy arrives first is shown and PartnerSync ignores the
   other one. So nothing depends on the shortcut: if it can't be made, or dies halfway, the server copies are already
   arriving. Hearts, keys, levels and chat only ever go through the server. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.DirectLink = factory();
})(typeof self !== 'undefined' ? self : this, () => {
  const PING = 100; // ms between "are you there?" messages
  const FRESH = 600; // answered this recently = the shortcut works right now
  const DEAD = 4000; // silent this long = start again
  const OPEN_IN = 12000; // give up on an attempt that hasn't connected by now
  const RETRY = [2000, 8000, 20000, 60000];
  const SERVERS = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }]; // only used to find each other

  /* RTC = RTCPeerConnection (or undefined), signal(msg) = pass a message to the partner's DirectLink through the server,
     viaServer(data) = send a move the normal way, deliver(data) = a move arrived directly. */
  function create({ RTC, signal, viaServer, deliver, clock = () => performance.now() }) {
    let room = null; let host = false; let used = false; let link = null; let fails = 0; let nextTry = 0; let timer = null; let count = 0; let rtt = null;

    const fresh = () => !!link && link.open && clock() - link.heard < FRESH;
    function drop() {
      if (!link) return;
      const l = link; link = null; rtt = null;
      l.pc.onicecandidate = null; l.pc.ondatachannel = null;
      if (l.ch) { l.ch.onopen = null; l.ch.onmessage = null; l.ch.onclose = null; }
      try { l.pc.close(); } catch { /* already gone */ }
    }
    function failed() {
      drop();
      nextTry = clock() + RETRY[Math.min(fails, RETRY.length - 1)]; fails++;
    }
    function begin(sid) {
      drop();
      let pc;
      try { pc = new RTC({ iceServers: SERVERS }); } catch { failed(); return null; }
      const l = { sid, pc, ch: null, open: false, born: clock(), heard: -Infinity, openedAt: 0, ice: [], ready: false, work: Promise.resolve() };
      link = l;
      pc.onicecandidate = (e) => { if (link === l && e.candidate) signal({ sid, ice: e.candidate }); };
      return l;
    }
    // Steps run one after another; anything that goes wrong just ends this attempt.
    const then = (l, job) => { l.work = l.work.then(() => (link === l ? job() : null)).catch(() => { if (link === l) failed(); }); };
    function attach(l, ch) {
      l.ch = ch;
      ch.onopen = () => { l.open = true; l.openedAt = clock(); ping(l); };
      ch.onclose = () => { if (link === l) failed(); };
      ch.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        if (link !== l || !m) return;
        if (m.k === 'ping') write(l, { k: 'pong', t: m.t });
        else if (m.k === 'pong' && Number.isFinite(m.t)) { l.heard = clock(); const r = l.heard - m.t; rtt = rtt === null ? r : rtt + (r - rtt) * 0.2; }
        else if (Array.isArray(m.p) && m.p.length === 7 && m.p.every(Number.isFinite) && Array.isArray(m.n) && Number.isFinite(m.n[0])) deliver(m);
      };
      if (ch.readyState === 'open') ch.onopen();
    }
    function write(l, m) {
      if (!l.open || l.ch.readyState !== 'open' || l.ch.bufferedAmount > 4000) return;
      try { l.ch.send(JSON.stringify(m)); } catch { /* the server copy is on its way */ }
    }
    const ping = (l) => write(l, { k: 'ping', t: clock() });

    function offer() {
      const l = begin(`${Math.random().toString(36).slice(2)}${++count}`);
      if (!l) return;
      attach(l, l.pc.createDataChannel('moves', { ordered: false, maxRetransmits: 0 })); // a late move is useless: never resend
      then(l, async () => { await l.pc.setLocalDescription(await l.pc.createOffer()); signal({ sid: l.sid, sdp: l.pc.localDescription }); });
    }
    const flush = (l) => { l.ready = true; const list = l.ice; l.ice = []; return Promise.all(list.map((c) => l.pc.addIceCandidate(c).catch(() => {}))); };

    // A message from the partner's DirectLink, passed on by the server.
    function onSignal(m) {
      if (!RTC || !room || !m || typeof m !== 'object') return;
      if (m.hello) { // the other phone has no link (just opened or reloaded)
        if (host && (link ? clock() - link.born > 3000 : clock() >= nextTry)) offer();
        return;
      }
      if (typeof m.sid !== 'string') return;
      if (m.sdp && !host) {
        const l = begin(m.sid);
        if (!l) return;
        l.pc.ondatachannel = (e) => { if (link === l) attach(l, e.channel); };
        then(l, async () => {
          await l.pc.setRemoteDescription(m.sdp); await flush(l);
          await l.pc.setLocalDescription(await l.pc.createAnswer()); signal({ sid: l.sid, sdp: l.pc.localDescription });
        });
        return;
      }
      const l = link;
      if (!l || l.sid !== m.sid) return; // left over from an earlier attempt
      if (m.sdp) then(l, async () => { await l.pc.setRemoteDescription(m.sdp); await flush(l); });
      else if (m.ice) { if (l.ready) then(l, () => l.pc.addIceCandidate(m.ice).catch(() => {})); else l.ice.push(m.ice); }
    }

    function tick() {
      const now = clock();
      if (!link) {
        if (now < nextTry) return;
        if (host) offer(); else { nextTry = now + 3000; signal({ hello: true }); }
      } else if (!link.open) { if (now - link.born > OPEN_IN) failed(); } else {
        ping(link);
        if (now - Math.max(link.heard, link.openedAt) > DEAD) failed();
        else if (now - link.openedAt > 10000) fails = 0;
      }
    }

    // Send one of your own moves.
    function send(data) {
      if (RTC && room && !used) { used = true; timer = setInterval(tick, PING); tick(); }
      viaServer(data);
      if (link && link.open) write(link, data);
    }
    function stop() {
      clearInterval(timer); timer = null; used = false; fails = 0; nextTry = 0; drop(); room = null;
    }
    // Which room we are in and which of the two players we are; null when not playing.
    function setRoom(code, isHost) {
      if (code === room && isHost === host) return;
      stop(); room = code; host = isHost;
    }
    return { send, onSignal, setRoom, stop, info: () => ({ direct: fresh(), ms: rtt === null ? null : Math.round(rtt) }) };
  }
  return { create, PING, FRESH };
});
