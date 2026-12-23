# COLLISION

A complete, dependency-free turn-based physics arcade game for the browser. The aim is to send neutral cores through the opposing gate using three colored strikers, momentum and rebound angles.

**[Play Collision](https://345763457.github.io/lowkey-labs/games/collision/)**

## Play

- **Solo:** compete against a simulation-based computer opponent (three difficulties).
- **Local duel:** two players share one device and alternate turns.
- **Practice:** unlimited shots with no opponent turns.
- **Arenas:** Baseline (open field), Relay (central bumpers), Orbit (asymmetric obstacle layout).
- Choose 3, 5 or 7 points to win. A competitive match has up to 24 regular shots; a tie enters sudden death.
- Select a striker, pull it back and release, or adjust the angle and power and press Launch shot. On touchscreens, drag a striker or use the controls. Keyboard shortcuts are shown in the in-game guide.
- A white core crossing a gate scores for the team whose gate is at that end, irrespective of who struck it. Cores are returned to the arena after each turn. The game records shots, collisions, scoring and match results.
- Sound, trajectory guides and completed-turn checkpoints are stored locally in the browser. No account, external assets or network service is required.

## Architecture

- `engine.js` — deterministic fixed-step (120 Hz) circle physics, impulses, friction, rail and bumper collision, scoring and core respawns; also evaluates candidate AI moves using simulated outcomes.
- `ai-worker.js` — runs the computer's search off the interface thread; the game has a synchronous fallback.
- `game.js` — match state, controls, Canvas 2D rendering, original synthesized sound, history, local persistence and accessibility feedback.
- `index.html`, `styles.css` — responsive match dashboard, configuration, help, pause and results.
- `engine.test.cjs` — built-in Node test suite, no third-party dependencies.

## Run locally

From the repository root:

```sh
python -m http.server 8000
```

Open `http://localhost:8000/games/collision/`. HTTP is recommended to enable the Web Worker consistently.

```sh
node --test games/collision/engine.test.cjs
```

## Validation

12 automated physics/AI tests pass: deterministic simulation, collisions, rail and bumper rebounds, scoring, out-of-gate boundaries, core restoration, finite positions and legal AI selection. Three automated AI-vs-AI simulations reached the 5-point target: Baseline (5–4), Relay (5–3), Orbit (5–3).

Known scope: local play only (no online matchmaking or server leaderboard). AI is a deterministic search heuristic, not machine learning. Checkpoints are saved at the end of turns, not at intermediate physics frames. Native mobile device validation is pending.

## Development transparency

The original rules, visual design, implementation and initial automated tests were generated with AI assistance for the LOWKEY LABS learning portfolio. Future contributors should document their own design decisions, verification, changes and feedback accurately.
