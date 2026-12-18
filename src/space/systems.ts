import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
import { astar, bfsGrid, buildGraph, rng } from './graph';
import { SignalPoints } from './galaxy';
import { ANSWERS, OTHERS } from './words';

// Each project is a small world built from what the project does. Every
// builder returns a World; t is seconds, and a reduced-motion visit passes one
// fixed t. A world with face(camera) is turned to the camera even when nothing
// else moves.

export interface World {
  group: THREE.Group;
  radius: number;
  update(t: number, dt: number, camera?: THREE.Camera): void;
  /** Runs the simulation ahead, so a still frame shows it mid-flow. */
  warm?(seconds: number): void;
  face?(camera?: THREE.Camera): void;
  dispose?(): void;
  /** The Wordle world is playable from the page. */
  game?: WordleGame;
  onChange?: ((state: WordleState) => void) | null;
}

// Cardstock & Forest: the same few colours as every project page.
export const C = {
  card: '#E8DFCB', light: '#F1EBDB', deep: '#D8CCB0', soft: '#B9BDA8',
  ink: '#14291D', inkSoft: '#3F5144',
  forest: '#1F3D2B', forestDeep: '#12261A', mid: '#2B5339', moss: '#3A6B4A',
  spark: '#CDEB3B',
};
const FONT = '400 {px}px Jost, "Helvetica Neue", Arial, sans-serif';
const font = (px: number) => FONT.replace('{px}', String(px));

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut = (p: number) => 1 - Math.pow(1 - clamp(p), 3);
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const std = (color: THREE.ColorRepresentation, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.15, ...extra });
const glow = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

// Map Pathfinder: a planet wrapped in roads, with A* racing between two cities.
export function mapWorld(): World {
  const group = new THREE.Group();
  const R = 2.1;
  group.add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 48), std(C.forest, { roughness: 0.85 })));

  const N = 480, rand = rng(5);
  const pts = new Float32Array(N * 3);
  const v = new THREE.Vector3();
  const golden = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - ((i + 0.5) / N) * 2, rr = Math.sqrt(1 - y * y), th = i * golden;
    v.set(Math.cos(th) * rr + (rand() - 0.5) * 0.09, y + (rand() - 0.5) * 0.09, Math.sin(th) * rr + (rand() - 0.5) * 0.09);
    v.setLength(R * 1.004).toArray(pts, i * 3);
  }
  const graph = buildGraph(pts, 4, 0.5);

  // Points along the surface between two cities, so roads hug the globe.
  const arc = (a: number, b: number, steps: number, lift: number, out: number[]) => {
    const A = new THREE.Vector3().fromArray(pts, a * 3), B = new THREE.Vector3().fromArray(pts, b * 3);
    for (let s = 0; s <= steps; s++) out.push(...A.clone().lerp(B, s / steps).setLength(R * lift).toArray());
  };
  const roads = [];
  for (let e = 0; e < graph.edges.length; e += 2) {
    const seg: number[] = [];
    arc(graph.edges[e], graph.edges[e + 1], 3, 1.004, seg);
    for (let s = 0; s < seg.length - 3; s += 3) roads.push(...seg.slice(s, s + 6));
  }
  group.add(new LineSegments2(
    new LineSegmentsGeometry().setPositions(roads),
    new LineMaterial({ color: C.moss, linewidth: 1.1, transparent: true, opacity: 0.95 }),
  ));
  const cities = new SignalPoints(pts, { size: 0.07, idle: C.soft, seen: C.light, path: C.spark, idleAlpha: 0.75, near: 0.4 });
  group.add(cities);

  const routeMat = new LineMaterial({ color: C.spark, linewidth: 3.2 });
  let route: Line2 | null = null, segs = 0, cycle = -1;
  const P = 6.5;
  const plan = (k: number) => {
    const r = rng(k * 13 + 3);
    let s: number, t: number;
    for (;;) {
      s = (r() * N) | 0; t = (r() * N) | 0;
      const d = pts[s * 3] * pts[t * 3] + pts[s * 3 + 1] * pts[t * 3 + 1] + pts[s * 3 + 2] * pts[t * 3 + 2];
      if (d < -0.25 * R * R) break;
    }
    const res = astar(graph, s, t);
    cities.unmark();
    const step = 1.6 / res.explored.length;
    cities.mark(res.explored, 1, 0.3, step);
    cities.mark(res.path, 2, 1.9, 0.6 / res.path.length);
    const line: number[] = [];
    for (let i = 0; i < res.path.length - 1; i++) {
      const seg: number[] = [];
      arc(res.path[i], res.path[i + 1], 4, 1.014, seg);
      line.push(...(i ? seg.slice(3) : seg));
    }
    if (route) { group.remove(route); route.geometry.dispose(); }
    route = new Line2(new LineGeometry().setPositions(line), routeMat);
    segs = line.length / 3 - 1;
    group.add(route);
  };

  return {
    group, radius: 2.6,
    update(t) {
      group.rotation.y = t * 0.07;
      const k = Math.floor(t / P), tau = t - k * P;
      if (k !== cycle) { cycle = k; plan(k); }
      cities.material.uniforms.uTime.value = tau;
      route!.geometry.instanceCount = Math.floor(easeOut((tau - 1.9) / 0.9) * segs);
    },
  };
}

// Raft: five servers on a ring. The leader sends heartbeats; every term it
// crashes, a follower times out, asks for votes and takes over.
export function raftWorld(): World {
  const group = new THREE.Group();
  const ring = 2.25;
  group.add(new THREE.Mesh(new THREE.TorusGeometry(ring, 0.014, 8, 200), glow(C.moss)).rotateX(Math.PI / 2));

  const nodes: THREE.Mesh<THREE.SphereGeometry, THREE.MeshStandardMaterial>[] = [], home: THREE.Vector3[] = [];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.36, 40, 28), std(C.card, { roughness: 0.5 }));
    home.push(new THREE.Vector3(Math.cos(a) * ring, 0, Math.sin(a) * ring));
    m.position.copy(home[i]);
    nodes.push(m);
    group.add(m);
  }
  // The leader stands on a spark ring.
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 64).rotateX(Math.PI / 2), glow(C.spark));
  group.add(halo);

  // The replicated log, a stack of entries at the centre.
  const LOG = 9;
  const log = new THREE.InstancedMesh(new RoundedBoxGeometry(0.62, 0.07, 0.62, 2, 0.02), std(C.deep, { roughness: 0.6 }), LOG);
  group.add(log);

  const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 12, 8), glow('#ffffff'), 24);
  group.add(packets);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const cBeat = new THREE.Color(C.light), cVote = new THREE.Color(C.soft);
  const colLead = new THREE.Color(C.light), colFollow = new THREE.Color(C.deep), colDown = new THREE.Color(C.inkSoft);
  const P = 9;

  return {
    group, radius: 2.9,
    update(t) {
      group.rotation.y = t * 0.06;
      const k = Math.floor(t / P), tau = t - k * P;
      const L = (k * 2) % 5, C = (k * 2 + 2) % 5, prevL = (((k - 1) * 2) % 5 + 5) % 5;
      const leader = tau < 6 ? L : tau >= 8 ? C : -1;
      const down = tau >= 6 ? L : k > 0 && tau < 0.8 ? prevL : -1;
      const cand = tau >= 7.2 && tau < 8 ? C : -1;

      nodes.forEach((n, i) => {
        n.position.copy(home[i]).setY(Math.sin(t * 1.3 + i * 1.7) * 0.07);
        const mat = n.material;
        let sc = 1;
        if (i === down) { mat.color.copy(colDown); sc = 0.74; }
        else if (i === leader) { mat.color.copy(colLead); sc = 1.3; }
        else { mat.color.copy(colFollow); if (i === cand) sc = 1 + 0.12 * Math.abs(Math.sin(t * 9)); }
        n.scale.setScalar(sc);
      });
      if (leader >= 0) { halo.visible = true; halo.position.copy(nodes[leader].position).setY(nodes[leader].position.y - 0.42); } else halo.visible = false;

      let m = 0;
      const send = (from: number, to: number, p: number, col: THREE.Color) => {
        if (p < 0 || p > 1 || m >= 24) return;
        const a = nodes[from].position, b = nodes[to].position;
        p3.copy(a).lerp(b, p).multiplyScalar(1 - Math.sin(p * Math.PI) * 0.35);
        p3.y += Math.sin(p * Math.PI) * 0.5;
        packets.setMatrixAt(m, m4.compose(p3, q, s3.setScalar(1)));
        packets.setColorAt(m, col);
        m++;
      };
      if (leader >= 0) {
        const t0 = leader === L ? 0 : 8;
        const j = Math.floor((tau - t0) / 0.75);
        for (const jj of [j - 1, j]) {
          if (jj < 0) continue;
          for (let i = 0; i < 5; i++) if (i !== leader && i !== down) send(leader, i, (tau - t0 - jj * 0.75) / 0.5, cBeat);
        }
      }
      if (tau >= 7.2 && tau < 7.6) for (let i = 0; i < 5; i++) if (i !== C && i !== L) send(C, i, (tau - 7.2) / 0.4, cVote);
      if (tau >= 7.6 && tau < 8) for (let i = 0; i < 5; i++) if (i !== C && i !== L) send(i, C, (tau - 7.6) / 0.4, cVote);
      packets.count = m;
      packets.instanceMatrix.needsUpdate = true;
      if (packets.instanceColor) packets.instanceColor.needsUpdate = true;

      const entries = 2 + (Math.floor(t / 1.5) % (LOG - 1));
      for (let i = 0; i < LOG; i++) {
        p3.set(0, -0.45 + i * 0.1, 0);
        log.setMatrixAt(i, m4.compose(p3, q, s3.setScalar(i < entries ? 1 : 0.0001)));
      }
      log.instanceMatrix.needsUpdate = true;
    },
  };
}

