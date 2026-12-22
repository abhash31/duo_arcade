/* Game screens. Each game has render(el, view, ctx) and status(view, ctx) -> html string.
   ctx = { you, opp, names, oppName, act(action), fresh } */
(() => {
  const esc = (s) => window.esc(s);
  const name = (ctx, i) => esc(ctx.names[i] || 'Player');

  function overText(v, ctx, extra = '') {
    if (v.winner === 'draw') return `It's a draw 🤝${extra}`;
    if (v.winner === ctx.you) return `You won! 🎉${extra}`;
    return `${name(ctx, v.winner)} won this one 😏${extra}`;
  }
  const turnText = (v, ctx, mine, theirs) => (v.turn === ctx.you
    ? `<b class="your-turn">Your turn</b> — ${mine}`
    : `Waiting for ${name(ctx, ctx.opp)}${theirs ? ` ${theirs}` : ''}…`);

  // ------------------------------------------------------------ Connect 4
  const connect4 = {
    render(el, v, ctx) {
      const winSet = new Set((v.line || []).map(([r, c]) => `${r},${c}`));
      const canPlay = !v.over && v.turn === ctx.you;
      let html = `<div class="c4 ${canPlay ? 'can-play' : ''}">`;
      for (let c = 0; c < 7; c++) {
        html += `<button class="c4-col" data-col="${c}" ${canPlay && v.board[0][c] === null ? '' : 'disabled'}>`;
        for (let r = 0; r < 6; r++) {
          const who = v.board[r][c];
          const cls = [
            'c4-cell',
            who === null ? '' : `p${who}`,
            winSet.has(`${r},${c}`) ? 'win' : '',
            v.last && v.last[0] === r && v.last[1] === c ? 'drop' : '',
          ].join(' ');
          html += `<span class="${cls}" style="--row:${r}"></span>`;
        }
        html += '</button>';
      }
      html += '</div>';
      el.innerHTML = html;
      el.querySelectorAll('.c4-col').forEach((b) => b.addEventListener('click', () => ctx.act({ col: +b.dataset.col })));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx);
      return turnText(v, ctx, `drop a <span class="disc p${ctx.you}"></span>`);
    },
  };

  // ------------------------------------------------------------ Tic Tac Toe
  const tictactoe = {
    render(el, v, ctx) {
      const mark = (i) => (i === v.xPlayer ? 'X' : 'O');
      const canPlay = !v.over && v.turn === ctx.you;
      const line = new Set(v.line || []);
      el.innerHTML = `<div class="ttt">${v.cells.map((c, i) => `
        <button class="ttt-cell ${c === null ? '' : `p${c}`} ${line.has(i) ? 'win' : ''}" data-i="${i}"
          ${canPlay && c === null ? '' : 'disabled'}>${c === null ? '' : mark(c)}</button>`).join('')}</div>`;
      el.querySelectorAll('.ttt-cell').forEach((b) => b.addEventListener('click', () => ctx.act({ cell: +b.dataset.i })));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx);
      const me = ctx.you === v.xPlayer ? 'X' : 'O';
      return turnText(v, ctx, `place your <b>${me}</b>`);
    },
  };

  // ------------------------------------------------------------ Color Clash
  const SYMBOL = { skip: '⊘', reverse: '⇄', draw2: '+2', wild: '★', wild4: '+4' };
  function cardHtml(card, extra = '') {
    const sym = SYMBOL[card.value] || card.value;
    return `<div class="cc-card c-${card.color} ${extra}" data-id="${card.id}">
      <span class="corner tl">${sym}</span><span class="mid">${sym}</span><span class="corner br">${sym}</span></div>`;
  }
  function canPlayCard(v, card) {
    return card.color === 'wild' || card.color === v.color || card.value === v.top.value;
  }
  const colorclash = {
    render(el, v, ctx) {
      const myTurn = !v.over && v.turn === ctx.you;
      const backs = Array.from({ length: Math.min(v.oppCount, 20) }, () => '<div class="cc-back"></div>').join('');
      const hand = v.hand.map((c) => {
        let ok = myTurn && canPlayCard(v, c);
        if (v.drawn !== null && c.id !== v.drawn) ok = false;
        return cardHtml(c, `${ok ? 'playable' : ''} ${c.id === v.drawn ? 'just-drawn' : ''}`);
      }).join('');

      const buttons = [];
      if (myTurn && v.drawn !== null) buttons.push('<button class="btn small" data-do="pass">Keep it & pass</button>');
      if (!v.over && v.hand.length <= 2 && !v.called[ctx.you]) buttons.push('<button class="btn small hot" data-do="call">Last card!</button>');
      if (v.canCatch) buttons.push(`<button class="btn small hot" data-do="catch">Catch ${name(ctx, ctx.opp)}! (+2)</button>`);

      el.innerHTML = `
        <div class="cc">
          <div class="cc-opp"><div class="cc-backs">${backs}</div><span class="muted">${name(ctx, ctx.opp)} · ${v.oppCount} card${v.oppCount === 1 ? '' : 's'}${v.called[ctx.opp] ? ' · 📣 last card' : ''}</span></div>
          <div class="cc-table">
            <button class="cc-deck" ${myTurn && v.drawn === null ? '' : 'disabled'} title="Draw a card">
              <div class="cc-back big"></div><span>${v.deckCount}</span>
            </button>
            <div class="cc-pile">${cardHtml(v.top, 'big')}</div>
            <div class="cc-color c-${v.color}" title="Colour to match"></div>
          </div>
          <div class="cc-event">${v.event ? `${name(ctx, v.event.who)} ${esc(v.event.text)}` : ''}</div>
          <div class="cc-actions">${buttons.join('')}</div>
          <div class="cc-hand">${hand}</div>
        </div>
        <div class="picker" hidden>
          <div class="picker-box"><p>Pick a colour</p>
            ${['red', 'yellow', 'green', 'blue'].map((c) => `<button class="swatch c-${c}" data-color="${c}"></button>`).join('')}
            <button class="btn ghost small" data-cancel>Cancel</button>
          </div>
        </div>`;

      el.querySelector('.cc-deck').addEventListener('click', () => ctx.act({ type: 'draw' }));
      el.querySelectorAll('[data-do]').forEach((b) => b.addEventListener('click', () => ctx.act({ type: b.dataset.do })));
      const picker = el.querySelector('.picker');
      let pending = null;
      el.querySelectorAll('.cc-hand .cc-card.playable').forEach((cardEl) => cardEl.addEventListener('click', () => {
        const card = v.hand.find((c) => c.id === +cardEl.dataset.id);
        if (card.color === 'wild') { pending = card; picker.hidden = false; return; }
        ctx.act({ type: 'play', cardId: card.id });
      }));
      picker.querySelectorAll('.swatch').forEach((s) => s.addEventListener('click', () => {
        picker.hidden = true;
        ctx.act({ type: 'play', cardId: pending.id, color: s.dataset.color });
      }));
      picker.querySelector('[data-cancel]').addEventListener('click', () => { picker.hidden = true; });
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx);
      if (v.turn !== ctx.you) return `Waiting for ${name(ctx, ctx.opp)}…`;
      if (v.drawn !== null) return '<b class="your-turn">Your turn</b> — play the card you drew, or keep it';
      return '<b class="your-turn">Your turn</b> — play a matching card or draw';
    },
  };

  // ------------------------------------------------------------ Bollywood
  const CONSONANTS = 'BCDFGHJKLMNPQRSTVWXYZ'.split('');
  function boardHtml(text) {
    return `<div class="bw-board">${text.split(' ').map((word) => `<span class="bw-word">${[...word].map((ch) => (
      ch === '_' ? '<span class="bw-tile blank"></span>'
        : /[A-Z0-9]/.test(ch) ? `<span class="bw-tile">${ch}</span>` : `<span class="bw-punct">${esc(ch)}</span>`
    )).join('')}</span>`).join('')}</div>`;
  }
  function strikesHtml(v) {
    return `<div class="bw-strikes">${[...'BOLLYWOOD'].map((ch, i) => `<span class="${i < v.strikes ? 'struck' : ''}">${ch}</span>`).join('')}</div>`;
  }
  const bollywood = {
    render(el, v, ctx) {
      const isSetter = ctx.you === v.setter;
      let html = strikesHtml(v);

      if (v.phase === 'setting') {
        html += isSetter ? `
          <form class="bw-set">
            <p>You pick the movie this round. ${name(ctx, v.guesser)} has to guess it.</p>
            <input data-keep="bw-title" class="bw-title" maxlength="60" placeholder="Movie name (English letters)" autocomplete="off" />
            <input data-keep="bw-hint" maxlength="80" placeholder="Hint (optional) — e.g. hero, year, a song" autocomplete="off" />
            <div class="row"><button class="btn primary" type="submit">Lock it in 🔒</button>
            <button class="btn" type="button" data-random>Pick one for me 🎲</button></div>
          </form>`
          : `<div class="waiting"><div class="pulse">🎬</div><p>${name(ctx, v.setter)} is choosing a movie…</p></div>`;
      } else {
        if (v.hint) html += `<p class="bw-hint">💡 ${esc(v.hint)}</p>`;
        html += boardHtml(v.board);
        if (v.movie && !v.over && isSetter) html += `<p class="muted center">Answer: <b>${esc(v.movie)}</b></p>`;
        if (v.lastGuess) {
          const g = v.lastGuess;
          html += `<p class="bw-last ${g.hit ? 'hit' : 'miss'}">${g.solve
            ? (g.hit ? 'Solved it! 🎯' : `“${esc(g.text)}” — nope!`)
            : `${g.letter} — ${g.hit ? 'yes! ✅' : 'nope ❌'}`}</p>`;
        }
        if (v.wrong.length) html += `<p class="muted center">Wrong: ${v.wrong.map(esc).join(' ')}</p>`;
        if (!v.over && !isSetter) {
          const used = new Set([...v.guessed, ...v.wrong]);
          html += `<div class="bw-keys">${CONSONANTS.map((k) => `<button class="bw-key" data-k="${k}" ${used.has(k) ? 'disabled' : ''}>${k}</button>`).join('')}</div>
            <form class="bw-solve"><input data-keep="bw-solve" placeholder="Know it? Type the full name" autocomplete="off" />
            <button class="btn small" type="submit">Solve</button></form>
            <p class="muted center small">A wrong full guess costs one strike too.</p>`;
        }
      }
      el.innerHTML = `<div class="bw">${html}</div>`;

      const setForm = el.querySelector('.bw-set');
      if (setForm) {
        setForm.addEventListener('submit', (e) => {
          e.preventDefault();
          const [t, h] = setForm.querySelectorAll('input');
          ctx.act({ type: 'set', title: t.value, hint: h.value });
        });
        setForm.querySelector('[data-random]').addEventListener('click', () => ctx.act({ type: 'random' }));
      }
      el.querySelectorAll('.bw-key').forEach((b) => b.addEventListener('click', () => ctx.act({ type: 'guess', letter: b.dataset.k })));
      const solve = el.querySelector('.bw-solve');
      if (solve) {
        solve.addEventListener('submit', async (e) => {
          e.preventDefault();
          const input = solve.querySelector('input');
          const text = input.value;
          if (!text.trim()) return;
          input.value = '';
          await ctx.act({ type: 'solve', text });
        });
      }
    },
    status(v, ctx) {
      const isSetter = ctx.you === v.setter;
      if (v.over) {
        const solved = v.winner === v.guesser;
        return overText(v, ctx, solved ? ' — movie guessed!' : ' — BOLLYWOOD fully struck!');
      }
      if (v.phase === 'setting') return isSetter ? '<b class="your-turn">Your move</b> — pick a movie' : `${name(ctx, v.setter)} is picking…`;
      return isSetter
        ? `${name(ctx, v.guesser)} is guessing… ${v.maxStrikes - v.strikes} strikes left`
        : `<b class="your-turn">Your turn</b> — guess a consonant · ${v.maxStrikes - v.strikes} strikes left`;
    },
  };

  // ------------------------------------------------------------ Battleship
  const N = 10;
  let bs = { placed: {}, sel: null, dir: 'h' };

  function shipCells(size, r, c, dir) {
    return Array.from({ length: size }, (_, i) => [dir === 'v' ? r + i : r, dir === 'h' ? c + i : c]);
  }
  function occupied(ships, except) {
    const set = new Set();
    for (const s of ships) {
      const p = bs.placed[s.name];
      if (!p || s.name === except) continue;
      shipCells(s.size, p.r, p.c, p.dir).forEach(([r, c]) => set.add(r * N + c));
    }
    return set;
  }
  function fits(ships, ship, r, c, dir) {
    const occ = occupied(ships, ship.name);
    return shipCells(ship.size, r, c, dir).every(([cr, cc]) => cr >= 0 && cr < N && cc >= 0 && cc < N && !occ.has(cr * N + cc));
  }
  function randomFleet(ships) {
    for (let attempt = 0; attempt < 100; attempt++) {
      bs.placed = {};
      let ok = true;
      for (const s of ships) {
        let done = false;
        for (let t = 0; t < 200 && !done; t++) {
          const dir = Math.random() < 0.5 ? 'h' : 'v';
          const r = Math.floor(Math.random() * N);
          const c = Math.floor(Math.random() * N);
          if (fits(ships, s, r, c, dir)) { bs.placed[s.name] = { r, c, dir }; done = true; }
        }
        if (!done) { ok = false; break; }
      }
      if (ok) return;
    }
  }

  function gridHtml(cls, cellFn, label) {
    let html = `<div class="bs-grid-wrap"><div class="bs-label">${label}</div><div class="bs-grid ${cls}">`;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) html += cellFn(r, c);
    return `${html}</div></div>`;
  }

  const battleship = {
    render(el, v, ctx) {
      if (ctx.fresh) bs = { placed: {}, sel: v.ships[0].name, dir: 'h' };
      if (v.phase === 'placing' && !v.ready) return this.renderPlacing(el, v, ctx);

      const myShipCell = new Map();
      (v.myFleet || []).forEach((s) => s.cells.forEach(([r, c]) => myShipCell.set(r * N + c, s.name)));
      const oppShipCell = new Set();
      (v.oppFleet || []).forEach((s) => s.cells.forEach(([r, c]) => oppShipCell.add(r * N + c)));
      const sunkCell = new Set();
      v.oppSunk.forEach((s) => s.cells.forEach(([r, c]) => sunkCell.add(r * N + c)));
      const canFire = v.phase === 'battle' && !v.over && v.turn === ctx.you;
      const isLast = (by, r, c) => v.last && v.last.by === by && v.last.r === r && v.last.c === c;

      const target = gridHtml(`target ${canFire ? 'can-fire' : ''}`, (r, c) => {
        const shot = v.myShots[r][c];
        const cls = ['bs-cell', shot || '', sunkCell.has(r * N + c) ? 'sunk' : '',
          !shot && oppShipCell.has(r * N + c) ? 'reveal' : '', isLast(ctx.you, r, c) ? 'last' : ''].join(' ');
        return `<button class="${cls}" data-r="${r}" data-c="${c}" ${canFire && !shot ? '' : 'disabled'}></button>`;
      }, `${name(ctx, ctx.opp)}'s waters`);

      const mine = gridHtml('own', (r, c) => {
        const shot = v.theirShots[r][c];
        const cls = ['bs-cell', myShipCell.has(r * N + c) ? 'ship' : '', shot || '', isLast(ctx.opp, r, c) ? 'last' : ''].join(' ');
        return `<span class="${cls}"></span>`;
      }, 'Your fleet');

      const fleetList = v.ships.map((s) => {
        const sunk = v.oppSunk.some((x) => x.name === s.name);
        return `<span class="bs-tag ${sunk ? 'gone' : ''}">${s.name} (${s.size})</span>`;
      }).join('');

      el.innerHTML = `<div class="bs ${v.phase === 'battle' ? 'battle' : ''}">
        ${v.phase === 'placing' ? `<div class="waiting small"><p>Fleet ready ⚓ Waiting for ${name(ctx, ctx.opp)} to place their ships…</p></div>` : ''}
        <div class="bs-boards">${v.phase === 'battle' ? target : ''}${mine}</div>
        ${v.phase === 'battle' ? `<div class="bs-fleet"><span class="muted">Their ships:</span> ${fleetList}</div>` : ''}
      </div>`;
      el.querySelectorAll('.target .bs-cell').forEach((b) => b.addEventListener('click', () => ctx.act({ type: 'fire', r: +b.dataset.r, c: +b.dataset.c })));
    },

    renderPlacing(el, v, ctx) {
      const ships = v.ships;
      const cellShip = new Map();
      for (const s of ships) {
        const p = bs.placed[s.name];
        if (p) shipCells(s.size, p.r, p.c, p.dir).forEach(([r, c]) => cellShip.set(r * N + c, s.name));
      }
      const allPlaced = ships.every((s) => bs.placed[s.name]);
      const grid = gridHtml('placing', (r, c) => {
        const sn = cellShip.get(r * N + c);
        return `<button class="bs-cell ${sn ? 'ship' : ''} ${sn && sn === bs.sel ? 'selected' : ''}" data-r="${r}" data-c="${c}"></button>`;
      }, 'Place your fleet');

      el.innerHTML = `<div class="bs">
        <div class="bs-ships">${ships.map((s) => `<button class="bs-ship-btn ${bs.sel === s.name ? 'sel' : ''} ${bs.placed[s.name] ? 'done' : ''}" data-ship="${s.name}">
          ${s.name} <span class="pips">${'■'.repeat(s.size)}</span></button>`).join('')}</div>
        <div class="row center">
          <button class="btn small" data-rotate>Rotate: ${bs.dir === 'h' ? '↔ horizontal' : '↕ vertical'}</button>
          <button class="btn small" data-random>Random 🎲</button>
          <button class="btn small ghost" data-clear>Clear</button>
        </div>
        <div class="bs-boards">${grid}</div>
        <div class="row center"><button class="btn primary" data-ready ${allPlaced ? '' : 'disabled'}>Ready ⚓</button></div>
        <p class="muted center small">Pick a ship, then tap where its ${bs.dir === 'h' ? 'left' : 'top'} end goes. Tap a placed ship to pick it up.</p>
      </div>`;

      const rerender = () => this.renderPlacing(el, v, ctx);
      const nextUnplaced = () => ships.find((s) => !bs.placed[s.name])?.name || null;

      el.querySelectorAll('.bs-ship-btn').forEach((b) => b.addEventListener('click', () => { bs.sel = b.dataset.ship; rerender(); }));
      el.querySelector('[data-rotate]').addEventListener('click', () => { bs.dir = bs.dir === 'h' ? 'v' : 'h'; rerender(); });
      el.querySelector('[data-random]').addEventListener('click', () => { randomFleet(ships); bs.sel = null; rerender(); });
      el.querySelector('[data-clear]').addEventListener('click', () => { bs.placed = {}; bs.sel = ships[0].name; rerender(); });
      el.querySelector('[data-ready]').addEventListener('click', () => {
        ctx.act({ type: 'place', ships: ships.map((s) => ({ name: s.name, ...bs.placed[s.name] })) });
      });

      const cells = [...el.querySelectorAll('.placing .bs-cell')];
      const clearPreview = () => cells.forEach((x) => x.classList.remove('preview', 'bad'));
      cells.forEach((cell) => {
        const r = +cell.dataset.r; const c = +cell.dataset.c;
        cell.addEventListener('mouseenter', () => {
          clearPreview();
          const ship = ships.find((s) => s.name === bs.sel);
          if (!ship || cellShip.has(r * N + c) && cellShip.get(r * N + c) !== bs.sel) return;
          const ok = fits(ships, ship, r, c, bs.dir);
          shipCells(ship.size, r, c, bs.dir).forEach(([cr, cc]) => {
            if (cr < N && cc < N) cells[cr * N + cc].classList.add(ok ? 'preview' : 'bad');
          });
        });
        cell.addEventListener('click', () => {
          const there = cellShip.get(r * N + c);
          if (there && there !== bs.sel) { bs.sel = there; bs.dir = bs.placed[there].dir; rerender(); return; }
          const ship = ships.find((s) => s.name === bs.sel);
          if (!ship) return;
          if (!fits(ships, ship, r, c, bs.dir)) { window.toast("Doesn't fit there"); return; }
          bs.placed[ship.name] = { r, c, dir: bs.dir };
          bs.sel = nextUnplaced();
          rerender();
        });
      });
      el.querySelector('.placing').addEventListener('mouseleave', clearPreview);
    },

    status(v, ctx) {
      if (v.over) return overText(v, ctx, v.winner === ctx.you ? ' Whole fleet sunk!' : '');
      if (v.phase === 'placing') return v.ready ? `Waiting for ${name(ctx, ctx.opp)}…` : '<b class="your-turn">Place your ships</b>';
      let lastTxt = '';
      if (v.last) {
        const who = v.last.by === ctx.you ? 'You' : name(ctx, v.last.by);
        const col = 'ABCDEFGHIJ'[v.last.c];
        lastTxt = ` · ${who} fired at ${col}${v.last.r + 1}: ${v.last.hit ? (v.last.sunk ? `sunk the ${v.last.sunk}! 💥` : 'hit! 🔥') : 'miss 🌊'}`;
      }
      return (v.turn === ctx.you ? '<b class="your-turn">Your turn</b> — fire!' : `${name(ctx, ctx.opp)} is aiming…`) + lastTxt;
    },
  };

  const same = (a, b) => a && b && a[0] === b[0] && a[1] === b[1];

  // ------------------------------------------------------------ Checkers
  let ckSel = null;
  const checkers = {
    render(el, v, ctx) {
      if (ctx.fresh) ckSel = null;
      if (v.chain) ckSel = v.chain;
      if (!v.moves.some((m) => same(m.from, ckSel))) ckSel = null;
      const flip = ctx.you === 1;
      const idxs = [0, 1, 2, 3, 4, 5, 6, 7];
      const order = flip ? [...idxs].reverse() : idxs;
      const froms = new Set(v.moves.map((m) => `${m.from[0]},${m.from[1]}`));
      const targets = new Map(v.moves.filter((m) => same(m.from, ckSel)).map((m) => [`${m.to[0]},${m.to[1]}`, m]));
      let html = '<div class="ck-board">';
      order.forEach((r) => order.forEach((c) => {
        const p = v.board[r][c];
        const key = `${r},${c}`;
        const cls = ['sq', (r + c) % 2 ? 'dark' : 'light',
          v.last && (same(v.last.from, [r, c]) || same(v.last.to, [r, c])) ? 'last' : '',
          same(ckSel, [r, c]) ? 'sel' : '', targets.has(key) ? 'target' : '', froms.has(key) ? 'mine' : ''].join(' ');
        html += `<button class="${cls}" data-r="${r}" data-c="${c}">${p ? `<span class="ck p${p.p}">${p.k ? '👑' : ''}</span>` : ''}</button>`;
      }));
      el.innerHTML = `${html}</div>`;
      el.querySelectorAll('.sq').forEach((b) => b.addEventListener('click', () => {
        const sqr = [+b.dataset.r, +b.dataset.c];
        const t = targets.get(`${sqr[0]},${sqr[1]}`);
        if (t) { ctx.act({ from: t.from, to: t.to }); return; }
        if (v.chain) return;
        ckSel = froms.has(`${sqr[0]},${sqr[1]}`) && !same(ckSel, sqr) ? sqr : null;
        this.render(el, v, { ...ctx, fresh: false });
      }));
    },
    status(v, ctx) {
      const tally = ` · pieces: you ${v.count[ctx.you]}, ${name(ctx, ctx.opp)} ${v.count[ctx.opp]}`;
      if (v.over) return overText(v, ctx);
      if (v.turn !== ctx.you) return `Waiting for ${name(ctx, ctx.opp)}…${tally}`;
      if (v.chain) return '<b class="your-turn">Keep jumping!</b> Your piece must capture again';
      const must = v.moves.some((m) => m.capture) ? ' — <b class="warn">you must capture</b>' : '';
      return `<b class="your-turn">Your turn</b> <span class="disc p${ctx.you}"></span>${must}${tally}`;
    },
  };

  // ------------------------------------------------------------ Reversi
  const reversi = {
    render(el, v, ctx) {
      const moves = new Set(v.moves.map(([r, c]) => `${r},${c}`));
      const flipped = new Set(v.flipped.map(([r, c]) => `${r},${c}`));
      let html = '<div class="rv-board">';
      for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
        const p = v.board[r][c];
        const key = `${r},${c}`;
        html += `<button class="rv-cell ${moves.has(key) ? 'valid' : ''}" data-r="${r}" data-c="${c}" ${moves.has(key) ? '' : 'disabled'}>
          ${p !== null ? `<span class="rv-disc p${p} ${flipped.has(key) ? 'flip' : ''} ${same(v.last, [r, c]) ? 'last' : ''}"></span>` : ''}</button>`;
      }
      el.innerHTML = `${html}</div>`;
      el.querySelectorAll('.rv-cell.valid').forEach((b) => b.addEventListener('click', () => ctx.act({ r: +b.dataset.r, c: +b.dataset.c })));
    },
    status(v, ctx) {
      const tally = ` · <span class="disc p${ctx.you}"></span> ${v.count[ctx.you]} vs <span class="disc p${ctx.opp}"></span> ${v.count[ctx.opp]}`;
      if (v.over) return overText(v, ctx, tally);
      const passed = v.passed === null ? '' : v.passed === ctx.you ? 'You had no move — skipped. ' : `${name(ctx, ctx.opp)} had no move — skipped. `;
      return passed + (v.turn === ctx.you ? '<b class="your-turn">Your turn</b>' : `Waiting for ${name(ctx, ctx.opp)}…`) + tally;
    },
  };

  // ------------------------------------------------------------ Dots & Boxes
  const dots = {
    render(el, v, ctx) {
      const R = v.boxes.length; const C = v.boxes[0].length;
      const canPlay = !v.over && v.turn === ctx.you;
      const isLast = (k, r, c) => v.last && v.last.kind === k && v.last.r === r && v.last.c === c;
      let html = `<div class="db-board" style="--R:${R};--C:${C}">`;
      for (let gr = 0; gr <= 2 * R; gr++) {
        for (let gc = 0; gc <= 2 * C; gc++) {
          const r = Math.floor(gr / 2); const c = Math.floor(gc / 2);
          if (gr % 2 === 0 && gc % 2 === 0) html += '<span class="db-dot"></span>';
          else if (gr % 2 === 0) {
            const o = v.h[r][c];
            html += `<button class="db-line h ${o === null ? '' : `on p${o}`} ${isLast('h', r, c) ? 'last' : ''}" data-k="h" data-r="${r}" data-c="${c}" ${canPlay && o === null ? '' : 'disabled'}></button>`;
          } else if (gc % 2 === 0) {
            const o = v.v[r][c];
            html += `<button class="db-line v ${o === null ? '' : `on p${o}`} ${isLast('v', r, c) ? 'last' : ''}" data-k="v" data-r="${r}" data-c="${c}" ${canPlay && o === null ? '' : 'disabled'}></button>`;
          } else {
            const o = v.boxes[r][c];
            html += `<span class="db-box ${o === null ? '' : `p${o}`}">${o === null ? '' : esc((ctx.names[o] || '?')[0])}</span>`;
          }
        }
      }
      el.innerHTML = `${html}</div>`;
      el.querySelectorAll('.db-line:not(:disabled)').forEach((b) => b.addEventListener('click', () => ctx.act({ kind: b.dataset.k, r: +b.dataset.r, c: +b.dataset.c })));
    },
    status(v, ctx) {
      const tally = ` · boxes: you ${v.count[ctx.you]}, ${name(ctx, ctx.opp)} ${v.count[ctx.opp]}`;
      if (v.over) return overText(v, ctx, tally);
      return (v.turn === ctx.you ? '<b class="your-turn">Your turn</b> — draw a line' : `Waiting for ${name(ctx, ctx.opp)}…`) + tally;
    },
  };

  // ------------------------------------------------------------ Memory Match
  const memory = {
    render(el, v, ctx) {
      const canPlay = !v.over && v.turn === ctx.you;
      el.innerHTML = `<div class="mm-grid">${v.cards.map((f, i) => {
        const owned = v.owner[i];
        const up = f !== null;
        const clickable = canPlay && owned === null && !v.flipped.includes(i);
        const cls = ['mm-card', up ? 'up' : '', owned !== null ? `own p${owned}` : '', v.pending.includes(i) ? 'miss' : ''].join(' ');
        return `<button class="${cls}" data-i="${i}" ${clickable ? '' : 'disabled'}><span class="mm-face">${up ? f : ''}</span></button>`;
      }).join('')}</div>`;
      el.querySelectorAll('.mm-card:not(:disabled)').forEach((b) => b.addEventListener('click', () => ctx.act({ i: +b.dataset.i })));
    },
    status(v, ctx) {
      const tally = ` · pairs: you ${v.count[ctx.you]}, ${name(ctx, ctx.opp)} ${v.count[ctx.opp]}`;
      if (v.over) return overText(v, ctx, tally);
      const missed = v.pending.length ? 'No match! ' : '';
      if (v.turn !== ctx.you) return `${missed}Waiting for ${name(ctx, ctx.opp)}…${tally}`;
      return `${missed}<b class="your-turn">Your turn</b> — flip ${v.flipped.length ? 'one more' : 'two cards'}${tally}`;
    },
  };

  // ------------------------------------------------------------ Five in a Row
  let gmSpot = null; // on phones: where your stone would go. The squares are small, so you confirm first.
  const gomoku = {
    render(el, v, ctx) {
      const careful = window.matchMedia('(max-width: 899px), (pointer: coarse)').matches;
      const N = v.board.length;
      const canPlay = !v.over && v.turn === ctx.you;
      const win = new Set((v.line || []).map(([r, c]) => `${r},${c}`));
      if (!canPlay || (gmSpot && v.board[gmSpot[0]][gmSpot[1]] !== null)) gmSpot = null;
      let html = `<div class="gm-board" style="--N:${N}">`;
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const p = v.board[r][c];
        html += `<button class="gm-pt" data-r="${r}" data-c="${c}" ${canPlay && p === null ? '' : 'disabled'}>${p === null ? (same(gmSpot, [r, c]) ? `<span class="gm-stone ghost p${ctx.you}"></span>` : '')
          : `<span class="gm-stone p${p} ${same(v.last, [r, c]) ? 'last' : ''} ${win.has(`${r},${c}`) ? 'win' : ''}"></span>`}</button>`;
      }
      const place = () => { const [r, c] = gmSpot; gmSpot = null; ctx.act({ r, c }); };
      el.innerHTML = `${html}</div>${careful && canPlay ? `<div class="gm-ok"><button class="btn primary" ${gmSpot ? '' : 'disabled'}>${gmSpot ? 'Place it here ✓' : 'Tap a spot on the board'}</button></div>` : ''}`;
      el.querySelector('.gm-ok button')?.addEventListener('click', place);
      el.querySelectorAll('.gm-pt:not(:disabled)').forEach((b) => b.addEventListener('click', () => {
        const spot = [+b.dataset.r, +b.dataset.c]; const again = same(gmSpot, spot);
        gmSpot = spot;
        if (!careful || again) place(); else this.render(el, v, ctx);
      }));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx);
      return turnText(v, ctx, `place a <span class="disc p${ctx.you}"></span>`);
    },
  };

  const countdown = (ms) => `<span class="countdown" data-deadline="${Date.now() + ms}">⏱ ${Math.ceil(ms / 1000)}s</span>`;

  // ------------------------------------------------------------ Word Duel
  const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', '+ZXCVBNM-'];
  let wdInput = '';
  let wdState = null; // latest { v, ctx } for the keyboard handler
  function wdKey(k) {
    if (!wdState) return;
    const { v, ctx } = wdState;
    if (v.over || v.turn !== ctx.you) return;
    if (k === 'ENTER') {
      if (wdInput.length !== v.len) { window.toast(`Type ${v.len} letters`); return; }
      const word = wdInput;
      ctx.act({ word }).then((res) => { if (res.ok) wdInput = ''; wordduel.paint(); });
      return;
    }
    if (k === 'BACK') wdInput = wdInput.slice(0, -1);
    else if (/^[A-Z]$/.test(k) && wdInput.length < v.len) wdInput += k;
    wordduel.paint();
  }
  document.addEventListener('keydown', (e) => {
    if (!wdState || !document.querySelector('.wd') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) return;
    if (e.key === 'Enter') wdKey('ENTER');
    else if (e.key === 'Backspace') wdKey('BACK');
    else if (/^[a-zA-Z]$/.test(e.key)) wdKey(e.key.toUpperCase());
    else return;
    e.preventDefault();
  });

  const wordduel = {
    render(el, v, ctx) {
      if (ctx.fresh) wdInput = '';
      wdState = { v, ctx, el };
      this.paint();
    },
    paint() {
      const { v, ctx, el } = wdState;
      if (!el.isConnected) return;
      const best = {};
      const rank = { g: 3, y: 2, x: 1 };
      v.guesses.forEach((g) => [...g.word].forEach((ch, i) => {
        if (!best[ch] || rank[g.marks[i]] > rank[best[ch]]) best[ch] = g.marks[i];
      }));
      const myTurn = !v.over && v.turn === ctx.you;
      let rows = '';
      for (let r = 0; r < v.max; r++) {
        const g = v.guesses[r];
        let tiles = '';
        if (g) tiles = [...g.word].map((ch, i) => `<span class="wd-tile ${g.marks[i]}">${ch}</span>`).join('');
        else if (r === v.guesses.length && !v.over) {
          tiles = Array.from({ length: v.len }, (_, i) => `<span class="wd-tile typing ${myTurn ? '' : 'idle'}">${myTurn ? (wdInput[i] || '') : ''}</span>`).join('');
        } else tiles = '<span class="wd-tile"></span>'.repeat(v.len);
        const who = g ? `<span class="wd-who p${g.by}">${esc((ctx.names[g.by] || '?')[0])}</span>` : '<span class="wd-who"></span>';
        rows += `<div class="wd-row">${who}${tiles}</div>`;
      }
      const kb = KB_ROWS.map((row) => `<div class="kb-row">${[...row].map((k) => {
        if (k === '+') return '<button class="kb-key wide" data-k="ENTER">Enter</button>';
        if (k === '-') return '<button class="kb-key wide" data-k="BACK">⌫</button>';
        return `<button class="kb-key ${best[k] || ''}" data-k="${k}">${k}</button>`;
      }).join('')}</div>`).join('');
      el.innerHTML = `<div class="wd" style="--len:${v.len};--rows:${v.max}">
        ${v.answer ? `<p class="center wd-answer">The word was <b>${esc(v.answer)}</b></p>` : ''}
        <div class="wd-board">${rows}</div>
        <div class="kb ${myTurn ? '' : 'off'}">${kb}</div>
      </div>`;
      el.querySelectorAll('.kb-key').forEach((b) => b.addEventListener('click', () => wdKey(b.dataset.k)));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx, v.winner === 'draw' ? ' — nobody found it' : '');
      const left = v.max - v.guesses.length;
      return (v.turn === ctx.you ? `<b class="your-turn">Your turn</b> — type a ${v.len}-letter word` : `${name(ctx, ctx.opp)} is thinking…`) + ` · ${left} guesses left`;
    },
  };

  // ------------------------------------------------------------ Word Scramble
  const scramble = {
    render(el, v, ctx) {
      const playing = v.phase === 'play' && !v.over;
      const tiles = [...(v.answer || v.scrambled)].map((ch) => `<span class="sc-tile ${v.answer ? 'solved' : ''}">${ch}</span>`).join('');
      let banner = '';
      if (v.phase === 'reveal' || v.over) {
        banner = v.roundWinner === null ? '<p class="sc-banner miss">⏰ Time’s up!</p>'
          : `<p class="sc-banner ${v.roundWinner === ctx.you ? 'hit' : 'miss'}">${v.roundWinner === ctx.you ? 'You got it! +1 🎉' : `${name(ctx, v.roundWinner)} got it first!`}</p>`;
      }
      const hist = v.history.map((h) => `<span class="bs-tag ${h.by === null ? '' : `p${h.by}-tag`}">${esc(h.word)}${h.by === null ? ' ⏰' : ` · ${esc((ctx.names[h.by] || '?')[0])}${h.ms ? ` ${(h.ms / 1000).toFixed(1)}s` : ''}`}</span>`).join('');
      el.innerHTML = `<div class="sc">
        <div class="sc-top"><span class="muted">Word ${v.roundNo} of ${v.total}</span>${playing ? countdown(v.remaining) : ''}</div>
        <p class="sc-cat">${esc(v.cat)} · ${v.length} letters${v.hint && !v.answer ? ` · starts with <b>${v.hint}</b>` : ''}</p>
        <div class="sc-tiles">${tiles}</div>
        ${banner}
        <form class="sc-form"><input data-keep="scr-${v.roundNo}" placeholder="Type the word…" autocomplete="off" autocapitalize="characters" ${playing ? '' : 'disabled'} />
          <button class="btn primary" type="submit" ${playing ? '' : 'disabled'}>Go</button></form>
        <div class="sc-hist">${hist}</div>
      </div>`;
      const form = el.querySelector('.sc-form');
      const input = form.querySelector('input');
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!input.value.trim()) return;
        const res = await ctx.act({ text: input.value });
        if (!res.ok) { input.select(); }
      });
      // Keep the cursor in the answer box between rounds (unless you're typing in chat).
      if (playing && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) setTimeout(() => input.focus(), 30);
    },
    status(v, ctx) {
      const tally = `You ${v.points[ctx.you]} · ${name(ctx, ctx.opp)} ${v.points[ctx.opp]}`;
      if (v.over) return overText(v, ctx, ` — ${tally}`);
      return `<b class="your-turn">Race!</b> Unscramble it first · ${tally}`;
    },
  };

  // ------------------------------------------------------------ Doodle & Guess
  const DD_COLORS = ['#222222', '#ffffff', '#e5484d', '#f5a524', '#f5d90a', '#30a46c', '#3e7bfa', '#8e4ec6', '#8b5a2b', '#ff8fb1'];
  const DD_SIZES = [0.006, 0.014, 0.03];
  const dd = { v: null, ctx: null, color: '#222222', size: 0.014, pending: [], live: new Map(), cur: null };

  function ddDrawStroke(g, st, W, H) {
    const pts = st.pts;
    if (!pts.length) return;
    g.strokeStyle = st.color; g.fillStyle = st.color;
    g.lineWidth = st.size * W; g.lineCap = 'round'; g.lineJoin = 'round';
    if (pts.length === 1) {
      g.beginPath(); g.arc(pts[0][0] * W, pts[0][1] * H, (st.size * W) / 2, 0, Math.PI * 2); g.fill(); return;
    }
    g.beginPath();
    g.moveTo(pts[0][0] * W, pts[0][1] * H);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0] * W, pts[i][1] * H);
    g.stroke();
  }
  function ddRedraw() {
    const canvas = document.querySelector('.dd-canvas');
    if (!canvas || !dd.v) return;
    const g = canvas.getContext('2d');
    const W = canvas.width; const H = canvas.height;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    dd.v.strokes.forEach((st) => ddDrawStroke(g, st, W, H));
    dd.pending.forEach((st) => ddDrawStroke(g, st, W, H));
    for (const [, st] of dd.live) if (st.n >= dd.v.strokes.length) ddDrawStroke(g, st, W, H);
    if (dd.cur) ddDrawStroke(g, dd.cur, W, H);
  }

  const doodle = {
    live(data) {
      if (!dd.v || !data || !data.id) return;
      if (data.reset) { dd.live.clear(); ddRedraw(); return; }
      let st = dd.live.get(data.id);
      if (!st) { st = { pts: [], color: data.color, size: data.size, n: data.n }; dd.live.set(data.id, st); }
      st.pts.push(...data.pts);
      ddRedraw();
    },

    render(el, v, ctx) {
      const isDrawer = ctx.you === v.drawer;
      const prevStrokes = dd.v ? dd.v.strokes.length : 0;
      dd.v = v; dd.ctx = ctx;
      if (v.strokes.length !== prevStrokes) {
        for (const [id, st] of dd.live) if (st.n < v.strokes.length) dd.live.delete(id);
      }

      if (v.phase === 'choosing') {
        dd.live.clear(); dd.pending = []; dd.cur = null;
        delete el.dataset.ddKey;
        el.innerHTML = isDrawer ? `<div class="dd-choose">
            <p>Drawing ${v.turnNo} of ${v.turns} — <b>your turn to draw!</b> Pick a word ${countdown(v.remaining)}</p>
            <div class="row center">${v.options.map((w) => `<button class="btn primary dd-opt" data-w="${esc(w)}">${esc(w)}</button>`).join('')}</div>
          </div>`
          : `<div class="waiting"><div class="pulse">🎨</div><p>${name(ctx, v.drawer)} is choosing something to draw…</p></div>`;
        el.querySelectorAll('.dd-opt').forEach((b) => b.addEventListener('click', () => ctx.act({ type: 'choose', word: b.dataset.w })));
        return;
      }

      const key = `${v.turnNo}-${v.drawer}`;
      if (ctx.fresh || el.dataset.ddKey !== key || !el.querySelector('.dd')) {
        el.dataset.ddKey = key;
        dd.pending = []; dd.cur = null; dd.live.clear();
        el.innerHTML = `<div class="dd">
          <div class="dd-head"><span class="dd-word"></span><span class="dd-timer"></span></div>
          <div class="dd-canvas-wrap"><canvas class="dd-canvas" width="800" height="600"></canvas><div class="dd-overlay" hidden></div></div>
          <div class="dd-tools" ${isDrawer ? '' : 'hidden'}>
            ${DD_COLORS.map((c) => `<button class="dd-color" data-c="${c}" style="background:${c}"></button>`).join('')}
            <span class="dd-sep"></span>
            ${DD_SIZES.map((sz, i) => `<button class="dd-size" data-s="${sz}"><i style="width:${6 + i * 6}px;height:${6 + i * 6}px"></i></button>`).join('')}
            <span class="dd-sep"></span>
            <button class="btn small" data-undo>↶ Undo</button><button class="btn small ghost" data-clear>Clear</button>
          </div>
          <form class="dd-guess" ${isDrawer ? 'hidden' : ''}><input data-keep="dd-guess" placeholder="Type your guess…" autocomplete="off" /><button class="btn small primary" type="submit">Guess</button></form>
          <div class="dd-log"></div>
        </div>`;
        this.wire(el, ctx, isDrawer);
      }

      // Dynamic parts
      const drawing = v.phase === 'drawing';
      el.querySelector('.dd-word').innerHTML = isDrawer || v.word
        ? `${isDrawer && drawing ? 'Draw: ' : 'The word: '}<b>${esc(v.word)}</b>`
        : `<span class="dd-mask">${esc(v.mask).replace(/ /g, '&nbsp;&nbsp;')}</span> <span class="muted small">(${v.mask.replace(/ /g, '').length} letters)</span>`;
      el.querySelector('.dd-timer').innerHTML = drawing ? countdown(v.remaining) : '';
      el.querySelector('.dd-tools').hidden = !(isDrawer && drawing);
      const gform = el.querySelector('.dd-guess');
      gform.hidden = isDrawer || !drawing;
      el.querySelectorAll('.dd-color').forEach((b) => b.classList.toggle('on', b.dataset.c === dd.color));
      el.querySelectorAll('.dd-size').forEach((b) => b.classList.toggle('on', +b.dataset.s === dd.size));
      el.querySelector('.dd-log').innerHTML = v.guesses.slice().reverse().map((g) => `<span class="dd-g ${g.correct ? 'ok' : g.close ? 'close' : ''}">${esc(g.text)}${g.correct ? ' ✅' : g.close ? ' — so close!' : ''}</span>`).join('');
      const ov = el.querySelector('.dd-overlay');
      if (v.phase === 'reveal' || v.over) {
        ov.hidden = false;
        ov.innerHTML = v.result && v.result.guessed
          ? `🎉 Guessed! <b>${esc(v.word)}</b><br><span class="small">+${v.result.guesserPts} for ${name(ctx, 1 - v.drawer)}, +${v.result.drawerPts} for ${name(ctx, v.drawer)}</span>`
          : `⏰ Time’s up! It was <b>${esc(v.word)}</b>`;
      } else ov.hidden = true;
      ddRedraw();
    },

    wire(el, ctx, isDrawer) {
      el.querySelectorAll('.dd-color').forEach((b) => b.addEventListener('click', () => { dd.color = b.dataset.c; this.render(el, dd.v, { ...dd.ctx, fresh: false }); }));
      el.querySelectorAll('.dd-size').forEach((b) => b.addEventListener('click', () => { dd.size = +b.dataset.s; this.render(el, dd.v, { ...dd.ctx, fresh: false }); }));
      el.querySelector('[data-undo]').addEventListener('click', () => ctx.act({ type: 'undo' }));
      el.querySelector('[data-clear]').addEventListener('click', () => { ctx.act({ type: 'clear' }); ctx.live({ id: 'x', reset: true }); });
      const gform = el.querySelector('.dd-guess');
      gform.addEventListener('submit', (e) => {
        e.preventDefault();
        const input = gform.querySelector('input');
        if (!input.value.trim()) return;
        ctx.act({ type: 'guess', text: input.value });
        input.value = '';
      });
      if (!isDrawer) return;

      const canvas = el.querySelector('.dd-canvas');
      let sent = 0; let lastSend = 0; let strokeId = '';
      const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
      };
      const flush = (force) => {
        if (!dd.cur) return;
        const now = Date.now();
        if (!force && now - lastSend < 60) return;
        const pts = dd.cur.pts.slice(sent); // the receiver appends these to the same stroke
        if (!pts.length) return;
        ctx.live({ id: strokeId, n: dd.v.strokes.length, color: dd.cur.color, size: dd.cur.size, pts });
        sent = dd.cur.pts.length; lastSend = now;
      };
      canvas.addEventListener('pointerdown', (e) => {
        if (!dd.v || dd.v.phase !== 'drawing') return;
        canvas.setPointerCapture(e.pointerId);
        strokeId = Math.random().toString(36).slice(2);
        sent = 0;
        dd.cur = { pts: [pos(e)], color: dd.color, size: dd.size };
        ddRedraw();
        flush(true);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!dd.cur) return;
        const p = pos(e);
        const last = dd.cur.pts[dd.cur.pts.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.002) return;
        dd.cur.pts.push(p);
        if (dd.cur.pts.length > 2900) return;
        ddRedraw();
        flush(false);
      });
      const end = () => {
        if (!dd.cur) return;
        flush(true);
        const st = dd.cur;
        dd.cur = null;
        dd.pending.push(st);
        ctx.act({ type: 'stroke', pts: st.pts, color: st.color, size: st.size }).then(() => {
          dd.pending = dd.pending.filter((x) => x !== st);
          ddRedraw();
        });
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
    },

    status(v, ctx) {
      const tally = `You ${v.points[ctx.you]} · ${name(ctx, ctx.opp)} ${v.points[ctx.opp]} pts`;
      if (v.over) return overText(v, ctx, ` — ${tally}`);
      const isDrawer = ctx.you === v.drawer;
      const what = v.phase === 'choosing' ? (isDrawer ? '<b class="your-turn">Pick a word to draw</b>' : `${name(ctx, v.drawer)} is picking…`)
        : v.phase === 'drawing' ? (isDrawer ? '<b class="your-turn">Draw it!</b>' : '<b class="your-turn">Guess the drawing!</b>')
          : 'Next drawing coming up…';
      return `${what} · Drawing ${v.turnNo}/${v.turns} · ${tally}`;
    },
  };

  // ------------------------------------------------------------ Rock Paper Scissors
  const RPS = { rock: '✊', paper: '✋', scissors: '✌️' };
  const rps = {
    render(el, v, ctx) {
      const last = v.history[v.history.length - 1];
      let reveal = '<div class="rps-reveal muted">Make your pick!</div>';
      if (last) {
        const mine = last.picks[ctx.you]; const theirs = last.picks[ctx.opp];
        const res = last.winner === null ? 'Tie!' : last.winner === ctx.you ? 'You win the throw!' : `${name(ctx, ctx.opp)} wins the throw!`;
        reveal = `<div class="rps-reveal" style="animation:pop .3s"><span class="rps-big">${RPS[mine]}</span><span class="vs">vs</span><span class="rps-big">${RPS[theirs]}</span><div>${res}</div></div>`;
      }
      const can = !v.over && !v.myPick;
      el.innerHTML = `<div class="rps">
        ${reveal}
        <div class="rps-picks">${Object.keys(RPS).map((k) => `<button class="rps-btn ${v.myPick === k ? 'sel' : ''}" data-p="${k}" ${can ? '' : 'disabled'}>${RPS[k]}<span>${k}</span></button>`).join('')}</div>
        <p class="center muted">${v.over ? '' : v.myPick ? (v.oppPicked ? 'Revealing…' : `Locked in! Waiting for ${name(ctx, ctx.opp)}…`) : (v.oppPicked ? `${name(ctx, ctx.opp)} has picked 🤫 — your move!` : '')}</p>
        <div class="rps-hist">${v.history.map((h) => `<span class="bs-tag">${RPS[h.picks[ctx.you]]} ${RPS[h.picks[ctx.opp]]}</span>`).join('')}</div>
      </div>`;
      el.querySelectorAll('.rps-btn:not(:disabled)').forEach((b) => b.addEventListener('click', () => ctx.act({ pick: b.dataset.p })));
    },
    status(v, ctx) {
      const tally = `You ${v.wins[ctx.you]} · ${name(ctx, ctx.opp)} ${v.wins[ctx.opp]} (first to ${v.firstTo})`;
      if (v.over) return overText(v, ctx, ` — ${tally}`);
      return tally;
    },
  };

  // ------------------------------------------------------------ Snakes & Ladders
  // Square n (1..100) → centre in a 10x10 grid where row 0 is the top (91..100).
  function slXY(n) {
    const i = n - 1;
    const fromBottom = Math.floor(i / 10);
    const col = fromBottom % 2 === 0 ? i % 10 : 9 - (i % 10);
    return [col + 0.5, 9 - fromBottom + 0.5];
  }
  const DICE = ['', '⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
  const snakes = {
    render(el, v, ctx) {
      if (ctx.fresh || !el.querySelector('.sl')) {
        let cells = '';
        for (let r = 0; r < 10; r++) for (let c = 0; c < 10; c++) {
          const fromBottom = 9 - r;
          const n = fromBottom * 10 + (fromBottom % 2 === 0 ? c + 1 : 10 - c);
          cells += `<span class="sl-cell ${(r + c) % 2 ? 'a' : 'b'}">${n}</span>`;
        }
        let svg = '';
        for (const [a, b] of Object.entries(v.ladders)) {
          const [x1, y1] = slXY(+a); const [x2, y2] = slXY(b);
          const dx = x2 - x1; const dy = y2 - y1; const len = Math.hypot(dx, dy);
          const ox = (-dy / len) * 0.18; const oy = (dx / len) * 0.18;
          svg += `<line x1="${x1 + ox}" y1="${y1 + oy}" x2="${x2 + ox}" y2="${y2 + oy}" class="rail"/><line x1="${x1 - ox}" y1="${y1 - oy}" x2="${x2 - ox}" y2="${y2 - oy}" class="rail"/>`;
          const rungs = Math.max(2, Math.round(len * 1.6));
          for (let k = 1; k < rungs; k++) {
            const t = k / rungs;
            svg += `<line x1="${x1 + dx * t + ox}" y1="${y1 + dy * t + oy}" x2="${x1 + dx * t - ox}" y2="${y1 + dy * t - oy}" class="rung"/>`;
          }
        }
        for (const [a, b] of Object.entries(v.snakes)) {
          const [x1, y1] = slXY(+a); const [x2, y2] = slXY(b);
          const mx = (x1 + x2) / 2; const my = (y1 + y2) / 2;
          const dx = x2 - x1; const dy = y2 - y1;
          const c1x = mx - dy * 0.25 + (x1 - mx) * 0.5; const c1y = my + dx * 0.25 + (y1 - my) * 0.5;
          const c2x = mx + dy * 0.25 + (x2 - mx) * 0.5; const c2y = my - dx * 0.25 + (y2 - my) * 0.5;
          svg += `<path d="M${x1} ${y1} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${x2} ${y2}" class="snake"/><circle cx="${x1}" cy="${y1}" r="0.22" class="snake-head"/>`;
        }
        el.innerHTML = `<div class="sl">
          <div class="sl-board">${cells}<svg viewBox="0 0 10 10" class="sl-svg">${svg}</svg>
            <span class="sl-token p0"></span><span class="sl-token p1"></span></div>
          <div class="sl-side">
            <div class="sl-die" aria-live="polite"></div>
            <button class="btn primary" data-roll>Roll 🎲</button>
            <p class="sl-msg muted"></p>
          </div>
        </div>`;
        el.querySelector('[data-roll]').addEventListener('click', () => snakes.ctx.act({ type: 'roll' }));
      }
      snakes.ctx = ctx;
      [0, 1].forEach((p) => {
        const t = el.querySelector(`.sl-token.p${p}`);
        const n = v.pos[p];
        const [x, y] = n === 0 ? [0.3, 9.72] : slXY(n); // not started yet: wait in the corner of square 1
        const off = v.pos[0] === v.pos[1] ? (p ? 0.18 : -0.18) : 0;
        t.style.left = `${(x + off) * 10}%`; t.style.top = `${(y + off) * 10}%`;
      });
      const myTurn = !v.over && v.turn === ctx.you;
      el.querySelector('[data-roll]').disabled = !myTurn;
      if (v.last) {
        const die = el.querySelector('.sl-die');
        const was = die.dataset.key;
        const k = `${v.last.by}-${v.last.from}-${v.last.to}-${v.last.roll}-${JSON.stringify(v.pos)}`;
        die.textContent = DICE[v.last.roll];
        if (was !== k) { die.dataset.key = k; die.classList.remove('spin'); void die.offsetWidth; die.classList.add('spin'); }
        const who = v.last.by === ctx.you ? 'You' : name(ctx, v.last.by);
        let msg = `${who} rolled ${v.last.roll}`;
        if (v.last.via === 'ladder') msg += ` → ladder 🪜 ${v.last.mid} up to ${v.last.to}!`;
        else if (v.last.via === 'snake') msg += ` → snake 🐍 ${v.last.mid} down to ${v.last.to}!`;
        else if (v.last.via === 'bounce') msg += ' — too far, stays put';
        else msg += ` → ${v.last.to}`;
        if (v.last.roll === 6 && !v.over) msg += ' · rolls again!';
        el.querySelector('.sl-msg').innerHTML = msg;
      }
    },
    status(v, ctx) {
      const pos = `You on ${v.pos[ctx.you] || 'start'} · ${name(ctx, ctx.opp)} on ${v.pos[ctx.opp] || 'start'}`;
      if (v.over) return overText(v, ctx);
      return (v.turn === ctx.you ? '<b class="your-turn">Your turn</b> — roll!' : `Waiting for ${name(ctx, ctx.opp)}…`) + ` · ${pos}`;
    },
  };

  // ------------------------------------------------------------ Word Conversion
  const wlTiles = (word, cls = '', prev = null) => `<span class="wl-word ${cls}">${[...word].map((ch, i) => `<span class="wl-tile ${prev && prev[i] !== ch ? 'changed' : ''}">${ch}</span>`).join('')}</span>`;
  const wordladder = {
    render(el, v, ctx) {
      const myTurn = !v.over && v.turn === ctx.you;
      const steps = v.chain.map((c, i) => {
        const prev = i ? v.chain[i - 1].word : null;
        const who = c.by === null ? '<span class="wl-who start">start</span>' : `<span class="wl-who p${c.by}">${c.by === ctx.you ? 'you' : name(ctx, c.by)}</span>`;
        return `<div class="wl-step ${i === v.chain.length - 1 ? 'cur' : ''}">${who}${wlTiles(c.word, c.word === v.to ? 'goal' : '', prev)}</div>`;
      }).join('<div class="wl-arrow">↓</div>');
      let solution = '';
      if (v.over && v.solution) solution = `<p class="center muted">One way to finish: ${v.solution.map(esc).join(' → ')}</p>`;
      el.innerHTML = `<div class="wl">
        <div class="wl-goal">${wlTiles(v.from)}<span class="wl-to">→</span>${wlTiles(v.to, 'goal')}</div>
        ${v.over ? '' : `<p class="center wl-steps">${v.steps === null ? '' : v.steps === 1 ? '🔥 <b>One step away!</b>' : `Shortest route from here: <b>${v.steps} steps</b>`}</p>`}
        <div class="wl-chain">${steps}</div>
        ${solution}
        ${v.over ? '' : `
        ${v.hint ? `<p class="center wl-hint">💡 Psst… try <b>${esc(v.hint)}</b></p>` : ''}
        <form class="wl-form"><input data-keep="wl-${v.chain.length}" maxlength="${v.current.length}" placeholder="${myTurn ? `Change one letter of ${v.current}` : 'Wait for your turn…'}"
          autocomplete="off" autocapitalize="characters" ${myTurn ? '' : 'disabled'} />
          <button class="btn primary" type="submit" ${myTurn ? '' : 'disabled'}>Play</button></form>
        <div class="row center">
          <button class="btn small" data-hint ${myTurn && v.hintsLeft > 0 ? '' : 'disabled'}>💡 Hint (${v.hintsLeft} left)</button>
          <button class="btn small ghost" data-pass ${myTurn ? '' : 'disabled'}>Pass</button>
        </div>
        <p class="center muted small">${v.movesLeft} moves left before it’s a draw${v.passes ? ` · ${name(ctx, ctx.opp)} passed` : ''}</p>`}
      </div>`;
      const form = el.querySelector('.wl-form');
      if (form) {
        const input = form.querySelector('input');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          if (!input.value.trim()) return;
          const res = await ctx.act({ type: 'move', word: input.value });
          if (!res.ok) input.select();
        });
        if (myTurn && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) setTimeout(() => input.focus(), 30);
        el.querySelector('[data-hint]').addEventListener('click', () => ctx.act({ type: 'hint' }));
        el.querySelector('[data-pass]').addEventListener('click', () => ctx.act({ type: 'pass' }));
      }
      const chain = el.querySelector('.wl-chain');
      chain.scrollTop = chain.scrollHeight;
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx, v.winner === 'draw' ? '' : ` — reached ${esc(v.to)}!`);
      return v.turn === ctx.you
        ? `<b class="your-turn">Your turn</b> — change one letter of <b>${esc(v.current)}</b>`
        : `${name(ctx, ctx.opp)} is thinking…`;
    },
  };

  // ------------------------------------------------------------ Ludo
  const LUDO_PATH = (() => {
    const P = []; const add = (r, c) => P.push([r, c]);
    for (let c = 1; c <= 5; c++) add(6, c);
    for (let r = 5; r >= 0; r--) add(r, 6);
    add(0, 7); add(0, 8);
    for (let r = 1; r <= 5; r++) add(r, 8);
    for (let c = 9; c <= 14; c++) add(6, c);
    add(7, 14); add(8, 14);
    for (let c = 13; c >= 9; c--) add(8, c);
    for (let r = 9; r <= 14; r++) add(r, 8);
    add(14, 7); add(14, 6);
    for (let r = 13; r >= 9; r--) add(r, 6);
    for (let c = 5; c >= 0; c--) add(8, c);
    add(7, 0); add(6, 0);
    return P;
  })();
  const LUDO_START = [0, 26];
  const LUDO_STARS = [8, 21, 34, 47];
  const LUDO_BASE = [[[1.5, 1.5], [1.5, 3.5], [3.5, 1.5], [3.5, 3.5]], [[10.5, 10.5], [10.5, 12.5], [12.5, 10.5], [12.5, 12.5]]];
  function ludoCell(player, p, t) {
    if (p === -1) return LUDO_BASE[player][t].map((x) => x + 0.5);
    if (p === 56) return [7.5 + (player ? 0.45 : -0.45), 7.5 + (t - 1.5) * 0.35];
    if (p >= 51) { const k = p - 50; return player === 0 ? [7.5, k + 0.5] : [7.5, 14 - k + 0.5]; }
    const [r, c] = LUDO_PATH[(LUDO_START[player] + p) % 52];
    return [r + 0.5, c + 0.5];
  }
  const ludo = {
    render(el, v, ctx) {
      if (ctx.fresh || !el.querySelector('.ludo')) {
        const kind = (r, c) => {
          if (r < 6 && c < 6) return 'base b0';
          if (r > 8 && c > 8) return 'base b1';
          if (r < 6 && c > 8) return 'base bg';
          if (r > 8 && c < 6) return 'base bb';
          if (r >= 6 && r <= 8 && c >= 6 && c <= 8) return 'center';
          if (r === 7 && c >= 1 && c <= 5) return 'path h0';
          if (r === 7 && c >= 9 && c <= 13) return 'path h1';
          return 'path';
        };
        let cells = '';
        for (let r = 0; r < 15; r++) for (let c = 0; c < 15; c++) {
          const i = LUDO_PATH.findIndex(([pr, pc]) => pr === r && pc === c);
          const extra = i === 0 ? 's0' : i === 26 ? 's1' : LUDO_STARS.includes(i) ? 'star' : '';
          cells += `<span class="lc ${kind(r, c)} ${extra}">${extra === 'star' ? '⭐' : ''}</span>`;
        }
        const tokens = [0, 1].map((p) => [0, 1, 2, 3].map((t) => `<button class="lt p${p}" data-p="${p}" data-t="${t}"></button>`).join('')).join('');
        el.innerHTML = `<div class="ludo">
          <div class="ludo-board">${cells}<span class="ludo-home"></span>${tokens}</div>
          <div class="sl-side">
            <div class="sl-die"></div>
            <button class="btn primary" data-roll>Roll 🎲</button>
            <p class="sl-msg muted"></p>
          </div></div>`;
        el.querySelector('[data-roll]').addEventListener('click', () => ludo.ctx.act({ type: 'roll' }));
        el.querySelectorAll('.lt').forEach((b) => b.addEventListener('click', () => {
          if (+b.dataset.p === ludo.ctx.you && b.classList.contains('can')) ludo.ctx.act({ type: 'move', token: +b.dataset.t });
        }));
      }
      ludo.ctx = ctx;
      const groups = {};
      [0, 1].forEach((p) => v.tokens[p].forEach((pos, t) => {
        const [y, x] = ludoCell(p, pos, t);
        const key = pos === -1 || pos === 56 ? `${p}-${t}-${pos}` : `${y},${x}`;
        (groups[key] = groups[key] || []).push([p, t, x, y]);
      }));
      for (const list of Object.values(groups)) {
        list.forEach(([p, t, x, y], k) => {
          const off = list.length > 1 ? (k - (list.length - 1) / 2) * 0.28 : 0;
          const b = el.querySelector(`.lt[data-p="${p}"][data-t="${t}"]`);
          b.style.left = `${((x + off) / 15) * 100}%`;
          b.style.top = `${((y + off * 0.5) / 15) * 100}%`;
          b.classList.toggle('can', p === ctx.you && v.movable.includes(t));
          b.classList.toggle('home', v.tokens[p][t] === 56);
        });
      }
      const myTurn = !v.over && v.turn === ctx.you;
      el.querySelector('[data-roll]').disabled = !(myTurn && v.phase === 'roll');
      const die = el.querySelector('.sl-die');
      if (v.lastRoll) {
        die.textContent = DICE[v.lastRoll.roll];
        if (die.dataset.n !== String(v.lastRoll.n)) { die.dataset.n = v.lastRoll.n; die.classList.remove('spin'); void die.offsetWidth; die.classList.add('spin'); }
      }
      let msg = '';
      const L = v.last;
      if (L) {
        const who = L.by === ctx.you ? 'You' : name(ctx, L.by);
        if (L.threeSixes) msg = `${who} rolled three 6s — turn over!`;
        else if (L.noMove) msg = `${who} rolled ${L.roll} — no token can move.`;
        else {
          msg = `${who} rolled ${L.roll}${L.from === -1 ? ' and brought a token out' : ''}.`;
          if (L.captured) msg += ' 💥 Captured! Back to base!';
          if (L.finished) msg += ' 🏠 A token reached home!';
        }
      }
      if (myTurn && v.phase === 'move') msg = `You rolled ${v.roll} — tap a glowing token to move it.`;
      el.querySelector('.sl-msg').innerHTML = msg;
    },
    status(v, ctx) {
      const home = (p) => v.tokens[p].filter((x) => x === 56).length;
      const tally = `Home: you ${home(ctx.you)}/4 · ${name(ctx, ctx.opp)} ${home(ctx.opp)}/4`;
      if (v.over) return overText(v, ctx);
      const me = `<span class="disc p${ctx.you}"></span>`;
      if (v.turn !== ctx.you) return `Waiting for ${name(ctx, ctx.opp)}… · ${tally}`;
      return `<b class="your-turn">Your turn</b> ${me} — ${v.phase === 'roll' ? 'roll the die' : 'pick a token'} · ${tally}`;
    },
  };

  // ------------------------------------------------------------ Emoji Charades
  const EMOJI_PAD = '😀 😂 😍 😭 😡 😱 🤔 😴 🥰 😎 👶 👦 👧 👨 👩 👴 👵 👮 🤴 👸 🦸 🧛 👻 🤖 ❤️ 💔 🔥 ⭐ 🌙 ☀️ 🌧️ ❄️ 🌊 🌳 🌹 🏠 🏰 🏫 🏥 🚂 🚗 ✈️ 🚀 🚢 🏍️ 💰 💍 🎓 📚 🎵 🎤 🎸 💃 🕺 🏏 ⚽ 🎬 📷 🕶️ 🔫 💣 🗡️ 👑 🎁 🎂 🍕 🍔 🍜 🍵 ☕ 🍫 🐶 🐱 🐯 🦁 🐘 🐍 🐒 🐴 🦅 🐟 ➕ ➖ ✖️ ❓ ❗ ⬆️ ⬇️ ➡️ ⬅️ 🔁 0️⃣'.split(' ').filter((e) => !/[0-9]/.test(e));
  const padHtml = () => `<div class="em-pad">${EMOJI_PAD.map((e) => `<button type="button" class="em-key">${e}</button>`).join('')}</div>`;
  function wirePad(el, inputSel) {
    el.querySelectorAll('.em-key').forEach((b) => b.addEventListener('click', () => {
      const input = el.querySelector(inputSel);
      if (!input) return;
      input.value += b.textContent;
      input.focus();
    }));
  }
  const emoji = {
    render(el, v, ctx) {
      const isSetter = ctx.you === v.setter;
      const guessesHtml = `<div class="dd-log">${v.guesses.slice().reverse().map((g) => `<span class="dd-g ${g.ok ? 'ok' : ''}">${esc(g.text)}${g.ok ? ' ✅' : ''}</span>`).join('')}</div>`;
      let html;
      if (v.phase === 'setting') {
        html = isSetter ? `<form class="em-set">
            <p>Turn ${v.turnNo} of ${v.turns} — <b>you set the puzzle!</b></p>
            <select data-keep="em-cat">${ACAT.map((c) => `<option>${c}</option>`).join('')}</select>
            <div class="row"><input data-keep="em-answer" class="em-answer" placeholder="The answer (only you see this)" autocomplete="off" />
              <button class="btn small" type="button" data-random title="Random Bollywood movie">🎲</button></div>
            <input data-keep="em-clue" class="em-clue" placeholder="Your emoji clue, e.g. 🦁👑" autocomplete="off" />
            ${padHtml()}
            <button class="btn primary" type="submit">Send the clue ▶</button>
          </form>`
          : `<div class="waiting"><div class="pulse">🤔</div><p>${name(ctx, v.setter)} is thinking up an emoji puzzle…</p></div>`;
      } else {
        const big = `<div class="em-cat">${esc(v.cat)}</div><div class="em-clues">${v.clues.map((c) => `<span>${esc(c)}</span>`).join('')}</div>`;
        let bottom = '';
        if (v.phase === 'guessing') {
          bottom = isSetter
            ? `<p class="center">Answer: <b>${esc(v.answer)}</b></p>
               <form class="em-more"><input data-keep="em-more" placeholder="Add another emoji clue…" autocomplete="off" /><button class="btn small" type="submit">Add</button></form>${padHtml()}`
            : `<form class="dd-guess"><input data-keep="em-guess" placeholder="Your guess…" autocomplete="off" /><button class="btn small primary" type="submit">Guess</button></form>`;
        } else if (v.result) {
          bottom = `<p class="sc-banner ${v.result.guessed ? 'hit' : 'miss'}">${v.result.guessed
            ? `🎉 Got it! <b>${esc(v.answer)}</b> (+${v.result.gp} / +${v.result.sp})` : `⏰ Time’s up! It was <b>${esc(v.answer)}</b>`}</p>`;
        }
        html = `<div class="em-top"><span class="muted">Turn ${v.turnNo} of ${v.turns}</span>${v.phase === 'guessing' ? countdown(v.remaining) : ''}</div>${big}${bottom}${guessesHtml}`;
      }
      el.innerHTML = `<div class="em">${html}</div>`;

      const set = el.querySelector('.em-set');
      if (set) {
        if (v.suggestion) {
          const a = set.querySelector('.em-answer');
          setTimeout(() => { if (!a.value) a.value = v.suggestion; }, 0);
          const cat = set.querySelector('select');
          setTimeout(() => { cat.value = 'Bollywood movie'; }, 0);
        }
        set.querySelector('[data-random]').addEventListener('click', async () => {
          set.querySelector('.em-answer').value = '';
          await ctx.act({ type: 'random' });
        });
        set.addEventListener('submit', (e) => {
          e.preventDefault();
          ctx.act({ type: 'set', cat: set.querySelector('select').value, answer: set.querySelector('.em-answer').value, clue: set.querySelector('.em-clue').value });
        });
        wirePad(el, '.em-clue');
      }
      const more = el.querySelector('.em-more');
      if (more) {
        more.addEventListener('submit', async (e) => {
          e.preventDefault();
          const input = more.querySelector('input');
          const res = await ctx.act({ type: 'clue', clue: input.value });
          if (res.ok) input.value = '';
        });
        wirePad(el, '.em-more input');
      }
      const g = el.querySelector('.dd-guess');
      if (g) {
        g.addEventListener('submit', (e) => {
          e.preventDefault();
          const input = g.querySelector('input');
          if (!input.value.trim()) return;
          ctx.act({ type: 'guess', text: input.value });
          input.value = '';
        });
      }
    },
    status(v, ctx) {
      const tally = `You ${v.points[ctx.you]} · ${name(ctx, ctx.opp)} ${v.points[ctx.opp]} pts`;
      if (v.over) return overText(v, ctx, ` — ${tally}`);
      const isSetter = ctx.you === v.setter;
      const what = v.phase === 'setting' ? (isSetter ? '<b class="your-turn">Set an emoji puzzle</b>' : `${name(ctx, v.setter)} is setting…`)
        : v.phase === 'guessing' ? (isSetter ? `${name(ctx, ctx.opp)} is guessing…` : '<b class="your-turn">Guess it!</b>') : 'Next puzzle coming…';
      return `${what} · ${tally}`;
    },
  };
  const ACAT = ['Bollywood movie', 'Hollywood movie', 'Song', 'Place', 'Food', 'Person', 'Anything'];

  // ------------------------------------------------------------ Lucky 50
  const pig = {
    render(el, v, ctx) {
      const myTurn = !v.over && v.turn === ctx.you;
      const bar = (p) => `<div class="pg-bar"><span class="pg-name">${p === ctx.you ? 'You' : name(ctx, p)}</span>
        <div class="pg-track"><div class="pg-fill p${p}" style="width:${Math.min(100, (v.scores[p] / v.target) * 100)}%"></div>
        ${v.turn === p && v.pot ? `<div class="pg-pot" style="left:${Math.min(100, (v.scores[p] / v.target) * 100)}%;width:${Math.min(100 - (v.scores[p] / v.target) * 100, (v.pot / v.target) * 100)}%"></div>` : ''}</div>
        <b>${v.scores[p]}</b></div>`;
      const L = v.last;
      let msg = '';
      if (L) {
        const who = L.by === ctx.you ? 'You' : name(ctx, L.by);
        msg = L.bust ? `💥 ${who} rolled a 1 and lost ${L.lost} point${L.lost === 1 ? '' : 's'}!` : L.banked ? `🏦 ${who} banked ${L.banked}.` : `${who} rolled ${L.roll}.`;
      }
      el.innerHTML = `<div class="pg">
        ${bar(ctx.you)}${bar(ctx.opp)}
        <div class="pg-mid">
          <div class="sl-die ${L && L.bust ? 'bust' : ''}" data-k="${L ? JSON.stringify(L) + v.rolls.length : ''}">${L && L.roll ? DICE[L.roll] : '🎲'}</div>
          <div class="pg-pot-num">Turn total: <b>${v.pot}</b>${v.rolls.length ? `<span class="muted small"> (${v.rolls.join(' + ')})</span>` : ''}</div>
          <p class="muted">${msg}</p>
          <div class="row center">
            <button class="btn primary" data-roll ${myTurn ? '' : 'disabled'}>Roll 🎲</button>
            <button class="btn" data-bank ${myTurn && v.pot ? '' : 'disabled'}>Bank ${v.pot ? `+${v.pot}` : ''} 🏦</button>
          </div>
        </div></div>`;
      const die = el.querySelector('.sl-die');
      if (pig.lastK !== die.dataset.k) { pig.lastK = die.dataset.k; die.classList.add('spin'); }
      el.querySelector('[data-roll]').addEventListener('click', () => ctx.act({ type: 'roll' }));
      el.querySelector('[data-bank]').addEventListener('click', () => ctx.act({ type: 'bank' }));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx);
      return v.turn === ctx.you ? `<b class="your-turn">Your turn</b> — roll or bank? (first to ${v.target})` : `${name(ctx, ctx.opp)} is pushing their luck…`;
    },
  };

  // ------------------------------------------------------------ Quick Draw
  const qd = { round: null, goAt: 0, timer: null, tapped: false };
  const quickdraw = {
    render(el, v, ctx) {
      const pad = () => el.querySelector('.qd-pad');
      if (v.phase === 'wait' && (qd.round !== v.roundNo || ctx.fresh)) {
        clearTimeout(qd.timer);
        qd.round = v.roundNo; qd.tapped = !!v.myTap;
        qd.goAt = performance.now() + Math.max(0, v.goIn);
        qd.timer = setTimeout(() => { const p = pad(); if (p && !qd.tapped) { p.className = 'qd-pad go'; p.textContent = 'TAP!'; } }, Math.max(0, v.goIn));
      }
      const fmt = (t) => (!t ? 'no tap' : t.early ? 'false start 😅' : `${t.ms} ms`);
      let padCls = 'qd-pad'; let padText = '';
      if (v.phase === 'wait') {
        if (v.myTap) { padCls += ' done'; padText = v.myTap.early ? 'Too early! 😅' : `${v.myTap.ms} ms`; }
        else if (performance.now() >= qd.goAt) { padCls += ' go'; padText = 'TAP!'; }
        else { padCls += ' wait'; padText = 'Wait…'; }
      } else { padCls += ' done'; padText = v.last ? fmt(v.last.taps[ctx.you]) : ''; }
      const last = v.last && v.phase === 'reveal' ? `<p class="center qd-res">${v.last.winner === null ? 'Nobody scores this round' : v.last.winner === ctx.you ? '⚡ You win the round!' : `${name(ctx, ctx.opp)} wins the round!`}
        <br><span class="muted">You: ${fmt(v.last.taps[ctx.you])} · ${name(ctx, ctx.opp)}: ${fmt(v.last.taps[ctx.opp])}</span></p>` : '';
      el.innerHTML = `<div class="qd">
        <p class="center muted">Round ${v.roundNo}${v.phase === 'wait' && v.oppTapped ? ` · ${name(ctx, ctx.opp)} has tapped!` : ''}</p>
        <button class="${padCls}">${padText}</button>${last}</div>`;
      pad().addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (v.phase !== 'wait' || qd.tapped || v.over) return;
        qd.tapped = true;
        const now = performance.now();
        if (now < qd.goAt) { ctx.act({ early: true }); pad().className = 'qd-pad done'; pad().textContent = 'Too early! 😅'; return; }
        const ms = Math.round(now - qd.goAt);
        pad().className = 'qd-pad done'; pad().textContent = `${ms} ms`;
        ctx.act({ ms });
      });
    },
    status(v, ctx) {
      const tally = `You ${v.wins[ctx.you]} · ${name(ctx, ctx.opp)} ${v.wins[ctx.opp]} (first to ${v.firstTo})`;
      if (v.over) return overText(v, ctx, ` — ${tally}`);
      return `<b class="your-turn">Get ready…</b> · ${tally}`;
    },
  };

  // ------------------------------------------------------------ Name Place Animal Thing
  let npDraftTimer = null;
  const npat = {
    render(el, v, ctx) {
      const opp = ctx.opp;
      const tally = `<div class="np-tally"><span>You <b>${v.points[ctx.you]}</b></span><span>${name(ctx, opp)} <b>${v.points[opp]}</b></span></div>`;
      const head = `<div class="np-head"><span class="muted">Round ${v.roundNo} of ${v.total}</span><span class="np-letter">${v.letter}</span>
        ${v.phase === 'fill' || v.phase === 'scored' ? countdown(v.remaining) : '<span></span>'}</div>`;
      let body = '';
      if (v.phase === 'fill') {
        const imDone = v.done[ctx.you];
        body = `<form class="np-form">
          ${v.cats.map((c, k) => `<label class="np-field"><span>${esc(c)}</span>
            <input data-keep="np-${v.roundNo}-${k}" data-k="${k}" placeholder="${v.letter}…" autocomplete="off" ${imDone ? 'disabled' : ''} /></label>`).join('')}
          <button class="btn primary np-stop" type="submit" ${imDone ? 'disabled' : ''}>${imDone ? 'Stopped ✋' : 'STOP ✋'}</button>
        </form>
        <p class="center ${v.stopper === opp ? 'warn' : 'muted'}">${v.stopper === opp && !imDone ? `⚠️ ${name(ctx, opp)} pressed STOP — hurry!` : imDone ? `Waiting for ${name(ctx, opp)} to finish…` : ''}</p>`;
      } else {
        const rows = v.cats.map((c, k) => {
          const mineBad = !v.mine[k] || v.mine[k].trim()[0]?.toUpperCase() !== v.letter;
          const theirsBad = !v.theirs[k] || v.theirs[k].trim()[0]?.toUpperCase() !== v.letter;
          const pts = (p) => (v.roundPts ? `<span class="np-pts p${p}-pts">+${v.roundPts[p][k]}</span>` : '');
          const myCell = `<span class="np-ans ${mineBad || v.theirRejects[k] ? 'bad' : ''}">${esc(v.mine[k]) || '—'}${v.theirRejects[k] ? ' <small>(rejected)</small>' : ''}</span>${pts(ctx.you)}`;
          const theirCell = `<span class="np-ans ${theirsBad || v.myRejects[k] ? 'bad' : ''}">${esc(v.theirs[k]) || '—'}</span>
            ${v.phase === 'review' && !theirsBad ? `<button class="np-x ${v.myRejects[k] ? 'on' : ''}" data-k="${k}" title="Reject this answer">✗</button>` : ''}${pts(opp)}`;
          return `<div class="np-row"><span class="np-cat">${esc(c)}</span><div class="np-cell">${myCell}</div><div class="np-cell">${theirCell}</div></div>`;
        }).join('');
        const foot = v.phase === 'review'
          ? `<p class="muted center small">Tap ✗ on any of ${name(ctx, opp)}’s answers that aren’t real. Answers not starting with ${v.letter} already score 0.</p>
             <div class="row center"><button class="btn primary" data-confirm ${v.confirmed[ctx.you] ? 'disabled' : ''}>${v.confirmed[ctx.you] ? 'Confirmed ✓' : 'Confirm ✓'}</button></div>
             <p class="center muted">${v.confirmed[ctx.you] ? `Waiting for ${name(ctx, opp)} to confirm…` : v.confirmed[opp] ? `${name(ctx, opp)} has confirmed.` : ''}</p>`
          : `<div class="row center"><span class="np-round">Round: you +${v.roundPts[ctx.you].reduce((a, b) => a + b, 0)} · ${name(ctx, opp)} +${v.roundPts[opp].reduce((a, b) => a + b, 0)}</span>
             ${v.over ? '' : '<button class="btn primary" data-next>Next round ▶</button>'}</div>`;
        body = `<div class="np-table"><div class="np-row np-th"><span></span><span>You</span><span>${name(ctx, opp)}</span></div>${rows}</div>${foot}`;
      }
      el.innerHTML = `<div class="np">${head}${body}${tally}</div>`;

      const form = el.querySelector('.np-form');
      if (form) {
        const inputs = [...form.querySelectorAll('input')];
        const collect = () => inputs.map((i) => i.value);
        // Restore anything already saved on the server (e.g. after a refresh).
        setTimeout(() => inputs.forEach((i, k) => { if (!i.value && v.mine[k]) i.value = v.mine[k]; }), 0);
        inputs.forEach((i) => i.addEventListener('input', () => {
          clearTimeout(npDraftTimer);
          npDraftTimer = setTimeout(() => ctx.act({ type: 'draft', answers: collect() }), 400);
        }));
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          clearTimeout(npDraftTimer);
          ctx.act({ type: 'done', answers: collect() });
        });
        // Enter in a field jumps to the next one; Enter in the last presses STOP.
        inputs.forEach((i, k) => i.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' && k < inputs.length - 1) { e.preventDefault(); inputs[k + 1].focus(); }
        }));
        if (ctx.fresh || !inputs.some((i) => i === document.activeElement)) {
          if (!['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) && !v.done[ctx.you]) setTimeout(() => inputs.find((i) => !i.value)?.focus(), 30);
        }
      }
      el.querySelectorAll('.np-x').forEach((b) => b.addEventListener('click', () => ctx.act({ type: 'reject', k: +b.dataset.k, on: !b.classList.contains('on') })));
      el.querySelector('[data-confirm]')?.addEventListener('click', () => ctx.act({ type: 'confirm' }));
      el.querySelector('[data-next]')?.addEventListener('click', () => ctx.act({ type: 'next' }));
    },
    status(v, ctx) {
      if (v.over) return overText(v, ctx, ` — ${v.points[ctx.you]} vs ${v.points[ctx.opp]}`);
      if (v.phase === 'fill') return `<b class="your-turn">Quick!</b> Everything starting with <b>${v.letter}</b>`;
      if (v.phase === 'review') return 'Check each other’s answers';
      return 'Round scored!';
    },
  };

  // ------------------------------------------------------------ Draw Together
  const dt = { v: null, color: '#222222', size: 0.014, cur: null, pending: [], live: new Map() };
  function dtRedraw() {
    const canvas = document.querySelector('.dt-canvas');
    if (!canvas || !dt.v) return;
    const g = canvas.getContext('2d');
    const W = canvas.width; const H = canvas.height;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H);
    dt.v.strokes.forEach((st) => ddDrawStroke(g, st, W, H));
    dt.pending.forEach((st) => ddDrawStroke(g, st, W, H));
    for (const st of dt.live.values()) ddDrawStroke(g, st, W, H);
    if (dt.cur) ddDrawStroke(g, dt.cur, W, H);
  }
  const drawtogether = {
    live(data) {
      if (!dt.v || !data || !data.id) return;
      if (data.end) { setTimeout(() => { dt.live.delete(data.id); dtRedraw(); }, 1500); return; }
      let st = dt.live.get(data.id);
      if (!st) { st = { pts: [], color: data.color, size: data.size }; dt.live.set(data.id, st); }
      st.at = Date.now();
      st.pts.push(...data.pts);
      dtRedraw();
    },
    render(el, v, ctx) {
      const prevClears = dt.v ? dt.v.clears : 0;
      dt.v = v;
      // A clear wipes everything, including half-drawn lines. (Finished lines drop their live copy on pen-up.)
      if (v.clears !== prevClears) dt.live.clear();
      // Safety net: forget live lines that stopped updating (their final copy is in the state by now).
      for (const [id, st] of dt.live) if (Date.now() - st.at > 2500) dt.live.delete(id);
      if (ctx.fresh || !el.querySelector('.dt')) {
        dt.pending = []; dt.cur = null; dt.live.clear();
        el.innerHTML = `<div class="dd dt">
          <div class="dd-canvas-wrap"><canvas class="dd-canvas dt-canvas" width="900" height="675"></canvas></div>
          <div class="dd-tools">
            ${DD_COLORS.map((c) => `<button class="dd-color" data-c="${c}" style="background:${c}"></button>`).join('')}
            <span class="dd-sep"></span>
            ${DD_SIZES.map((sz, i) => `<button class="dd-size" data-s="${sz}"><i style="width:${6 + i * 6}px;height:${6 + i * 6}px"></i></button>`).join('')}
            <span class="dd-sep"></span>
            <button class="btn small" data-undo>↶ Undo mine</button>
            <button class="btn small ghost" data-clear>Clear</button>
            <button class="btn small primary" data-save>💾 Save</button>
          </div>
        </div>`;
        this.wire(el, ctx);
      }
      el.querySelectorAll('.dd-color').forEach((b) => b.classList.toggle('on', b.dataset.c === dt.color));
      el.querySelectorAll('.dd-size').forEach((b) => b.classList.toggle('on', +b.dataset.s === dt.size));
      dtRedraw();
    },
    wire(el, ctx) {
      el.querySelectorAll('.dd-color').forEach((b) => b.addEventListener('click', () => { dt.color = b.dataset.c; this.render(el, dt.v, { ...ctx, fresh: false }); }));
      el.querySelectorAll('.dd-size').forEach((b) => b.addEventListener('click', () => { dt.size = +b.dataset.s; this.render(el, dt.v, { ...ctx, fresh: false }); }));
      el.querySelector('[data-undo]').addEventListener('click', () => ctx.act({ type: 'undo' }));
      el.querySelector('[data-clear]').addEventListener('click', () => { if (confirm('Clear the whole canvas for both of you?')) ctx.act({ type: 'clear' }); });
      el.querySelector('[data-save]').addEventListener('click', () => {
        el.querySelector('.dt-canvas').toBlob((blob) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `our-drawing-${new Date().toISOString().slice(0, 10)}.png`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        });
      });
      const canvas = el.querySelector('.dt-canvas');
      let sent = 0; let lastSend = 0; let id = '';
      const pos = (e) => {
        const r = canvas.getBoundingClientRect();
        return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
      };
      const flush = (force) => {
        if (!dt.cur) return;
        const now = Date.now();
        if (!force && now - lastSend < 50) return;
        const pts = dt.cur.pts.slice(sent);
        if (!pts.length) return;
        ctx.live({ id, color: dt.cur.color, size: dt.cur.size, pts });
        sent = dt.cur.pts.length; lastSend = now;
      };
      canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        id = Math.random().toString(36).slice(2);
        sent = 0;
        dt.cur = { pts: [pos(e)], color: dt.color, size: dt.size };
        dtRedraw(); flush(true);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!dt.cur) return;
        const p = pos(e); const last = dt.cur.pts[dt.cur.pts.length - 1];
        if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.002 || dt.cur.pts.length > 2900) return;
        dt.cur.pts.push(p);
        dtRedraw(); flush(false);
      });
      const end = () => {
        if (!dt.cur) return;
        flush(true);
        ctx.live({ id, end: true });
        const st = dt.cur; dt.cur = null;
        dt.pending.push(st);
        ctx.act({ type: 'stroke', pts: st.pts, color: st.color, size: st.size }).then(() => {
          dt.pending = dt.pending.filter((x) => x !== st);
          dtRedraw();
        });
      };
      canvas.addEventListener('pointerup', end);
      canvas.addEventListener('pointercancel', end);
    },
    status(v, ctx) {
      return `🎨 Draw together — you and ${name(ctx, ctx.opp)} can both draw at the same time`;
    },
  };

  window.GAME_UI = {
    npat, drawtogether,
    ludo, emoji, pig, quickdraw,
    wordladder, wordduel, scramble, doodle, rps, snakes,
    connect4, tictactoe, colorclash, bollywood, battleship, checkers, reversi, dots, memory, gomoku,
  };
})();
