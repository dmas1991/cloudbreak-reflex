# AI Workflow Story — Cloudbreak Reflex

Honest account of how this project was built, for the Best AI-Powered
Workflow Story bonus prize.

## The setup

I build with an AI coding agent (Muse) as my pair: I set the direction
and approve every outward step (accounts, publishing, submissions),
and the agent designs, writes, and tests the code in a local workspace.
For this hackathon the project is structured as a JetBrains web
project — the `.idea/` folder carries the module definition and run
configurations (local static server + Node logic tests) so the whole
thing opens cleanly in WebStorm / IntelliJ IDEA Ultimate, which is
where I review and tweak the final build using the All Products Pack
access from the hackathon registration.

## What the AI did well

- **Constraint-first design.** The brief was a booth game: 60–90 second
  sessions, one input, offline, no backend. The agent proposed a
  reflex/aim hybrid (pop drones, dodge decoys, combo multiplier) and
  tuned the difficulty ramp as a pure function of elapsed time, so the
  whole curve is inspectable in one place (`difficultyAt` in
  `game.js`).
- **Testable core.** Scoring, multiplier ladder, difficulty ramp,
  ranks, and leaderboard insertion were written as pure functions and
  exported for Node, with a test file (`test/logic.test.js`) covering
  clamping, monotonic ramps, and leaderboard eviction. The canvas
  layer stays thin on top.
- **Self-verification.** After writing the game, the agent served it
  locally, drove it in a headless browser (start a run, click targets,
  read the HUD back), and screenshotted gameplay to confirm targets,
  timer, and score all behaved before calling it done.

## What I did

- Chose the category and the booth constraints; rejected heavier
  concepts (accounts, live data, multiplayer) that would fail on venue
  Wi-Fi.
- Reviewed the scoring feel (speed bonus vs. base points, decoy
  penalty, combo cadence) and the visual identity — original sky
  theme, all artwork drawn in code, no third-party assets.
- Own the Devpost account, the public repository, and the demo video;
  nothing is published or submitted without my explicit approval.

## Lessons

- Asking for pure, exported logic up front made the game verifiable
  without a browser and kept the canvas code honest.
- A headless playtest caught what unit tests can't: whether the game
  *feels* alive in the first ten seconds.
- Keeping the whole game dependency-free (three files, ~19 KB) is a
  feature at a booth, not a limitation.
