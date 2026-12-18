import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jobs, projects } from '../src/content';

describe('projects', () => {
  it('has a poster for every project', () => {
    for (const p of projects) expect(existsSync(`public/work/${p.slug}.webp`), p.slug).toBe(true);
  });

  it('links each live demo to its own GitHub Pages path', () => {
    for (const p of projects) {
      if (p.href.startsWith('https://github.com/')) expect(p.href).toBe(`https://github.com/himeshahuja/${p.slug}`);
      else expect(p.href).toBe(`https://himeshahuja.github.io/${p.slug}/`);
    }
  });

  it('names each project after its slug, word for word', () => {
    const plain = (s: string) => s.toLowerCase().replace(/'/g, '').replace(/\s+/g, '-');
    for (const p of projects) expect(plain(p.title)).toBe(p.slug);
  });
});

describe('jobs', () => {
  it('marks exactly one current job, the last', () => {
    expect(jobs.filter((j) => j.now)).toHaveLength(1);
    expect(jobs.at(-1)?.now).toBe(true);
  });
});
