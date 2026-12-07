# makefun-best-soccer-game-20261207-1600

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Tiiashtf/makefun-best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Tiiashtf/makefun-best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Kampung Cup** — a 6-a-side street football game in the browser: Macan Merah vs Garuda Biru, a two-minute match with a real clock, a scoreboard, passing, pressing, shooting, sprint stamina, goal celebrations and a full-time whistle. Keyboard and mouse, no build step, no network — every sound is synthesized live with WebAudio.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

WASD / arrows — move · Space — pass · J or click — shoot · Shift — sprint (drains stamina) · K — tackle · P — pause · R — play again.

## How it is built

- `game/index.html` — the page; `game/src/main.js` — boot and the one loop.
- `game/src/world.js` — the match: players, ball physics, rules, and the AI that runs both teams.
- `game/src/render.js` — pitch, crowd, players, ball, scoreboard and every screen.
- `game/src/input.js` — keyboard and mouse. `game/src/audio.js` — synthesized kicks, whistles and crowd cheers. `game/src/shots.js` — the screenshot scenes (the game playing itself). `game/src/config.js` — every number the game agrees on. `game/src/random.js` — the seeded dice.
- `main.ts` — the entrypoint: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the kit's `vendor/makefun-game.ts`.

Screenshots in `screenshots/` are real renders of this game's own code in a browser (title, open play, a goal, full time).

---

<sub>Entered on [make.fun](https://make.fun/?ref=635rx196&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
