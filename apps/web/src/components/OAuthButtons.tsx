import { useQuery } from '@tanstack/react-query';
import { useI18n } from '../i18n/I18nProvider';
import { authService, type OAuthProvider } from '../services/auth.service';

const PROVIDERS: { id: OAuthProvider; name: string; mark: string }[] = [
  { id: 'google', name: 'Google', mark: 'G' },
  { id: 'facebook', name: 'Facebook', mark: 'F' }
];

export function OAuthButtons() {
  const { t } = useI18n();
  const providers = useQuery({ queryKey: ['auth', 'oauth-providers'], queryFn: authService.getOAuthProviders });
  const anyOff = !providers.isPending && PROVIDERS.some(({ id }) => !providers.data?.[id]);

  return (
    <section className="auth-oauth" aria-label={t.oauth.label}>
      <p className="auth-oauth__or label">{t.oauth.or}</p>
      <div className="auth-oauth__list">
        {PROVIDERS.map(({ id, name, mark }) => (
          <button
            key={id}
            className="auth-oauth__button"
            type="button"
            disabled={!providers.data?.[id]}
            aria-describedby={anyOff && !providers.data?.[id] ? 'oauth-note' : undefined}
            onClick={() => window.location.assign(authService.oauthStartUrl(id))}
          >
            <span className="auth-oauth__mark" aria-hidden="true">
              {mark}
            </span>
            {t.oauth.continueWith(name)}
          </button>
        ))}
      </div>
      {anyOff && (
        <p className="auth-oauth__note" id="oauth-note">
          {t.oauth.disabled}
        </p>
      )}
    </section>
  );
}
