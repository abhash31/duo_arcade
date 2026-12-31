# 🎲 Duo Arcade

A private little game portal for two. Open it on two different browsers/phones, anywhere in the world, and play live.

**Games (35)**, sorted in the lobby under **🤝 Co-op** (you’re a team) and **⚔️ Versus** (head to head):
- **Word games:** Word Conversion (WALK → TALK → … → CAKE, one letter at a time) · Word Duel (shared 5-letter word hunt) · Word Scramble (race to unjumble) · Guess the Bollywood Movie · Doodle & Guess (one draws live, one guesses)
- **Just for us:** Name Place Animal Thing (one letter, 60 seconds, STOP!) · Emoji Charades (describe a movie in emojis only) · Draw Together (one shared canvas, save your art)
- **Co-op:** Starlight Climb (a puzzle platformer for a pink box and a blue box, with a new random stage every time) · Prison Break (co-op stealth: dodge guards, lasers and searchlights in endless random prisons) · Monster Maze (lost in random pitch-dark mazes: shout to find each other and the exit, but the monster hears you too) · Jungle Squad (run and gun through random robot jungles: cover each other, help each other up and beat a boss together) · Rooftop Run (a parkour police chase over random rooftops: boost each other, hold doors and race to the van) · Tied Together (two boxes on one rope: dangle, swing and haul each other through random levels to get both keys to the door) · Lights Out (share one lantern through endless random caves) · Flood Escape (climb a flooding submarine before the water catches you) · Two Worlds (one tower, two realities: describe what you see to open each other’s doors) · Museum Heist (sneak in, then carry a one-of-a-kind painting out together) · Portal Pals (random portal rooms: one of you makes each end of the portal) · Detective Duo (random Indian whodunits, from thefts to murders: each of you has half the clues, and the culprit is lying) · Tiny Kitchen (one chops, one cooks, and everything goes over the counter)
- **Board games:** Ludo · Connect 4 · Tic Tac Toe · Checkers · Reversi · Dots & Boxes · Five in a Row · Battleship · Snakes & Ladders
- **Cards & quick fun:** Color Clash (match-colour-or-number card game) · Memory Match · Rock Paper Scissors · Lucky 50 (push-your-luck dice) · Quick Draw (reflex duel)

**✏️ Our words:** in Word Duel, Word Scramble and Doodle & Guess you can type your own comma-separated words, and in Name Place Animal Thing your own categories (like Movie, Food, Song). Use only yours, or mix them with the built-in ones. Your partner only sees how many you added, so you can set a surprise list. Your browser remembers the list for next time.

Every game has a **📖 Rules** page (on its lobby card and inside the game). Versus games also have a **🏳️ Give up** button (on phones, in the ⋯ menu).

**Extras:** live chat (on phones it stays tucked away until you tap 💬), emoji reactions that float across both screens, a running score per room, "Your turn!" tab alert, automatic reconnect if a phone locks or the Wi-Fi blips, and a "Play again" button that swaps who goes first.

## How to play together

1. Both open the site and enter your names (and the access code, if you set one).
2. One of you taps a game. A room is created.
3. The other one sees **"<name> is waiting in <game> — Join"** right on the lobby page (or use the 4-letter room code / "copy invite" link).
4. Play. Hit **Play again** for the next round — scores keep counting until you leave the room.

## Run it on your computer

Needs [Node.js](https://nodejs.org) 18 or newer.

```powershell
npm install
npm start
```

Open http://localhost:3000 in two browser windows (use one normal and one private window, so they count as two different players).

`npm test` (with the server running) checks every game's rules directly, then plays through every game with two fake players. Use `$env:URL="http://localhost:3001"` first if your server is on another port.

## Put it on Render (free)

1. Push this folder to a GitHub repo (private is fine).
2. On [render.com](https://render.com): **New → Blueprint**, pick the repo. It reads `render.yaml`.
   (Or **New → Web Service**: Build command `npm install --omit=dev`, Start command `npm start`, instance type **Free**.)
3. Set the **ACCESS_CODE** environment variable to a secret word only you two know. Anyone without it can't get in.
4. Open the `https://<something>.onrender.com` URL it gives you and share it with your partner.

### Free-tier things to know

- **It sleeps after ~15 minutes with no visitors.** The first visit after that takes about 30–60 seconds to wake up. Just wait on the page; it'll load.
- **Restarts clear rooms and scores.** Everything lives in memory (no database), so a sleep/redeploy resets scores. Games in progress survive phone locks and short disconnects, just not a server restart.
- Free instances include plenty of hours for two people playing.

## Customising

- Add more films to the "Pick one for me" button in `games/bollywood-movies.js`.
- Word Conversion uses the [wordlist-english](https://www.npmjs.com/package/wordlist-english) dictionary (MIT). Puzzles only use everyday words; a small blocklist in `games/dictionary.js` keeps rude words out.
- Change the built-in words used by Word Duel, Word Scramble and Doodle & Guess in `games/words.js` (Word Duel words must be exactly 5 letters).
- Colours are CSS variables at the top of `public/style.css` (`--p0` is player one, `--p1` is player two).

## How it's built

- `server.js` — Express + Socket.IO. Rooms, reconnects, chat, scores. Every move is checked on the server, so nobody can peek at the other's cards, ships or movie.
- `games/*.js` — one file per game: `create`, `view` (what each player is allowed to see) and `act` (apply a move).
- `public/` — plain HTML/CSS/JS, no build step. `games.js` draws each game, `app.js` handles the lobby, room and chat.
