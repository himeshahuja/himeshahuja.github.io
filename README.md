<p align="center">
  <img src="public/favicon.svg" alt="" width="72">
</p>

<h1 align="center">Himesh Ahuja</h1>

<p align="center">My portfolio: a galaxy you fly through, with one small world for each project and a path-finding search in every star.</p>

<p align="center">
  <a href="https://himeshahuja.github.io/"><img src="https://img.shields.io/badge/live_site-open-CDEB3B?style=flat-square&labelColor=1F3D2B" alt="Live site"></a>
  <img src="https://img.shields.io/badge/React-1F3D2B?style=flat-square" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-1F3D2B?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/Three.js-1F3D2B?style=flat-square" alt="Three.js">
  <img src="https://img.shields.io/badge/tests-5_passing-3A6B4A?style=flat-square" alt="5 tests passing">
</p>

<p align="center">
  <img src="docs/demo.gif" alt="Two clicks on the galaxy send A* between two stars and the route draws in spark; scrolling then flies the camera along the arm past the Map Pathfinder planet, the Neuro Drift circuit, the Raft ring and the Minesweeper board to the Wordle board, where CRANE and PILOT are typed and turn, then on past the Load Balancer to the experience route and the black hole beside the University of Virginia card" width="100%">
</p>

## Usage

Open **https://himeshahuja.github.io/** and scroll.

- **Find a path:** in the opening galaxy, click (or tap) one star and then another. A* searches the star graph from the first to the second; the stars it explores light up, then the route it found draws in spark. Left alone, it picks a route of its own every few seconds.
- **Fly through the work:** scrolling holds the work section in place and flies the camera along A* routes from one project world to the next. The list on the left jumps straight to any project; the arrow beside each opens its live demo.
- **Play Wordle:** at the Wordle Solver world, type on your keyboard or the on-screen one. The ring of points around the board is every possible answer; each guess puts out the ones its colours rule out.
- **Experience and contact:** past the work, the experience route runs to the current job, and the page ends at a black hole beside the school and the email link.

### Projects

| Project | What it is |
|---|---|
| [Map Pathfinder](https://himeshahuja.github.io/map-pathfinder/) | A*, Dijkstra, BFS and more racing across real road networks |
| [Neuro Drift](https://himeshahuja.github.io/neuro-drift/) | Cars with small neural networks that learn to race by evolution |
| [Raft Consensus](https://himeshahuja.github.io/raft-consensus/) | A Raft cluster you can crash and partition, drawn message by message |
| [AI Minesweeper](https://himeshahuja.github.io/ai-minesweeper/) | Minesweeper with an AI that only makes moves it can prove are safe |
| [Wordle Solver](https://himeshahuja.github.io/wordle-solver/) | Picks each guess for the information its colours should reveal |
| [2048 Solver](https://himeshahuja.github.io/2048-solver/) | An expectimax AI that plays 2048 |
| [Load Balancer](https://himeshahuja.github.io/load-balancer/) | Six routing algorithms, one slow server, and what each does to tail latency |
| [Maze Solver](https://himeshahuja.github.io/maze-solver/) | Carves mazes and races DFS, BFS and A* through them |
| [Rubik's Cube](https://himeshahuja.github.io/rubiks-cube/) | A 3D cube to turn by dragging, with a Kociemba two-phase solver |
| [Limit Order Book](https://github.com/himeshahuja/limit-order-book) | A C++ matching engine that fills orders by price, then by time |
| [Docker Load Test](https://himeshahuja.github.io/docker-load-test/) | A Go load tester that ramps traffic until a service breaks, run in WebAssembly |
| [Coach](https://himeshahuja.github.io/coach/) | C++ interview problems, compiled with clang and tested in the browser |

## Implementation

The page is two layers: a fixed Three.js canvas behind everything, and ordinary HTML on top. The camera is driven by the scroll position, so the words lead and the 3D follows.

- **The galaxy** (`src/space/galaxy.ts`) is a barred spiral of about 140,000 points: two logarithmic arms at a 19° pitch, a bulge, star-forming knots and a faint haze, all drawn by one point shader with additive blending. Stars are cardstock tones on a forest-deep sky; knots and haze are moss.
- **The star graph** (`src/space/graph.ts`): 2,200 of the stars, plus one node per project world, are joined to their nearest neighbours. The hero's click-to-route and the tour between worlds both run A* on this graph with straight-line distance as the heuristic. `SignalPoints` lights each explored star in turn and then the route in spark.
- **The tour** (`src/space/Space.ts`): the twelve worlds sit along one arm, spiralling in toward the core. The camera rides a smoothed copy of the A* route between neighbouring worlds, framed on the right-hand view of the work section, then swings out to an edge-on view of the galaxy under the experience route and on to the black hole.
- **The worlds** (`src/space/systems.ts`) are each built in code from what the project does: a planet of roads with A* between cities, a circuit of evolving cars, a five-server Raft ring whose leader keeps crashing, a Minesweeper board solved by deduction, a playable Wordle board, a self-playing 2048 board, a load balancer with one slow server, a maze carved by DFS and flooded by BFS, a turning Rubik's cube, a live limit order book, load levels climbing to a latency ceiling, and a C++ file typing in until its tests pass. Their colours match each project's own page.
- **The black hole** is a particle disk with the lensed image of its far side wrapped round the shadow, and a spark photon ring.

The design is Cardstock & Forest ([`DESIGN.md`](DESIGN.md)): the words sit on cardstock panels, the sky is forest-deep, the type is Jost 200/300, and paper grain lies over the whole screen. Rendering uses no tone mapping or bloom, so the canvas shows the token colours exactly. Visitors who prefer reduced motion get still frames of each world, and on small screens the work list moves above the view.

### Checked

`npm test` runs `tests/graph.test.ts`:

- The star graph connects every star to every other.
- A* returns a route that starts and ends at the right stars, whose length matches the edges walked, and that no edge can shorten.
- The maze world's grid search walks an open grid in the fewest steps and finds nothing when walls cut the goal off.
- The seeded random numbers repeat for a seed.

All 5 tests pass.

## Development

```sh
npm install
npm run dev      # local dev server
npm test         # graph and search tests
npm run build    # type check, then a production build in dist/
```

- The 3D layer lives in `src/space/`; the page is `src/Portfolio.tsx` and `src/index.css`. The worlds in `WORLDS` are in the same order as the `projects` list.
- The design system is in `src/design/`; the colour tokens are in `src/design/tokens.css`.
- The résumé and transcript PDFs live in `public/` and are served from the site root.
- Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages through [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