// AI Minesweeper: a floating board. The first click floods open, then the AI
// flags what it can prove is a mine and opens what it can prove is safe.
export function mineWorld(): World {
  const group = new THREE.Group();
  const N = 9, S = 0.48, half = ((N - 1) * S) / 2;
  const base = new THREE.Mesh(new RoundedBoxGeometry(N * S + 0.3, 0.14, N * S + 0.3, 2, 0.06), std(C.forest));
  base.position.y = -0.16;
  group.add(base);

  const tiles = new THREE.InstancedMesh(new RoundedBoxGeometry(0.43, 0.16, 0.43, 2, 0.035), std('#ffffff', { roughness: 0.5 }), N * N);
  group.add(tiles);
  const flags = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.3, 14).translate(0, 0.15, 0), std(C.spark, { emissive: C.spark, emissiveIntensity: 0.35 }), 24);
  group.add(flags);

  const digitColours = [C.moss, C.forest, C.ink, C.ink, C.ink, C.ink, C.ink, C.ink];
  const digitMats = digitColours.map((c, i) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 128;
    const x = cv.getContext('2d')!;
    x.fillStyle = c;
    x.font = font(96);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText(String(i + 1), 64, 70);
    const tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false });
  });
  const digitGeo = new THREE.PlaneGeometry(0.36, 0.36).rotateX(-Math.PI / 2);
  let digits: THREE.Mesh[] = [];

  const nbs = (c: number) => {
    const x = c % N, y = (c / N) | 0, out: number[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < N && ny < N) out.push(ny * N + nx);
    }
    return out;
  };

  let revealAt = new Float32Array(0), flagAt = new Float32Array(0), num = new Uint8Array(0), cycle = -1;
  const P = 10;
  const plan = (k: number) => {
    const r = rng(k * 31 + 7);
    const start = ((2 + r() * 5) | 0) * N + ((2 + r() * 5) | 0);
    const safe = new Set([start, ...nbs(start)]);
    const mine = new Uint8Array(N * N);
    for (let placed = 0; placed < 12;) {
      const c = (r() * N * N) | 0;
      if (!mine[c] && !safe.has(c)) { mine[c] = 1; placed++; }
    }
    num = new Uint8Array(N * N);
    for (let c = 0; c < N * N; c++) num[c] = nbs(c).filter((n) => mine[n]).length;
    revealAt = new Float32Array(N * N).fill(Infinity);
    flagAt = new Float32Array(N * N).fill(Infinity);
    let time = 0.6;
    const open = (c: number) => {
      const q = [c];
      while (q.length) {
        const v = q.shift()!;
        if (revealAt[v] < Infinity) continue;
        revealAt[v] = time; time += 0.022;
        if (num[v] === 0) for (const n of nbs(v)) if (revealAt[n] === Infinity && !mine[n]) q.push(n);
      }
    };
    open(start);
    for (let changed = true; changed;) {
      changed = false;
      for (let c = 0; c < N * N; c++) {
        if (revealAt[c] === Infinity || !num[c]) continue;
        const around = nbs(c);
        const hidden = around.filter((n) => revealAt[n] === Infinity && flagAt[n] === Infinity);
        const flagged = around.filter((n) => flagAt[n] < Infinity).length;
        if (!hidden.length) continue;
        if (hidden.length + flagged === num[c]) {
          for (const h of hidden) { flagAt[h] = time; time += 0.16; }
          changed = true;
        } else if (flagged === num[c]) {
          time += 0.12;
          for (const h of hidden) open(h);
          changed = true;
        }
      }
    }
    // Fit the whole game into the cycle.
    const end = Math.max(...[...revealAt, ...flagAt].filter((x) => x < Infinity));
    if (end > 7.4) {
      const f = 7.4 / end;
      for (let c = 0; c < N * N; c++) { revealAt[c] *= f; flagAt[c] *= f; }
    }
    for (const d of digits) group.remove(d);
    digits = [];
    for (let c = 0; c < N * N; c++) {
      if (!num[c] || revealAt[c] === Infinity) continue;
      const d = new THREE.Mesh(digitGeo, digitMats[num[c] - 1]);
      d.position.set((c % N) * S - half, 0.012, ((c / N) | 0) * S - half);
      d.userData.cell = c;
      digits.push(d);
      group.add(d);
    }
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  const raised = new THREE.Color(C.light), sunk = new THREE.Color(C.deep), col = new THREE.Color();

  return {
    group, radius: 3.0,
    update(t) {
      group.rotation.y = Math.sin(t * 0.18) * 0.35;
      const k = Math.floor(t / P), tau = t - k * P;
      if (k !== cycle) { cycle = k; plan(k); }
      let f = 0;
      for (let c = 0; c < N * N; c++) {
        const open = easeOut((tau - revealAt[c]) / 0.2);
        const x = (c % N) * S - half, z = ((c / N) | 0) * S - half;
        p3.set(x, -0.08 * open, z);
        tiles.setMatrixAt(c, m4.compose(p3, q, s3.set(1, 1 - open * 0.55, 1)));
        tiles.setColorAt(c, col.copy(raised).lerp(sunk, open));
        if (tau >= flagAt[c] && f < 24) {
          const pop = easeOut((tau - flagAt[c]) / 0.25);
          p3.set(x, 0.08, z);
          flags.setMatrixAt(f++, m4.compose(p3, q, s3.setScalar(pop)));
        }
      }
      flags.count = f;
      tiles.instanceMatrix.needsUpdate = true;
      tiles.instanceColor!.needsUpdate = true;
      flags.instanceMatrix.needsUpdate = true;
      for (const d of digits) d.visible = tau >= revealAt[d.userData.cell] + 0.1;
    },
  };
}

// Wordle Solver: a game of Wordle to play. The answer is drawn at random
// before the first key. Around the board orbit all the possible answers, one
// point each; a guess's colours put out the ones that no longer fit.

/** What the page needs to draw the on-screen keyboard. */
export interface WordleState {
  /** The best colour each letter has earned: 0 gray, 1 yellow, 2 green. */
  keys: Record<string, number>;
  over: 'won' | 'lost' | null;
  answer: string | null;
  guesses: number;
}

export interface WordleGame {
  type(ch: string): void;
  back(): void;
  enter(): void;
  /** True while Enter belongs to the game: a guess is under way, or it is over. */
  readonly wants: boolean;
}

interface Tile { pivot: THREE.Group; box: THREE.Mesh<RoundedBoxGeometry, THREE.MeshStandardMaterial>; face: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; x: number; ch: string }
interface Row { word: string; colours: number[]; at: number }

// The colours `guess` gets against `answer`: 0 gray, 1 yellow, 2 green.
// Greens are settled first; each yellow then uses up one unmatched letter.
function colour(guess: string, answer: string) {
  const out = [0, 0, 0, 0, 0], spare: Record<string, number> = {};
  for (let k = 0; k < 5; k++) {
    if (guess[k] === answer[k]) out[k] = 2;
    else spare[answer[k]] = (spare[answer[k]] || 0) + 1;
  }
  for (let k = 0; k < 5; k++) if (!out[k] && spare[guess[k]]) { spare[guess[k]]--; out[k] = 1; }
  return out;
}

const WORDLE_VERT = /* glsl */ `
  attribute float aSize;
  attribute vec4 aTint;
  uniform float uScale;
  uniform float uMax;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = min(uMax, aSize * uScale / -mv.z);
    vColor = aTint.rgb;
    vAlpha = aTint.a;
    gl_Position = projectionMatrix * mv;
  }
`;
const WORDLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor, (exp(-d * d * 9.0) + exp(-d * d * 2.2) * 0.4) * vAlpha);
  }
