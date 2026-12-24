# Triad Chess

An original three-player annular chess variant. Play one kingdom against two local computer opponents. No server, sign-in or dependencies needed.

## Rules

- Three kingdoms, 16 pieces each, 168 playable cells arranged in six rings. Movement follows radial and angular files; rings wrap around, while the two outer rings have gaps between camps.
- Each turn, roll a six-sided die to reveal an optional ability. Choose a normal legal move or a legal ability move, never both. No ability directly captures an opponent. Every move must leave your king out of check from both rivals.
- 1 **Aegis** — move a non-king without capturing; that piece cannot be captured until your next turn.
- 2 **Relay** — exchange adjacent friendly non-king pieces.
- 3 **Vault** — leap a non-pawn, non-king piece over an occupied adjacent square to an empty square two steps away.
- 4 **Drift** — move a pawn one square sideways or outward into an empty square.
- 5 **Pivot** — knight, bishop or rook may step to an adjacent empty square unavailable through ordinary movement.
- 6 **Recall** — return a non-pawn, non-king piece to an empty spot in its own camp on the same angular file.
- Pawns advance inward, may advance twice on their first move, capture diagonally inward, and promote automatically to queen at the innermost ring. No castling or en passant in this variant.
- Checkmate removes a kingdom's pieces. Stalemate passes the turn. Last surviving kingdom wins. Three-way consecutive passes, 90 quiet turns or 240 total turns trigger a draw.
- Difficulty: Easy (varied evaluation), Normal (strongest static evaluation), Hard (checks potential opponent captures for top candidate moves). Bots are heuristics, not exhaustive chess solvers.

## Run locally

Serve the portfolio root with `python -m http.server 8000`, then open `http://localhost:8000/games/triad-chess/`. Choose a colour, difficulty and first player. Click Roll, select a piece, then a highlighted destination. Toggle Use ability to show legal special moves. The active match is saved locally.

## Tests

`node --test games/triad-chess/engine.test.cjs`

Includes rules, all six abilities, king safety, elimination, persistence and complete seeded bot games.
