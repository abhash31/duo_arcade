// Color Clash — a shedding card game in the classic "match colour or number" style.
// Two-player rules: Skip and Reverse both give you another turn. +2 and Wild +4 make the
// other player draw and lose their turn. No stacking. Say "Last card!" when you're down to
// one, or your partner can catch you for 2 penalty cards.
const COLORS = ['red', 'yellow', 'green', 'blue'];

function buildDeck() {
  const deck = [];
  let id = 0;
  for (const color of COLORS) {
    deck.push({ id: id++, color, value: '0' });
    for (let n = 1; n <= 9; n++) {
      deck.push({ id: id++, color, value: String(n) });
      deck.push({ id: id++, color, value: String(n) });
    }
    for (const v of ['skip', 'reverse', 'draw2']) {
      deck.push({ id: id++, color, value: v });
      deck.push({ id: id++, color, value: v });
    }
  }
  for (let i = 0; i < 4; i++) {
    deck.push({ id: id++, color: 'wild', value: 'wild' });
    deck.push({ id: id++, color: 'wild', value: 'wild4' });
  }
  return shuffle(deck);
}

function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function drawCards(s, idx, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      const top = s.discard.pop();
      s.deck = shuffle(s.discard);
      s.discard = [top];
      if (s.deck.length === 0) break; // truly out of cards
    }
    const card = s.deck.pop();
    s.hands[idx].push(card);
    got.push(card);
  }
  return got;
}

function playable(s, card) {
  const top = s.discard[s.discard.length - 1];
  return card.color === 'wild' || card.color === s.color || card.value === top.value;
}

const NAMES = { skip: 'Skip', reverse: 'Reverse', draw2: '+2', wild: 'Wild', wild4: 'Wild +4' };
const label = (c) => (c.color === 'wild' ? NAMES[c.value] : `${c.color} ${NAMES[c.value] || c.value}`);

module.exports = {
  title: 'Color Clash',
  blurb: 'Match colours and numbers, empty your hand first.',
  rules: [
    'You each get 7 cards. One card starts the pile. First to get rid of all their cards wins.',
    'On your turn, play one card that matches the top card’s colour, or its number/symbol. Wild cards can always be played and let you pick the next colour.',
    'Can’t (or don’t want to) play? Tap the deck to draw one card. If it can be played you may play it right away, or keep it and pass. Otherwise your turn ends.',
    '⊘ Skip and ⇄ Reverse: with two players, both mean you play again.',
    '+2: your partner draws 2 cards and loses their turn — you play again.',
    '★ Wild: choose the colour. +4 Wild: choose the colour, your partner draws 4 and loses their turn.',
    'When you have 2 cards left, tap “Last card!” before (or right after) playing down to one. If you forget, your partner can tap “Catch!” and you draw 2 penalty cards — until you take your next action.',
    'There’s no stacking: a +2 can’t be answered with another +2.',
  ],

  create(round) {
    const s = {
      deck: buildDeck(), discard: [], hands: [[], []], turn: round % 2, color: null,
      drawn: null, called: [false, false], uncalled: null, winner: null, over: false, event: null,
    };
    drawCards(s, 0, 7);
    drawCards(s, 1, 7);
    // Flip until a plain number card starts the pile.
    let first;
    do {
      first = s.deck.pop();
      if (!/^\d$/.test(first.value)) s.deck.unshift(first);
    } while (!/^\d$/.test(first.value));
    s.discard.push(first);
    s.color = first.color;
    return s;
  },

  view(s, idx) {
    return {
      hand: s.hands[idx],
      oppCount: s.hands[1 - idx].length,
      top: s.discard[s.discard.length - 1],
      color: s.color,
      turn: s.turn,
      deckCount: s.deck.length,
      drawn: s.turn === idx ? s.drawn : null,
      called: s.called,
      canCatch: s.uncalled === 1 - idx,
      event: s.event,
      winner: s.winner,
      over: s.over,
    };
  },

  act(s, idx, action) {
    if (s.over) return 'Game is over.';
    const opp = 1 - idx;

    if (action.type === 'catch') {
      if (s.uncalled !== opp) return 'Nothing to catch.';
      drawCards(s, opp, 2);
      s.uncalled = null;
      s.event = { who: idx, text: 'caught a missing "Last card!" — +2 penalty' };
      return null;
    }

    if (action.type === 'call') {
      const n = s.hands[idx].length;
      if (n > 2) return 'You can only call it with 2 cards or fewer.';
      s.called[idx] = true;
      if (s.uncalled === idx) s.uncalled = null;
      s.event = { who: idx, text: 'called "Last card!"' };
      return null;
    }

    if (s.turn !== idx) return 'Not your turn.';
    // Your partner missed their chance to catch you once you act.
    if (s.uncalled === opp) s.uncalled = null;

    if (action.type === 'draw') {
      if (s.drawn !== null) return 'You already drew — play it or pass.';
      const [card] = drawCards(s, idx, 1);
      s.called[idx] = false;
      if (!card) { s.turn = opp; s.event = { who: idx, text: 'could not draw, deck empty' }; return null; }
      if (playable(s, card)) {
        s.drawn = card.id;
        s.event = { who: idx, text: 'drew a card' };
      } else {
        s.turn = opp;
        s.event = { who: idx, text: 'drew a card and passed' };
      }
      return null;
    }

    if (action.type === 'pass') {
      if (s.drawn === null) return 'Draw first.';
      s.drawn = null;
      s.turn = opp;
      s.event = { who: idx, text: 'passed' };
      return null;
    }

    if (action.type === 'play') {
      const hand = s.hands[idx];
      const pos = hand.findIndex((c) => c.id === action.cardId);
      if (pos < 0) return "You don't have that card.";
      const card = hand[pos];
      if (s.drawn !== null && card.id !== s.drawn) return 'You can only play the card you just drew.';
      if (!playable(s, card)) return "That card doesn't match.";
      if (card.color === 'wild' && !COLORS.includes(action.color)) return 'Pick a colour.';

      hand.splice(pos, 1);
      s.discard.push(card);
      s.color = card.color === 'wild' ? action.color : card.color;
      s.drawn = null;
      let text = `played ${label(card)}`;
      if (card.color === 'wild') text += ` → ${action.color}`;

      if (hand.length === 0) {
        s.over = true; s.winner = idx;
        s.event = { who: idx, text: `${text} and went out!` };
        return null;
      }
      if (hand.length === 1 && !s.called[idx]) s.uncalled = idx;
      if (hand.length > 2) s.called[idx] = false;

      let again = false;
      if (card.value === 'skip' || card.value === 'reverse') again = true;
      if (card.value === 'draw2') { drawCards(s, opp, 2); again = true; text += ' (other player draws 2)'; }
      if (card.value === 'wild4') { drawCards(s, opp, 4); again = true; text += ' (other player draws 4)'; }
      if (s.hands[opp].length > 2) s.called[opp] = false;

      s.turn = again ? idx : opp;
      s.event = { who: idx, text: again ? `${text} — goes again` : text };
      return null;
    }

    return 'Unknown move.';
  },
};
