export type OAuthProvider = 'google' | 'facebook';

// Only absolute origins are accepted. No credentials, paths, fragments or query.
function origin(value: string | undefined, production: boolean): string {
  try {
    const url = new URL(value ?? '');
    if (!['http:', 'https:'].includes(url.protocol) || (production && url.protocol !== 'https:') ||
      url.username || url.password || url.pathname !== '/' || url.search || url.hash) return '';
    return url.origin;
  } catch { return ''; }
}

export function readOAuthConfig(env: NodeJS.ProcessEnv) {
  const production = env.NODE_ENV === 'production';
  return {
    apiOrigin: origin(env.API_PUBLIC_URL, production),
    webOrigin: origin(env.WEB_URL, production),
    google: { clientId: env.GOOGLE_CLIENT_ID?.trim() ?? '', clientSecret: env.GOOGLE_CLIENT_SECRET?.trim() ?? '' },
    facebook: { clientId: env.FACEBOOK_APP_ID?.trim() ?? '', clientSecret: env.FACEBOOK_APP_SECRET?.trim() ?? '' },
  };
}

export function configuredProviders(oauth: ReturnType<typeof readOAuthConfig>) {
  const enabled = (provider: OAuthProvider) =>
    Boolean(oauth.apiOrigin && oauth.webOrigin && oauth[provider].clientId && oauth[provider].clientSecret);
  return { google: enabled('google'), facebook: enabled('facebook') };
}
