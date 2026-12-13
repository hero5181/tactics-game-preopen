# Tidebound Company

[![make.fun](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hero5181/tactics-game/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/hero5181/tactics-game/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in the browser. Four
lantern-keepers hold a drowned saltmarsh causeway against the things the
tide sends in, across a three-battle seeded campaign.

## Play

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static file server. No network, no assets, no
libraries — vanilla JS ES modules and canvas. Add `?seed=anything` for a
different marsh.

## How it plays

- **Initiative order**: every unit, friend and foe, activates in speed
  order each round — the turn-order strip at the top always shows who is
  next. Each activation grants 2 AP: move and act in any order.
- **Four classes, four silhouettes**: Warden (shield, shoves, Bastion
  armor aura), Lancer (reach 2, line Skewer), Arbalist (range 3–5,
  Pinning Shot roots + marks), Mender (heals, Lantern Flare blinds).
- **Terrain is the plan**: reeds and standing stones give cover, mounds
  give high ground (+10 to hit), deep water blocks movement, and lantern
  posts steady the aim of anyone standing in their light.
- **Honest previews**: hovering a foe shows hit chance, damage range and
  every modifier (cover, flank, high ground, lantern light, blindness).
  The battle log explains every miss with the roll.
- **Enemy AI** scores every reachable tile and target — expected damage,
  kill shots, focus fire, cover — and routes around water with a BFS
  distance field. Press **T** for the threat overlay: every tile an enemy
  could strike next activation.
- **Campaign**: three escalating battles with reinforcement waves, squad
  HP carried between fights (with a rest), victory/defeat screens and
  campaign stats.

Controls: mouse to move/attack · **Q** special · **H** heal · **T**
threat overlay · **Enter** end turn · **R** restart · **N** new seed.

## Layout

- `game/src/battle.js` — rules, initiative, shot math, AI (DOM-free)
- `game/src/terrain.js` — seeded marsh maps and battle definitions
- `game/src/units.js` — classes, specials, the squad
- `game/src/render.js` — draw-list renderer shared by canvas + screenshots
- `game/src/input.js`, `game/src/main.js`, `game/src/shots.js`, `game/src/rng.js`
- `main.ts` — hand-in entrypoint; `vendor/makefun-game.ts` — kit library, unchanged

All art & code original — no external assets.
