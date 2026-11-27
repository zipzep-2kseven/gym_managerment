import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth.js';
import { ApiClientError } from '../services/api-client.js';
import { useI18n } from '../i18n/I18nProvider';
import { OAuthButtons } from '../components/OAuthButtons';
import { postAuthPath } from '../utils/workspace';

interface FormErrors {
  full_name?: string;
  email?: string;
  phone?: string;
  password?: string;
  general?: string;
}

const PHONE_REGEX = /^(?:\+84|0)[35789]\d{8}$/;

export const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {};

    const trimmedName = fullName.trim();
    if (!trimmedName) {
      newErrors.full_name = t.errors.nameRequired;
    } else if (trimmedName.length < 2 || trimmedName.length > 100) {
      newErrors.full_name = t.errors.nameLength;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      newErrors.email = t.errors.emailRequired;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      newErrors.email = t.errors.emailFormat;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      newErrors.phone = t.errors.phoneFormat;
    }

    if (!password) {
      newErrors.password = t.errors.passwordRequired;
    } else {
      if (password.length < 8 || password.length > 128) {
        newErrors.password = t.errors.passwordLength;
      } else if (!/[A-Z]/.test(password)) {
        newErrors.password = t.errors.passwordUpper;
      } else if (!/[0-9]/.test(password)) {
        newErrors.password = t.errors.passwordDigit;
      }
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
      const session = await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() ? phone.trim() : null,
      });

      // Session is set by the backend; continue to the new account's workspace
      navigate(postAuthPath(session, location.state), { replace: true });
    } catch (err: unknown) {
      if (err instanceof ApiClientError) {
        if (err.code === 'NETWORK_ERROR') {
          setErrors({ general: t.errors.network });
        } else if (err.code === 'UNTRUSTED_ORIGIN') {
          setErrors({ general: t.errors.untrustedOrigin });
        } else if (err.code === 'EMAIL_ALREADY_EXISTS') {
          setErrors({
            email: t.errors.emailTakenField,
            general: t.errors.emailTaken,
          });
        } else if (err.code === 'PHONE_ALREADY_EXISTS') {
          setErrors({
            phone: t.errors.phoneTakenField,
            general: t.errors.phoneTaken,
          });
        } else if (err.code === 'VALIDATION_ERROR') {
          const fieldErrors: FormErrors = {};
          if (err.details && Array.isArray(err.details)) {
            for (const detail of err.details) {
              if (detail.field === 'full_name') fieldErrors.full_name = detail.message;
              else if (detail.field === 'email') fieldErrors.email = detail.message;
              else if (detail.field === 'password') fieldErrors.password = detail.message;
              else if (detail.field === 'phone') fieldErrors.phone = detail.message;
            }
          }
          setErrors({
            ...fieldErrors,
            general: err.message || t.errors.invalidData,
          });
        } else {
          setErrors({ general: err.message || t.errors.registerFailed });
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
      <h2 className="auth-title">{t.register.title}</h2>

      {errors.general && (
        <div className="alert-banner alert-error" role="alert" aria-live="polite" data-testid="register-error-alert">
          {errors.general}
        </div>
      )}

      <form onSubmit={handleSubmit} className="auth-form" noValidate>
        <div className="form-group">
          <label htmlFor="register-fullname" className="form-label">
            {t.fields.fullName}
          </label>
          <input
            id="register-fullname"
            type="text"
            name="full_name"
            aria-invalid={!!errors.full_name}
            aria-describedby={errors.full_name ? "register-full_name-error" : undefined}
            autoComplete="name"
            required
            disabled={isSubmitting}
            value={fullName}
            onChange={(e) => {
              setFullName(e.target.value);
              if (errors.full_name) setErrors((prev) => ({ ...prev, full_name: undefined }));
            }}
            className={`form-input ${errors.full_name ? 'has-error' : ''}`}
            placeholder={t.fields.fullNamePlaceholder}
          />
          {errors.full_name && (
            <span className="form-error" role="alert" id="register-full_name-error">
              {errors.full_name}
            </span>
          )}
        </div>

        <div className="auth-form__row">
          <div className="form-group">
            <label htmlFor="register-email" className="form-label">
              {t.fields.email}
            </label>
            <input
              id="register-email"
              type="email"
              name="email"
              aria-invalid={!!errors.email}
              aria-describedby={errors.email ? "register-email-error" : undefined}
              autoComplete="email"
              required
              disabled={isSubmitting}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errors.email) setErrors((prev) => ({ ...prev, email: undefined }));
              }}
              className={`form-input ${errors.email ? 'has-error' : ''}`}
              placeholder="name@example.com"
            />
            {errors.email && (
              <span className="form-error" role="alert" id="register-email-error">
                {errors.email}
              </span>
            )}
          </div>

          <div className="form-group">
            <label htmlFor="register-phone" className="form-label">
              <span>{t.fields.phone}</span>
              <span className="form-label-optional">{t.fields.optional}</span>
            </label>
            <input
              id="register-phone"
              type="tel"
              name="phone"
              aria-invalid={!!errors.phone}
              aria-describedby={errors.phone ? "register-phone-error" : undefined}
              autoComplete="tel"
              disabled={isSubmitting}
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
              }}
              className={`form-input ${errors.phone ? 'has-error' : ''}`}
              placeholder="0912345678"
            />
            <span className="form-helper">{t.fields.phoneHint}</span>
            {errors.phone && (
              <span className="form-error" role="alert" id="register-phone-error">
                {errors.phone}
              </span>
            )}
          </div>
        </div>

        <div className="form-group">
          <label htmlFor="register-password" className="form-label">
            {t.fields.password}
          </label>
          <input
            id="register-password"
            type="password"
            name="password"
            aria-invalid={!!errors.password}
            aria-describedby={errors.password ? "register-password-error" : undefined}
            autoComplete="new-password"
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
          <span className="form-helper">{t.fields.passwordHint}</span>
          {errors.password && (
            <span className="form-error" role="alert" id="register-password-error">
              {errors.password}
            </span>
          )}
        </div>

        <button
          type="submit"
          className="btn-primary"
          disabled={isSubmitting}
          data-testid="register-submit-btn"
        >
          {isSubmitting ? (
            <>
              <span className="spinner" aria-hidden="true" />
              {t.register.pending}
            </>
          ) : (
            t.register.submit
          )}
        </button>
      </form>

      <OAuthButtons />

      <div className="auth-footer">
        {t.register.switchText}
        <Link to="/login">{t.register.switchLink}</Link>
      </div>
    </div>
  );
};

export default RegisterPage;
