import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const root = process.cwd();
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));
const deps: Record<string, string> = { ...pkg.dependencies, ...pkg.devDependencies };

function parse(version: string): number[] {
  return version.replace(/^[\^~=v]+/, '').split('.').map(Number);
}

function atLeast(range: string | undefined, min: string): boolean {
  if (!range || !/^[\^~]?\d+\.\d+\.\d+$/.test(range)) return false;
  const [a, b] = [parse(range), parse(min)];
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

describe('package.json manifest', () => {
  test.each([
    ['astro', '7.5.0'],
    ['@astrojs/mdx', '8.2.0'],
    ['@astrojs/rss', '4.0.20'],
    ['@astrojs/sitemap', '3.7.8'],
    ['@astrojs/check', '0.9.12'],
    ['vitest', '4.1.12'],
  ])('%s is at least %s', (name, min) => {
    expect(atLeast(deps[name], min), `${name}@${deps[name]}`).toBe(true);
  });

  test('engines.node requires >=22.23.4', () => {
    expect(pkg.engines?.node).toBe('>=22.23.4');
  });

  test('packageManager pins pnpm 10', () => {
    expect(pkg.packageManager).toMatch(/^pnpm@10\.\d+\.\d+/);
  });

  test('pnpm.overrides has no open-ended >= ranges', () => {
    const overrides: Record<string, string> = pkg.pnpm?.overrides ?? {};
    const openEnded = Object.entries(overrides).filter(([, v]) => v.includes('>'));
    expect(openEnded).toEqual([]);
  });

  test('pnpm.onlyBuiltDependencies is set', () => {
    expect(Array.isArray(pkg.pnpm?.onlyBuiltDependencies)).toBe(true);
  });
});

describe('astro.config.mjs', () => {
  test('uses passthroughImageService', () => {
    const config = readFileSync(resolve(root, 'astro.config.mjs'), 'utf8');
    expect(config).toMatch(/image:\s*{\s*service:\s*passthroughImageService\(\)/);
  });
});
