import { EMAIL, GITHUB, MAIL, RESUME, TRANSCRIPT, jobs, projects } from './content';

// An arrow; `out` points it up and right, for links that open in a new tab.
function Arrow({ out = false }) {
  return (
    <svg className={`arrow${out ? ' out' : ''}`} viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d="M5 12h13M13 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
    </svg>
  );
}

// The hero's drawing: a jittered grid of stars joined to their neighbours, and
// one shortest route across it. Static SVG, worked out once at load.
const N = 7, STEP = 60;
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const stars = Array.from({ length: N * N }, (_, i) => [
  30 + (i % N) * STEP + (rand() - 0.5) * 34,
  30 + Math.floor(i / N) * STEP + (rand() - 0.5) * 34,
]);
const at = (c: number, r: number) => stars[r * N + c];
const edges: number[][][] = [];
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
  if (c < N - 1) edges.push([at(c, r), at(c + 1, r)]);
  if (r < N - 1) edges.push([at(c, r), at(c, r + 1)]);
}
// Right and down moves from the top-left star to the bottom-right one.
const MOVES = 'RRDRDDRDDRRD';
const route = [[0, 0]];
for (const m of MOVES) { const [c, r] = route.at(-1)!; route.push(m === 'R' ? [c + 1, r] : [c, r + 1]); }
const routePts = route.map(([c, r]) => at(c, r).map((v) => v.toFixed(1)).join(',')).join(' ');

function Route() {
  const [a, b] = [route[0], route.at(-1)!].map(([c, r]) => at(c, r));
  return (
    <svg className="route-art" viewBox="0 0 420 420" aria-hidden="true">
      {edges.map(([p, q], i) => <line key={i} x1={p[0]} y1={p[1]} x2={q[0]} y2={q[1]} />)}
      {stars.map(([x, y], i) => <rect key={i} x={x - 2.5} y={y - 2.5} width="5" height="5" />)}
      <polyline className="path" points={routePts} pathLength={1} />
      <rect className="end" x={a[0] - 7} y={a[1] - 7} width="14" height="14" />
      <rect className="end" x={b[0] - 7} y={b[1] - 7} width="14" height="14" />
    </svg>
  );
}

export default function Portfolio() {
  return (
    <>
      <header className="bar">
        <a className="bar-name" href="#top">Himesh Ahuja</a>
        <nav aria-label="Main">
          <a href="#work">Work</a>
          <a href="#experience">Experience</a>
          <a href={RESUME}>Résumé</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero wrap">
          <Route />
          <p className="label"><span className="label__mark" />Portfolio</p>
          <h1 className="name">Himesh<br />Ahuja</h1>
          <p className="hero-line">I study computer science and math at UVA and build software that finds its way: search, simulation and systems you can play with in the browser.</p>
          <div className="hero-actions">
            <a className="btn btn--primary" href="#work">See the work <Arrow /></a>
            <a className="btn btn--secondary" href={MAIL}>Say hello</a>
          </div>
        </section>

        <section className="work wrap" id="work" aria-labelledby="work-title">
          <div className="head">
            <h2 id="work-title">Work</h2>
            <p className="count">{projects.length} projects, most of them live in the browser</p>
          </div>
          <ul className="grid">
            {projects.map((p) => (
              <li key={p.slug} className="proj">
                <a href={p.href} target="_blank" rel="noopener noreferrer">
                  <span className="shot">
                    <img src={`/work/${p.slug}.webp`} alt="" width="640" height="400" loading="lazy" decoding="async" />
                  </span>
                  <span className="proj-body">
                    <span className="tags">{p.tags.map((t) => <span key={t}>{t}</span>)}</span>
                    <h3>{p.title}</h3>
                    <span className="proj-text">{p.text}</span>
                    <span className="proj-link">{p.verb} <Arrow out /></span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="jobs" id="experience" aria-labelledby="jobs-title">
          <div className="wrap">
            <h2 id="jobs-title">Experience</h2>
            <ol className="route">
              {[...jobs].reverse().map((j) => (
                <li key={j.org} className={j.now ? 'is-now' : undefined}>
                  <span className="node" aria-hidden="true" />
                  <p className="when">{j.when}</p>
                  <div>
                    <h3>{j.org}</h3>
                    <p className="role">{j.role}</p>
                    <p className="what">{j.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="school wrap" aria-labelledby="school-title">
          <h2 id="school-title">University of Virginia</h2>
          <dl className="facts">
            <div><dt>Studying</dt><dd>Computer Science and Math</dd></div>
            <div><dt>Graduating</dt><dd>Class of 2029</dd></div>
            <div><dt>Based in</dt><dd>Charlottesville, Virginia</dd></div>
          </dl>
        </section>
      </main>

      <footer className="foot">
        <div className="wrap">
          <p className="foot-ask">Building something, or hiring for it?</p>
          <a className="foot-mail" href={MAIL}>{EMAIL} <Arrow /></a>
          <nav className="foot-links" aria-label="Elsewhere">
            <a href={GITHUB}>GitHub</a>
            <a href={RESUME}>Résumé</a>
            <a href={TRANSCRIPT}>Transcript</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
