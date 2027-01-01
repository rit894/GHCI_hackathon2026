import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  type AuthProviderClient,
  type AuthUserProfile,
  buildAuthCallbackBaseUrl,
  type EmailVerificationStatus,
  mapAuthErrorToMessage,
  performSignUp,
  RESEND_COOLDOWN_SECONDS,
  validateDisplayName,
  validateEmail,
  validatePassword,
} from '../lib/authService.ts';
import type { SyncStatus, UserPreferences } from '../lib/progressStore.ts';
import type { LanguageCode } from '../types/lesson.ts';
import { EmailVerificationView } from './EmailVerificationView.tsx';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify';

interface AuthViewsProps {
  language: LanguageCode;
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  authClient: AuthProviderClient | null;
  currentUser: AuthUserProfile | null;
  syncStatus: SyncStatus;
  localSavedOk?: boolean;
  preferences: UserPreferences;
  redirectNotice?: string | null;
  verificationStatus?: EmailVerificationStatus;
  onContinueWithoutSignIn: () => void;
  onBackToHome: () => void;
  onOpenDashboard: () => void;
  onSignOut: () => Promise<void>;
  onProfileUpdated: (displayName: string) => void;
  signOutNotice?: string | null;
}

export function AuthViews({
  language,
  mode,
  onModeChange,
  authClient,
  currentUser,
  syncStatus,
  localSavedOk = true,
  preferences,
  redirectNotice,
  verificationStatus = 'none',
  onContinueWithoutSignIn,
  onBackToHome,
  onOpenDashboard,
  onSignOut,
  onProfileUpdated,
  signOutNotice,
}: AuthViewsProps) {
  const ta = language === 'ta';
  const headingRef = useRef<HTMLHeadingElement | null>(null);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [displayName, setDisplayName] = useState(currentUser?.displayName ?? '');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitInFlightRef = useRef(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [formError, setFormError] = useState<string | null>(null);
  const [formMessage, setFormMessage] = useState<string | null>(null);

  useEffect(() => {
    setFormError(null);
    setFormMessage(null);
    headingRef.current?.focus();
  }, [mode, currentUser?.id]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds > 0]);

  useEffect(() => {
    if (currentUser) setDisplayName(currentUser.displayName);
  }, [currentUser]);

  const themeLabel =
    preferences.theme === 'day'
      ? ta
        ? 'பகல் (Light)'
        : 'Light'
      : preferences.theme === 'night'
        ? ta
          ? 'இரவு (Dark)'
          : 'Dark'
        : ta
          ? 'உயர் வேறுபாடு (High Contrast)'
          : 'High Contrast';

  const syncLabel = !localSavedOk
    ? currentUser
      ? syncStatus === 'synced'
        ? ta
          ? 'கிளவுடுடன் ஒத்திசைக்கப்பட்டது (இந்தச் சாதன சேமிப்பு கிடைக்கவில்லை)'
          : 'Synced with your account (device storage unavailable)'
        : ta
          ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தச் சாதனத்தில் சேமிக்க முடியவில்லை'
          : 'Temporarily stored in memory only — could not save on this device'
      : ta
        ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தப் பக்கம் மூடப்பட்டால் முன்னேற்றம் அழியும்'
        : 'Temporarily stored in memory only — progress clears if you close this tab'
    : syncStatus === 'synced'
      ? ta
        ? 'கிளவுடுடன் ஒத்திசைக்கப்பட்டது'
        : 'Synced with your account'
      : syncStatus === 'syncing'
        ? ta
          ? 'கணக்குடன் ஒத்திசைக்கிறது…'
          : 'Syncing with your account…'
        : syncStatus === 'sync-failed'
          ? ta
            ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — கிளவுட் ஒத்திசைவு தோல்வியடைந்தது'
            : 'Saved on this device — cloud sync failed (retries on reconnect)'
          : syncStatus === 'offline-queued'
            ? ta
              ? 'இந்தச் சாதனத்தில் சேமிக்கப்பட்டது — இணையம் திரும்பும்போது ஒத்திசைக்கப்படும்'
              : 'Saved on this device — pending sync when back online'
            : syncStatus === 'memory-only'
              ? ta
                ? 'நினைவகத்தில் மட்டுமே உள்ளது — இந்தச் சாதனத்தில் சேமிக்க முடியவில்லை'
                : 'Temporarily stored in memory only — could not save on this device'
              : ta
                ? 'விருந்தினர் — இந்தச் சாதனத்தில் மட்டுமே சேமிக்கப்பட்டது'
                : 'Guest — saved on this device only';

  // ---------------- EMAIL VERIFICATION CONFIRMATION SCREEN ----------------
  if (mode === 'verify') {
    return (
      <EmailVerificationView
        language={language}
        status={verificationStatus}
        authClient={authClient}
        currentUser={currentUser}
        onContinueToSignIn={() => onModeChange('login')}
        onContinueToDashboard={onOpenDashboard}
        onBackToHome={onBackToHome}
      />
    );
  }

  // ---------------- SIGNED-IN ACCOUNT PROFILE VIEW (except password recovery) ----------------
  if (currentUser && mode !== 'reset') {
    const handleSaveProfile = async (e: FormEvent) => {
      e.preventDefault();
      setFormError(null);
      setFormMessage(null);
      const nameErr = validateDisplayName(displayName, language);
      if (nameErr) {
        setFormError(nameErr);
        return;
      }
      if (!authClient) {
        setFormError(
          ta
            ? 'கணக்குச் சேவை இப்போது இணைக்கப்படவில்லை.'
            : 'Account service is not connected on this build.'
        );
        return;
      }
      setBusy(true);
      try {
        const res = await authClient.updateDisplayName(currentUser.id, displayName);
        if (!res.ok) {
          setFormError(mapAuthErrorToMessage(res.error ?? '', language));
        } else {
          onProfileUpdated(displayName.trim());
          setFormMessage(
            ta ? 'சுயவிவரம் புதுப்பிக்கப்பட்டது.' : 'Profile updated successfully.'
          );
        }
      } finally {
        setBusy(false);
      }
    };

    return (
      <section className="auth-shell" aria-labelledby="account-profile-heading">
        <div className="panel-card auth-card">
          <div className="badge-row">
            <span className="badge badge-ok">
              {ta ? 'கற்பவர் கணக்கு (Learner)' : 'Learner Account'}
            </span>
            <span className="badge">
              {currentUser.emailVerified
                ? ta
                  ? 'மின்னஞ்சல் சரிபார்க்கப்பட்டது'
                  : 'Email verified'
                : ta
                  ? 'மின்னஞ்சல் சரிபார்ப்பு நிலுவை'
                  : 'Email verification pending'}
            </span>
          </div>

          <h1
            id="account-profile-heading"
            ref={headingRef}
            tabIndex={-1}
            className="page-heading"
          >
            {ta ? 'என் கணக்கு மற்றும் விருப்பங்கள்' : 'Account & Preferences'}
          </h1>
          <p className="module-meta" style={{ marginTop: '-0.3rem' }}>
            {currentUser.email} · {syncLabel}
          </p>

          {formError && (
            <div className="notice-banner notice-strict" role="alert">
              <p className="notice-body">{formError}</p>
            </div>
          )}
          {formMessage && (
            <div className="notice-banner notice-ok" role="status">
              <p className="notice-body">{formMessage}</p>
            </div>
          )}

          <form onSubmit={handleSaveProfile} noValidate className="auth-form">
            <div className="form-field">
              <label htmlFor="profile-display-name">
                {ta ? 'காட்சிப் பெயர் (விருப்பமானது)' : 'Display name (optional)'}
              </label>
              <input
                id="profile-display-name"
                type="text"
                className="text-input"
                maxLength={60}
                autoComplete="nickname"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
              <span className="field-hint">
                {ta
                  ? 'தனியுரிமைப் பாதுகாப்பு: பள்ளிப் பெயர், தொலைபேசி எண் அல்லது பிறந்த தேதி தேவையில்லை.'
                  : 'Privacy-first: we never ask for school names, disability details, phone numbers, or date of birth.'}
              </span>
            </div>

            <div className="action-row">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {ta ? 'பெயரைச் சேமி' : 'Save Display Name'}
              </button>
              <button
                type="button"
                className="btn"
                onClick={onOpenDashboard}
              >
                {ta ? 'என் கற்றல் பலகை' : 'Open Dashboard'}
              </button>
            </div>
          </form>

          <div className="prefs-summary-grid" aria-label={ta ? 'சேமித்த விருப்பங்கள்' : 'Saved preferences'}>
            <div className="stat-mini">
              <span className="stat-mini-label">{ta ? 'மொழி' : 'Language'}</span>
              <span className="stat-mini-value">
                {preferences.language === 'ta' ? 'தமிழ்' : 'English'}
              </span>
            </div>
            <div className="stat-mini">
              <span className="stat-mini-label">{ta ? 'நிறத் தோற்றம்' : 'Theme'}</span>
              <span className="stat-mini-value">{themeLabel}</span>
            </div>
            <div className="stat-mini">
              <span className="stat-mini-label">{ta ? 'எழுத்து அளவு' : 'Text Size'}</span>
              <span className="stat-mini-value">{preferences.fontScale}%</span>
            </div>
            <div className="stat-mini">
              <span className="stat-mini-label">{ta ? 'ஒலி வேகம்' : 'Audio Speed'}</span>
              <span className="stat-mini-value">{preferences.audioSpeed}×</span>
            </div>
          </div>

          <div className="notice-banner notice-draft" role="note" style={{ marginTop: '1rem' }}>
            <p className="notice-title">
              {ta ? 'பகிரப்பட்ட சாதனப் பாதுகாப்பு' : 'Shared device protection'}
            </p>
            <p className="notice-body">
              {ta
                ? 'வெளியேறும்போது உங்கள் உள்நுழைவு அமர்வு இந்தச் சாதனத்திலிருந்து நீக்கப்படும். ஒத்திசைக்கப்பட்ட முன்னேற்றத் தற்காலிக சேமிப்பு அழிக்கப்படும்; ஒத்திசைக்கப்படாத மாற்றங்கள் மட்டும் உங்கள் கணக்கு அடையாளத்தில் தனியாகப் பாதுகாக்கப்படும்.'
                : 'Signing out clears your session from this device. Synced cached progress is cleared; any unsynced offline progress remains isolated under your account ID until you sign back in online.'}
            </p>
          </div>

          <div className="action-row">
            <button
              id="btn-auth-reset-link"
              type="button"
              className="btn"
              onClick={() => onModeChange('reset')}
            >
              {ta ? 'கடவுச்சொல்லை மாற்று' : 'Change Password'}
            </button>
            <button
              id="btn-auth-logout"
              type="button"
              className="btn btn-danger"
              onClick={() => void onSignOut()}
            >
              {ta ? 'வெளியேறு (Sign Out)' : 'Sign Out'}
            </button>
          </div>
        </div>
      </section>
    );
  }

  // ---------------- LOGIN / SIGN-UP / FORGOT / RESET FORMS ----------------
  const titleText =
    mode === 'signup'
      ? ta
        ? 'புதிய கற்பவர் கணக்கை உருவாக்கவும்'
        : 'Create a Learner Account'
      : mode === 'forgot'
        ? ta
          ? 'கடவுச்சொல் மீட்பு'
          : 'Reset Your Password'
        : mode === 'reset'
          ? ta
            ? 'புதிய கடவுச்சொல்லை அமைக்கவும்'
            : 'Set a New Password'
          : ta
            ? 'உள்நுழைக'
            : 'Sign In to Diagram Walkthrough';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (submitInFlightRef.current || busy) return;
    if ((mode === 'signup' || mode === 'forgot') && cooldownSeconds > 0) return;
    setFormError(null);
    setFormMessage(null);

    // Run accessible client-side validation even if provider isn't connected yet.
    if (mode === 'forgot') {
      const emailErr = validateEmail(email, language);
      if (emailErr) {
        setFormError(emailErr);
        return;
      }
      if (!authClient) {
        setFormError(
          ta
            ? 'கணக்குச் சேவை இந்தப் பதிப்பில் இணைக்கப்படவில்லை.'
            : 'Cloud authentication is not configured on this build yet.'
        );
        return;
      }
      submitInFlightRef.current = true;
      setBusy(true);
      try {
        // Never append #type=recovery: Supabase appends #access_token=...&type=recovery,
        // and a second '#' breaks fragment parsing on GitHub Pages hash routing.
        const redirectTo = buildAuthCallbackBaseUrl(
          window.location.origin,
          import.meta.env.BASE_URL
        );
        const res = await authClient.sendPasswordReset(email.trim(), redirectTo);
        if (!res.ok) {
          setFormError(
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
          setFormMessage(
            ta
              ? 'இந்த மின்னஞ்சலுக்கு கணக்கு இருந்தால், கடவுச்சொல் மீட்பு இணைப்பு அனுப்பப்பட்டுள்ளது. இன்பாக்ஸ் மற்றும் ஸ்பேம் கோப்புறையைச் சரிபார்க்கவும்.'
              : 'If an account matches that email, a password reset link has been requested. Please check your inbox and spam folder.'
          );
        }
      } finally {
        submitInFlightRef.current = false;
        setBusy(false);
      }
      return;
    }

    if (mode === 'reset') {
      const passErr = validatePassword(password, language, 'signup');
      if (passErr) {
        setFormError(passErr);
        return;
      }
      if (password !== confirmPassword) {
        setFormError(
          ta ? 'இரு கடவுச்சொற்களும் பொருந்தவில்லை.' : 'Passwords do not match.'
        );
        return;
      }
      if (!authClient) {
        setFormError(
          ta
            ? 'கணக்குச் சேவை இந்தப் பதிப்பில் இணைக்கப்படவில்லை.'
            : 'Cloud accounts are not connected on this build yet.'
        );
        return;
      }
      submitInFlightRef.current = true;
      setBusy(true);
      try {
        const res = await authClient.updatePassword(password);
        if (!res.ok) {
          setFormError(
            mapAuthErrorToMessage(
              res.error ?? '',
              language,
              res.errorCode,
              res.errorStatus
            )
          );
        } else {
          setPassword('');
          setConfirmPassword('');
          setFormMessage(
            ta
              ? 'கடவுச்சொல் புதுப்பிக்கப்பட்டது.'
              : 'Your password has been updated.'
          );
        }
      } finally {
        submitInFlightRef.current = false;
        setBusy(false);
      }
      return;
    }

    if (mode === 'signup') {
      if (!authClient) {
        // Still validate all fields accessibly before reporting provider status.
        const emailErr = validateEmail(email, language);
        const passErr = validatePassword(password, language, 'signup');
        const nameErr = validateDisplayName(displayName, language);
        const firstErr =
          emailErr ||
          passErr ||
          (password !== confirmPassword
            ? ta
              ? 'இரு கடவுச்சொற்களும் பொருந்தவில்லை.'
              : 'Passwords do not match.'
            : null) ||
          nameErr;
        setFormError(
          firstErr ??
            (ta
              ? 'கணக்குச் சேவை இந்தப் பதிப்பில் இணைக்கப்படவில்லை (VITE_SUPABASE_URL).'
              : 'Cloud authentication is not configured on this build yet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing).')
        );
        return;
      }
      submitInFlightRef.current = true;
      setBusy(true);
      try {
        const emailRedirectTo = buildAuthCallbackBaseUrl(
          window.location.origin,
          import.meta.env.BASE_URL
        );
        const res = await performSignUp(
          authClient,
          { email, password, confirmPassword, displayName, emailRedirectTo },
          language
        );
        if (!res.ok) {
          setFormError(res.error ?? '');
          if (res.isRateLimited) setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
        } else if (res.emailDeliveryObfuscated) {
          setPassword('');
          setConfirmPassword('');
          setFormError(
            ta
              ? 'இந்த மின்னஞ்சலில் ஏற்கனவே கணக்கு இருக்கலாம். புதிய உறுதிப்படுத்தல் மின்னஞ்சல் அனுப்பப்படவில்லை; உள்நுழைய முயலவும்.'
              : 'An account with this email may already exist, so no new confirmation email was sent. Please try signing in instead.'
          );
        } else if (res.needsEmailVerification) {
          setPassword('');
          setConfirmPassword('');
          setCooldownSeconds(RESEND_COOLDOWN_SECONDS);
          setFormMessage(
            ta
              ? 'பதிவு கோரிக்கை பெறப்பட்டது. உள்நுழையும் முன் உங்கள் இன்பாக்ஸ் மற்றும் ஸ்பேம் கோப்புறையில் உறுதிப்படுத்தல் மின்னஞ்சல் வந்ததா எனப் பார்க்கவும். சில நிமிடங்களில் வரவில்லை என்றால் அமைப்பாளரைத் தொடர்பு கொள்ளவும் அல்லது விருந்தினர் நிலையில் தொடரவும்.'
              : 'Registration submitted. Please check your inbox and spam folder for a confirmation email before logging in. If it does not arrive within a few minutes, ask the organizer to verify mail delivery or continue without signing in.'
          );
        } else {
          setPassword('');
          setConfirmPassword('');
          onOpenDashboard();
        }
      } finally {
        submitInFlightRef.current = false;
        setBusy(false);
      }
      return;
    }

    // Login
    const emailErr = validateEmail(email, language);
    if (emailErr) {
      setFormError(emailErr);
      return;
    }
    const passErr = validatePassword(password, language, 'login');
    if (passErr) {
      setFormError(passErr);
      return;
    }
    if (!authClient) {
      setFormError(
        ta
          ? 'கணக்குச் சேவை இந்தப் பதிப்பில் இணைக்கப்படவில்லை (VITE_SUPABASE_URL). நிர்வாகியிடம் Supabase உள்ளமைவை உறுதிப்படுத்தவும்.'
          : 'Cloud authentication is not configured on this build yet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY missing).'
      );
      return;
    }
    submitInFlightRef.current = true;
    setBusy(true);
    try {
      const res = await authClient.signIn(email.trim(), password);
      if (!res.ok) {
        setFormError(
          mapAuthErrorToMessage(
            res.error ?? '',
            language,
            res.errorCode,
            res.errorStatus
          )
        );
      } else {
        setPassword('');
        onOpenDashboard();
      }
    } finally {
      submitInFlightRef.current = false;
      setBusy(false);
    }
  };

  return (
    <section className="auth-shell" aria-labelledby="auth-main-heading">
      <div className="panel-card auth-card">
        <div className="auth-mode-tabs" role="tablist" aria-label={ta ? 'கணக்கு விருப்பங்கள்' : 'Account options'}>
          <button
            id="tab-auth-login"
            type="button"
            role="tab"
            className="btn-chip"
            aria-selected={mode === 'login'}
            onClick={() => onModeChange('login')}
          >
            {ta ? 'உள்நுழை' : 'Log In'}
          </button>
          <button
            id="tab-auth-signup"
            type="button"
            role="tab"
            className="btn-chip"
            aria-selected={mode === 'signup'}
            onClick={() => onModeChange('signup')}
          >
            {ta ? 'கணக்கை உருவாக்கு' : 'Create Account'}
          </button>
        </div>

        <h1
          id="auth-main-heading"
          ref={headingRef}
          tabIndex={-1}
          className="page-heading"
        >
          {titleText}
        </h1>
        <p className="module-meta" style={{ marginTop: '-0.3rem' }}>
          {ta
            ? 'உங்கள் கற்றல் பலகை, பாடங்கள் மற்றும் ஒலிப்பதிவுகளைத் திறக்க உள்நுழையவும். முதல் பதிவும் உள்நுழைவும் இணைய இணைப்புடன் நடைபெறும்; பின்னர் பதிவிறக்கிய பாடங்கள் ஆஃப்லைனில் இயங்கும்.'
            : 'Sign in to access your personal dashboard, verified lessons, and saved progress. Initial sign-up and login require an internet connection.'}
        </p>

        {redirectNotice && (
          <div className="notice-banner notice-draft" role="status">
            <p className="notice-body">{redirectNotice}</p>
          </div>
        )}

        {signOutNotice && (
          <div id="auth-signout-notice" className="notice-banner notice-ok" role="status">
            <p className="notice-body">{signOutNotice}</p>
          </div>
        )}

        {!authClient && (
          <div className="notice-banner notice-draft" role="status">
            <p className="notice-title">
              {ta
                ? 'கிளவுடு கணக்கு சேவை இணைக்கப்படவில்லை'
                : 'Supabase authentication not yet configured on this build'}
            </p>
            <p className="notice-body">
              {ta
                ? 'இந்த GitHub Pages / உள்ளூர் பதிப்பில் VITE_SUPABASE_URL மற்றும் VITE_SUPABASE_ANON_KEY இன்னும் அமைக்கப்படவில்லை.'
                : 'Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (and run supabase/schema.sql) to enable live learner accounts.'}
            </p>
          </div>
        )}

        {formError && (
          <div id="auth-form-error" className="notice-banner notice-strict" role="alert">
            <p className="notice-body">{formError}</p>
          </div>
        )}
        {formMessage && (
          <div className="notice-banner notice-ok" role="status">
            <p className="notice-body">{formMessage}</p>
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="auth-form">
          {mode === 'signup' && (
            <div className="form-field">
              <label htmlFor="auth-display-name">
                {ta ? 'காட்சிப் பெயர் (விருப்பமானது)' : 'Display name (optional)'}
              </label>
              <input
                id="auth-display-name"
                type="text"
                className="text-input"
                autoComplete="nickname"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={ta ? 'எ.கா. கார்த்திக்' : 'e.g. Karthik'}
              />
              <span className="field-hint">
                {ta
                  ? 'பள்ளிப் பெயர், தொலைபேசி எண் அல்லது பிறந்த தேதி தேவையில்லை.'
                  : 'No school name, phone number, disability info, or date of birth required.'}
              </span>
            </div>
          )}

          {mode !== 'reset' && (
            <div className="form-field">
              <label htmlFor="auth-email">
                {ta ? 'மின்னஞ்சல் முகவரி' : 'Email address'}
              </label>
              <input
                id="auth-email"
                type="email"
                className="text-input"
                autoComplete="email"
                required
                aria-invalid={Boolean(formError && !email.includes('@'))}
                aria-describedby={formError ? 'auth-form-error' : undefined}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@example.com"
              />
            </div>
          )}

          {mode !== 'forgot' && (
            <div className="form-field">
              <label htmlFor="auth-password">
                {mode === 'reset'
                  ? ta
                    ? 'புதிய கடவுச்சொல்'
                    : 'New password'
                  : ta
                    ? 'கடவுச்சொல்'
                    : 'Password'}
              </label>
              <div className="password-row">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  className="text-input"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  required
                  aria-describedby={mode === 'signup' || mode === 'reset' ? 'auth-password-hint' : undefined}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-compact"
                  aria-pressed={showPassword}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword
                    ? ta
                      ? 'மறை'
                      : 'Hide'
                    : ta
                      ? 'காட்டு'
                      : 'Show'}
                </button>
              </div>
              {(mode === 'signup' || mode === 'reset') && (
                <span id="auth-password-hint" className="field-hint">
                  {ta
                    ? 'குறைந்தது 8 எழுத்துகள் கொண்ட கடவுச்சொல்லைப் பயன்படுத்தவும்.'
                    : 'Use at least 8 characters.'}
                </span>
              )}
            </div>
          )}

          {(mode === 'signup' || mode === 'reset') && (
            <div className="form-field">
              <label htmlFor="auth-confirm-password">
                {ta ? 'கடவுச்சொல்லை உறுதிப்படுத்தவும்' : 'Confirm password'}
              </label>
              <input
                id="auth-confirm-password"
                type={showPassword ? 'text' : 'password'}
                className="text-input"
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
          )}

          <div className="action-row" style={{ marginTop: '0.25rem' }}>
            <button
              id="btn-auth-submit"
              type="submit"
              className="btn btn-primary"
              disabled={busy || ((mode === 'signup' || mode === 'forgot') && cooldownSeconds > 0)}
            >
              {busy
                ? ta
                  ? 'காத்திருக்கவும்…'
                  : 'Please wait…'
                : (mode === 'signup' || mode === 'forgot') && cooldownSeconds > 0
                  ? ta
                    ? `${cooldownSeconds} வினாடிகள் காத்திருக்கவும்`
                    : `Wait ${cooldownSeconds}s to retry`
                  : mode === 'signup'
                    ? ta
                      ? 'கற்பவர் கணக்கை உருவாக்கு'
                      : 'Create Learner Account'
                    : mode === 'forgot'
                      ? ta
                        ? 'மீட்பு இணைப்பை அனுப்பு'
                        : 'Send Reset Link'
                      : mode === 'reset'
                        ? ta
                          ? 'கடவுச்சொல்லைப் புதுப்பி'
                          : 'Update Password'
                        : ta
                          ? 'உள்நுழை'
                          : 'Log In'}
            </button>

            {(mode === 'login' || mode === 'signup') && (
              <button
                id="btn-auth-guest"
                type="button"
                className="btn"
                onClick={onContinueWithoutSignIn}
              >
                {ta ? 'உள்நுழையாமல் தொடரவும்' : 'Continue without signing in'}
              </button>
            )}
            <button
              id="btn-auth-home"
              type="button"
              className="btn"
              onClick={onBackToHome}
            >
              {ta ? '← அறிமுகப் பக்கம்' : '← Back to Overview'}
            </button>
          </div>
        </form>

        {(mode === 'signup' || mode === 'forgot') && cooldownSeconds > 0 && (
          <p id="auth-cooldown-status" className="field-hint" role="status">
            {ta
              ? `மற்றொரு மின்னஞ்சலைக் கோரும் முன் ${cooldownSeconds} வினாடிகள் காத்திருக்கவும்.`
              : `Please wait ${cooldownSeconds} seconds before requesting another email.`}
          </p>
        )}

        <div className="auth-footer-links">
          {mode === 'login' && (
            <button
              id="btn-auth-forgot"
              type="button"
              className="btn-link"
              onClick={() => onModeChange('forgot')}
            >
              {ta ? 'கடவுச்சொல்லை மறந்துவிட்டீர்களா?' : 'Forgot password?'}
            </button>
          )}
          {(mode === 'forgot' || mode === 'reset') && (
            <button
              type="button"
              className="btn-link"
              onClick={() => onModeChange('login')}
            >
              {ta ? 'உள்நுழைவுப் பக்கத்திற்குத் திரும்பு' : 'Back to Log In'}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
