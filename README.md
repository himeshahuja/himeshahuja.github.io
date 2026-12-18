<p align="center">
  <img src="public/favicon.svg" alt="" width="72">
</p>

<h1 align="center">Himesh Ahuja</h1>

<p align="center">My portfolio: a light, static page with every project, its live demo, and where I have worked.</p>

<p align="center">
  <a href="https://himeshahuja.github.io/"><img src="https://img.shields.io/badge/live_site-open-CDEB3B?style=flat-square&labelColor=1F3D2B" alt="Live site"></a>
  <img src="https://img.shields.io/badge/React-1F3D2B?style=flat-square" alt="React">
  <img src="https://img.shields.io/badge/TypeScript-1F3D2B?style=flat-square" alt="TypeScript">
  <img src="https://img.shields.io/badge/tests-4_passing-3A6B4A?style=flat-square" alt="4 tests passing">
</p>

<p align="center">
  <img src="docs/demo.gif" alt="The page scrolls from the hero, where a route draws across a grid of stars, through the grid of project cards to the experience list and the email link" width="100%">
</p>

## Usage

Open **https://himeshahuja.github.io/** and scroll.

- **Work:** one card per project, with a still from its demo, what it is, and a link that opens the live demo in a new tab (Limit Order Book links to its repo until its demo page is live).
- **Experience:** the jobs, newest first; the current one is marked in spark.
- **Contact:** the email link at the foot, with GitHub, the résumé and the transcript.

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

The page is built to load fast on a phone: plain HTML and CSS rendered by React, with no canvas, WebGL or scroll-driven animation.

- **Content** (`src/content.ts`): the projects and jobs are data; `src/Portfolio.tsx` renders them. Adding a project is one entry plus its poster.
- **Posters** (`public/work/<slug>.webp`): a still from each project's `docs/demo.gif`, 640x400 WebP at about 12 KB each, loaded lazily as the cards scroll in.
- **The hero drawing** is a static SVG: a jittered grid of stars joined to their neighbours and one route across it, which draws in once (and appears at once for visitors who prefer reduced motion). It is hidden on small screens.
- **Paper grain** is a 26 KB tiled PNG instead of a live SVG filter, so scrolling costs nothing.
- **Size:** about 71 KB of gzipped JavaScript (React) and 3 KB of CSS; the posters are about 150 KB in all and load as they come into view.

The design is Cardstock & Forest ([`DESIGN.md`](DESIGN.md)): cardstock for the hero, work and school, forest for experience, forest-deep for the foot. Spark marks the hero label and the current job.

### Checked

`npm test` runs `tests/content.test.ts`:

- Every project has a poster.
- Each link goes to the project's own GitHub Pages path (or its repo).
- Each card's title reads back to its slug word for word, as STANDARDS section 1 asks.
- Exactly one job, the last, is marked current.

All 4 tests pass.

## Development

```sh
npm install
npm run dev      # local dev server
npm test         # content checks
npm run build    # type check, then a production build in dist/
```

- The page is `src/Portfolio.tsx` and `src/index.css`; the projects and jobs are in `src/content.ts`. A new project needs an entry there and a 640x400 poster at `public/work/<slug>.webp`, taken from its demo GIF.
- The design system is in `src/design/`; the colour tokens are in `src/design/tokens.css`.
- The résumé and transcript PDFs live in `public/` and are served from the site root.
- Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages through [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
