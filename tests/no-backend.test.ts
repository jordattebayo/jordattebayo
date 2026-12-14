import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const root = process.cwd();

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

const forbidden = ['supabase', 'turnstile', '/api/auth', '/api/comments', 'commentssection'];

describe('site has no comments/auth backend', () => {
  test('src/ contains no references to the comments/auth backend', () => {
    const offenders = listFiles(resolve(root, 'src')).flatMap((file) => {
      const contents = readFileSync(file, 'utf8').toLowerCase();
      const hits = forbidden.filter((term) => contents.includes(term));
      return hits.length ? [`${relative(root, file)} (${hits.join(', ')})`] : [];
    });
    expect(offenders, `forbidden backend references in:\n${offenders.join('\n')}`).toEqual([]);
  });

  test('package.json has no supabase or vercel adapter deps', () => {
    const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
    const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies });
    expect(deps).not.toContain('@supabase/supabase-js');
    expect(deps).not.toContain('@astrojs/vercel');
  });

  test('astro config is static (no server output, no adapter)', () => {
    const astroConfig = readFileSync(resolve(root, 'astro.config.mjs'), 'utf8');
    expect(astroConfig).not.toMatch(/output\s*:\s*['"`]server['"`]/);
    expect(astroConfig).not.toMatch(/\badapter\s*:/);
  });
});
