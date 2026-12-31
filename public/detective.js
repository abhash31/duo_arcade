/* Detective Duo — screen: the case, your half of the clues, the shared notebook and the accusation. The server knows the answer; this doesn't. */
(() => {
  const P = { v: null, ctx: null, tab: 'case', told: new Set(), seed: null, seen: 0, seenPicks: '' };
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TABS = [['case', '📜', 'Case'], ['clues', '🔍', 'My clues'], ['notes', '✏️', 'Notebook'], ['accuse', '⚖️', 'Accuse']];
  const cap = (t) => t[0].toUpperCase() + t.slice(1);
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed });

  const map = (v) => `<div class="dv-map" aria-label="Map, from left to right">${v.places.map((p) => `<span><i>${p.i}</i>${esc(p.n)}</span>`).join('')}</div>`;
  const cleared = (v, i) => v.hints.includes(i);

  function caseTab(v, ctx) {
    const c = v.words.c; const h = v.words.helper;
    return `${v.victim ? `<div class="dv-victim ${v.kind}"><i>${v.victim.face}</i><span><small>${v.kind === 'murder' ? 'The victim' : 'The victim, alive'}</small><b>${esc(v.victim.name)}</b>, ${esc(v.victim.about)}</span></div>` : ''}<p class="dv-intro">${esc(v.intro)}</p>
      <p class="dv-ask">${v.kind === 'theft' ? 'Find out <b>who</b> took it, <b>where</b> the thief was, and <b>what</b> the loot is hidden in.' : 'Find out <b>who</b> did it, <b>where</b> it happened, and with <b>what</b> weapon.'}</p>
      ${v.liars > 1 ? `<p class="dv-warn">⚠️ The ${c} had ${h === 'helper' ? 'a' : 'an'} ${h}. Exactly <b>two</b> people are lying: the ${c} and the ${h}.</p>` : `<p class="dv-warn">🤥 The ${c} lies. Everybody else tells the truth.</p>`}
      <h3>The map</h3>${map(v)}
      <h3>${esc(v.words.things)}</h3><div class="dv-things">${v.items.map((t) => `<span>${t.i} ${esc(t.n)}</span>`).join('')}</div>
      <h3>The suspects</h3><div class="dv-people">${v.who.map((p, i) => `<div class="${cleared(v, i) ? 'clear' : ''}"><i>${p.face}</i><span><b>${esc(p.name)}</b>, ${p.age} · ${esc(p.role)}<small>${v.about.icon} ${esc(v.about.list[i])}${cleared(v, i) ? ' · 💡 innocent' : ''}</small></span></div>`).join('')}</div>
      <p class="muted small">Only you have these notes about ${esc(v.about.name.toLowerCase())}. ${esc(ctx.oppName)} has different ones.</p>`;
  }
  function cluesTab(v, ctx) {
    return `<p class="muted small">Only you can see these. Tell ${esc(ctx.oppName)} about them, and tap a clue once you’ve told it.</p>
      ${map(v)}<div class="dv-clues">${v.clues.map((c) => `<button class="dv-clue ${c.by !== undefined ? 'said' : ''} ${P.told.has(c.id) ? 'told' : ''}" data-clue="${c.id}"><small>${esc(c.src)}</small>${esc(c.text)}</button>`).join('')}</div>
      ${v.hints.length ? `<p class="dv-warn">💡 Innocent, and telling the truth: <b>${v.hints.map((i) => esc(v.who[i].name)).join(', ')}</b></p>` : ''}`;
  }
  function grid(v, g, cols, title, thief) {
    const n = v.who.length; const at = (r, c) => v.notes[`${g}${r}${c}`] || 0;
    const auto = (r, c) => { for (let k = 0; k < n; k++) if ((k !== c && at(r, k) === 2) || (k !== r && at(k, c) === 2)) return true; return false; };
    const box = (gr, r, c, m, soft, label) => `<td><button class="m${m} ${!m && soft ? 'auto' : ''}" data-grid="${gr}" data-row="${r}" data-col="${c}" aria-label="${esc(label)}: ${['empty', 'no', 'yes'][m]}">${m === 2 ? '✓' : m === 1 || soft ? '✗' : ''}</button></td>`;
    const known = v.who.findIndex((_, i) => v.notes[`t${i}0`] === 2);
    return `<h3>${title}</h3><table class="dv-grid" lang="en"><tr><th></th>${thief ? '<th class="t"><i>🕵️</i>${esc(v.words.c)}?</th>' : ''}${cols.map((c) => `<th><i>${c.i}</i>${esc(c.n)}</th>`).join('')}</tr>
      ${v.who.map((p, r) => `<tr><th>${p.face} ${esc(p.name)}</th>${thief ? box('t', r, 0, v.notes[`t${r}0`] || 0, cleared(v, r) || (known >= 0 && known !== r), `${p.name}, ${v.words.c}`).replace('<td>', '<td class="t">') : ''}${cols.map((c, k) => box(g, r, k, at(r, k), auto(r, k), `${p.name}, ${c.n}`)).join('')}</tr>`).join('')}</table>`;
  }
  function notesTab(v, ctx) {
    return `<p class="muted small">You and ${esc(ctx.oppName)} share this notebook. Tap: ✗, then ✓, then empty.</p>
      ${grid(v, 'p', v.places, 'Where were they?', true)}${grid(v, 'i', v.items, 'What did they have?', false)}`;
  }
  function accuseTab(v, ctx) {
    const mine = v.picks[ctx.you]; const theirs = v.picks[ctx.opp];
    const row = (slot, title, list, name) => `<h3>${title}</h3><div class="dv-picks">${list.map((q, i) => `<button data-slot="${slot}" data-v="${i}" aria-pressed="${mine[slot] === i}" class="${mine[slot] === i ? 'on' : ''}">${name(q)}${theirs[slot] === i ? `<em>${esc(ctx.oppName)}</em>` : ''}</button>`).join('')}</div>`;
    const ready = ['who', 'place', 'item'].every((k) => Number.isInteger(mine[k])); const same = ready && ['who', 'place', 'item'].every((k) => mine[k] === theirs[k]);
    return `${row('who', `Who is the ${v.words.c}?`, v.who, (p) => `${p.face} ${esc(p.name)}`)}${row('place', v.words.where, v.places, (p) => `${p.i} ${esc(p.n)}`)}${row('item', v.words.what, v.items, (p) => `${p.i} ${esc(p.n)}`)}
      <p class="dv-say">${ready ? `“It was <b>${esc(v.who[mine.who].name)}</b>, ${esc(v.places[mine.place].at)}, with the <b>${esc(v.items[mine.item].n)}</b>!”` : 'Pick one of each. You both have to pick the same.'}</p>
      <button class="btn primary dv-sure ${v.sure[ctx.you] ? 'on' : ''}" ${same ? '' : 'disabled'}>${v.sure[ctx.you] ? `Waiting for ${esc(ctx.oppName)}… (tap to take back)` : v.sure[ctx.opp] ? `${esc(ctx.oppName)} is sure. You too?` : 'We’re sure!'}</button>
      ${ready && !same ? `<p class="muted small center">${['who', 'place', 'item'].every((k) => Number.isInteger(theirs[k])) ? `You and ${esc(ctx.oppName)} don’t agree yet.` : `${esc(ctx.oppName)} is still choosing.`}</p>` : ''}
      <p class="muted small center">A wrong accusation costs a heart.</p>`;
  }
  function how(q) {
    const it = q.items[q.answer.item]; const at = `${esc(q.places[q.answer.place].at)} ${q.places[q.answer.place].i}`; const thing = `<b>${esc(it.n)} ${it.i}</b>`;
    if (!q.victim) return `${esc(cap(q.loot))} had been hidden in the ${thing} ${at}.`;
    return `${esc(q.victim.name)} was ${it.how} with the ${thing} ${at}${q.kind === 'murder' ? ', and carried away in the dark' : ', but pulled through thanks to the doctor'}.`;
  }
  function solvedCard(q, v, ctx) {
    const t = q.who[q.answer.who];
    return `<div class="dv-solved"><h2>Case ${q.level} solved! 🎉</h2>
      <p>It was <b>${t.face} ${esc(t.name)}</b>, the ${esc(t.role)}! ${how(q)}</p>
      <blockquote class="dv-quote">“${esc(q.confession)}”<small>${esc(t.name)}, while being led away</small></blockquote>
      <h3>What really happened</h3><div class="dv-people">${q.who.map((p, i) => `<div class="${q.truth[i].lied ? 'liar' : ''}"><i>${p.face}</i><span><b>${esc(p.name)}</b> was ${esc(q.places[q.truth[i].place].at)} with the ${esc(q.items[q.truth[i].item].n)}.${q.lies.filter((l) => l.who === i).map((l) => `<small>🤥 ${i === q.answer.who ? `The ${q.words.c}` : `The ${q.words.helper}`} said: ${esc(l.text)}</small>`).join('')}</span></div>`).join('')}</div>
      <p class="muted small center">Solved in ${q.minutes} minute${q.minutes === 1 ? '' : 's'}.</p>
      <button class="btn primary dv-next">Open case ${v.level} 📁</button></div>`;
  }
  function draw() {
    const { v, ctx } = P; const root = document.querySelector('.dv'); if (!root) return;
    root.querySelector('.dv-tabs').hidden = !!v.result;
    root.querySelector('.dv-tabs').innerHTML = TABS.map(([id, i, n]) => `<button role="tab" data-tab="${id}" aria-selected="${P.tab === id}">${i}<span>${n}</span>${id === 'accuse' && P.tab !== id && (v.sure[ctx.opp] || Object.keys(v.picks[ctx.opp]).length) ? '<b class="dot"></b>' : ''}</button>`).join('');
    root.querySelector('.dv-body').innerHTML = v.result ? solvedCard(v.result, v, ctx) : { case: caseTab, clues: cluesTab, notes: notesTab, accuse: accuseTab }[P.tab](v, ctx);
  }
  function click(e) {
    const { v, ctx } = P; const hit = (q) => e.target.closest(q); let b;
    if ((b = hit('[data-tab]'))) { P.tab = b.dataset.tab; draw(); const top = document.querySelector('.dv').getBoundingClientRect().top; if (top < 0) scrollBy(0, top - 8); }
    else if ((b = hit('[data-clue]'))) { if (!P.told.delete(b.dataset.clue)) P.told.add(b.dataset.clue); draw(); }
    else if ((b = hit('[data-grid]'))) { const d = b.dataset; const key = `${d.grid}${d.row}${d.col}`; const n = ((v.notes[key] || 0) + 1) % 3; v.notes = { ...v.notes, [key]: n }; draw(); send({ type: 'note', grid: d.grid, row: Number(d.row), col: Number(d.col), v: n }); }
    else if ((b = hit('[data-slot]'))) send({ type: 'pick', slot: b.dataset.slot, v: Number(b.dataset.v) });
    else if (hit('.dv-sure')) send({ type: 'sure', on: !v.sure[ctx.you] });
    else if (hit('.dv-next')) { P.tab = 'case'; ctx.act({ type: 'read' }); scrollTo(0, 0); }
    else if (hit('.dv-hint')) { if (confirm('A hint clears one innocent person, but costs you a heart. Take it?')) send({ type: 'hint' }); }
    else if (hit('.dv-skip')) send({ type: 'skip' });
    else if (hit('.dv-again')) document.getElementById('rematchBtn')?.click();
  }
  function best(v) {
    let b = 0; try { b = Number(localStorage.getItem('duo.detective.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.detective.best', b); } } catch { /* private mode */ }
    return b;
  }

  window.GAME_UI.detective = {
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.dv')) {
        P.seen = v.event ? v.event.n : 0; P.tab = 'case'; P.seed = v.seed; P.told = new Set();
        el.innerHTML = `<div class="dv"><div class="dv-hud"><b class="dv-title"></b><span class="dv-hearts"></span><button class="btn small dv-hint">💡 Hint</button><button class="btn small dv-skip" aria-label="Different case">🔀</button></div>
          <div class="dv-tabs" role="tablist"></div><div class="dv-body"></div>
          <div class="tw-over" hidden><h2>The trail went cold 🕵️</h2><p></p><button class="btn primary dv-again">Try again ↻</button></div></div>`;
        el.querySelector('.dv').addEventListener('click', click);
      }
      if (P.seed !== v.seed) { P.seed = v.seed; P.tab = 'case'; P.told = new Set(); }
      const top = best(v); const root = el.querySelector('.dv');
      root.querySelector('.dv-title').textContent = v.result ? `Case ${v.result.level}` : `${v.icon} ${v.level}. ${v.title}`;
      root.querySelector('.dv-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
      root.querySelector('.dv-hint').hidden = !!v.result; root.querySelector('.dv-hint').disabled = !v.canHint;
      const skip = root.querySelector('.dv-skip'); skip.hidden = !!v.result; skip.classList.toggle('hot', v.skip[ctx.opp] && !v.skip[ctx.you]); skip.textContent = v.skip[ctx.you] || v.skip[ctx.opp] ? '🔀 1/2' : '🔀';
      const over = root.querySelector('.tw-over'); over.hidden = !v.over;
      over.querySelector('p').innerHTML = `You and ${esc(ctx.oppName)} solved <b>${v.solved}</b> case${v.solved === 1 ? '' : 's'} and are on case ${v.level}.<br>Best on this device: case ${top}`;
      draw();
      if (v.event && v.event.n !== P.seen) {
        P.seen = v.event.n; const { type, by } = v.event; const name = by === ctx.you ? 'You' : ctx.oppName;
        if (type === 'wrong') { window.toast('That doesn’t fit the clues. You lose a heart 💔'); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); }
        else if (type === 'differ') window.toast('You don’t agree with each other yet.');
        else if (type === 'hint') window.toast(`💡 ${name} asked for a hint: ${v.who[v.hints[v.hints.length - 1]].name} is innocent.`);
        else if (type === 'solved') { scrollTo(0, 0); if (navigator.vibrate) navigator.vibrate(60); }
      }
    },
    status(v, ctx) {
      if (v.over) return `Out of hearts. The case is still open 🕵️`;
      if (v.result) return 'Case closed. Brilliant work, detectives! 🎉';
      if (v.waiting) return `${esc(ctx.oppName)} is still reading how the last case ended.`;
      return `You and ${esc(ctx.oppName)} have different clues, so talk to each other!`;
    },
  };
})();
