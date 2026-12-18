# himeshahuja.github.io

Personal site of Himesh Ahuja, a computer science student at the University of Virginia.

The site is a galaxy drawn in Three.js. Every bright star is a node in a graph: click two stars and A* finds a path between them. Scrolling flies the camera along A* routes to ten small worlds, one per project, each built in code from what the project does. The route ends at a black hole.

**Live:** https://himeshahuja.github.io/

## Projects you can try in the browser

- [Map Pathfinder](https://himeshahuja.github.io/map-pathfinder/): A*, Dijkstra, BFS and more racing across real road networks
- [Neuro Drift](https://himeshahuja.github.io/neuro-drift/): cars with small neural networks that learn to race by evolution
- [Raft](https://himeshahuja.github.io/raft-consensus/): a Raft consensus cluster you can crash and partition, drawn message by message
- [AI Minesweeper](https://himeshahuja.github.io/ai-minesweeper/): Minesweeper with an AI that deduces safe moves
- [Wordle Solver](https://himeshahuja.github.io/wordle-solver/): picks each guess for the information its colours should reveal
- [2048 Solver](https://himeshahuja.github.io/2048-solver/): an expectimax AI that plays 2048
- [Load Balancer](https://himeshahuja.github.io/load-balancer/): six load-balancing algorithms routing live traffic to a pool of servers, with crashes, slowdowns and a latency comparison
- [Maze Generator and Solver](https://himeshahuja.github.io/maze-solver/): generates mazes and animates DFS, BFS and A* solving them
- [Rubik's Cube](https://himeshahuja.github.io/rubiks-cube/): a 3D cube to turn, scramble and solve

Also on the route: [Order Book](https://github.com/himeshahuja/LimitOrderBook), a C++ limit order book matching engine.

## Development

Built with React, TypeScript, Vite and Three.js. The 3D layer lives in `src/space/`: `Space.ts` runs the scene and the scroll-driven camera, `galaxy.ts` draws the stars, `graph.ts` holds the nearest-neighbour graph and A*, and `systems.ts` builds the ten project worlds and the black hole. The worlds are in the same order as the `projects` list in `src/Portfolio.tsx`.

```sh
npm install
npm run dev      # local dev server
npm test         # graph and search tests
npm run build    # type check, then a production build in dist/
```

The resume and transcript PDFs live in `public/` and are served from the site root.

## Deployment

Every push to `main` runs the tests, builds the site and publishes it to GitHub Pages through [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml).
