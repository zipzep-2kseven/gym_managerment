import type { Request, Response } from 'express';
import { z } from 'zod';
import { config } from '../config/index.js';
import { configuredProviders, type OAuthProvider } from '../config/oauth.js';
import { authService } from '../services/auth.service.js';
import { authorizationUrl, exchangeOAuthCode, OAuthError, requireOAuthProvider } from '../services/oauth-provider.service.js';
import { AccountDeactivatedError } from '../utils/errors.js';
import { setAuthCookie } from '../utils/auth-cookie.js';
import { createOAuthState, verifyOAuthState, OAUTH_STATE_TTL } from '../utils/oauth-state.js';

const callbackQuery = z.object({
  state: z.string().min(1).max(128),
  code: z.string().min(1).max(4096).optional(),
  error: z.string().min(1).max(256).optional(),
});
const stateCookie = (provider: OAuthProvider) => ({
  httpOnly: true, secure: config.cookie.secure, sameSite: 'lax' as const,
  path: `/api/v1/auth/oauth/${provider}/callback`, maxAge: OAUTH_STATE_TTL,
});

function webRedirect(res: Response, error?: unknown): void {
  let code: string | undefined;
  if (error) code = error instanceof OAuthError || error instanceof AccountDeactivatedError ? error.code : 'OAUTH_FAILED';
  // With no valid WEB_URL there is no trustworthy web destination. Fail closed
  // to a fixed relative path; never consult Host, forwarded headers or query.
  res.redirect(302, `${config.oauth.webOrigin}/auth/callback${code ? `?error=${code}` : ''}`);
}

export function oauthProvidersController(_req: Request, res: Response): void {
  res.json({ success: true, data: configuredProviders(config.oauth) });
}

export function oauthStartController(req: Request, res: Response): void {
  try {
    const provider = requireOAuthProvider(req.params.provider);
    const flow = createOAuthState(provider, config.jwt.secret);
    res.cookie(`oauth_${provider}`, flow.cookie, stateCookie(provider));
    res.redirect(302, authorizationUrl(provider, flow.state, flow.verifier));
  } catch (error) { webRedirect(res, error); }
}

export async function oauthCallbackController(req: Request, res: Response): Promise<void> {
  // Clear at entry, including invalid state, denial and disabled provider errors.
  // Cookie deletion is sent with the final response, not an atomic replay store.
  if (req.params.provider === 'google' || req.params.provider === 'facebook') {
    res.cookie(`oauth_${req.params.provider}`, '', { ...stateCookie(req.params.provider), maxAge: 0 });
  }
  try {
    const provider = requireOAuthProvider(req.params.provider);
    const query = callbackQuery.parse(req.query);
    const verifier = verifyOAuthState(req.cookies?.[`oauth_${provider}`], query.state, provider, config.jwt.secret);
    if (query.error) throw new OAuthError(query.error === 'access_denied' ? 'OAUTH_DENIED' : 'OAUTH_FAILED');
    if (!query.code) throw new OAuthError('OAUTH_FAILED');
    const identity = await exchangeOAuthCode(provider, query.code, verifier);
    const { token } = await authService.loginWithOAuth(identity);
    setAuthCookie(res, token);
    webRedirect(res);
  } catch (error) {
    // Never forward provider bodies, codes, tokens, SQL or secret-bearing errors.
    webRedirect(res, error);
  }
}
