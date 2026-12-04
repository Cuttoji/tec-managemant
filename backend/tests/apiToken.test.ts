import { describe, it, expect } from 'vitest';
import { generateApiToken, hashApiToken, apiTokenPrefix } from '@/lib/apiToken';

describe('apiToken helpers', () => {
  it('generates a token with the tec_ prefix and expected entropy', () => {
    const t = generateApiToken();
    expect(t.startsWith('tec_')).toBe(true);
    expect(t.length).toBe(4 + 48); // 24 random bytes -> 48 hex chars
  });

  it('generates unique tokens', () => {
    expect(generateApiToken()).not.toBe(generateApiToken());
  });

  it('hashes deterministically to 64 hex chars', () => {
    const h = hashApiToken('tec_abc');
    expect(h).toBe(hashApiToken('tec_abc'));
    expect(h).toMatch(/^[0-9a-f]{64}$/);
  });

  it('produces a short identifying prefix that is a real token slice', () => {
    const t = generateApiToken();
    const p = apiTokenPrefix(t);
    expect(p).toBe(t.slice(0, 12));
    expect(t.startsWith(p)).toBe(true);
  });
});
