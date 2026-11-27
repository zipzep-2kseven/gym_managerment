import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { ApiClientError } from '../services/api-client.js';
import { useI18n } from '../i18n/I18nProvider';
import type { OAuthErrorCode } from '../i18n/messages';
import { OAuthButtons } from '../components/OAuthButtons';
import { postAuthPath } from '../utils/workspace';

interface FormErrors {
  email?: string;
  password?: string;
  general?: string;
}

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>(() => {
    const code = (location.state as { oauthError?: string } | null)?.oauthError;
    if (!code) return {};
    return { general: t.oauth.errors[code in t.oauth.errors ? (code as OAuthErrorCode) : 'OAUTH_FAILED'] };
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Validate form inputs inline / before submit
  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = t.errors.emailEmpty;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = t.errors.emailFormat;
    }

    if (!password) {
      newErrors.password = t.errors.passwordEmpty;
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!validateForm() || isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    setErrors({});

    try {
      const session = await login({
        email: email.trim().toLowerCase(),
        password,
      });

      // Forced password change first, then the page the user came from, else the role workspace
      navigate(postAuthPath(session, location.state), { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.code === 'NETWORK_ERROR') {
          setErrors({ general: t.errors.network });
        } else if (err.code === 'UNTRUSTED_ORIGIN') {
          setErrors({ general: t.errors.untrustedOrigin });
        } else if (err.code === 'INVALID_CREDENTIALS') {
          setErrors({ general: t.errors.invalidCredentials });
        } else if (err.code === 'ACCOUNT_DEACTIVATED') {
          setErrors({ general: t.errors.deactivated });
        } else if (err.code === 'VALIDATION_ERROR') {
          const fieldErrors: FormErrors = {};
          if (err.details && Array.isArray(err.details)) {
            for (const detail of err.details) {
              if (detail.field === 'email') fieldErrors.email = detail.message;
              else if (detail.field === 'password') fieldErrors.password = detail.message;
            }
          }
          setErrors({
            ...fieldErrors,
            general: err.message || t.errors.invalidData,
          });
        } else {
          setErrors({ general: err.message || t.errors.loginFailed });
        }
      } else {
        setErrors({ general: t.errors.network });
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <h2 className="auth-title">{t.login.title}</h2>

      {errors.general && (
        <div className="alert-banner alert-error" role="alert" aria-live="polite" data-testid="login-error-alert">
          {errors.general}
        </div>
      )}

      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <div className="form-group">
          <label htmlFor="login-email" className="form-label">
            {t.fields.email}
          </label>
          <input
            id="login-email"
            type="email"
            name="email"
            aria-invalid={!!errors.email}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            autoComplete="email"
            required
            disabled={isSubmitting}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
            }}
            onBlur={() => {
              if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
                setErrors((prev) => ({ ...prev, email: t.errors.emailFormat }));
              }
            }}
            className={`form-input ${errors.email ? 'has-error' : ''}`}
            placeholder="name@example.com"
          />
          {errors.email && (
            <span className="form-error" role="alert" id="login-email-error">
              {errors.email}
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="login-password" className="form-label">
            {t.fields.password}
          </label>
          <input
            id="login-password"
            type="password"
            name="password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "login-password-error" : undefined}
            autoComplete="current-password"
            required
            disabled={isSubmitting}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (errors.password) setErrors((prev) => ({ ...prev, password: undefined }));
            }}
            className={`form-input ${errors.password ? 'has-error' : ''}`}
            placeholder="••••••••"
          />
          {errors.password && (
            <span className="form-error" role="alert" id="login-password-error">
              {errors.password}
            </span>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting}
          data-testid="login-submit-btn"
        >
          {isSubmitting ? (
            <>
              <span className="spinner" aria-hidden="true" />
              {t.login.pending}
            </>
          ) : (
            t.login.submit
          )}
        </button>
      </form>

      <OAuthButtons />

      <div className="auth-footer">
        {t.login.switchText}
        <Link to="/register">{t.login.switchLink}</Link>
      </div>
    </div>
  );
};

export default LoginPage;
