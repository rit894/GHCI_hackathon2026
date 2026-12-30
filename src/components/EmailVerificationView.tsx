import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  type AuthProviderClient,
  type AuthUserProfile,
  buildAuthCallbackBaseUrl,
  type EmailVerificationStatus,
  mapAuthErrorToMessage,
  RESEND_COOLDOWN_SECONDS,
  validateEmail,
} from '../lib/authService.ts';
import type { LanguageCode } from '../types/lesson.ts';

interface EmailVerificationViewProps {
  language: LanguageCode;
  status: EmailVerificationStatus;
  authClient: AuthProviderClient | null;
  currentUser: AuthUserProfile | null;
  onContinueToSignIn: () => void;
  onContinueToDashboard: () => void;
  onBackToHome: () => void;
}

export function EmailVerificationView({
  language,
  status,
  authClient,
  currentUser,
  onContinueToSignIn,
  onContinueToDashboard,
  onBackToHome,
}: EmailVerificationViewProps) {
  const ta = language === 'ta';
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const [resendEmail, setResendEmail] = useState(currentUser?.email ?? '');
  const [busy, setBusy] = useState(false);
  const submitInFlightRef = useRef(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [resendError, setResendError] = useState<string | null>(null);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds > 0]);

  // Only show verified confirmation when verification genuinely succeeded or
  // the current live session is already email-verified.
  const effectiveStatus: EmailVerificationStatus =
    status === 'verifying'
      ? 'verifying'
      : status === 'verified'
        ? currentUser?.emailVerified
          ? 'verified'
          : 'invalid'
        : status === 'none' && currentUser?.emailVerified
          ? 'verified'
          : status;

  useEffect(() => {
    headingRef.current?.focus();
  }, [effectiveStatus]);

  useEffect(() => {
    if (currentUser?.email && !resendEmail) {
      setResendEmail(currentUser.email);
    }
  }, [currentUser?.email, resendEmail]);

  const showResend =
    effectiveStatus === 'expired' ||
    effectiveStatus === 'already_used' ||
    effectiveStatus === 'invalid' ||
    effectiveStatus === 'none';

  const handleResend = async (e: FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || busy || cooldownSeconds > 0) return;
    setResendError(null);
    setResendSuccess(null);

    const err = validateEmail(resendEmail, language);
    if (err) {
      setResendError(err);
      return;
    }
    if (!authClient || !authClient.resendConfirmationEmail) {
      setResendError(
        ta
          ? 'கணக்குச் சேவை இந்தப் பதிப்பில் இணைக்கப்படவில்லை.'
          : 'Email confirmation service is not connected on this build.'
      );
      return;
    }
    submitInFlightRef.current = true;
    setBusy(true);
    try {
      const redirectUrl = buildAuthCallbackBaseUrl(
        window.location.origin,
        import.meta.env.BASE_URL
      );
      const res = await authClient.resendConfirmationEmail(
        resendEmail.trim(),
        redirectUrl
      );
      if (!res.ok) {
        setResendError(
          mapAuthErrorToMessage(
            res.error ?? '',
            language,
            res.errorCode,
            res.errorStatus
          )
        );
        if (res.isRateLimited) setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
      } else {
        setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
        setResendSuccess(
          ta
            ? 'புதிய உறுதிப்படுத்தல் மின்னஞ்சல் கோரப்பட்டுள்ளது. இந்த மின்னஞ்சல் சரிபார்ப்புக்காகக் காத்திருந்தால், உங்கள் இன்பாக்ஸ் மற்றும் ஸ்பேம் கோப்புறையைச் சரிபார்க்கவும்.'
            : 'If this email is waiting for verification, a new confirmation email has been requested. Please check your inbox and spam folder.'
        );
      }
    } finally {
      submitInFlightRef.current = false;
      setBusy(false);
    }
  };

  let badgeText = '';
  let badgeClass = 'badge';
  let headingText = '';
  let bodyText = '';

  if (effectiveStatus === 'verifying') {
    badgeText = ta ? 'சரிபார்ப்பு நடைபெறுகிறது' : 'Verifying';
    headingText = ta
      ? 'உங்கள் மின்னஞ்சல் சரிபார்க்கப்படுகிறது…'
      : 'Verifying your email…';
    bodyText = ta
      ? 'சரிபார்ப்பு இணைப்பைப் பாதுகாப்பாக உறுதிப்படுத்துகிறோம். சில நொடிகள் காத்திருக்கவும்.'
      : 'Please wait a moment while we securely confirm your verification link.';
  } else if (effectiveStatus === 'verified') {
    badgeText = ta ? 'சரிபார்க்கப்பட்டது' : 'Verified';
    badgeClass = 'badge badge-ok';
    headingText = ta
      ? 'மின்னஞ்சல் வெற்றிகரமாகச் சரிபார்க்கப்பட்டது'
      : 'Email verified successfully';
    bodyText = currentUser
      ? ta
        ? 'உங்கள் கணக்கு தயாராக உள்ளது. பாடங்களையும் உங்கள் கற்றல் முன்னேற்றத்தையும் காண கற்றல் பலகைக்குச் செல்லலாம்.'
        : 'Your account is confirmed and signed in. Continue to your dashboard to start exploring verified lessons.'
      : ta
        ? 'உங்கள் மின்னஞ்சல் உறுதிப்படுத்தப்பட்டுள்ளது. தொடங்க உள்நுழையவும்.'
        : 'Your email address is confirmed. Continue to sign in to start learning.';
  } else if (effectiveStatus === 'expired') {
    badgeText = ta ? 'இணைப்பு காலாவதியானது' : 'Link expired';
    badgeClass = 'badge badge-warn';
    headingText = ta
      ? 'சரிபார்ப்பு இணைப்பு காலாவதியாகிவிட்டது'
      : 'Verification link expired';
    bodyText = ta
      ? 'பாதுகாப்புக் காரணங்களுக்காக சரிபார்ப்பு இணைப்புகள் குறிப்பிட்ட நேரத்தில் காலாவதியாகும். கீழே புதிய உறுதிப்படுத்தல் மின்னஞ்சலைக் கோரவும்.'
      : 'For your security, confirmation links expire after a short time. Request a new confirmation email below or try signing in if you already verified your account.';
  } else if (effectiveStatus === 'already_used') {
    badgeText = ta ? 'ஏற்கனவே பயன்படுத்தப்பட்டது' : 'Link already used';
    badgeClass = 'badge badge-warn';
    headingText = ta
      ? 'இந்தச் சரிபார்ப்பு இணைப்பு ஏற்கனவே பயன்படுத்தப்பட்டுள்ளது'
      : 'This verification link has already been used';
    bodyText = ta
      ? 'உங்கள் மின்னஞ்சல் ஏற்கனவே உறுதிப்படுத்தப்பட்டிருக்கலாம். முதலில் உள்நுழைய முயலவும்; இன்னும் சரிபார்க்கப்படவில்லை என்றால் புதிய இணைப்பைக் கோரவும்.'
      : 'Your email may already be confirmed. Try signing in first, or request a new confirmation email below if your account is not yet verified.';
  } else if (effectiveStatus === 'invalid') {
    badgeText = ta ? 'சரிபார்க்க இயலவில்லை' : 'Verification failed';
    badgeClass = 'badge badge-warn';
    headingText = ta
      ? 'சரிபார்ப்பு இணைப்பை உறுதிப்படுத்த முடியவில்லை'
      : 'Verification link could not be confirmed';
    bodyText = ta
      ? 'இந்த இணைப்பு செல்லாததாகவோ அல்லது முழுமையற்றதாகவோ இருக்கலாம். புதிய உறுதிப்படுத்தல் மின்னஞ்சலைக் கோரவும் அல்லது உள்நுழைவுக்குச் செல்லவும்.'
      : 'This link appears invalid or incomplete. Please request a new confirmation email below or continue to sign in.';
  } else {
    badgeText = ta ? 'மின்னஞ்சல் சரிபார்ப்பு' : 'Email verification';
    headingText = ta ? 'மின்னஞ்சல் சரிபார்ப்பு நிலை' : 'Email Verification';
    bodyText = ta
      ? 'செயலில் உள்ள சரிபார்ப்பு இணைப்பு எதுவும் இந்தப் பக்கத்தில் இல்லை. புதிய இணைப்பைக் கோரலாம் அல்லது உள்நுழைவுக்குத் தொடரலாம்.'
      : 'There is no active confirmation link on this page. You can request a new confirmation email below or continue to sign in.';
  }

  return (
    <section className="auth-shell" aria-labelledby="verify-main-heading">
      <div className="panel-card auth-card">
        <div className="badge-row">
          <span className={badgeClass}>{badgeText}</span>
        </div>

        <h1
          id="verify-main-heading"
          ref={headingRef}
          tabIndex={-1}
          className="page-heading"
        >
          {headingText}
        </h1>

        <p
          className="module-meta"
          style={{ marginTop: '-0.25rem' }}
          role={effectiveStatus === 'verified' || effectiveStatus === 'verifying' ? 'status' : 'alert'}
        >
          {bodyText}
        </p>

        <div className="action-row" style={{ marginTop: '0.5rem' }}>
          {effectiveStatus === 'verified' && currentUser ? (
            <button
              id="btn-verify-continue-dashboard"
              type="button"
              className="btn btn-primary"
              onClick={onContinueToDashboard}
            >
              {ta ? 'கற்றல் பலகைக்குத் தொடரவும்' : 'Continue to Dashboard'}
            </button>
          ) : effectiveStatus === 'verifying' ? null : (
            <button
              id="btn-verify-continue-login"
              type="button"
              className="btn btn-primary"
              onClick={onContinueToSignIn}
            >
              {ta ? 'உள்நுழைவுக்குத் தொடரவும்' : 'Continue to Sign In'}
            </button>
          )}

          <button
            id="btn-verify-home"
            type="button"
            className="btn"
            onClick={onBackToHome}
          >
            {ta ? '← அறிமுகப் பக்கம்' : '← Back to Overview'}
          </button>
        </div>

        {showResend && (
          <form
            onSubmit={handleResend}
            noValidate
            className="auth-form"
            style={{ marginTop: '1.25rem', paddingTop: '1rem', borderTop: '1px solid var(--border-subtle)' }}
          >
            <h2 className="section-heading" style={{ fontSize: '1.05rem', marginBottom: '0.2rem' }}>
              {ta
                ? 'உறுதிப்படுத்தல் மின்னஞ்சலை மீண்டும் அனுப்பு'
                : 'Resend confirmation email'}
            </h2>

            {resendError && (
              <div id="verify-resend-error" className="notice-banner notice-strict" role="alert">
                <p className="notice-body">{resendError}</p>
              </div>
            )}
            {resendSuccess && (
              <div id="verify-resend-success" className="notice-banner notice-ok" role="status">
                <p className="notice-body">{resendSuccess}</p>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="verify-resend-email">
                {ta ? 'மின்னஞ்சல் முகவரி' : 'Email address'}
              </label>
              <input
                id="verify-resend-email"
                type="email"
                className="text-input"
                autoComplete="email"
                required
                aria-invalid={Boolean(resendError)}
                aria-describedby={resendError ? 'verify-resend-error' : undefined}
                value={resendEmail}
                onChange={(e) => setResendEmail(e.target.value)}
                placeholder="student@example.com"
              />
            </div>

            <div className="action-row">
              <button
                id="btn-verify-resend"
                type="submit"
                className="btn"
                disabled={busy || cooldownSeconds > 0}
              >
                {busy
                  ? ta
                    ? 'அனுப்புகிறது…'
                    : 'Sending…'
                  : cooldownSeconds > 0
                    ? ta
                      ? `${cooldownSeconds} வினாடிகளில் மீண்டும் அனுப்பலாம்`
                      : `Resend available in ${cooldownSeconds}s`
                    : ta
                      ? 'சரிபார்ப்பு இணைப்பை மீண்டும் அனுப்பு'
                      : 'Resend Confirmation Email'}
              </button>
            </div>
            {cooldownSeconds > 0 && (
              <p id="verify-cooldown-status" className="field-hint" role="status">
                {ta
                  ? `மற்றொரு உறுதிப்படுத்தல் மின்னஞ்சலைக் கோரும் முன் ${cooldownSeconds} வினாடிகள் காத்திருக்கவும்.`
                  : `Please wait ${cooldownSeconds} seconds before requesting another confirmation email.`}
              </p>
            )}
          </form>
        )}
      </div>
    </section>
  );
}
