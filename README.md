# Cloudbreak Reflex

A 75-second event-booth mini game built for the Cloud9 × JetBrains
"Sky's The Limit" Hackathon 2026 (Category 3: Event Mini Game).

**One click is all you need.** Sky drones pop up and drift across the
arena — click or tap them before their lifetime ring closes. Faster pops
score more. Chain hits to raise your combo multiplier up to ×5, grab
golden stars for bonus points and +2 seconds, and dodge the storm-cloud
decoys: hitting one costs 75 points and resets your combo. Difficulty
ramps across the run — spawns get faster, targets live shorter, and
decoys get more common. At the end you get a rank (Ground Crew → Sky
Ace) and can save your initials to the booth leaderboard.

## Why it fits a booth

- **60–90 second sessions** — a full run is 75 seconds, learnable in five.
- **One input** — mouse or touch, no keyboard, no instructions needed
  beyond "click the blue drones, not the grey clouds".
- **Zero setup** — a single static page. No build step, no accounts, no
  network. It runs offline from a file, a USB stick, or any static host,
  which matters when venue Wi-Fi doesn't.
- **Local leaderboard** — top 10 scores with initials, stored in
  `localStorage`, so the booth screen keeps the day's rivalry alive
  without a backend.

## Play it

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# then visit http://localhost:8000
```

## How it works

- `index.html` — page shell, HUD, start/results panels, leaderboard.
- `style.css` — sky theme, responsive 16:9 stage.
- `game.js` — canvas game loop plus pure, testable logic
  (`multiplierFor`, `dronePoints`, `difficultyAt`, `rankFor`,
  `insertScore`) that is also exported for Node.
- `test/logic.test.js` — scoring/difficulty/leaderboard tests:

```bash
node test/logic.test.js
```

Scoring: a drone is worth 50 base points plus up to 100 speed bonus
scaled by how fresh it was when popped, times the combo multiplier
(+1 multiplier every 6-hit streak, capped at ×5). A golden star is
150 × multiplier and adds 2 seconds. A storm decoy is −75 and breaks
the combo; letting a drone expire also breaks the combo.

## Built with JetBrains tools

The project is set up as a JetBrains web project (see `.idea/`), ready
to open in WebStorm / IntelliJ IDEA Ultimate: run configuration for the
local server and the Node logic tests are included. See
`AI_SHOWCASE.md` for the AI-assisted workflow story.

## License

MIT — see `LICENSE`. All artwork is drawn in code; no third-party
assets, names, or logos are used.
