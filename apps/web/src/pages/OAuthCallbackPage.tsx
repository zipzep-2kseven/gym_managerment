import { useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useI18n } from '../i18n/I18nProvider';

export function OAuthCallbackPage() {
  const { refreshSession } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const error = params.get('error');

  useEffect(() => {
    const fail = (oauthError: string) => navigate('/login', { replace: true, state: { oauthError } });
    if (error) {
      fail(error);
      return;
    }
    let active = true;
    void refreshSession().then((session) => {
      if (!active) return;
      if (!session) fail('OAUTH_FAILED');
      else if (session.status !== 'ACTIVE') fail('ACCOUNT_DEACTIVATED');
      else navigate(session.must_change_password ? '/change-password' : '/', { replace: true });
    });
    return () => {
      active = false;
    };
  }, [error, navigate, refreshSession]);

  return (
    <div className="loading-screen" role="status">
      <div className="loading-spinner-dark" />
      <p>{t.oauth.finishing}</p>
    </div>
  );
}
