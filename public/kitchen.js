/* Tiny Kitchen — screen. All the cooking happens on the server; this draws your half of the kitchen and sends taps. */
(() => {
  const COLOR = ['#ff7eb6', '#4da3ff'];
  const esc = (s) => window.esc(s);
  const P = { v: null, ctx: null, at: 0, seen: 0, timer: null };

  const badges = (chop, cook) => `<i class="tk-need">${chop ? '🔪' : ''}${cook ? '🍳' : ''}</i>`;
  const food = (it) => `<span class="tk-food ${it.burnt ? 'burnt' : ''}">${P.v.foods[it.f].e}${it.burnt ? '<i class="tk-need">🔥</i>' : badges(it.chopped, it.cooked)}</span>`;
  const label = (it) => `${it.burnt ? 'burnt ' : ''}${it.chopped ? 'chopped ' : ''}${it.cooked ? 'cooked ' : ''}${P.v.foods[it.f].name.toLowerCase()}`;
  const cap = (s) => s[0].toUpperCase() + s.slice(1);

  function orderCard(o, hand) {
    const fits = hand && o.items.some((it) => it && !it.done && it.f === hand.f && it.chop === hand.chopped && it.cook === hand.cooked);
    const items = o.items.map((it) => (it
      ? `<span class="tk-it ${it.done ? 'done' : ''}" title="${P.v.foods[it.f].name}">${P.v.foods[it.f].e}${it.done ? '<i class="tk-need">✅</i>' : badges(it.chop, it.cook)}</span>`
      : '<span class="tk-it hid">❓</span>')).join('');
    return `<button class="tk-order ${fits ? 'fits' : ''}" data-t="order" data-id="${o.id}"><b>${o.name ? esc(o.name) : `Only ${esc(P.ctx.oppName)} can read this`}</b>
      <span class="tk-items">${items}</span><span class="tk-bar"><i data-left="${o.left}" data-ms="${o.ms}"></i></span></button>`;
  }
  function board(b, i, mine) {
    const full = b && b.cuts >= P.v.chops;
    return `<button class="tk-st board ${b ? 'has' : ''} ${full ? 'ok' : ''}" ${mine ? `data-t="board" data-i="${i}"` : 'disabled'}>
      ${b ? food(b.item) : '<span class="tk-ghost">🔪</span>'}<small>${!b ? 'Board' : full ? 'Chopped!' : mine ? 'Tap to chop' : 'Chopping'}</small>
      <span class="tk-bar"><i style="width:${b ? (100 * b.cuts) / P.v.chops : 0}%"></i></span></button>`;
  }
  const pan = (p, i, mine) => `<button class="tk-st pan ${p ? 'has' : ''}" ${mine ? `data-t="pan" data-i="${i}"` : 'disabled'} ${p ? `data-age="${p.age}"` : ''}>
      ${p ? food(p.item) : '<span class="tk-ghost">🍳</span>'}<small>${p ? 'Cooking' : 'Pan'}</small><span class="tk-bar"><i></i></span></button>`;

  function tip(v, ctx) {
    const hand = v.hands[ctx.you]; const chops = v.chopper === ctx.you;
    if (!hand) {
      if (chops && v.boards.some((b) => b && b.cuts < v.chops)) return 'Tap the board to chop.';
      if (chops && v.boards.some(Boolean)) return 'Chopped! Tap the board to pick it up.';
      return chops ? 'You have the chopping boards. Chop what needs 🔪 and pass on what needs 🍳.' : 'You have the stove. Cook what needs 🍳 and pass on what needs 🔪.';
    }
    if (hand.burnt) return 'Oops, burnt! Put it in the bin.';
    const wants = v.orders.flatMap((o) => o.items).filter((it) => it && !it.done && it.f === hand.f);
    if (wants.some((it) => it.chop === hand.chopped && it.cook === hand.cooked)) return 'Tap the glowing order to put it on the plate.';
    if (!hand.chopped && !hand.cooked && wants.some((it) => it.chop)) return chops ? 'This needs chopping. Tap a board.' : `This needs chopping. Pass it to ${ctx.oppName} over the counter.`;
    if (!hand.cooked && wants.some((it) => it.cook && it.chop === hand.chopped)) return chops ? `This needs cooking. Pass it to ${ctx.oppName} over the counter.` : 'This needs cooking. Tap a pan.';
    return v.twist.id === 'secret' ? `Ask ${ctx.oppName} what this is for.` : 'Nobody needs this right now.';
  }

  function kitchen(v, ctx) {
    const { you, opp } = ctx; const chops = v.chopper === you; const hand = v.hands[you]; const theirs = v.hands[opp];
    const boards = (mine) => v.boards.map((b, i) => board(b, i, mine)).join(''); const pans = (mine) => v.pans.map((p, i) => pan(p, i, mine)).join('');
    return `<div class="tk-orders">${v.orders.map((o) => orderCard(o, hand)).join('') || '<p class="muted">The next order is on its way…</p>'}</div>
      <div class="tk-mate" style="--c:${COLOR[opp]}"><span class="tk-who">${esc(ctx.oppName)}<small>${theirs ? `has ${label(theirs)}` : 'empty hands'}</small></span>${chops ? pans(false) : boards(false)}</div>
      <div class="tk-counter"><small>Counter: pass things here</small>${v.counter.map((c, i) => `<button class="tk-slot ${c ? 'has' : ''}" data-t="counter" data-i="${i}" aria-label="${c ? label(c) : 'Empty spot'}">${c ? food(c) : ''}</button>`).join('')}</div>
      <div class="tk-mine" style="--c:${COLOR[you]}"><div class="tk-stations">${chops ? boards(true) : pans(true)}</div>
        <div class="tk-pantry">${v.pantry[you].map((f) => `<button class="tk-raw" data-t="pantry" data-f="${f}">${v.foods[f].e}<small>${v.foods[f].name}</small></button>`).join('')}</div>
        <div class="tk-hand"><span class="tk-held">${hand ? food(hand) : '✋'}</span><b>${hand ? cap(label(hand)) : 'Empty hands'}</b><button class="tk-bin" data-t="bin" ${hand ? '' : 'disabled'}>🗑️ Bin</button></div></div>
      <p class="tk-tip">💡 ${esc(tip(v, ctx))}</p>`;
  }
  function readyCard(v, ctx) {
    const chops = v.chopper === ctx.you; const list = (i) => v.pantry[i].map((f) => v.foods[f].e).join(' ');
    return `<div class="tk-ready">${v.level > 1 ? `<p>🎉 Shift ${v.level - 1} done!</p>` : ''}<h2>Shift ${v.level}</h2><p>Serve <b>${v.target} orders</b> together.</p>
      <p class="tk-job" style="--c:${COLOR[ctx.you]}">${chops ? '🔪 You chop' : '🍳 You cook'}<small>${esc(ctx.oppName)} ${chops ? 'cooks 🍳' : 'chops 🔪'}</small></p>
      <p>Your pantry: ${list(ctx.you)}<br>${esc(ctx.oppName)}’s pantry: ${list(ctx.opp)}</p>
      ${v.level > 1 ? `<p class="tk-twist"><b>${v.twist.title}</b><br>${v.twist.text}</p>` : '<p class="tk-twist"><b>How it works</b><br>Tap food, then tap where it goes. On the orders, 🔪 means chopped and 🍳 means cooked.</p>'}
      <button class="btn primary" data-t="ready" ${v.ready[ctx.you] ? 'disabled' : ''}>${v.ready[ctx.you] ? `Waiting for ${esc(ctx.oppName)}…` : 'I’m ready 👩‍🍳'}</button></div>`;
  }

  function paint() { // timers move between updates
    const root = document.querySelector('.tk-body');
    if (!root) { clearInterval(P.timer); P.timer = null; return; }
    const gone = performance.now() - P.at; const { v } = P;
    root.querySelectorAll('[data-left]').forEach((el) => {
      const left = Math.max(0, Number(el.dataset.left) - gone); el.style.width = `${(100 * left) / Number(el.dataset.ms)}%`;
      const card = el.closest('.tk-order'); card.classList.toggle('hurry', left < 25000); card.classList.toggle('last', left < 10000);
    });
    root.querySelectorAll('[data-age]').forEach((el) => {
      const age = Number(el.dataset.age) + gone; const st = age >= v.burnMs ? 'burnt' : age >= v.cookMs ? 'ok' : 'busy';
      el.classList.toggle('ok', st === 'ok'); el.classList.toggle('burnt', st === 'burnt'); el.classList.toggle('last', st === 'ok' && v.burnMs - age < 3000);
      el.querySelector('small').textContent = st === 'busy' ? 'Cooking' : st === 'ok' ? 'Ready! Take it' : 'Burnt!';
      el.querySelector('.tk-bar i').style.width = `${st === 'busy' ? (100 * age) / v.cookMs : st === 'ok' ? (100 * (v.burnMs - age)) / (v.burnMs - v.cookMs) : 0}%`;
    });
  }
  function banner(big, small) {
    const b = document.querySelector('.tk .tw-banner');
    if (!b) return;
    b.innerHTML = `${esc(big)}<small>${esc(small)}</small>`;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }
  function tap(e) {
    const el = e.target.closest('[data-t]');
    if (!el || el.disabled || !P.v || P.v.over) return;
    if (e.type === 'click' && e.detail !== 0) return; // touches and mouse already counted on press; this is for the keyboard
    const d = el.dataset; const a = { type: d.t, level: P.v.level };
    if (d.i) a.i = Number(d.i);
    if (d.id) a.id = Number(d.id);
    if (d.f) a.f = d.f;
    P.ctx.act(a);
  }
  function best(v) {
    let b = 0;
    try { b = Number(localStorage.getItem('duo.kitchen.best')) || 0; if (v.served > b) { b = v.served; localStorage.setItem('duo.kitchen.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.kitchen = {
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx; P.at = performance.now();
      if (ctx.fresh || !el.querySelector('.tk')) {
        P.seen = v.event ? v.event.n : 0;
        el.innerHTML = `<div class="tk"><div class="tw-hud"><b class="tk-stage"></b><span class="tw-hearts"></span><span class="tk-count"></span></div>
          <div class="tk-view"><div class="tk-body"></div><div class="tw-banner"></div>
            <div class="tw-over" hidden><h2>Kitchen closed 🍽️</h2><p></p><button class="btn primary tk-again">Open again ↻</button></div></div></div>`;
        const root = el.querySelector('.tk');
        root.addEventListener('pointerdown', tap); root.addEventListener('click', tap);
        root.querySelector('.tk-again').addEventListener('click', () => document.getElementById('rematchBtn')?.click());
      }
      const top = best(v);
      el.querySelector('.tk-stage').textContent = `Shift ${v.level}`;
      el.querySelector('.tw-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      el.querySelector('.tk-count').textContent = `🍽️ ${v.done}/${v.target}`;
      el.querySelector('.tk-body').innerHTML = v.phase === 'ready' && !v.over ? readyCard(v, ctx) : kitchen(v, ctx);
      const over = el.querySelector('.tw-over');
      over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} served <b>${v.served}</b> order${v.served === 1 ? '' : 's'} and reached shift ${v.level}.<br>Best on this device: ${top}`;
      if (v.event && v.event.n !== P.seen) {
        P.seen = v.event.n;
        if (v.event.type === 'late') { banner('Too late 💔', v.event.name); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); }
        else if (v.event.type === 'served') banner('Served! 🍽️', v.event.name);
      }
      paint();
      if (!P.timer) P.timer = setInterval(paint, 100);
    },
    status(v, ctx) {
      if (v.over) return `Kitchen closed — you served ${v.served} order${v.served === 1 ? '' : 's'} 🍽️`;
      return `You’re on ${v.chopper === ctx.you ? 'the chopping boards 🔪' : 'the stove 🍳'} this shift`;
    },
  };
})();
