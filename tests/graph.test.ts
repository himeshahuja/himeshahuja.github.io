import { describe, expect, it } from 'vitest';
import { astar, bfsGrid, buildGraph, rng } from '../src/space/graph';

// Random points in a cube, the way the galaxy scatters its navigable stars.
function cloud(n: number, seed: number) {
  const r = rng(seed);
  return Float32Array.from({ length: n * 3 }, () => r() * 40 - 20);
}

describe('star graph', () => {
  it('connects every star to every other', () => {
    const g = buildGraph(cloud(400, 1), 4, 4);
    for (const t of [17, 123, 399]) expect(astar(g, 0, t).path.length).toBeGreaterThan(1);
  });

  it('A* finds the shortest route', () => {
    const g = buildGraph(cloud(300, 2), 5, 4);
    const res = astar(g, 3, 250);
    let len = 0;
    for (let i = 1; i < res.path.length; i++) {
      const a = res.path[i - 1], b = res.path[i];
      len += Math.hypot(g.pos[a * 3] - g.pos[b * 3], g.pos[a * 3 + 1] - g.pos[b * 3 + 1], g.pos[a * 3 + 2] - g.pos[b * 3 + 2]);
    }
    expect(res.path[0]).toBe(3);
    expect(res.path.at(-1)).toBe(250);
    expect(len).toBeCloseTo(res.length, 3);
    // No edge offers a shortcut: every settled star's score is its true distance.
    for (const v of res.explored) {
      for (let o = g.start[v]; o < g.start[v + 1]; o++) {
        const j = g.nbr[o];
        if (g.state[j] === 2) expect(g.gScore[j]).toBeLessThanOrEqual(g.gScore[v] + g.w[o] + 1e-4);
      }
    }
  });
});

describe('maze search', () => {
  it('walks an open grid in the fewest steps', () => {
    const { path } = bfsGrid(5, 5, 0, 24, () => true);
    expect(path.length).toBe(9);
  });

  it('finds nothing when walls cut the goal off', () => {
    // Only moves within the top row are open.
    const { path } = bfsGrid(4, 4, 0, 15, (a, b) => a < 4 && b < 4);
    expect(path).toEqual([]);
  });
});

describe('rng', () => {
  it('repeats for a seed', () => {
    const a = rng(9), b = rng(9);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
