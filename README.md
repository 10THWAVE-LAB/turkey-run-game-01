[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/10THWAVE-LAB/turkey-run-game-01/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/10THWAVE-LAB/turkey-run-game-01/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# Gobble Dash — Turkey's Great Escape

Thanksgiving is coming — and you are the dinner. A turkey flees the farm, outrunning
the farmer from the Farmyard through the Cornfield and the Barn to the Kitchen, and out
the Forest Gate 1,500 metres away. A make.fun bounty entry for
[Make the best turkey escape game](https://make.fun/bounty/turkey-run-game-01).

## How to play

Run, jump, slide, hide — and never let the farmer close the gap behind you.

- **Move:** ← → or A D (sidestep falling knives)
- **Jump:** Space, ↑ or W — fences, hay bales, pumpkins, cold ovens
- **Slide / hide:** ↓ or S — under low branches, or into a haystack when the farmer
  is nearly on top of you (he searches it, loses the trail, and falls back)
- **Sprint:** Shift — faster, but the farmer gains on you
- **Pause:** P · **Mute:** M · Click (or the on-screen JUMP / SLIDE pads) also works

**The chase:** the farmer starts a few steps behind. Running clean pulls away from
him; every stumble lets him close in; if the gap closes to nothing, you're caught.
Corn is +10, a golden feather is +25 and a one-hit shield, a pie slice restores a
life. The Kitchen's oven jets fire in a rhythm — jump them while they're cold.

**The end:** reach the Forest Gate at 1,500 m and you're free (ESCAPED). Lose all
3 lives, or let the farmer catch you, and it's Thanksgiving dinner (CAUGHT). Either
way, Space runs it back.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network: `game/` is plain static files (HTML + ES modules +
canvas art, sounds synthesised with WebAudio). Screenshots are real renders of the
game, staged with `?shot=title|play|kitchen|escaped&seed=7` — see `shots.json`.

## Layout

- `game/index.html` — the page, canvas and on-screen pads
- `game/src/main.js` — boot, the fixed-step loop, screens, `?shot=` scenes
- `game/src/world.js` — rules: distance, score, lives, stages, the two endings
- `game/src/turkey.js` — the turkey: jump, slide, run
- `game/src/farmer.js` — the chase: gap, stumbles, haystack searches
- `game/src/obstacles.js` — fences, bales, branches, knives, ovens, haystacks, treats
- `game/src/stages.js` — Farmyard, Cornfield, Barn, Kitchen and their difficulty
- `game/src/render.js` — all canvas art, scenery, HUD and panels
- `game/src/audio.js` — synthesised gobbles, pings and stings (WebAudio)
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/shots.js` — the autopilot that stages the screenshots
- `game/src/config.js` — every tuning number and colour
- `main.ts` — hands the game in: copies `game/` + `screenshots/` and writes the dossier
