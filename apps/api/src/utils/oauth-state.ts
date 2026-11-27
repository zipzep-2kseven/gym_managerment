import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import type { OAuthProvider } from '../config/oauth.js';

export const OAUTH_STATE_TTL = 10 * 60 * 1000;
const nonceSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
const stateSchema = z.object({
  provider: z.enum(['google', 'facebook']),
  nonce: nonceSchema,
  verifier: nonceSchema,
  issuedAt: z.number().int(),
  expiresAt: z.number().int(),
}).strict();

function signature(payload: string, secret: string): Buffer {
  // Domain-separated key: the cookie cannot be used as an application JWT.
  const key = createHmac('sha256', secret).update('multi-gym/oauth-state/v1').digest();
  return createHmac('sha256', key).update(payload).digest();
}

export function createOAuthState(provider: OAuthProvider, secret: string, now = Date.now()) {
  const nonce = randomBytes(32).toString('base64url');
  const verifier = randomBytes(32).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    provider, nonce, verifier, issuedAt: now, expiresAt: now + OAUTH_STATE_TTL,
  })).toString('base64url');
  return { state: nonce, verifier, cookie: `${payload}.${signature(payload, secret).toString('base64url')}` };
}

// Stateless: clearing the browser cookie is NOT a server-side replay ledger.
// The provider must enforce one-time authorization codes (Google also binds PKCE).
export function verifyOAuthState(
  cookie: unknown, state: unknown, provider: OAuthProvider, secret: string, now = Date.now(),
): string {
  if (typeof cookie !== 'string' || cookie.length > 2048 || !nonceSchema.safeParse(state).success) {
    throw new Error('Invalid OAuth state');
  }
  const parts = cookie.split('.');
  if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !nonceSchema.safeParse(parts[1]).success) {
    throw new Error('Invalid OAuth state');
  }
  const mac = Buffer.from(parts[1], 'base64url');
  if (mac.length !== 32 || !timingSafeEqual(mac, signature(parts[0], secret))) throw new Error('Invalid OAuth state');
  const data = stateSchema.parse(JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8')));
  if (data.provider !== provider || data.issuedAt > now || data.expiresAt <= now ||
      data.expiresAt - data.issuedAt !== OAUTH_STATE_TTL ||
      !timingSafeEqual(Buffer.from(data.nonce), Buffer.from(state as string))) {
    throw new Error('Invalid OAuth state');
  }
  return data.verifier;
}
