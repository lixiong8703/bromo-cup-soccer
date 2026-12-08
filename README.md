# Bromo Cup — Volcano Derby Soccer

![Bromo Cup](https://make.fun/badge/best-soccer-game-20261207-1600.svg)
[![Rank](https://make.fun/badge/best-soccer-game-20261207-1600/lixiong8703/bromo-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![Reward](https://make.fun/badge/best-soccer-game-20261207-1600/lixiong8703/bromo-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

5v5 football under the floodlights at the foot of a volcano. **EMBER** (red) vs **TIDE** (blue), two halves of two minutes. Shape the move, then pick your shot: pass your way up the pitch, watch your stamina, and shoot when the angle opens up.

## Play

Serve it first — `node serve.ts`, then open http://localhost:8080 — no build step, no network requests, no libraries. Pure hand-written Canvas 2D and synthesised WebAudio sound. (Opening the file directly does not work: ES modules need HTTP.)

| Key | Action |
| --- | --- |
| WASD / arrow keys | Move the controlled player (gold ring) |
| X | Pass to the best-placed teammate |
| C (hold, release) | Shoot — hold longer for more power |
| Shift | Sprint (drains stamina; empty tank = slow until recovered) |
| Space | Tackle when the opponent has the ball, otherwise switch player |
| Mouse | Click a teammate to pass to them, click grass to run there |
| P / M / R | Pause / mute / restart |

## What's in the game

- 5v5 top-down football: goalkeeper, two defenders, two forwards per side
- AI teammates who run into space, AI opponents who press and mark, goalkeepers who dive at shots
- Passing with a visible flight line, charged shooting with lift (the ball rises, its shadow stays on the grass), tackles that win the ball back
- Stamina system: sprinting drains the bar, exhaustion slows you down
- Goals trigger a GOAL! banner, a crowd wave and a net that bulges; kick-off resets after every goal
- Full match flow: title → 3-2-1-GO countdown → two halves → half-time → full-time screen with the final score and shot counts → play again
- Dusk stadium: striped grass, floodlight glow, dotted stands with banners, scoreboard with clock, half and stamina

## Screenshots

`?shot=` stages a deterministic scene (fixed seed): `cover` (match in full flow), `goal` (ball in the net, GOAL! banner), `play` (a pass travelling, stamina bar, a press), `fulltime` (the final whistle panel).

## Entry

Built for the [make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600). Serve locally with `node serve.ts` (http://localhost:8080), hand in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.
