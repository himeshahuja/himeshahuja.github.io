export const GITHUB = 'https://github.com/himeshahuja';
export const RESUME = '/HimeshAhujaResume.pdf';
export const TRANSCRIPT = '/HimeshAhujaTranscript.pdf';
export const EMAIL = 'himesh.d.ahuja@gmail.com';
export const MAIL = `mailto:${EMAIL}?subject=${encodeURIComponent('Hello from your site')}`;

export interface Project {
  /** The repo name, which is also the GitHub Pages path and the poster's file name. */
  slug: string;
  title: string;
  text: string;
  verb: string;
  /** The live demo, or the repo when there is none yet. */
  href: string;
  tags: string[];
}

const site = (slug: string) => `https://himeshahuja.github.io/${slug}/`;

export const projects: Project[] = [
  { slug: 'map-pathfinder', title: 'Map Pathfinder', text: 'Nine search algorithms racing across real streets, anywhere on the map.', verb: 'Race the algorithms', href: site('map-pathfinder'), tags: ['TypeScript', 'Graphs'] },
  { slug: 'neuro-drift', title: 'Neuro Drift', text: 'Cars with tiny neural networks that learn to race by evolution.', verb: 'Race the champion', href: site('neuro-drift'), tags: ['TypeScript', 'Neuroevolution'] },
  { slug: 'raft-consensus', title: 'Raft Consensus', text: 'A consensus cluster you can crash, partition and watch recover.', verb: 'Crash a server', href: site('raft-consensus'), tags: ['Distributed systems'] },
  { slug: 'ai-minesweeper', title: 'AI Minesweeper', text: 'An AI that only makes moves it can prove are safe.', verb: 'Watch it play', href: site('ai-minesweeper'), tags: ['Logic', 'Probability'] },
  { slug: 'wordle-solver', title: 'Wordle Solver', text: 'A solver that picks each guess for what its colours should reveal.', verb: 'Watch it solve', href: site('wordle-solver'), tags: ['Information theory'] },
  { slug: '2048-solver', title: '2048 Solver', text: 'An expectimax AI that looks a few moves ahead and keeps its biggest tile in the corner.', verb: 'Watch it merge', href: site('2048-solver'), tags: ['Search', 'Heuristics'] },
  { slug: 'load-balancer', title: 'Load Balancer', text: 'Six routing algorithms, one slow server, and what each choice does to tail latency.', verb: 'Route the traffic', href: site('load-balancer'), tags: ['Systems', 'Simulation'] },
  { slug: 'maze-solver', title: 'Maze Solver', text: 'Carve a maze, then race DFS, BFS and A* through it.', verb: 'Carve a maze', href: site('maze-solver'), tags: ['Graphs'] },
  { slug: 'rubiks-cube', title: "Rubik's Cube", text: 'A 3D cube to turn by dragging, and a two-phase solver that finishes it in about 20 moves.', verb: 'Scramble it', href: site('rubiks-cube'), tags: ['Three.js', 'Search'] },
  { slug: 'limit-order-book', title: 'Limit Order Book', text: 'A C++ matching engine that fills orders by price, then by time.', verb: 'Read the engine', href: 'https://github.com/himeshahuja/limit-order-book', tags: ['C++', 'Finance'] },
  { slug: 'docker-load-test', title: 'Docker Load Test', text: 'A Go load tester that ramps traffic until a service breaks, running here in WebAssembly.', verb: 'Find the breaking point', href: site('docker-load-test'), tags: ['Go', 'WebAssembly'] },
  { slug: 'coach', title: 'Coach', text: 'C++ interview problems, compiled with clang and tested right in the browser.', verb: 'Solve LRU Cache', href: site('coach'), tags: ['C++', 'WebAssembly'] },
];

// Oldest first.
export const jobs = [
  { org: 'NT Concepts', role: 'Software engineer intern', when: 'May – Aug 2024', text: 'Real-time mapping features for a geospatial product.' },
  { org: 'Chandra Robot Autonomy Lab', role: 'Research assistant', when: 'Aug 2025 – Jun 2026', text: 'Navigation and path tracking for autonomous robots.' },
  { org: 'Noblis', role: 'Software engineer intern', when: 'Jan – Sep 2026', text: 'A secure, self-hosted platform for running open-weight LLMs.' },
  { org: 'Tesla', role: 'Software engineer intern', when: 'Sep 2026 – Now', text: 'Tools that connect test drivers’ feedback to vehicle telemetry.', now: true },
];