`;

export function wordleWorld({ still = false } = {}): World {
  const group = new THREE.Group();
  const board = new THREE.Group();
  board.rotation.order = 'YXZ';
  group.add(board);

  const ROWS = 6, COLS = 5, S = 0.6, N = ANSWERS.length;
  const STAGGER = 0.11, FLIP = 0.34, SHOWN = 4 * STAGGER + FLIP; // a row's colours are all up after SHOWN
  const allowed = new Set([...ANSWERS, ...OTHERS]);
  const blank = new THREE.Color(C.mid), typed = new THREE.Color(C.light);
  // Absent, present, correct: the same order the project page uses.
  const shades = [new THREE.Color(C.deep), new THREE.Color(C.moss), new THREE.Color(C.forest)];
  const tileGeo = new RoundedBoxGeometry(0.53, 0.53, 0.14, 3, 0.05);
  const faceGeo = new THREE.PlaneGeometry(0.42, 0.42);
  const letters = new Map<string, THREE.CanvasTexture>();
  const letter = (ch: string) => {
    if (!letters.has(ch)) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const x = cv.getContext('2d')!;
      x.fillStyle = '#ffffff';
      x.font = font(90);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(ch.toUpperCase(), 64, 70);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      letters.set(ch, tex);
    }
    return letters.get(ch)!;
  };

  const tiles: Tile[] = [];
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
    const pivot = new THREE.Group();
    const x = (c - (COLS - 1) / 2) * S;
    pivot.position.set(x, ((ROWS - 1) / 2 - r) * S, 0);
    const box = new THREE.Mesh(tileGeo, std('#ffffff', { roughness: 0.45, emissive: '#000000' }));
    const face = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ color: C.card, transparent: true, toneMapped: false, depthWrite: false }));
    face.position.z = 0.072;
    face.visible = false;
    pivot.add(box, face);
    board.add(pivot);
    tiles.push({ pivot, box, face, x, ch: '' });
  }

  // The answers: a ring of points around the board.
  const pos = new Float32Array(N * 3), tint = new Float32Array(N * 4), size = new Float32Array(N);
  const ring = new Float32Array(N * 4); // angle, radius, height, speed
  const out = new Float32Array(N);      // 0 still possible, 1 ruled out; eased every frame
  const alive = new Uint8Array(N).fill(1);
  const seedRing = rng(2309);
  for (let i = 0; i < N; i++) {
    const u = seedRing();
    ring[i * 4] = seedRing() * Math.PI * 2;
    ring[i * 4 + 1] = 2.75 + u * u * 1.5 + seedRing() * 0.25;
    ring[i * 4 + 2] = (seedRing() - 0.5) * (0.22 + u * 0.5);
    ring[i * 4 + 3] = 0.16 + seedRing() * 0.1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aTint', new THREE.BufferAttribute(tint, 4));
  geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 400 }, uMax: { value: 26 } },
    vertexShader: WORDLE_VERT, fragmentShader: WORDLE_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  mat.userData = { maxPx: 26 };
  const cloud = new THREE.Points(geo, mat);
  cloud.frustumCulled = false;
  cloud.rotation.set(0.16, 0, -0.1);
  group.add(cloud);

  // The game. Times are in the world's clock (`now`), so the board animates
  // from the moment of each key.
  let now = 0, answer = 0, rows: Row[] = [], cur = '', keyAt: number[] = [], shakeAt = -9, clearAt = -9, over: WordleState['over'] = null, left = N, pending = 0;
  const keys: Record<string, number> = {};
  const world: World = { group, radius: 3.1, onChange: null, update: () => {} };
  const state = (): WordleState => ({ keys: { ...keys }, over, answer: over ? ANSWERS[answer] : null, guesses: rows.length });
  const tell = () => world.onChange?.(state());
  const deal = () => {
    answer = (Math.random() * N) | 0;
    rows = []; cur = ''; keyAt = []; over = null; left = N;
    alive.fill(1);
    for (const k in keys) delete keys[k];
    clearAt = now;
    clearTimeout(pending);
    tell();
  };
  const busy = () => rows.length > 0 && !still && now < rows[rows.length - 1].at + SHOWN;

  world.game = {
    type(ch: string) {
      if (over || busy() || cur.length >= COLS) return;
      keyAt[cur.length] = now;
      cur += ch;
    },
    back() {
      if (!over && !busy()) cur = cur.slice(0, -1);
    },
    enter() {
      if (busy()) return;
      if (over) { deal(); return; }
      if (cur.length < COLS || !allowed.has(cur)) { shakeAt = now; return; }
      const colours = colour(cur, ANSWERS[answer]);
      rows.push({ word: cur, colours, at: now });
      left = 0;
      for (let i = 0; i < N; i++) {
        if (alive[i] && colour(cur, ANSWERS[i]).join('') !== colours.join('')) alive[i] = 0;
        left += alive[i];
      }
      const word = cur, won = cur === ANSWERS[answer];
      cur = ''; keyAt = [];
      // The keys take their colours, and the game its result, once the tiles have turned.
      pending = window.setTimeout(() => {
        for (let k = 0; k < COLS; k++) keys[word[k]] = Math.max(keys[word[k]] ?? 0, colours[k]);
        if (won) over = 'won';
        else if (rows.length === ROWS) over = 'lost';
        tell();
      }, still ? 0 : SHOWN * 1000);
    },
    // True while Enter belongs to the game: a guess is under way, or it is over.
    get wants() { return !!over || cur.length > 0; },
  };

  const dim = new THREE.Color(C.card), lit = new THREE.Color(C.spark), col = new THREE.Color();
  const pale = new THREE.Color(C.card), ink = new THREE.Color(C.ink);
  const v = new THREE.Vector3();
  let yaw = 0, won = 0;

  // The board turns to whoever is looking.
  const face = (camera?: THREE.Camera) => {
    if (!camera || !group.parent) return;
    group.parent.worldToLocal(camera.getWorldPosition(v)).sub(group.position);
    yaw = Math.atan2(v.x, v.z);
    board.rotation.set(-Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.55, yaw, 0);
  };

  world.face = face;
  world.update = (t, dt, camera) => {
    now = t;
    face(camera);
    if (!still) board.rotation.y = yaw + Math.sin(t * 0.35) * 0.1;
    const last = rows.length - 1;
    const solvedAt = last >= 0 && rows[last].word === ANSWERS[answer] ? rows[last].at + SHOWN : Infinity;
    const deal01 = still ? 1 : clamp((t - clearAt) / 0.3);
    const shake = still ? 0 : Math.sin((t - shakeAt) * 42) * 0.07 * (1 - clamp((t - shakeAt) / 0.4));

    tiles.forEach((tile, i) => {
      const r = (i / COLS) | 0, c = i % COLS, row = rows[r];
      let flip = Math.cos((deal01 * Math.PI) / 2) * (Math.PI / 2), shade = blank, lit = 0, ch = '', pop = 1, x = tile.x, z = 0;
      if (row) {
        const p = still ? 1 : clamp((t - row.at - c * STAGGER) / FLIP);
        ch = row.word[c];
        flip = Math.sin(Math.PI * p) * (Math.PI / 2);
        shade = p >= 0.5 ? shades[row.colours[c]] : typed;
        lit = p >= 0.5 && row.colours[c] ? 1 : 0;
        // The solved row takes a bow.
        if (r === last && !still) z = 0.22 * Math.sin(Math.PI * clamp((t - solvedAt - c * 0.08) / 0.5));
      } else if (r === rows.length) {
        x += shake;
        if (c < cur.length) {
          ch = cur[c];
          shade = typed;
          if (!still) pop = 1 + 0.12 * Math.sin(Math.PI * clamp((t - keyAt[c]) / 0.16));
        }
      }
      tile.pivot.position.x = x;
      tile.pivot.position.z = z;
      tile.pivot.rotation.x = flip;
      tile.pivot.scale.setScalar(pop);
      tile.box.material.color.copy(shade);
      // Cardstock letters on moss and forest, ink ones on the light tiles.
      tile.face.material.color.copy(lit ? pale : ink);
      if (ch !== tile.ch) {
        tile.ch = ch;
        tile.face.visible = !!ch;
        if (ch) { tile.face.material.map = letter(ch); tile.face.material.needsUpdate = true; }
      }
    });

    // The fewer answers still standing, the brighter each one burns. The
    // ring changes only once the row's colours are up.
    const settled = !busy();
    const few = left >= N ? 0 : clamp(1 - Math.log2(Math.max(left, 1)) / 8);
    const ease = still ? 1 : Math.min(1, dt * 3.5);
    won += ((t >= solvedAt ? 1 : 0) - won) * (still ? 1 : Math.min(1, dt * 5));
    for (let i = 0; i < N; i++) {
      if (settled || alive[i]) out[i] += ((alive[i] ? 0 : 1) - out[i]) * ease;
      const gone = out[i];
      const a = ring[i * 4] + (still ? 0 : t * ring[i * 4 + 3]);
      const rad = ring[i * 4 + 1] + gone * 0.5;
      pos[i * 3] = Math.cos(a) * rad;
      pos[i * 3 + 1] = ring[i * 4 + 2] * (1 + gone * 0.8);
      pos[i * 3 + 2] = Math.sin(a) * rad;
      const mine = i === answer ? won : 0;
      col.copy(dim).lerp(lit, mine);
      tint[i * 4] = col.r; tint[i * 4 + 1] = col.g; tint[i * 4 + 2] = col.b;
      // An answer that no longer fits stays as dust, so the ring keeps its shape.
      const lift = settled ? few : 0;
      tint[i * 4 + 3] = lerp(0.55 + 0.45 * lift, 0.13, gone);
      size[i] = lerp(0.11 + 0.3 * lift, 0.07, gone) + mine * 0.35;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.aTint.needsUpdate = true;
    geo.attributes.aSize.needsUpdate = true;
  };

  world.dispose = () => clearTimeout(pending);
  deal();
  return world;
}

// 2048 Solver: a board that plays itself. Tiles slide and merge as the AI
// keeps its biggest tile in a corner; each round starts mid-game, so there is
// always something worth merging.
// Light cardstock for small tiles, through moss, to ink for 2048 and up.
const TILE_RAMP = ['#F1EBDB', '#D8CCB0', '#B1B497', '#899B7D', '#628363', '#3A6B4A', '#2B5339', '#1F3D2B', '#183222', '#12261A', '#14291D', '#14291D', '#14291D', '#14291D'];

type Board2048 = number[]; // 16 cells of ranks (0 empty, 1 is a 2, 2 is a 4, ...)
interface Slide { from: number; to: number; rank: number }
interface Placed { cell: number; rank: number; kind: 'stay' | 'merge' | 'spawn' }
interface Turn { slides: Slide[]; after: Placed[] }

// Cells along each line of a move, from the edge the tiles slide toward.
const LINES: number[][][] = [
  [0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => r * 4 + c)),        // left
  [0, 1, 2, 3].map((r) => [3, 2, 1, 0].map((c) => r * 4 + c)),        // right
  [0, 1, 2, 3].map((c) => [0, 1, 2, 3].map((r) => r * 4 + c)),        // up
  [0, 1, 2, 3].map((c) => [3, 2, 1, 0].map((r) => r * 4 + c)),        // down
];

function move2048(b: Board2048, dir: number) {
  const next: Board2048 = new Array(16).fill(0);
  const slides: Slide[] = [];
  const merged = new Set<number>();
  for (const line of LINES[dir]) {
    let at = 0, held = -1; // held: the cell of the last tile placed in this line, still free to merge
    for (const cell of line) {
      const v = b[cell];
      if (!v) continue;
      if (held >= 0 && next[line[held]] === v) {
        next[line[held]] = v + 1;
        merged.add(line[held]);
        slides.push({ from: cell, to: line[held], rank: v });
        held = -1;
      } else {
        next[line[at]] = v;
        slides.push({ from: cell, to: line[at], rank: v });
        held = at++;
      }
    }
  }
  const moved = slides.some((s) => s.from !== s.to);
  return { next, slides, merged, moved };
}

// The tiles should run down the board in a snake from the top-left corner.
const SNAKE = [15, 14, 13, 12, 8, 9, 10, 11, 7, 6, 5, 4, 0, 1, 2, 3].map((k) => 4 ** (k / 3));
const score2048 = (b: Board2048) => {
  let s = 0, empty = 0;
  for (let i = 0; i < 16; i++) { s += SNAKE[i] * (b[i] ? 2 ** b[i] : 0); if (!b[i]) empty++; }
  return s * (1 + empty * 0.1);
};

function best2048(b: Board2048) {
  let pick = -1, top = -Infinity;
  for (let d = 0; d < 4; d++) {
    const { next, moved } = move2048(b, d);
    if (!moved) continue;
    // Average over where a new 2 could land.
    let sum = 0, n = 0;
    for (let i = 0; i < 16; i++) if (!next[i]) { next[i] = 1; sum += score2048(next); next[i] = 0; n++; }
    const s = n ? sum / n : score2048(next);
    if (s > top) { top = s; pick = d; }
  }
  return pick;
}

function spawn2048(b: Board2048, r: () => number) {
  const free = b.flatMap((v, i) => (v ? [] : [i]));
  if (!free.length) return -1;
  const cell = free[(r() * free.length) | 0];
  b[cell] = r() < 0.9 ? 1 : 2;
  return cell;
}

export function solverWorld(): World {
  const group = new THREE.Group();
  const board = new THREE.Group();
  board.rotation.order = 'YXZ';
  group.add(board);
  const S = 0.78, half = 1.5 * S;

  const frame = new THREE.Mesh(new RoundedBoxGeometry(4 * S + 0.24, 4 * S + 0.24, 0.16, 3, 0.08), std(C.card, { roughness: 0.8 }));
  frame.position.z = -0.1;
  board.add(frame);
  const slots = new THREE.InstancedMesh(new RoundedBoxGeometry(0.68, 0.68, 0.04, 2, 0.06), std(C.deep, { roughness: 0.9 }), 16);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 16; i++) slots.setMatrixAt(i, m4.makeTranslation((i % 4) * S - half, half - ((i / 4) | 0) * S, -0.01));
  board.add(slots);

  // The numbers, one texture per rank, dark on the bright tiles.
  const faces = new Map<number, THREE.MeshBasicMaterial>();
  const face = (rank: number) => {
    if (!faces.has(rank)) {
      const cv = document.createElement('canvas');
      cv.width = cv.height = 128;
      const x = cv.getContext('2d')!;
      const label = String(2 ** rank);
      x.fillStyle = rank >= 4 ? C.card : C.ink;
      x.font = font(label.length > 3 ? 42 : label.length > 2 ? 52 : 66);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillText(label, 64, 68);
      const tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      faces.set(rank, new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, depthWrite: false }));
    }
    return faces.get(rank)!;
  };

  // A pool of tiles: during a slide every old tile shows, afterwards the new board.
  const tileGeo = new RoundedBoxGeometry(0.68, 0.68, 0.18, 3, 0.07);
  const faceGeo = new THREE.PlaneGeometry(0.6, 0.6);
  const pool = Array.from({ length: 16 }, () => {
    const t = new THREE.Group();
    const box = new THREE.Mesh(tileGeo, std('#ffffff', { roughness: 0.45, emissive: '#000000' }));
    const label = new THREE.Mesh(faceGeo, face(1));
    label.position.z = 0.095;
    t.add(box, label);
    board.add(t);
    return { t, box, label, rank: 0 };
  });
  const colours = TILE_RAMP.map((c) => new THREE.Color(c));

  const MOVE = 0.2, SLIDE = 0.55, SHOWN = 70, HOLD = 1.4;
  let turns: Turn[] = [], start: Board2048 = [], cycle = -1;
  const plan = (k: number) => {
    const r = rng(k * 41 + 5);
    let b: Board2048 = new Array(16).fill(0);
    spawn2048(b, r); spawn2048(b, r);
    // Play the opening off-screen, so the round starts with real tiles.
    for (let i = 0; i < 70; i++) {
      const d = best2048(b);
      if (d < 0) break;
      b = move2048(b, d).next;
      spawn2048(b, r);
    }
    start = b.slice();
    turns = [];
    while (turns.length < SHOWN) {
      const d = best2048(b);
      if (d < 0) break;
      const { next, slides, merged } = move2048(b, d);
      const born = spawn2048(next, r);
      turns.push({
        slides,
        after: next.flatMap((rank, cell) => (rank ? [{ cell, rank, kind: cell === born ? 'spawn' : merged.has(cell) ? 'merge' : 'stay' } as Placed] : [])),
      });
      b = next;
    }
  };
  const P = SHOWN * MOVE + HOLD;

  const place = (k: number, cell: number, rank: number, scale: number, lift = 0) => {
    const tile = pool[k];
    tile.t.visible = true;
    tile.t.position.set((cell % 4) * S - half, half - ((cell / 4) | 0) * S, 0.08 + lift);
    tile.t.scale.setScalar(Math.max(scale, 0.001));
    if (tile.rank !== rank) {
      tile.rank = rank;
      const c = colours[Math.min(rank, colours.length) - 1];
      tile.box.material.color.copy(c);
      tile.label.material = face(rank);
    }
    return tile;
  };

  // The board turns to whoever is looking, tipped back a little so the tiles show their depth.
  const v = new THREE.Vector3();
  let yaw = 0, pitch = 0;
  const faceCamera = (camera?: THREE.Camera) => {
    if (!camera || !group.parent) return;
    group.parent.worldToLocal(camera.getWorldPosition(v)).sub(group.position);
    yaw = Math.atan2(v.x, v.z);
    pitch = -Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.7;
    board.rotation.set(pitch, yaw, 0);
  };

  return {
    group, radius: 2.9,
    face: faceCamera,
    update(t, _dt, camera) {
      faceCamera(camera);
      board.rotation.y = yaw + Math.sin(t * 0.3) * 0.12;
      const k = Math.floor(t / P), tau = t - k * P;
      if (k !== cycle) { cycle = k; plan(k); }
      for (const tile of pool) tile.t.visible = false;
      const i = Math.floor(tau / MOVE);
      if (i >= turns.length) {
        // The round's last board, held for a moment.
        const last = turns.at(-1);
        (last ? last.after : start.flatMap((rank, cell) => (rank ? [{ cell, rank, kind: 'stay' } as Placed] : [])))
          .forEach((p, n) => place(n, p.cell, p.rank, 1));
        return;
      }
      const turn = turns[i], p = (tau - i * MOVE) / MOVE;
      if (p < SLIDE) {
        const s = easeOut(p / SLIDE);
        turn.slides.forEach((sl, n) => {
          const tile = place(n, sl.from, sl.rank, 1);
          const ax = (sl.from % 4) * S - half, ay = half - ((sl.from / 4) | 0) * S;
          const bx = (sl.to % 4) * S - half, by = half - ((sl.to / 4) | 0) * S;
          tile.t.position.x = lerp(ax, bx, s);
          tile.t.position.y = lerp(ay, by, s);
        });
      } else {
        const q = (p - SLIDE) / (1 - SLIDE);
        turn.after.forEach((a, n) => {
          const scale = a.kind === 'spawn' ? easeOut(q) : a.kind === 'merge' ? 1 + 0.18 * Math.sin(Math.PI * q) : 1;
          place(n, a.cell, a.rank, scale, a.kind === 'merge' ? 0.06 * Math.sin(Math.PI * q) : 0);
        });
      }
    },
  };
}

// Load Balancer: requests fall into the balancer and fan out to six servers.
// One server is slow. Round robin piles work onto it; least connections drains it.
export function balancerWorld(): World {
  const group = new THREE.Group();
  const ring = 2.35, SERVERS = 6, SLOW = 2, CAP = 9;
  const hub = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), std(C.light, { roughness: 0.5, flatShading: true }));
  group.add(hub);

  const spots: THREE.Vector3[] = [], strips: THREE.Mesh<THREE.BoxGeometry, THREE.MeshBasicMaterial>[] = [];
  for (let i = 0; i < SERVERS; i++) {
    const a = (i / SERVERS) * Math.PI * 2 + Math.PI / 6;
    const pos = new THREE.Vector3(Math.cos(a) * ring, -0.3, Math.sin(a) * ring);
    spots.push(pos);
    const box = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.8, 0.62, 2, 0.06), std(i === SLOW ? C.ink : C.mid, { roughness: 0.6 }));
    box.position.copy(pos);
    box.lookAt(0, pos.y, 0);
    group.add(box);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.02), glow(C.card));
    strip.position.set(0, 0.2, 0.32);
    box.add(strip);
    strips.push(strip);
  }
  const queue = new THREE.InstancedMesh(new RoundedBoxGeometry(0.3, 0.13, 0.3, 1, 0.03), std('#ffffff', { roughness: 0.4 }), SERVERS * CAP);
  group.add(queue);
  const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.065, 10, 8), glow('#ffffff'), 80);
  group.add(packets);

  const top = new THREE.Vector3(0, 3.1, 0);
  const sim = { time: 0, spawn: 0, rr: 0, flying: [] as { t: number; to: number }[], q: new Array(SERVERS).fill(0), work: new Array(SERVERS).fill(0) };
  const service = (i: number) => (i === SLOW ? 2.6 : 0.6);
  const step = (dt: number) => {
    sim.time += dt;
    sim.spawn -= dt;
    if (sim.spawn <= 0) { sim.spawn += 0.13; sim.flying.push({ t: 0, to: -1 }); }
    const leastConn = Math.floor(sim.time / 8) % 2 === 1;
    for (const f of sim.flying) {
      f.t += dt;
      if (f.to < 0 && f.t >= 0.4) {
        if (leastConn) {
          const load = sim.q.map((n, i) => n + sim.flying.filter((g) => g.to === i).length);
          f.to = load.indexOf(Math.min(...load));
        } else { f.to = sim.rr; sim.rr = (sim.rr + 1) % SERVERS; }
      }
    }
    sim.flying = sim.flying.filter((f) => {
      if (f.to >= 0 && f.t >= 0.85) { sim.q[f.to] = Math.min(CAP, sim.q[f.to] + 1); return false; }
      return true;
    });
    for (let i = 0; i < SERVERS; i++) {
      if (!sim.q[i]) { sim.work[i] = 0; continue; }
      sim.work[i] += dt / service(i);
      if (sim.work[i] >= 1) { sim.work[i] = 0; sim.q[i]--; }
    }
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  const cIn = new THREE.Color(C.light), cOut = new THREE.Color(C.soft);
  const qFast = new THREE.Color(C.card), qSlow = new THREE.Color(C.deep);
  let last: number | null = null;

  return {
    group, radius: 3.0,
    warm(seconds) { for (let s = 0; s < seconds; s += 0.05) step(0.05); },
    update(t) {
      const dt = last == null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      if (dt > 0) step(dt);
      hub.rotation.y = t * 0.8;
      hub.rotation.x = Math.sin(t * 0.6) * 0.3;
      group.rotation.y = t * 0.05;

      let m = 0;
      for (const f of sim.flying) {
        if (m >= 80) break;
        if (f.t < 0.4) p3.copy(top).lerp(hub.position, f.t / 0.4);
        else p3.copy(hub.position).lerp(spots[f.to], (f.t - 0.4) / 0.45).setY(p3.y + 0.35);
        packets.setMatrixAt(m, m4.compose(p3, q, s3.setScalar(1)));
        packets.setColorAt(m, f.t < 0.4 ? cIn : cOut);
        m++;
      }
      packets.count = m;
      packets.instanceMatrix.needsUpdate = true;
      if (packets.instanceColor) packets.instanceColor.needsUpdate = true;

      let n = 0;
      for (let i = 0; i < SERVERS; i++) {
        for (let j = 0; j < CAP; j++) {
          p3.copy(spots[i]).setY(0.22 + j * 0.16);
          queue.setMatrixAt(n, m4.compose(p3, q, s3.setScalar(j < sim.q[i] ? 1 : 0.0001)));
          queue.setColorAt(n, i === SLOW ? qSlow : qFast);
          n++;
        }
        // A backed-up server's light turns spark.
        strips[i].material.color.set(sim.q[i] > 5 ? C.spark : C.card);
      }
      queue.instanceMatrix.needsUpdate = true;
      queue.instanceColor!.needsUpdate = true;
    },
  };
}

// Neuro Drift: a floating circuit and a grid of cars, one generation every few
// race. Early generations weave and crash in the first corners; each one gets
// further and faster, and one bloodline's paint takes over the grid. Finishers
// park on the line, and the next race starts once every car is done.
export function driftWorld(): World {
  const group = new THREE.Group();
  const SAMPLES = 240, HALF = 0.27, CARS = 24, GENS = 6, LAPS = 2, HOLD = 1.2;
  const shape = (a: number) => 1.75 * (1 + 0.16 * Math.sin(2 * a + 0.6) + 0.09 * Math.sin(3 * a + 2.1));
  const centre: THREE.Vector3[] = [], tangent: THREE.Vector3[] = [], normal: THREE.Vector3[] = [];
  for (let i = 0; i < SAMPLES; i++) {
    const a = (i / SAMPLES) * Math.PI * 2, r = shape(a);
    centre.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }
  for (let i = 0; i < SAMPLES; i++) {
    const d = centre[(i + 1) % SAMPLES].clone().sub(centre[(i + SAMPLES - 1) % SAMPLES]).normalize();
    tangent.push(d);
    normal.push(new THREE.Vector3(-d.z, 0, d.x));
  }
  // A point u laps along the centre line (any real number), `side` across it.
  const at = (u: number, side: number, out: THREE.Vector3) => {
    const f = (((u % 1) + 1) % 1) * SAMPLES, i = Math.floor(f), j = (i + 1) % SAMPLES, k = f - i;
    out.copy(centre[i]).lerp(centre[j], k).addScaledVector(normal[i], side);
    return Math.atan2(lerp(tangent[i].z, tangent[j].z, k), lerp(tangent[i].x, tangent[j].x, k));
  };

  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 0.1, 64), std(C.forest, { roughness: 1, metalness: 0 }));
  base.position.y = -0.09;
  group.add(base);

  // Asphalt and the two kerbs as triangle strips, the kerbs striped red and white.
  const strip = (inner: number, outer: number, y: number, colours: (i: number) => THREE.ColorRepresentation) => {
    const pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), v = new THREE.Vector3();
    for (let i = 0; i <= SAMPLES; i++) {
      const s = i % SAMPLES;
      v.copy(centre[s]).addScaledVector(normal[s], inner); pos.push(v.x, y, v.z);
      v.copy(centre[s]).addScaledVector(normal[s], outer); pos.push(v.x, y, v.z);
      c.set(colours(i)); col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  };
  group.add(strip(-HALF, HALF, 0, () => C.ink));
  const kerb = (i: number) => (Math.floor(i / 3) % 2 ? C.card : C.moss);
  group.add(strip(-HALF - 0.05, -HALF, 0.004, kerb));
  group.add(strip(HALF, HALF + 0.05, 0.004, kerb));
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.06, HALF * 2).rotateX(-Math.PI / 2), glow(C.card));
  flag.position.copy(centre[0]).setY(0.006);
  flag.rotation.y = -Math.atan2(tangent[0].z, tangent[0].x);
  group.add(flag);

  const cars = new THREE.InstancedMesh(new RoundedBoxGeometry(0.24, 0.09, 0.13, 2, 0.03), std('#ffffff', { roughness: 0.8, metalness: 0 }), CARS);
  group.add(cars);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 4), glow('#ffffff'), CARS * 5);
  group.add(sparks);
  const rays = new LineSegments2(new LineSegmentsGeometry().setPositions(new Array(5 * 6).fill(0)), new LineMaterial({ color: C.card, linewidth: 1.2, transparent: true, opacity: 0.55 }));
  rays.frustumCulled = false;
  group.add(rays);

  // Each generation: how far every car gets, its pace, how much it weaves, its paint.
  // Early paint is any cardstock or moss; the winning bloodline is spark.
  const PAINT = [C.light, C.deep, C.soft, C.moss, C.mid].map((c) => new THREE.Color(c)), WIN = new THREE.Color(C.spark);
  const BEST = [0.22, 0.45, 0.7, 1.15, LAPS, LAPS];
  interface Car { reach: number; pace: number; weave: number; freq: number; phase: number; lane: number; colour: THREE.Color; dir: number; slot?: number }
  let gen: Car[] | null = null, cycle = 0, start = 0, length = 0;
  const plan = (k: number) => {
    const g = k % GENS, r = rng(k * 29 + 7), learnt = g / (GENS - 1);
    const cars: Car[] = Array.from({ length: CARS }, (_, i) => {
      const reach = i === 0 || r() < learnt * 0.55 ? BEST[g] : BEST[g] * (0.15 + 0.85 * Math.sqrt(r()));
      const colour = learnt > r() ? WIN : PAINT[(r() * PAINT.length) | 0];
      return {
        reach, pace: (0.16 + 0.045 * g) * (0.7 + r() * 0.6),
        weave: 0.11 * (1 - learnt) + 0.015, freq: 2 + r() * 3, phase: r() * 6.3, lane: (r() - 0.5) * 0.12,
        colour, dir: r() < 0.5 ? -1 : 1,
      };
    });
    // Finishers park in rows of three just past the flag, in the order they arrive.
    cars.filter((c) => c.reach >= LAPS).sort((a, b) => a.pace - b.pace).reverse().forEach((c, n) => { c.slot = n; });
    gen = cars;
    length = Math.max(...cars.map((c) => c.reach / c.pace)) + HOLD;
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3(), e3 = new THREE.Vector3();
  const wreck = new THREE.Color(C.inkSoft), up = new THREE.Vector3(0, 1, 0);

  return {
    group, radius: 2.3,
    update(t) {
      group.rotation.y = t * 0.05;
      if (!gen || t < start) { cycle = 0; start = 0; plan(0); }
      while (t - start >= length) { start += length; plan(++cycle); }
      const tau = t - start;
      let lead: THREE.Vector3 | null = null, leadU = -1, sp = 0;
      gen!.forEach((c, i) => {
        const run = c.pace * tau, done = run >= c.reach, finished = done && c.reach >= LAPS, crashed = done && !finished;
        const slot = c.slot ?? 0;
        const u = finished ? LAPS + 0.014 + Math.floor(slot / 3) * 0.022 : Math.min(run, c.reach);
        // A crash slides the car off its line and toward the kerb.
        const side = finished ? ((slot % 3) - 1) * 0.16 : clamp(c.lane + c.weave * Math.sin(u * 40 / c.freq + c.phase) + (crashed ? c.dir * 0.1 : 0), -HALF + 0.04, HALF - 0.04);
        const yaw = at(u, side, p3) + (finished ? 0 : crashed ? c.dir * 0.9 : c.weave * Math.cos(u * 40 / c.freq + c.phase) * 2);
        p3.y = 0.055;
        q.setFromAxisAngle(up, -yaw);
        cars.setMatrixAt(i, m4.compose(p3, q, s3.setScalar(1)));
        cars.setColorAt(i, crashed ? wreck : c.colour);
        if (!done && u > leadU) { leadU = u; lead = p3.clone(); }
        const age = (run - c.reach) / c.pace;
        if (crashed && age < 0.5) {
          for (let s = 0; s < 5; s++) {
            const a = s * 1.256 + i;
            e3.set(Math.cos(a), 0.6 + (s % 2) * 0.5, Math.sin(a)).multiplyScalar(easeOut(age / 0.5) * 0.28).add(p3);
            sparks.setMatrixAt(sp, m4.compose(e3, q, s3.setScalar(1 - age / 0.5)));
            sparks.setColorAt(sp++, c.colour);
          }
        }
      });
      cars.instanceMatrix.needsUpdate = true;
      cars.instanceColor!.needsUpdate = true;
      sparks.count = sp;
      sparks.instanceMatrix.needsUpdate = true;
      if (sparks.instanceColor) sparks.instanceColor.needsUpdate = true;

      // The leader's sensors: rays out to the kerbs ahead of it.
      const ahead = lead as THREE.Vector3 | null;
      rays.visible = !!ahead;
      if (ahead) {
        const seg: number[] = [];
        for (const [du, s] of [[0.012, -HALF], [0.03, -HALF], [0.07, 0], [0.03, HALF], [0.012, HALF]]) {
          at(leadU + du, s, e3);
          seg.push(ahead.x, 0.07, ahead.z, e3.x, 0.02, e3.z);
        }
        const buf = (rays.geometry.attributes.instanceStart as THREE.InterleavedBufferAttribute).data;
        buf.array.set(seg);
        buf.needsUpdate = true;
      }
    },
  };
}

// Maze Solver: walls sink as depth-first search carves the maze, then BFS
// floods it and the shortest path lights up.
export function mazeWorld(): World {
  const group = new THREE.Group();
  const N = 11, S = 0.42, half = (N * S) / 2, H = 0.26;
  const base = new THREE.Mesh(new RoundedBoxGeometry(N * S + 0.36, 0.14, N * S + 0.36, 2, 0.06), std(C.forest));
  base.position.y = -0.08;
  group.add(base);

  // Horizontal walls first ((N + 1) rows of N), then vertical (N rows of N + 1).
  const HW = (N + 1) * N, WALLS = HW + N * (N + 1);
  const walls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std(C.ink, { roughness: 0.7 }), WALLS);
  group.add(walls);
  const floor = new THREE.InstancedMesh(new THREE.PlaneGeometry(S * 0.9, S * 0.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ toneMapped: false }), N * N);
  group.add(floor);

  const hWall = (r: number, c: number) => r * N + c; // above cell row r
  const vWall = (r: number, c: number) => HW + r * (N + 1) + c; // left of cell column c
  const between = (a: number, b: number) => {
    const ax = a % N, ay = (a / N) | 0, bx = b % N, by = (b / N) | 0;
    if (ay === by) return vWall(ay, Math.max(ax, bx));
    return hWall(Math.max(ay, by), ax);
  };

  let removeAt = new Float32Array(0), seenAt = new Float32Array(0), pathAt = new Float32Array(0), cycle = -1;
  const P = 8;
  const plan = (k: number) => {
    const r = rng(k * 17 + 11);
    removeAt = new Float32Array(WALLS).fill(Infinity);
    removeAt[hWall(0, 0)] = 0.25;
    removeAt[hWall(N, N - 1)] = 0.25;
    const seen = new Uint8Array(N * N);
    const stack = [0];
    seen[0] = 1;
    let order = 0;
    while (stack.length) {
      const v = stack[stack.length - 1];
      const x = v % N, y = (v / N) | 0;
      const options: number[] = [];
      if (x > 0 && !seen[v - 1]) options.push(v - 1);
      if (x < N - 1 && !seen[v + 1]) options.push(v + 1);
      if (y > 0 && !seen[v - N]) options.push(v - N);
      if (y < N - 1 && !seen[v + N]) options.push(v + N);
      if (!options.length) { stack.pop(); continue; }
      const nxt = options[(r() * options.length) | 0];
      removeAt[between(v, nxt)] = 0.35 + order++ * (1.5 / (N * N));
      seen[nxt] = 1;
      stack.push(nxt);
    }
    const res = bfsGrid(N, N, 0, N * N - 1, (a, b) => removeAt[between(a, b)] < Infinity);
    seenAt = new Float32Array(N * N).fill(Infinity);
    pathAt = new Float32Array(N * N).fill(Infinity);
    res.order.forEach((c, i) => { seenAt[c] = 2.1 + i * (1.5 / res.order.length); });
    res.path.forEach((c, i) => { pathAt[c] = 3.8 + i * (0.9 / res.path.length); });
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const cBase = new THREE.Color(C.light), cSeen = new THREE.Color('#B1BEA8'), cFlash = new THREE.Color(C.moss), cPath = new THREE.Color(C.spark), col = new THREE.Color();

  return {
    group, radius: 3.1,
    update(t) {
      group.rotation.y = t * 0.06;
      const k = Math.floor(t / P), tau = t - k * P;
      if (k !== cycle) { cycle = k; plan(k); }
      const rise = easeOut(tau / 0.3);
      for (let w = 0; w < WALLS; w++) {
        const h = H * rise * (1 - easeOut((tau - removeAt[w]) / 0.22));
        if (w < HW) {
          const r = (w / N) | 0, c = w % N;
          p3.set(c * S - half + S / 2, h / 2, r * S - half);
          s3.set(S + 0.05, Math.max(h, 0.0001), 0.05);
        } else {
          const v = w - HW, r = (v / (N + 1)) | 0, c = v % (N + 1);
          p3.set(c * S - half, h / 2, r * S - half + S / 2);
          s3.set(0.05, Math.max(h, 0.0001), S + 0.05);
        }
        walls.setMatrixAt(w, m4.compose(p3, q, s3));
      }
      walls.instanceMatrix.needsUpdate = true;
      for (let c = 0; c < N * N; c++) {
        p3.set((c % N) * S - half + S / 2, 0.002, ((c / N) | 0) * S - half + S / 2);
        floor.setMatrixAt(c, m4.compose(p3, q, s3.set(1, 1, 1)));
        col.copy(cBase);
        if (tau >= seenAt[c]) col.copy(cSeen).lerp(cFlash, Math.exp(-(tau - seenAt[c]) * 4));
        if (tau >= pathAt[c]) col.copy(cPath);
        floor.setColorAt(c, col);
      }
      floor.instanceMatrix.needsUpdate = true;
      floor.instanceColor!.needsUpdate = true;
    },
  };
}

// Rubik's Cube: 27 cubies that keep turning, one layer at a time.
type Axis = 'x' | 'y' | 'z';

export function cubeWorld({ still = false } = {}): World {
  const group = new THREE.Group();
  const cube = new THREE.Group();
  group.add(cube);
  const SP = 0.86;
  const body = new RoundedBoxGeometry(0.82, 0.82, 0.82, 3, 0.09);
  const plastic = std(C.ink, { roughness: 0.6, metalness: 0 });
  const sticker = new THREE.ShapeGeometry((() => {
    const s = new THREE.Shape(), w = 0.33, r = 0.08;
    s.moveTo(-w + r, -w); s.lineTo(w - r, -w); s.quadraticCurveTo(w, -w, w, -w + r);
    s.lineTo(w, w - r); s.quadraticCurveTo(w, w, w - r, w); s.lineTo(-w + r, w);
    s.quadraticCurveTo(-w, w, -w, w - r); s.lineTo(-w, -w + r); s.quadraticCurveTo(-w, -w, -w + r, -w);
    return s;
  })(), 4);
  const faces = ([
    ['x', 1, '#e8483f', [0, Math.PI / 2, 0]], ['x', -1, '#ff8a2a', [0, -Math.PI / 2, 0]],
    ['y', 1, '#f2f6f5', [-Math.PI / 2, 0, 0]], ['y', -1, '#ffd23f', [Math.PI / 2, 0, 0]],
    ['z', 1, '#2f7bf0', [0, 0, 0]], ['z', -1, '#23b26d', [0, Math.PI, 0]],
  ] as [Axis, number, string, [number, number, number]][]).map(([axis, sign, c, rot]) => ({ axis, sign, rot, mat: std(c, { roughness: 0.4 }) }));

  const cubies: THREE.Group[] = [];
  for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(body, plastic));
    const at = { x, y, z };
    for (const f of faces) {
      if (at[f.axis] !== f.sign) continue;
      const s = new THREE.Mesh(sticker, f.mat);
      s.rotation.set(...f.rot);
      s.position[f.axis] = f.sign * 0.413;
      c.add(s);
    }
    c.position.set(x * SP, y * SP, z * SP);
    cube.add(c);
    cubies.push(c);
  }

  const pivot = new THREE.Group();
  cube.add(pivot);
  const rand = rng(23);
  const mtx = new THREE.Matrix4();
  interface Move { axis: Axis; layer: number; dir: number }
  let move: (Move & { t0: number; members: THREE.Group[] }) | null = null, nextAt = 0.4, prev: Move | null = null;
  const DUR = 0.36;
  const pickMove = () => {
    for (;;) {
      const m: Move = { axis: (['x', 'y', 'z'] as const)[(rand() * 3) | 0], layer: ((rand() * 3) | 0) - 1, dir: rand() < 0.5 ? 1 : -1 };
      if (!prev || prev.axis !== m.axis || prev.layer !== m.layer || prev.dir === m.dir) return m;
    }
  };
  const begin = (t: number) => {
    const m = { ...pickMove(), t0: t, members: [] as THREE.Group[] };
    for (const c of cubies) if (Math.round(c.position[m.axis] / SP) === m.layer) m.members.push(c);
    for (const c of m.members) pivot.attach(c);
    move = m;
  };
  const finish = () => {
    if (!move) return;
    pivot.rotation[move.axis] = (move.dir * Math.PI) / 2;
    pivot.updateMatrixWorld();
    for (const c of move.members) {
      cube.attach(c);
      c.position.set(Math.round(c.position.x / SP) * SP, Math.round(c.position.y / SP) * SP, Math.round(c.position.z / SP) * SP);
      mtx.makeRotationFromQuaternion(c.quaternion);
      for (let i = 0; i < 16; i++) mtx.elements[i] = Math.round(mtx.elements[i]);
      c.quaternion.setFromRotationMatrix(mtx);
    }
    pivot.rotation.set(0, 0, 0);
    prev = move;
    move = null;
  };
  if (still) for (let i = 0; i < 14; i++) { begin(0); finish(); }

  return {
    group, radius: 2.5,
    update(t) {
      group.rotation.set(0.42, t * 0.22 + 0.6, 0.12);
      if (still) return;
      if (!move && t >= nextAt) begin(t);
      if (move) {
        const p = clamp((t - move.t0) / DUR);
        pivot.rotation.set(0, 0, 0);
        pivot.rotation[move.axis] = (move.dir * Math.PI * easeInOut(p)) / 2;
        if (p >= 1) { finish(); nextAt = t + 0.12; }
      }
    },
  };
}

// Limit Order Book: bids on one side of the spread and asks on the other, each
// price level a column of resting orders with the oldest at the bottom. Limit
// orders drop onto their level, cancels slip out of the queue, and market
// orders fly in and fill from the bottom of the best level, so the spread
// walks whenever a level is swept clean.
interface Order { side: number; price: number; qty: number; shown: number; y: number; flash: number }

export function bookWorld(): World {
  const group = new THREE.Group();
  const TICK = 0.3, VIEW = 9, UNIT = 0.07, CAPQ = 22, Y0 = -0.95, MAX = 320, rand = rng(23);

  const base = new THREE.Mesh(new RoundedBoxGeometry(VIEW * 2 * TICK + 0.6, 0.1, 0.8, 2, 0.03), std(C.forest, { roughness: 0.9, metalness: 0 }));
  base.position.y = Y0 - 0.06;
  group.add(base);
  const ticks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.22, 0.05).rotateX(-Math.PI / 2), glow(C.moss), VIEW * 2 + 3);
  ticks.position.set(0, Y0 + 0.002, 0.26);
  group.add(ticks);
  const midMark = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.62).rotateX(-Math.PI / 2), glow(C.spark));
  midMark.position.y = Y0 + 0.004;
  group.add(midMark);

  const orders = new THREE.InstancedMesh(new THREE.BoxGeometry(0.24, 1, 0.24), std('#ffffff', { roughness: 0.5 }), MAX);
  group.add(orders);
  const shots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), glow(C.light), 8);
  group.add(shots);
  const sparks = new THREE.InstancedMesh(new THREE.SphereGeometry(0.025, 6, 4), glow(C.card), 160);
  group.add(sparks);

  // The book maps a price to its queue of orders; a level only ever holds one side.
  const BID = 1, ASK = -1;
  const sim = {
    time: 0, limit: 0, cancel: 0.6, market: 1, trend: 1, flip: 6, center: 0, mid: 0,
    book: new Map<number, Order[]>(),
    dying: [] as (Order & { at: number; fill: boolean })[],
    shots: [] as { side: number; qty: number; at: number }[],
    sparks: [] as { at: number; x: number; y: number; vx: number; vy: number; vz: number }[],
  };
  const best = (side: number) => {
    let b: number | null = null;
    for (const [p, q] of sim.book) if (q.length && q[0].side === side && (b == null || p * side > b * side)) b = p;
    return b;
  };
  const xOf = (p: number) => (p - sim.center) * TICK;
  const total = (q: Order[]) => q.reduce((n, o) => n + o.qty, 0);
  const add = (side: number, price: number, qty: number, drop: number) => {
    const q = sim.book.get(price) ?? [];
    if ((q.length && q[0].side !== side) || total(q) + qty > CAPQ) return;
    q.push({ side, price, qty, shown: qty, y: total(q) * UNIT + drop, flash: -9 });
    sim.book.set(price, q);
  };
  const kill = (q: Order[], i: number, fill: boolean) => {
    const [o] = q.splice(i, 1);
    sim.dying.push({ ...o, at: sim.time, fill });
  };

  const limit = () => {
    const side = rand() < 0.5 ? BID : ASK;
    const anchor = best(-side) ?? sim.mid + side;
    const price = anchor - side * (1 + Math.floor(-Math.log(1 - rand()) * 2.2));
    if (Math.abs(price - sim.center) <= VIEW) add(side, price, 1 + Math.floor(rand() * 4), 1.1);
  };
  const cancel = () => {
    const levels = [...sim.book.values()].filter((q) => q.length);
    if (!levels.length) return;
    const q = levels[Math.floor(rand() * levels.length)];
    kill(q, Math.floor(rand() * q.length), false);
  };
  const match = (side: number, qty: number) => {
    while (qty > 0) {
      const p = best(-side);
      if (p == null) return;
      const q = sim.book.get(p)!, o = q[0], take = Math.min(o.qty, qty);
      o.qty -= take;
      qty -= take;
      o.flash = sim.time;
      for (let k = 0; k < 6; k++) {
        const a = rand() * Math.PI * 2;
        sim.sparks.push({ at: sim.time, x: xOf(p), y: Y0 + o.y, vx: Math.cos(a) * 1.4, vy: 0.6 + rand() * 1.6, vz: Math.sin(a) * 1.4 });
      }
      if (!o.qty) kill(q, 0, true);
    }
  };

  const step = (dt: number) => {
    sim.time += dt;
    if ((sim.limit -= dt) <= 0) { sim.limit += 0.09; limit(); }
    if ((sim.cancel -= dt) <= 0) { sim.cancel += 0.45; cancel(); }
    if ((sim.flip -= dt) <= 0) { sim.flip += 5 + rand() * 4; sim.trend = -sim.trend; }
    if ((sim.market -= dt) <= 0) {
      sim.market += 0.7 + rand() * 0.6;
      sim.shots.push({ side: rand() < 0.5 + 0.2 * sim.trend ? BID : ASK, qty: 3 + Math.floor(rand() * 9), at: sim.time });
    }
    sim.shots = sim.shots.filter((s) => {
      if (sim.time - s.at < 0.45) return true;
      match(s.side, s.qty);
      return false;
    });

    const bb = best(BID), ba = best(ASK);
    if (bb != null && ba != null) sim.mid = (bb + ba) / 2;
    sim.center += (sim.mid - sim.center) * Math.min(1, dt * 1.2);
    for (const [p, q] of sim.book) {
      if (Math.abs(p - sim.center) > VIEW + 0.5) while (q.length) kill(q, 0, false);
      if (!q.length) { sim.book.delete(p); continue; }
      let acc = 0;
      for (const o of q) {
        o.shown += (o.qty - o.shown) * Math.min(1, dt * 12);
        o.y += (acc * UNIT - o.y) * Math.min(1, dt * 9);
        acc += o.shown;
      }
    }
    sim.dying = sim.dying.filter((d) => sim.time - d.at < 0.35);
    sim.sparks = sim.sparks.filter((s) => sim.time - s.at < 0.6);
  };

  // A quiet book to start from: a few orders on every level near the middle.
  for (let p = 1; p <= VIEW - 1; p++) {
    for (const side of [BID, ASK]) {
      const n = 1 + Math.floor(rand() * Math.min(p + 1, 6));
      for (let k = 0; k < n; k++) add(side, -side * p, 1 + Math.floor(rand() * 4), 0);
    }
  }

  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(), c = new THREE.Color();
  const tone: Record<number, THREE.Color> = { [BID]: new THREE.Color(C.moss), [ASK]: new THREE.Color(C.deep) };
  const hot = new THREE.Color(C.light);
  let last: number | null = null;

  return {
    group, radius: 3.0,
    warm(seconds) { for (let s = 0; s < seconds; s += 0.05) step(0.05); },
    update(t) {
      const dt = last == null ? 0 : clamp(t - last, 0, 0.1);
      last = t;
      if (dt > 0) step(dt);
      group.rotation.set(0.28, Math.sin(t * 0.3) * 0.35, 0);
      const now = sim.time;

      let n = 0;
      const put = (o: Order, w: number, color: THREE.Color) => {
        const h = Math.max(0.001, o.shown * UNIT - 0.014);
        orders.setMatrixAt(n, m4.compose(p3.set(xOf(o.price), Y0 + o.y + h / 2, 0), q4, s3.set(w, h, w)));
        orders.setColorAt(n, color);
        n++;
      };
      for (const q of sim.book.values()) {
        for (const o of q) {
          if (n >= MAX) break;
          put(o, 1, c.copy(tone[o.side]).lerp(hot, clamp(1 - (now - o.flash) / 0.35)));
        }
      }
      for (const d of sim.dying) {
        if (n >= MAX) break;
        const k = clamp((now - d.at) / 0.35);
        put(d, 1 - easeOut(k), d.fill ? hot : c.copy(tone[d.side]).multiplyScalar(1 - k));
      }
      orders.count = n;
      orders.instanceMatrix.needsUpdate = true;
      if (orders.instanceColor) orders.instanceColor.needsUpdate = true;

      let m = 0;
      for (const s of sim.shots) {
        const k = easeInOut(clamp((now - s.at) / 0.45));
        const target = best(-s.side) ?? sim.mid;
        p3.set(lerp(-s.side * VIEW * TICK, xOf(target), k), lerp(Y0 + 2.3, Y0 + 0.1, k) + Math.sin(k * Math.PI) * 0.4, 0.35 * (1 - k));
        shots.setMatrixAt(m++, m4.compose(p3, q4, s3.setScalar(1)));
      }
      shots.count = m;
      shots.instanceMatrix.needsUpdate = true;

      m = 0;
      for (const s of sim.sparks) {
        if (m >= 160) break;
        const a = now - s.at;
        p3.set(s.x + s.vx * a, s.y + s.vy * a - 3 * a * a, s.vz * a);
        sparks.setMatrixAt(m++, m4.compose(p3, q4, s3.setScalar(1 - a / 0.6)));
      }
      sparks.count = m;
      sparks.instanceMatrix.needsUpdate = true;

      const first = Math.ceil(sim.center - VIEW - 1);
      for (let i = 0; i < ticks.count; i++) ticks.setMatrixAt(i, m4.compose(p3.set(xOf(first + i), 0, 0), q4, s3.setScalar(Math.abs(first + i - sim.center) <= VIEW + 0.5 ? 1 : 0.0001)));
      ticks.instanceMatrix.needsUpdate = true;
      midMark.position.x = xOf(sim.mid);
    },
  };
}

// Docker Load Test: the breaking-point search. Load doubles from one column to
// the next (1x, 2x, 4x ...); requests stream into each column as it is tried
// and its p95 latency rises under a glass ceiling. The first level to reach the
// ceiling is topped in spark, then the search starts over.
export function loadWorld(): World {
  const group = new THREE.Group();
  const LEVELS = 6, GAP = 0.62, W = 0.4, Y0 = -1.1, CEIL = 2, TRY = 1.4, HOLD = 2.6;
  const P = LEVELS * TRY + HOLD;
  // p95 as a share of the ceiling at each level: flat, then the knee.
  const p95 = [0.12, 0.15, 0.21, 0.34, 0.6, 1.08];
  const BROKE = p95.findIndex((v) => v >= 1);
  const x0 = -((LEVELS - 1) * GAP) / 2;

  const base = new THREE.Mesh(new RoundedBoxGeometry(LEVELS * GAP + 0.4, 0.1, 0.9, 2, 0.03), std(C.forest, { roughness: 0.9, metalness: 0 }));
  base.position.y = Y0 - 0.05;
  group.add(base);
  const ceiling = new THREE.Mesh(
    new THREE.BoxGeometry(LEVELS * GAP + 0.4, 0.02, 0.9),
    new THREE.MeshBasicMaterial({ color: C.light, transparent: true, opacity: 0.22, depthWrite: false, toneMapped: false }),
  );
  ceiling.position.y = Y0 + CEIL;
  group.add(ceiling);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(LEVELS * GAP + 0.4, 0.025, 0.025), glow(C.card));
  edge.position.set(0, ceiling.position.y, 0.45);
  group.add(edge);

  const bars = Array.from({ length: LEVELS }, (_, i) => {
    const bar = new THREE.Mesh(new RoundedBoxGeometry(W, 1, W, 1, 0.02), std(C.deep, { roughness: 0.6 }));
    bar.position.x = x0 + i * GAP;
    const cap = new THREE.Mesh(new THREE.BoxGeometry(W + 0.03, 0.05, W + 0.03), glow(C.light));
    cap.position.x = bar.position.x;
    group.add(bar, cap);
    return { bar, cap };
  });

  const MAXP = 120;
  const packets = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 8, 6), glow(C.light), MAXP);
  group.add(packets);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
  const src = new THREE.Vector3(0, Y0 + CEIL + 1.1, 0);

  const height = (i: number, tau: number) => {
    const start = i * TRY;
    if (tau < start) return 0;
    return easeOut((tau - start) / (TRY * 0.8)) * p95[i] * CEIL;
  };

  return {
    group, radius: 2.8,
    update(t) {
      group.rotation.y = Math.sin(t * 0.25) * 0.5;
      const tau = t % P;
      const done = tau >= (BROKE + 1) * TRY;
      bars.forEach(({ bar, cap }, i) => {
        // The search stops at the first level that broke.
        const h = Math.max(0.001, i > BROKE ? 0 : Math.min(height(i, tau), CEIL + 0.2));
        bar.scale.y = h;
        bar.position.y = Y0 + h / 2;
        cap.position.y = Y0 + h + 0.025;
        bar.visible = cap.visible = h > 0.01;
        const hit = i === BROKE && done;
        cap.material.color.set(hit ? C.spark : C.light);
        cap.scale.setScalar(hit ? 1 + 0.08 * Math.sin(t * 6) : 1);
      });
      // Requests rain into the level being tried, twice as many each step.
      const level = Math.min(BROKE, Math.floor(tau / TRY));
      let n = 0;
      if (!done) {
        const rate = 2 ** level * 1.6, x = x0 + level * GAP;
        for (let k = 0; k < Math.min(MAXP, Math.ceil(rate * 2)); k++) {
          const f = ((tau * rate * 0.5 + k / (rate * 2)) * 1) % 1;
          const jitter = Math.sin(k * 12.9898) * 0.12;
          p3.set(lerp(src.x, x + jitter, f), lerp(src.y, Y0 + height(level, tau), f), Math.cos(k * 7.1) * 0.12);
          packets.setMatrixAt(n++, m4.compose(p3, q, s3.setScalar(1)));
        }
      }
      packets.count = n;
      packets.instanceMatrix.needsUpdate = true;
    },
  };
}

// Coach: a C++ file being written in the browser. Lines of code type in on a
// forest slab, then the tests run down the side and turn green one by one;
// once every check passes, the verdict lights in spark and the file starts over.
export function coachWorld(): World {
  const group = new THREE.Group();
  const slab = new THREE.Group();
  group.add(slab);
  const LINES = [0.5, 1.4, 1.9, 1.1, 0, 1.7, 2.2, 1.3, 0.6, 0, 1.2, 2.0, 0.5];
  const INDENT = [0, 1, 2, 2, 0, 1, 2, 2, 1, 0, 1, 2, 0];
  const CHECKS = 8, LH = 0.24, TYPE = 0.32, CHECK = 0.3, HOLD = 2.4;
  const P = LINES.length * TYPE + 0.6 + CHECKS * CHECK + HOLD;
  const top = ((LINES.length - 1) * LH) / 2;

  const board = new THREE.Mesh(new RoundedBoxGeometry(3.7, LINES.length * LH + 0.5, 0.12, 2, 0.03), std(C.forestDeep, { roughness: 0.85, metalness: 0 }));
  board.position.set(-0.35, 0, -0.07);
  slab.add(board);
  const gutter = new THREE.Mesh(new RoundedBoxGeometry(0.62, LINES.length * LH + 0.5, 0.12, 2, 0.03), std(C.forest, { roughness: 0.85, metalness: 0 }));
  gutter.position.set(1.85, 0, -0.07);
  slab.add(gutter);

  const lineGeo = new THREE.BoxGeometry(1, 0.07, 0.02).translate(0.5, 0, 0);
  const lines = LINES.map((len, i) => {
    const m = new THREE.Mesh(lineGeo, glow(INDENT[i] === 0 ? C.soft : C.card));
    m.position.set(-1.95 + INDENT[i] * 0.22, top - i * LH, 0.01);
    m.userData.len = len;
    slab.add(m);
    return m;
  });
  const cursor = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.02), glow(C.spark));
  slab.add(cursor);

  const checkTop = ((CHECKS - 1) * 0.3) / 2 + 0.25;
  const checks = Array.from({ length: CHECKS }, (_, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, 0.04), glow(C.mid));
    m.position.set(1.85, checkTop - i * 0.3, 0.01);
    slab.add(m);
    return m;
  });
  const verdict = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.04), glow(C.mid));
  verdict.position.set(1.85, checkTop - CHECKS * 0.3 - 0.05, 0.01);
  slab.add(verdict);

  const v = new THREE.Vector3();
  let yaw = 0, pitch = 0;
  const faceCamera = (camera?: THREE.Camera) => {
    if (!camera || !group.parent) return;
    group.parent.worldToLocal(camera.getWorldPosition(v)).sub(group.position);
    yaw = Math.atan2(v.x, v.z);
    pitch = -Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.6;
    slab.rotation.set(pitch, yaw, 0);
  };

  return {
    group, radius: 2.7,
    face: faceCamera,
    update(t, _dt, camera) {
      faceCamera(camera);
      slab.rotation.y = yaw + Math.sin(t * 0.3) * 0.15;
      const tau = t % P;
      const typed = tau / TYPE;
      lines.forEach((m, i) => {
        const p = clamp(typed - i);
        m.scale.x = Math.max(0.0001, m.userData.len * p);
        m.visible = p > 0 && m.userData.len > 0;
      });
      const cur = Math.min(LINES.length - 1, Math.floor(typed));
      const l = lines[cur];
      cursor.position.set(l.position.x + l.userData.len * clamp(typed - cur) + 0.04, l.position.y, 0.02);
      cursor.visible = typed < LINES.length + 1 && Math.sin(t * 9) > -0.3;
      const run = (tau - LINES.length * TYPE - 0.6) / CHECK;
      checks.forEach((c, i) => c.material.color.set(run > i + 1 ? C.card : run > i ? C.moss : C.mid));
      verdict.material.color.set(run > CHECKS + 0.4 ? C.spark : C.mid);
    },
  };
}

// Where every route ends: a black hole with a hot accretion disk, the lensed
// image of the disk's far side wrapped around it, and a thin photon ring.
const HEAT = /* glsl */ `
  vec3 heat(float t) {
    // Cardstock at the inner edge, through moss, to forest at the rim.
    vec3 a = vec3(0.95, 0.92, 0.86), b = vec3(0.85, 0.8, 0.69), c = vec3(0.23, 0.42, 0.29), d = vec3(0.12, 0.24, 0.17);
    return t < 0.22 ? mix(a, b, t / 0.22) : t < 0.6 ? mix(b, c, (t - 0.22) / 0.38) : mix(c, d, (t - 0.6) / 0.4);
  }
