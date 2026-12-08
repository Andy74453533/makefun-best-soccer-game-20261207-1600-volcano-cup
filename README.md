# Volcano Cup — Merapi Blaze vs Rinjani Tide

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/Andy74453533/makefun-best-soccer-game-20261207-1600-volcano-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/Andy74453533/makefun-best-soccer-game-20261207-1600-volcano-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original 5-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): a two-minute volcano derby between the invented clubs **Merapi Blaze** (ember red) and **Rinjani Tide** (tide teal), played top-down on a striped pitch ringed by a bouncing crowd.

## Play it

Open `game/index.html` in a desktop browser (or `node serve.ts` and visit http://localhost:8080). No build step, no network requests — every file the game loads sits under `game/`.

## Controls

- **Move:** WASD or arrow keys — you control the Blaze player with the gold ring; control passes to the Blaze player nearest the ball
- **Sprint:** Shift (drains stamina, shown in the bar above the pitch)
- **Shoot:** hold SPACE to charge, release to shoot — a charged shot rises off the grass
- **Pass:** X passes to the best-placed teammate, or click anywhere on the pitch to pass toward that spot
- **Restart:** R after full time · **Mute:** M · **Start:** Enter or the Start button

## What is in the game

- A full match that can end: 2:00 clock, kickoff, goals with a celebration banner, confetti and a roaring crowd, full-time result screen and restart
- Passing, pressing, shooting and stamina that reward shaping a move rather than chasing the ball
- Teammate and opponent AI: pressing, marking, support runs and a goalkeeper that guards its line and rushes loose balls
- Ball physics with friction, dribbling, tackles, woodwork bounces and shots that lift
- Synthesised WebAudio sounds (kick, whistle, crowd cheer, goal horn) — no audio files
- A live scoreboard (score + clock), stamina and shot-power meters

## Layout

- `game/index.html` + `game/style.css` — page and scoreboard
- `game/src/config.js` — pitch, teams, formations and tuning
- `game/src/input.js` — keyboard and mouse
- `game/src/physics.js` — ball and player movement, collisions, goals
- `game/src/ai.js` — pressing, support runs, goalkeeper, shooting decisions
- `game/src/match.js` — match state machine, clock, scoring, control switching
- `game/src/render.js` — pitch, stands, crowd, players, ball, banners
- `game/src/audio.js` — synthesised sounds
- `game/src/main.js` — game loop and HUD wiring
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
