/**
 * apiToken.ts — helpers for machine-to-machine API tokens.
 *
 * A token is issued once in plaintext; only its SHA-256 hash is stored.
 * Verification is a constant-time lookup by hash.
 */
import { createHash, randomBytes } from 'crypto';

const TOKEN_PREFIX = 'tec_';

/** Generate a new opaque token (plaintext) — shown to the caller once. */
export function generateApiToken(): string {
  return TOKEN_PREFIX + randomBytes(24).toString('hex');
}

/** Hash a token for storage / lookup (SHA-256 hex). */
export function hashApiToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Short, non-secret prefix used to identify a token in listings. */
export function apiTokenPrefix(token: string): string {
  return token.slice(0, TOKEN_PREFIX.length + 8);
}