`;
const ORBIT = /* glsl */ `
  uniform float uTime, uScale, uMax, uIn, uOut;
  attribute float aR, aA, aH, aSeed, aSize;
  varying vec3 vColor;
  varying float vAlpha;
  // Matter drifts inward and wraps back to the rim; inner orbits run faster.
  float orbitR() { return uIn + mod(aR - uIn - uTime * 0.12 * (0.5 + aSeed), uOut - uIn); }
  float orbitA(float r) { return aA + uTime * 2.2 * pow(r, -1.5); }
  void finish(vec4 mv, float bright, float t) {
    gl_Position = projectionMatrix * mv;
    vColor = heat(t) * bright;
    vAlpha = smoothstep(0.0, 0.05, t) * (1.0 - smoothstep(0.7, 1.0, t));
    float px = aSize * uScale / max(-mv.z, 0.01);
    if (px < 1.2) { vAlpha *= px / 1.2; px = 1.2; }
    gl_PointSize = min(px, uMax);
  }
`;
const DISK_VERT = HEAT + ORBIT + /* glsl */ `
  void main() {
    float r = orbitR(), a = orbitA(r), t = (r - uIn) / (uOut - uIn);
    vec4 mv = modelViewMatrix * vec4(cos(a) * r, aH * r, sin(a) * r, 1.0);
    // The side turning toward the camera is brighter.
    vec3 vel = normalize(normalMatrix * vec3(-sin(a), 0.0, cos(a)));
    finish(mv, pow(1.0 + 0.6 * vel.z, 3.0) * pow(1.2 - t, 2.0) * 0.5, t);
  }
