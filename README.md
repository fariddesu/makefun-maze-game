# Solstice Vault

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/fariddesu/makefun-maze-game/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/fariddesu/makefun-maze-game/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

**Solstice Vault** is an original offline HTML5 desktop maze game built for make.fun's [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty (`best-maze-game-20261212-1200`).

Navigate sunlit sandstone observatory labyrinths before the Solar Dial reaches eclipse, fill your brass Cartographer's Folio as you explore, wield three route-changing tools (**Breach Chisel**, **Helios Prism**, and **Ariadne Pin**), read environmental cul-de-sac warnings before committing to dead ends, and reach the radiant **Solar Oculus** exit.

## Running Locally

```bash
node serve.ts
# Open http://127.0.0.1:8080 in desktop Chrome
```

## Packaging Deterministically

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Controls
- **Move**: `WASD` or `Arrow` keys (or click an adjacent/reachable lit corridor)
- **Tools**: `1` Breach Chisel (shatter cracked masonry shortcuts), `2` Helios Prism (aim & bounce solar beam to reveal fog and activate Solar Relays), `3` Ariadne Pin (place recall anchor; press `E` or right-click to rewind out of traps)
- **Restart / Next Wing**: `R` to retry current seed, `Space` / `Enter` on finish to advance
