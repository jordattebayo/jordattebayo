import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, test } from 'vitest';

const root = process.cwd();
const vercelJsonPath = resolve(root, 'vercel.json');

type HeaderRule = { source: string; headers: { key: string; value: string }[] };

function globalHeaders(): Record<string, string> {
  const config = JSON.parse(readFileSync(vercelJsonPath, 'utf8')) as { headers?: HeaderRule[] };
  const rule = config.headers?.find((h) => h.source === '/(.*)');
  if (!rule) throw new Error('vercel.json has no headers rule for source "/(.*)"');
  return Object.fromEntries(rule.headers.map(({ key, value }) => [key.toLowerCase(), value]));
}

function cspDirectives(): Map<string, string[]> {
  const csp = globalHeaders()['content-security-policy-report-only'] ?? '';
  return new Map(
    csp
      .split(';')
      .map((d) => d.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...values]) => [name, values]),
  );
}

function listFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    return entry.isDirectory() ? listFiles(full) : [full];
  });
}

const srcFiles = () => listFiles(resolve(root, 'src')).map((f) => readFileSync(f, 'utf8'));

function externalImageOrigins(): string[] {
  const pattern = /(?:!\[[^\]]*\]\(|<img[^>]*\ssrc=")(https?:\/\/[^)"\s]+)/g;
  const origins = srcFiles().flatMap((text) =>
    [...text.matchAll(pattern)].map((m) => new URL(m[1]).origin),
  );
  return [...new Set(origins)];
}

describe('vercel.json security headers', () => {
  test('vercel.json exists', () => {
    expect(existsSync(vercelJsonPath)).toBe(true);
  });

  test('global rule sets baseline headers', () => {
    const headers = globalHeaders();
    expect(headers['content-security-policy-report-only']).toBeTruthy();
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    const permissions = headers['permissions-policy'] ?? '';
    for (const feature of ['camera', 'microphone', 'geolocation']) {
      expect(permissions).toContain(`${feature}=()`);
    }
  });

  test('CSP locks down framing, plugins and base URI', () => {
    const csp = cspDirectives();
    expect(csp.get('frame-ancestors')).toEqual(["'none'"]);
    expect(csp.get('object-src')).toEqual(["'none'"]);
    expect(csp.get('base-uri')).toEqual(["'self'"]);
    expect(csp.get('default-src')).toEqual(["'self'"]);
    expect(csp.get('script-src')).toEqual(["'self'"]);
  });

  test('CSP img-src allows every external image host used in src/', () => {
    const imgSrc = cspDirectives().get('img-src') ?? [];
    const origins = externalImageOrigins();
    expect(origins).toEqual(
      expect.arrayContaining([
        'https://media.tenor.com',
        'https://media1.tenor.com',
        'https://media.giphy.com',
      ]),
    );
    expect(imgSrc).toEqual(expect.arrayContaining(origins));
  });

  test('CSP disallows all frames', () => {
    expect(cspDirectives().get('frame-src')).toEqual(["'none'"]);
  });
});

describe('/beyblade removed', () => {
  test('page, layout and assets are gone', () => {
    for (const path of ['src/pages/beyblade.astro', 'src/layouts/BeyLayout.astro', 'public/beyblade']) {
      expect(existsSync(resolve(root, path)), path).toBe(false);
    }
  });
});
