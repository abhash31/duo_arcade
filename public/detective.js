/* Detective Duo — screen: the case, your half of the clues, the shared notebook and the accusation. The server knows the answer; this doesn't. */
(() => {
  const P = { v: null, ctx: null, tab: 'case', told: new Set(), seed: null, seen: 0, seenPicks: '' };
  // Every text comes in both languages, { en, hi }. Each phone shows its own.
  let lang = 'en'; try { if (localStorage.getItem('duo.lang') === 'hi') lang = 'hi'; } catch { /* private mode */ }
  const say = (t) => (t && typeof t === 'object' ? t[lang] : t); const T = (en, hi) => (lang === 'hi' ? hi : en);
  const esc = (t) => String(say(t)).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const TABS = [['case', '📜', 'Case'], ['clues', '🔍', { en: 'My clues', hi: 'Mere clues' }], ['notes', '✏️', 'Notebook'], ['accuse', '⚖️', 'Accuse']];
  const send = (a) => P.ctx.act({ ...a, seed: P.v.seed });

  const map = (v) => `<div class="dv-map" aria-label="${T('Map, from left to right', 'Map, left se right')}">${v.places.map((p) => `<span><i>${p.i}</i>${esc(p.n)}</span>`).join('')}</div>`;
  const cleared = (v, i) => v.hints.includes(i);

  function caseTab(v, ctx) {
    const c = v.words.c; const h = v.words.helper;
    return `${v.victim ? `<div class="dv-victim ${v.words.dead ? 'dead' : ''}"><i>${v.victim.face}</i><span><small>${esc(v.victim.label)}</small><b>${esc(v.victim.name)}</b>, ${esc(v.victim.about)}</span></div>` : ''}<p class="dv-intro">${esc(v.intro)}</p>
      <p class="dv-ask">${esc(v.words.ask).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')}</p>
      ${v.liars > 1 ? `<p class="dv-warn">⚠️ ${T(`The ${esc(c)} had ${/^[aeiou]/.test(h.en) ? 'an' : 'a'} ${esc(h)}. Exactly <b>two</b> people are lying: the ${esc(c)} and the ${esc(h)}.`, `Mujrim ka ek saathi bhi tha. Poore <b>do</b> log jhooth bol rahe hain: ${esc(c)} aur uska ${esc(h)}.`)}</p>` : `<p class="dv-warn">🤥 ${T(`The ${esc(c)} lies. Everybody else tells the truth.`, `Sirf ${esc(c)} jhooth bol raha hai. Baaki sab sach bol rahe hain.`)}</p>`}
      <h3>${T('The map', 'Map')}</h3>${map(v)}
      <h3>${esc(v.words.things)}</h3><p class="muted small">${esc(v.words.why)}</p><div class="dv-things">${v.items.map((t) => `<span>${t.i} ${esc(t.n)}</span>`).join('')}</div>
      <h3>${T('The suspects', 'Suspects')}</h3><div class="dv-people">${v.who.map((p, i) => `<div class="${cleared(v, i) ? 'clear' : ''}"><i>${p.face}</i><span><b>${esc(p.name)}</b>, ${p.age} · ${esc(p.role)}<small>${v.about.icon} ${esc(v.about.list[i])}${cleared(v, i) ? T(' · 💡 innocent', ' · 💡 begunaah') : ''}</small></span></div>`).join('')}</div>
      <p class="muted small">${T(`Only you have these notes about ${esc(v.about.name).toLowerCase()}. ${esc(ctx.oppName)} has different ones.`, `Ye notes (${esc(v.about.name)}) sirf tumhare paas hain. ${esc(ctx.oppName)} ke paas alag notes hain.`)}</p>`;
  }
  function cluesTab(v, ctx) {
    return `<p class="muted small">${T(`Only you can see these. Tell ${esc(ctx.oppName)} about them, and tap a clue once you’ve told it.`, `Ye sirf tumhe dikh rahe hain. ${esc(ctx.oppName)} ko batao, aur jo clue bata diya us par tap karo.`)}</p>
      ${map(v)}<div class="dv-clues">${v.clues.map((c) => `<button class="dv-clue ${c.by !== undefined ? 'said' : ''} ${P.told.has(c.id) ? 'told' : ''}" data-clue="${c.id}"><small data-told="${T('told', 'bata diya')}">${esc(c.src)}</small>${esc(c.text)}</button>`).join('')}</div>
      ${v.hints.length ? `<p class="dv-warn">💡 ${T('Innocent, and telling the truth', 'Begunaah, aur sach bol rahe hain')}: <b>${v.hints.map((i) => esc(v.who[i].name)).join(', ')}</b></p>` : ''}`;
  }
  function grid(v, g, cols, title, thief) {
    const n = v.who.length; const at = (r, c) => v.notes[`${g}${r}${c}`] || 0;
    const auto = (r, c) => { for (let k = 0; k < n; k++) if ((k !== c && at(r, k) === 2) || (k !== r && at(k, c) === 2)) return true; return false; };
    const box = (gr, r, c, m, soft, label) => `<td><button class="m${m} ${!m && soft ? 'auto' : ''}" data-grid="${gr}" data-row="${r}" data-col="${c}" aria-label="${esc(label)}: ${T(['empty', 'no', 'yes'], ['khaali', 'nahi', 'haan'])[m]}">${m === 2 ? '✓' : m === 1 || soft ? '✗' : ''}</button></td>`;
    const known = v.who.findIndex((_, i) => v.notes[`t${i}0`] === 2);
    return `<h3>${title}</h3><table class="dv-grid" lang="en"><tr><th></th>${thief ? `<th class="t"><i>🕵️</i>${esc(v.words.c)}?</th>` : ''}${cols.map((c) => `<th><i>${c.i}</i>${esc(c.n)}</th>`).join('')}</tr>
      ${v.who.map((p, r) => `<tr><th>${p.face} ${esc(p.name)}</th>${thief ? box('t', r, 0, v.notes[`t${r}0`] || 0, cleared(v, r) || (known >= 0 && known !== r), `${p.name}, ${say(v.words.c)}`).replace('<td>', '<td class="t">') : ''}${cols.map((c, k) => box(g, r, k, at(r, k), auto(r, k), `${p.name}, ${say(c.n)}`)).join('')}</tr>`).join('')}</table>`;
  }
  function notesTab(v, ctx) {
    return `<p class="muted small">${T(`You and ${esc(ctx.oppName)} share this notebook. Tap: ✗, then ✓, then empty.`, `Ye notebook tumhari aur ${esc(ctx.oppName)} ki ek hi hai. Tap karo: ✗, phir ✓, phir khaali.`)}</p>
      ${grid(v, 'p', v.places, T('Where were they?', 'Kaun kahan tha?'), true)}${grid(v, 'i', v.items, T('What did they have?', 'Kiske paas kya tha?'), false)}`;
  }
  function accuseTab(v, ctx) {
    const mine = v.picks[ctx.you]; const theirs = v.picks[ctx.opp];
    const row = (slot, title, list, name) => `<h3>${title}</h3><div class="dv-picks">${list.map((q, i) => `<button data-slot="${slot}" data-v="${i}" aria-pressed="${mine[slot] === i}" class="${mine[slot] === i ? 'on' : ''}">${name(q)}${theirs[slot] === i ? `<em>${esc(ctx.oppName)}</em>` : ''}</button>`).join('')}</div>`;
    const ready = ['who', 'place', 'item'].every((k) => Number.isInteger(mine[k])); const same = ready && ['who', 'place', 'item'].every((k) => mine[k] === theirs[k]);
    return `${row('who', T(`Who is the ${esc(v.words.c)}?`, `${esc(v.words.c)} kaun hai?`), v.who, (p) => `${p.face} ${esc(p.name)}`)}${row('place', esc(v.words.where), v.places, (p) => `${p.i} ${esc(p.n)}`)}${row('item', esc(v.words.what), v.items, (p) => `${p.i} ${esc(p.n)}`)}
      <p class="dv-say">${ready ? T(`“It was <b>${esc(v.who[mine.who].name)}</b>, ${esc(v.places[mine.place].at)}, with the <b>${esc(v.items[mine.item].n)}</b>!”`, `“Mujrim hai <b>${esc(v.who[mine.who].name)}</b>! Jagah: ${esc(v.places[mine.place].at)}. Cheez: <b>${esc(v.items[mine.item].n)}</b>.”`) : T('Pick one of each. You both have to pick the same.', 'Teeno mein se ek ek chuno. Dono ko same chunna hai.')}</p>
      <button class="btn primary dv-sure ${v.sure[ctx.you] ? 'on' : ''}" ${same ? '' : 'disabled'}>${v.sure[ctx.you] ? T(`Waiting for ${esc(ctx.oppName)}… (tap to take back)`, `${esc(ctx.oppName)} ka wait… (wapas lene ke liye tap karo)`) : v.sure[ctx.opp] ? T(`${esc(ctx.oppName)} is sure. You too?`, `${esc(ctx.oppName)} sure hai. Tum bhi?`) : T('We’re sure!', 'Hum sure hain!')}</button>
      ${ready && !same ? `<p class="muted small center">${['who', 'place', 'item'].every((k) => Number.isInteger(theirs[k])) ? T(`You and ${esc(ctx.oppName)} don’t agree yet.`, `Tum aur ${esc(ctx.oppName)} abhi agree nahi karte.`) : T(`${esc(ctx.oppName)} is still choosing.`, `${esc(ctx.oppName)} abhi choose kar rahe hain.`)}</p>` : ''}
      <p class="muted small center">${T('A wrong accusation costs a heart.', 'Galat accuse kiya toh ek heart jaayega.')}</p>`;
  }
  function solvedCard(q, v, ctx) {
    const t = q.who[q.answer.who];
    return `<div class="dv-solved"><h2>${T(`Case ${q.level} solved!`, `Case ${q.level} solve ho gaya!`)} 🎉</h2>
      <p>${T(`It was <b>${t.face} ${esc(t.name)}</b>, the ${esc(t.role)}!`, `Mujrim: <b>${t.face} ${esc(t.name)}</b>, ${esc(t.role)}!`)} ${esc(q.ending)}</p>
      <blockquote class="dv-quote">“${esc(q.confession)}”<small>${esc(t.name)}, ${T('while being led away', 'police ke saath jaate hue')}</small></blockquote>
      ${q.giveaway.length ? `<h3>${T('What gave them away', 'Jhooth kaise pakda gaya')}</h3><p class="muted small">${T(`${esc(t.name)} said ${esc(q.lies[0].text)} But:`, `${esc(t.name)} ka bayaan: ${esc(q.lies[0].text)} Lekin:`)}</p><div class="dv-clues">${q.giveaway.map((c) => `<div class="dv-clue"><small>${esc(c.src)}</small>${esc(c.text)}</div>`).join('')}</div>` : ''}
      <h3>${T('Where everybody was', 'Asal mein kaun kahan tha')}</h3><div class="dv-people">${q.who.map((p, i) => `<div class="${q.truth[i].lied ? 'liar' : ''}"><i>${p.face}</i><span>${T(`<b>${esc(p.name)}</b> was ${esc(q.places[q.truth[i].place].at)} with the ${esc(q.items[q.truth[i].item].n)}.`, `<b>${esc(p.name)}</b>: ${esc(q.places[q.truth[i].place].at)}, saath mein ${esc(q.items[q.truth[i].item].n)}.`)}${q.lies.filter((l) => l.who === i).map((l) => `<small>🤥 ${T('The ', '')}${esc(i === q.answer.who ? q.words.c : q.words.helper)}${T(' said', ' ka jhooth')}: ${esc(l.text)}</small>`).join('')}</span></div>`).join('')}</div>
      <p class="muted small center">${T(`Solved in ${q.minutes} minute${q.minutes === 1 ? '' : 's'}.`, `${q.minutes} minute mein solve kiya.`)}</p>
      <button class="btn primary dv-next">${T(`Open case ${v.level}`, `Case ${v.level} kholo`)} 📁</button></div>`;
  }
  function draw() {
    const { v, ctx } = P; const root = document.querySelector('.dv'); if (!root) return;
    root.querySelector('.dv-tabs').hidden = !!v.result;
    root.querySelector('.dv-tabs').innerHTML = TABS.map(([id, i, n]) => `<button role="tab" data-tab="${id}" aria-selected="${P.tab === id}">${i}<span>${say(n)}</span>${id === 'accuse' && P.tab !== id && (v.sure[ctx.opp] || Object.keys(v.picks[ctx.opp]).length) ? '<b class="dot"></b>' : ''}</button>`).join('');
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
    else if (hit('.dv-hint')) { if (confirm(T('A hint clears one innocent person, but costs you a heart. Take it?', 'Hint ek begunaah ko clear karega, lekin ek heart jaayega. Lena hai?'))) send({ type: 'hint' }); }
    else if (hit('.dv-lang')) window.setLang(lang === 'hi' ? 'en' : 'hi');
    else if (hit('.dv-skip')) send({ type: 'skip' });
    else if (hit('.dv-again')) document.getElementById('rematchBtn')?.click();
  }
  function best(v) {
    let b = 0; try { b = Number(localStorage.getItem('duo.detective.best')) || 0; if (v.level > b) { b = v.level; localStorage.setItem('duo.detective.best', b); } } catch { /* private mode */ }
    return b;
  }

  function paint() {
    const { v, ctx } = P; const root = document.querySelector('.dv'); if (!root) return; const top = best(v);
    root.lang = lang === 'hi' ? 'hi-Latn' : 'en';
    root.querySelector('.dv-lang').textContent = T('Hinglish', 'English'); root.querySelector('.dv-lang').setAttribute('aria-label', T('Switch to Hinglish', 'English mein badlo'));
    root.querySelector('.dv-title').textContent = v.result ? `Case ${v.result.level}` : `${v.icon} ${v.level}. ${say(v.title)}`;
    root.querySelector('.dv-hearts').textContent = '❤️'.repeat(Math.max(0, v.hearts)) + '🖤'.repeat(v.maxHearts - Math.max(0, v.hearts));
    root.querySelector('.dv-hint').hidden = !!v.result; root.querySelector('.dv-hint').disabled = !v.canHint;
    const skip = root.querySelector('.dv-skip'); skip.hidden = !!v.result; skip.setAttribute('aria-label', T('Different case', 'Doosra case')); skip.classList.toggle('hot', v.skip[ctx.opp] && !v.skip[ctx.you]); skip.textContent = v.skip[ctx.you] || v.skip[ctx.opp] ? '🔀 1/2' : '🔀';
    const over = root.querySelector('.tw-over'); over.hidden = !v.over; over.querySelector('h2').textContent = T('The trail went cold 🕵️', 'Mujrim haath se nikal gaya 🕵️');
    over.querySelector('p').innerHTML = T(`You and ${esc(ctx.oppName)} solved <b>${v.solved}</b> case${v.solved === 1 ? '' : 's'} and are on case ${v.level}.<br>Best on this device: case ${top}`, `Tumne aur ${esc(ctx.oppName)} ne <b>${v.solved}</b> case solve kiye, aur ab case ${v.level} par ho.<br>Is phone ka best: case ${top}`);
    draw();
  }
  window.setLang = (l) => { // for this phone only
    lang = l === 'hi' ? 'hi' : 'en'; try { localStorage.setItem('duo.lang', lang); } catch { /* private mode: until you reload */ }
    if (document.querySelector('.dv')) { paint(); document.getElementById('status').innerHTML = window.GAME_UI.detective.status(P.v, P.ctx); }
  };

  window.GAME_UI.detective = {
    render(el, v, ctx) {
      P.v = v; P.ctx = ctx;
      if (ctx.fresh || !el.querySelector('.dv')) {
        P.seen = v.event ? v.event.n : 0; P.tab = 'case'; P.seed = v.seed; P.told = new Set();
        el.innerHTML = `<div class="dv"><div class="dv-hud"><b class="dv-title"></b><span class="dv-hearts"></span><button class="btn small dv-lang"></button><button class="btn small dv-hint">💡 Hint</button><button class="btn small dv-skip" aria-label="Different case">🔀</button></div>
          <div class="dv-tabs" role="tablist"></div><div class="dv-body"></div>
          <div class="tw-over" hidden><h2></h2><p></p><button class="btn primary dv-again">Try again ↻</button></div></div>`;
        el.querySelector('.dv').addEventListener('click', click);
      }
      if (P.seed !== v.seed) { P.seed = v.seed; P.tab = 'case'; P.told = new Set(); }
      const root = el.querySelector('.dv'); paint();
      if (v.event && v.event.n !== P.seen) {
        P.seen = v.event.n; const { type, by } = v.event; const name = by === ctx.you ? T('You', 'Tum') : ctx.oppName;
        if (type === 'wrong') { window.toast(T('That doesn’t fit the clues. You lose a heart 💔', 'Ye clues se match nahi karta. Ek heart gaya 💔')); if (navigator.vibrate) navigator.vibrate([80, 60, 80]); }
        else if (type === 'differ') window.toast(T('You don’t agree with each other yet.', 'Tum dono abhi agree nahi karte.'));
        else if (type === 'hint') window.toast(`💡 ${T(`${name} asked for a hint: ${v.who[v.hints[v.hints.length - 1]].name} is innocent.`, `${name} ne hint liya: ${v.who[v.hints[v.hints.length - 1]].name} begunaah hai.`)}`);
        else if (type === 'solved') { scrollTo(0, 0); if (navigator.vibrate) navigator.vibrate(60); }
      }
    },
    status(v, ctx) {
      if (v.over) return T('Out of hearts. The case is still open 🕵️', 'Hearts khatam. Case abhi bhi khula hai 🕵️');
      if (v.result) return T('Case closed. Brilliant work, detectives! 🎉', 'Case closed. Kya baat hai, detectives! 🎉');
      if (v.waiting) return T(`${esc(ctx.oppName)} is still reading how the last case ended.`, `${esc(ctx.oppName)} abhi pichhle case ka end padh rahe hain.`);
      return T(`You and ${esc(ctx.oppName)} have different clues, so talk to each other!`, `Tumhare aur ${esc(ctx.oppName)} ke clues alag hain, toh baat karo!`);
    },
  };
})();
