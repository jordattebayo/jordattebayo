import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

// Run after `pnpm build`: asserts the build is fully static.
const dist = resolve(process.cwd(), 'dist');

describe('static build output', () => {
  test('dist/index.html exists at dist root', () => {
    expect(existsSync(resolve(dist, 'index.html'))).toBe(true);
  });

  test('no server/api output', () => {
    expect(existsSync(resolve(dist, 'api'))).toBe(false);
    expect(existsSync(resolve(dist, 'server'))).toBe(false);
    expect(existsSync(resolve(process.cwd(), '.vercel/output/functions'))).toBe(false);
  });

  test('blog post is prerendered without comments section', () => {
    const postPath = resolve(dist, 'hello-world/index.html');
    expect(existsSync(postPath)).toBe(true);
    const html = readFileSync(postPath, 'utf8');
    expect(html).not.toContain('data-comments-root');
    expect(html).not.toContain('data-comments-list');
  });
});