`;
const LENS_VERT = HEAT + ORBIT + /* glsl */ `
  uniform float uRing;
  void main() {
    float r = orbitR(), a = orbitA(r), t = (r - uIn) / (uOut - uIn);
    vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    float rr = uRing + (r - uIn) * 0.2;
    vec4 mv = vec4(c.xyz + vec3(cos(a) * rr, sin(a) * rr * 0.92, -0.4), 1.0);
    finish(mv, (0.2 + 0.8 * abs(sin(a))) * pow(1.2 - t, 2.0) * 0.55, t);
  }
`;
const DOT_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    gl_FragColor = vec4(vColor, (exp(-d * d * 7.0) + exp(-d * d * 2.0) * 0.3) * vAlpha);
  }
`;

export function blackHoleWorld(): World {
  const group = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.rotation.set(0.36, 0, -0.1);
  group.add(tilt);
  const RH = 1.5, IN = 2.5, OUT = 7.2;

  tilt.add(new THREE.Mesh(new THREE.SphereGeometry(RH, 64, 48), new THREE.MeshBasicMaterial({ color: C.ink })));

  const N = 48000, rand = rng(77);
  const g = new THREE.BufferGeometry();
  const attr: Record<'aR' | 'aA' | 'aH' | 'aSeed' | 'aSize', number[]> = { aR: [], aA: [], aH: [], aSeed: [], aSize: [] };
  for (let i = 0; i < N; i++) {
    const u = rand();
    attr.aR.push(IN + Math.pow(u, 1.9) * (OUT - IN));
    attr.aA.push(rand() * Math.PI * 2);
    attr.aH.push((rand() + rand() + rand() - 1.5) * 0.022);
    attr.aSeed.push(rand());
    attr.aSize.push(0.035 + Math.pow(rand(), 3) * 0.09);
  }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  for (const [k, v] of Object.entries(attr)) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), OUT + 1);

  const uniforms = { uTime: { value: 0 }, uScale: { value: 400 }, uMax: { value: 5 }, uIn: { value: IN }, uOut: { value: OUT } };
  const shared = { fragmentShader: DOT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
  const disk = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms, vertexShader: DISK_VERT, ...shared }));
  disk.material.userData = { maxPx: 5 };
  tilt.add(disk);
  const lens = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...uniforms, uRing: { value: RH * 1.22 } }, vertexShader: LENS_VERT, ...shared }));
  lens.material.userData = { maxPx: 4 };
  lens.frustumCulled = false;
  tilt.add(lens);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(RH * 1.02, RH * 1.06, 160),
    new THREE.MeshBasicMaterial({ color: C.spark, toneMapped: false, depthWrite: false }),
  );
  group.add(ring);
  const q = new THREE.Quaternion();

  return {
    group, radius: 6.4,
    update(t, _dt, camera) {
      uniforms.uTime.value = t;
      if (camera) ring.quaternion.copy(group.getWorldQuaternion(q).invert().multiply(camera.quaternion));
    },
  };
}

export const WORLDS: ((opts: { still: boolean }) => World)[] = [mapWorld, driftWorld, raftWorld, mineWorld, wordleWorld, solverWorld, balancerWorld, mazeWorld, cubeWorld, bookWorld, loadWorld, coachWorld];
