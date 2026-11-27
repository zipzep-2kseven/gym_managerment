import { createHash, createHmac } from 'node:crypto';
import { z } from 'zod';
import { config } from '../config/index.js';
import { configuredProviders, type OAuthProvider } from '../config/oauth.js';
import { AppError } from '../utils/errors.js';

// Pinned version, not unversioned Graph behavior. Review before Meta retires it.
const FACEBOOK_VERSION = 'v27.0';
export interface OAuthIdentity {
  provider: OAuthProvider;
  subject: string;
  email?: string;
  emailVerified: boolean;
  name?: string;
}
export class OAuthError extends AppError {
  constructor(code: 'OAUTH_FAILED' | 'OAUTH_EMAIL_MISSING' | 'OAUTH_EMAIL_UNVERIFIED' | 'OAUTH_NOT_CONFIGURED' | 'OAUTH_DENIED') {
    super(400, code, 'Không thể đăng nhập bằng nhà cung cấp này.');
  }
}

export function requireOAuthProvider(value: unknown): OAuthProvider {
  if (value !== 'google' && value !== 'facebook') throw new OAuthError('OAUTH_FAILED');
  if (!configuredProviders(config.oauth)[value]) throw new OAuthError('OAUTH_NOT_CONFIGURED');
  return value;
}

const redirectUri = (provider: OAuthProvider) =>
  `${config.oauth.apiOrigin}/api/v1/auth/oauth/${provider}/callback`;

export function authorizationUrl(provider: OAuthProvider, state: string, verifier: string): string {
  const url = new URL(provider === 'google'
    ? 'https://accounts.google.com/o/oauth2/v2/auth'
    : `https://www.facebook.com/${FACEBOOK_VERSION}/dialog/oauth`);
  url.search = new URLSearchParams({
    client_id: config.oauth[provider].clientId, redirect_uri: redirectUri(provider),
    response_type: 'code', scope: provider === 'google' ? 'openid email profile' : 'public_profile,email', state,
    ...(provider === 'google' ? {
      code_challenge: createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
    } : {}),
  }).toString();
  return url.toString();
}

async function providerJson(url: string, init: RequestInit): Promise<unknown> {
  // Do not follow provider redirects or log URLs, bodies, token/code/error details.
  const response = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new OAuthError('OAUTH_FAILED');
  return response.json();
}

export async function exchangeOAuthCode(provider: OAuthProvider, code: string, verifier: string): Promise<OAuthIdentity> {
  const credentials = config.oauth[provider];
  const tokenUrl = provider === 'google'
    ? 'https://oauth2.googleapis.com/token'
    : `https://graph.facebook.com/${FACEBOOK_VERSION}/oauth/access_token`;
  const token = z.object({ access_token: z.string().min(1).max(16384) }).parse(
    await providerJson(tokenUrl, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: credentials.clientId, client_secret: credentials.clientSecret,
        redirect_uri: redirectUri(provider), code, grant_type: 'authorization_code',
        ...(provider === 'google' ? { code_verifier: verifier } : {}),
      }),
    }),
  );
  const profileUrl = new URL(provider === 'google'
    ? 'https://openidconnect.googleapis.com/v1/userinfo'
    : `https://graph.facebook.com/${FACEBOOK_VERSION}/me`);
  if (provider === 'facebook') {
    profileUrl.search = new URLSearchParams({
      fields: 'id,name,email',
      appsecret_proof: createHmac('sha256', credentials.clientSecret).update(token.access_token).digest('hex'),
    }).toString();
  }
  const profile = z.object({
    sub: z.string().min(1).max(255).optional(),
    id: z.string().regex(/^\d+$/).max(255).optional(),
    email: z.string().optional().nullable(),
    email_verified: z.unknown().optional(),
    name: z.string().optional().nullable(),
  }).parse(await providerJson(profileUrl.toString(), { headers: { Authorization: `Bearer ${token.access_token}` } }));
  const subject = provider === 'google' ? profile.sub : profile.id;
  if (!subject) throw new OAuthError('OAUTH_FAILED');
  return {
    provider, subject, email: profile.email ?? undefined, name: profile.name ?? undefined,
    // Meta account/profile verification is NOT an assertion of email ownership.
    emailVerified: provider === 'google' && profile.email_verified === true,
  };
}
