# LOWKEY LABS

**Small games. Big systems.**

A browser-first game development portfolio exploring game mechanics, physics, algorithms, simulation, and autonomous agents.

**[Open the live portfolio →](https://345763457.github.io/lowkey-labs/)**

## Current build

**Portfolio + Collision + Overhead + Triad Chess — playable releases** (December 24, 2026)

- A responsive English-language project hub with a development journal.
- An interactive Pathfinding Visualizer using BFS, DFS, Dijkstra and A*.
- **[Collision](https://345763457.github.io/lowkey-labs/games/collision/)** — complete playable physics arcade with three arenas, AI, local duel and practice.
- **[Overhead](https://345763457.github.io/lowkey-labs/games/overhead/)** — complete real-time arena strategy with autonomous teams, three modes and three arenas.
- **[Triad Chess](https://345763457.github.io/lowkey-labs/games/triad-chess/)** — circular three-player chess with six optional dice powers, three AI levels and local saves.
- Three additional game concepts and three additional AI experiments are planned.

## Games

| Project | Focus | Status |
| --- | --- | --- |
| [Triad Chess](games/triad-chess/) | Circular strategy, dice abilities and computer opponents | [Playable](https://345763457.github.io/lowkey-labs/games/triad-chess/) |
| [Overhead](games/overhead/) | Top-down tactical arcade and agent navigation | [Playable](https://345763457.github.io/lowkey-labs/games/overhead/) |
| [Collision](games/collision/) | Physics, momentum and arcade gameplay | [Playable](https://345763457.github.io/lowkey-labs/games/collision/) |
| Gridlock | Grid-based strategic puzzles | Planned |
| Microstate | City-management and economic simulation | Planned |
| Neural Arena | Comparing autonomous agents | Planned |

## AI experiments

| Project | Status |
| --- | --- |
| Pathfinding Visualizer | Interactive prototype |
| AI Chess Bot | Planned |
| Neural Network Playground | Planned |
| Adaptive Game AI | Planned |

### Run locally

Download or clone this repository and open **index.html** in a modern browser. No packages, API keys, or backend are needed. Alternatively, from this directory run **python -m http.server 8000** and open http://localhost:8000.

### Triad Chess

[Play now](https://345763457.github.io/lowkey-labs/games/triad-chess/) · [Rules, architecture and test instructions](games/triad-chess/README.md).

Original annular strategy game for three kingdoms, with 168 cells, 48 pieces, six optional dice-gated abilities, check and elimination, three bot difficulties and local saves. Fifteen automated engine tests pass, including full three-bot matches at all three difficulty levels. Run `node --test games/triad-chess/engine.test.cjs`. Desktop Chrome smoke test verified colour selection, roll, legal pawn movement, two consecutive bot replies including an ability, move history, and saved match restoration. Native phone testing pending.

![Actual Triad Chess gameplay](triad-gameplay.jpg)

### Overhead

[Play now](https://345763457.github.io/lowkey-labs/games/overhead/) · [Rules, architecture and test instructions](games/overhead/README.md).

Original real-time arena simulation featuring 60 Hz simulation, autonomous agents using A* routing, capture relays, three modes and three difficulty settings. The fighter update adds three selectable fighters, active abilities and dynamic barriers. Friendly pulses pass through allied barriers; hostile barriers block pulses. Match results offer rematch, review and changing fighter. Twenty-four automated engine tests pass, and autonomous agent matches completed on all three arenas. Run `node --test games/overhead/engine.test.cjs` to reproduce the tests.

![Overhead gameplay on the Switchyard arena](overhead-gameplay.jpg)

**Desktop Chrome smoke test:** live movement, pulse and dash, successful tag, automatic rejoin, autonomous agent scoring, relay rotation, complete Zone Control match (Amber 100–0), results/review, pause and help, all three arenas and modes, AI difficulty selection, and preference persistence verified. Native phone testing pending.

### Collision

[Play now](https://345763457.github.io/lowkey-labs/games/collision/) · [Rules, architecture and test instructions](games/collision/README.md).

Original turn-based disc arcade featuring deterministic 120 Hz physics and a search-based AI opponent. Twelve automated engine tests pass, and computer-vs-computer matches completed on all three arenas. Run `node --test games/collision/engine.test.cjs` to reproduce the engine tests.

![Collision gameplay on the Baseline arena](collision-gameplay.jpg)

**Desktop Chrome smoke test (December 23, 2026):** live GitHub Pages build passed pointer-drag and button shots, AI response and scoring, completed-turn checkpoint restoration, all three arenas, all three modes, help, pause/resume, a full match (Hard AI won 3–0 after six shots), and rematch reset. Native phone testing is still pending. No game-origin console errors were observed during these checks.

### Pathfinding experiment

The visualizer uses a 14 × 9 grid with four-neighbour movement and uniform edge costs. Toggle walls, select an algorithm, and run a search. The result reports the path length and number of explored cells. Start and goal positions are fixed in this first version. A* uses Manhattan distance; Dijkstra, BFS and A* should agree on optimal path length; DFS does not guarantee an optimal route.

### Manual smoke tests (December 23, 2026)

Validated in the deployed GitHub Pages build in desktop Chrome.

| Test | Result |
| --- | --- |
| A* on default map | 17 moves; 70 explored |
| BFS on default map | 17 moves; 109 explored |
| Dijkstra on default map | 17 moves; 109 explored |
| DFS on default map | 53 moves; 60 explored |
| Clear walls then run Dijkstra | 11 moves |
| Surround start with walls | No path; 1 explored |
| Reset board then run A* | Restored 17-move path |

Known limitations: fixed start/goal, uniform movement cost, instantaneous rather than animated exploration, and no automated test suite yet. Mobile-specific testing remains pending.

## Architecture

- **index.html** — responsive portfolio, project data, CSS concept art, and a dependency-free JavaScript experiment.
- **games/collision/** — game, physics engine, AI worker, tests and documentation. Future games will live under games/.
- **games/overhead/** — arena simulation, agent pathfinding, Canvas UI, engine tests and documentation.
- **games/triad-chess/** — circular chess engine, Web Worker AI, Canvas interface, tests and rules.
- Future experiments will live under experiments/.

## Roadmap

1. ✅ Publish the portfolio foundation via GitHub Pages.
2. Build small playable prototypes and add automated tests for game rules.
3. Document architecture, controls, screenshots, known limitations, and testing for every game.
4. Release improved versions with meaningful Git commits and changelogs.

## Development and AI transparency

The initial portfolio page, visualizer, Collision, Overhead and Triad Chess implementations, automated engine tests and draft documentation were prepared with AI assistance. This repository is a learning project: future changes should document human design decisions, testing, contributions, and AI-assisted work accurately. Concept illustrations are not screenshots of finished games.

## License

No open-source license has been selected yet.
