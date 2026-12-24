# OVERHEAD

An original, dependency-free real-time browser arena game. Guide a Mint simulation agent across abstract arenas, emit energy pulses to temporarily disconnect rivals, and coordinate with autonomous teammates to control a rotating relay.

**[Play Overhead](https://345763457.github.io/lowkey-labs/games/overhead/)**

## Modes

- **Zone Control:** hold a relay without rival agents inside it to earn charge. The active relay relocates every 36 seconds. First to 100 charge wins, or the higher score at the time limit.
- **Pulse Match:** first team to 12 tags wins, or the higher score when time runs out.
- **Practice:** unlimited free play against rival agents.
- Three arenas (Switchyard, Atrium, Crosslink), three opponent difficulties, and 2/3/4 minute competitive time limits.

## Fighter update — December 24, 2026

Choose one of three fighters directly in match setup, including before the first match. No unlocks or separate catalogue.

| Fighter | Shield | Pulse damage | Magazine | Active ability |
| --- | ---: | ---: | ---: | --- |
| Striker | 100 | 24 | 30 | **Twin Pulse:** two pulses per trigger, one magazine charge and one energy cost; lasts 5 s, 16 s cooldown |
| Nova | 90 | 31 | 12 | **Pulse Charge:** targeted energy zone, 84 arena-unit radius, 0.75 s warning, distance-based effect up to 58 shield, 13 s cooldown |
| Bastion | 135 | 25 | 18 | **Barrier:** aimed temporary cover, 100 durability, expires after 7 s, 15 s cooldown |

Every fighter has distinct pulse emitter geometry, shield, movement speed, firing cadence and reload time. The charge is telegraphed on the field and minimap, only affects opposing agents in its radius and is blocked by cover. Barriers block both teams' movement, pass allied pulses and block rival pulses, are destructible by rivals, cannot overlap agents, permanent obstacles, spawn protection areas or relay centers, and trigger regeneration of the navigation grid and replanning when created or removed. Invalid placements do not consume cooldown. The player can see the proposed area or wall while aiming. Both teams receive one representative of each class in competitive modes. Normal and Hard bots can activate class abilities; Easy bots omit active abilities. Standard pulse energy and dash remain in the game. Reload is automatic at empty or manual with R; accuracy counts individual pulses, not triggers or ability hits.

## Controls

| Input | Action |
| --- | --- |
| WASD or arrow keys | Move |
| Mouse | Aim |
| Hold left click or Space | Emit pulses |
| Shift | Dash |
| Q or ability button | Activate selected fighter's ability in aim direction |
| R | Reload magazine |
| Esc | Pause |
| Touch move and aim sticks | Move and aim/emit pulses |
| Touch dash button | Dash |
| Touch ability button | Activate ability using last aim direction |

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

24 automated tests passed, including fighter selection, magazine and reload, paired pulses and cooldown, charge timing/radius/friendly protection, barrier collision/destruction/expiration/replanning, class-specific rejoin, AI ability use, and reachable spawn/relay geometry, wall and segment intersections, movement/dash constraints, energy and cooldown rules, shield depletion, tags, respawn, friendly pulse behavior, contested relays, relay rotation, game completion and reproducibility.

Updated autonomous-agent full Zone Control matches completed on all three arenas: Switchyard (Mint 100–94, 105.6 s), Atrium (Amber 100–59, 72.0 s), Crosslink (Amber 100–99, 106.6 s), using seed 13 and 120 s rounds. Pulse Match also completed for each fighter. These are sample deterministic test matches, not a statistical estimate of balance.

**Original-release desktop Chrome smoke test (December 23, 2026):** deployed GitHub Pages build passed start, WASD movement, mouse aiming and pulse, dash cooldown, successful player tag, agent disconnect and rejoin, live scoreboard and relay relocation, pause/resume, help, complete Zone Control match (Amber 100–0 after 47 s while the player was mostly idle), results and review, mode/arena/difficulty selection for Pulse Match and Practice, and settings persistence after reload. No game-origin warnings or errors were observed.

Scope: local single-player game with autonomous bots; no online multiplayer or server leaderboard. Responsive touch controls are implemented; actual mobile device testing is pending. The initial game rules, design, code and tests were generated with AI assistance for the LOWKEY LABS learning portfolio.

**Team barrier patch:** allied pulses and allied area effects pass through allied barriers; enemy pulses still damage them. Bot pulse line of sight and player aim preview use the same team-specific rule. The results dialog now offers **Change fighter / new match** alongside Review field and Rematch.
