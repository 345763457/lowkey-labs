# OVERHEAD

An original, dependency-free real-time browser arena game. Guide a Mint simulation agent across abstract arenas, emit energy pulses to temporarily disconnect rivals, and coordinate with autonomous teammates to control a rotating relay.

**[Play Overhead](https://345763457.github.io/lowkey-labs/games/overhead/)**

## Modes

- **Zone Control:** hold a relay without rival agents inside it to earn charge. The active relay relocates every 36 seconds. First to 100 charge wins, or the higher score at the time limit.
- **Pulse Match:** first team to 12 tags wins, or the higher score when time runs out.
- **Practice:** unlimited free play against rival agents.
- Three arenas (Switchyard, Atrium, Crosslink), three opponent difficulties, and 2/3/4 minute competitive time limits.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Mouse | Aim |
| Hold left click or Space | Emit pulses |
| Shift | Dash |
| Esc | Pause |
| Touch move and aim sticks | Move and aim/emit pulses |
| Touch dash button | Dash |

Energy regenerates continually. A shield regenerates after a short hit-free interval. Depleted shields disconnect agents for 3.2 seconds; they then rejoin automatically. Obstacles block movement, pulses and line of sight. Teammates and rivals are autonomous; they navigate the arena, react to nearby agents and pursue the active objective.

Settings and career statistics are saved locally. Active real-time matches are not persisted across reloads. No external accounts, assets, libraries or backend are necessary.

## Implementation

- `engine.js` — deterministic 60 Hz simulation, circle/rectangle movement constraints, continuous segment collision for projectiles, seeded random generation, grid-based A* routes with line-of-sight smoothing, AI behavior, respawn and objective scoring.
- `game.js` — game loop, Canvas 2D rendering, procedural particles and synthesized audio, keyboard/pointer/touch controls, live dashboard, minimap, feed, match setup, pause and results.
- `index.html`, `styles.css` — responsive UI and accessible match controls.
- `engine.test.cjs` — reproducible Node tests with no third-party dependencies.

## Run locally

From the repository root:

```sh
python -m http.server 8000
```

Open `http://localhost:8000/games/overhead/`.

```sh
node --test games/overhead/engine.test.cjs
```

## Validation

13 automated tests passed, including reachable spawn/relay geometry, wall and segment intersections, movement/dash constraints, energy and cooldown rules, shield depletion, tags, respawn, friendly pulse behavior, contested relays, relay rotation, game completion and reproducibility.

Autonomous-agent full Zone Control matches completed on all three arenas: Switchyard (Mint 100–64, 79.6 s), Atrium (Mint 100–81, 96.2 s), Crosslink (Amber 100–47, 93.2 s), using seed 13 and 120 s rounds. These are sample deterministic test matches, not a statistical estimate of balance.

**Desktop Chrome smoke test (December 23, 2026):** deployed GitHub Pages build passed start, WASD movement, mouse aiming and pulse, dash cooldown, successful player tag, agent disconnect and rejoin, live scoreboard and relay relocation, pause/resume, help, complete Zone Control match (Amber 100–0 after 47 s while the player was mostly idle), results and review, mode/arena/difficulty selection for Pulse Match and Practice, and settings persistence after reload. No game-origin warnings or errors were observed.

Scope: local single-player game with autonomous bots; no online multiplayer or server leaderboard. Responsive touch controls are implemented; actual mobile device testing is pending. The initial game rules, design, code and tests were generated with AI assistance for the LOWKEY LABS learning portfolio.
