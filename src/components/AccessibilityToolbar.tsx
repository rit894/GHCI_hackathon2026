import { useRef } from 'react';
import type { UiStrings } from '../i18n/uiStrings.ts';
import type { AuthUserProfile } from '../lib/authService.ts';
import type { ContrastTheme, FontScale } from '../lib/progressStore.ts';
import type { LanguageCode } from '../types/lesson.ts';

export type { ContrastTheme, FontScale };
export type AppRouteView = 'home' | 'explore' | 'dashboard' | 'auth';

interface AccessibilityToolbarProps {
  language: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
  contrast: ContrastTheme;
  onContrastChange: (theme: ContrastTheme) => void;
  fontScale: FontScale;
  onFontScaleChange: (scale: FontScale) => void;
  isDevBuild: boolean;
  allowDevDrafts: boolean;
  onAllowDevDraftsChange: (allow: boolean) => void;
  activeView: AppRouteView;
  onNavigateView: (view: AppRouteView) => void;
  currentUser: AuthUserProfile | null;
  guestMode?: boolean;
  ui: UiStrings;
}

export function AccessibilityToolbar({
  language,
  onLanguageChange,
  contrast,
  onContrastChange,
  fontScale,
  onFontScaleChange,
  isDevBuild,
  allowDevDrafts,
  onAllowDevDraftsChange,
  activeView,
  onNavigateView,
  currentUser,
  guestMode,
  ui,
}: AccessibilityToolbarProps) {
  const ta = language === 'ta';

  const hasAccess = Boolean(currentUser || guestMode);
  const panel = useRef<HTMLDialogElement>(null);
  const settings = ta ? 'வாசிப்பு அமைப்புகள்' : 'Reading settings';
  return (
    <header className="mast">
      <div className="mast-inner">
        <button
          id="btn-brand-home"
          className="wordmark"
          onClick={() => onNavigateView(hasAccess ? 'dashboard' : 'home')}
        >
          <img
            src={import.meta.env.BASE_URL + 'icon.svg'}
            alt=""
            width="38"
            height="38"
          />
          {ui.appName}
        </button>
        <nav
          className="nav-links"
          aria-label={ta ? 'வழிசெலுத்தல்' : 'Navigation'}
        >
          {hasAccess ? (
            <>
              <button
                id="btn-nav-modules"
                aria-current={activeView === 'explore' ? 'page' : undefined}
                onClick={() => onNavigateView('explore')}
              >
                {ta ? 'பாடங்கள்' : 'Lessons'}
              </button>
              <button
                id="btn-nav-dashboard"
                aria-current={activeView === 'dashboard' ? 'page' : undefined}
                onClick={() => onNavigateView('dashboard')}
              >
                {ta ? 'முன்னேற்றம்' : 'My progress'}
              </button>
            </>
          ) : activeView === 'home' ? null : (
            <button id="btn-nav-home" onClick={() => onNavigateView('home')}>
              {ta ? 'அறிமுகம்' : 'Overview'}
            </button>
          )}
        </nav>
        <div
          className="language-toggle"
          role="group"
          aria-label={ui.languageLabel}
        >
          <button
            id="btn-lang-ta"
            lang="ta"
            aria-pressed={ta}
            onClick={() => onLanguageChange('ta')}
          >
            தமிழ்
          </button>
          <button
            id="btn-lang-en"
            lang="en"
            aria-pressed={!ta}
            onClick={() => onLanguageChange('en')}
          >
            English
          </button>
        </div>
        <button
          id="btn-nav-account"
          aria-current={activeView === 'auth' ? 'page' : undefined}
          onClick={() => onNavigateView('auth')}
        >
          <svg
            aria-hidden="true"
            width="19"
            height="19"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="12" cy="7" r="4" />
            <path d="M4 21a8 8 0 0116 0" />
          </svg>
          {currentUser ? (ta ? 'கணக்கு' : 'Account') : ta ? 'உள்நுழை' : 'Sign in'}
        </button>
        <button
          id="btn-settings"
          className="dots"
          aria-label={settings}
          title={settings}
          aria-haspopup="dialog"
          aria-controls="read-settings"
          onClick={() => panel.current?.showModal()}
        >
          <svg aria-hidden="true" width="24" height="24" fill="currentColor">
            {[5, 12, 19].map((x) => (
              <circle key={x} cx={x} cy="12" r="2.2" />
            ))}
          </svg>
        </button>
      </div>
      <dialog
        ref={panel}
        id="read-settings"
        aria-labelledby="settings-title"
        onClick={(e) => {
          if (e.target === panel.current) panel.current.close();
        }}
      >
        <div className="read-panel">
          <div className="read-title">
            <h2 id="settings-title">{settings}</h2>
            <button
              className="dots"
              id="close-settings"
              aria-label={ta ? 'மூடு' : 'Close settings'}
              onClick={() => panel.current?.close()}
            >
              ×
            </button>
          </div>
          <div
            className="control-group"
            role="group"
            aria-label={ui.contrastLabel}
          >
            <span className="control-group-label">{ui.contrastLabel}</span>
            <button
              id="btn-contrast-day"
              type="button"
              className="btn-chip"
              aria-pressed={contrast === 'day'}
              onClick={() => onContrastChange('day')}
            >
              {ui.contrastDay}
            </button>
            <button
              id="btn-contrast-night"
              type="button"
              className="btn-chip"
              aria-pressed={contrast === 'night'}
              onClick={() => onContrastChange('night')}
            >
              {ui.contrastNight}
            </button>
            <button
              id="btn-contrast-high"
              type="button"
              className="btn-chip"
              aria-pressed={contrast === 'high-contrast'}
              onClick={() => onContrastChange('high-contrast')}
            >
              {ta ? 'உயர் வேறுபாடு' : 'High Contrast'}
            </button>
          </div>

          <div
            className="control-group"
            role="group"
            aria-label={ui.textSizeLabel}
          >
            <span className="control-group-label">{ui.textSizeLabel}</span>
            {(['100', '115', '130'] as const).map((scale) => (
              <button
                key={scale}
                id={`btn-font-${scale}`}
                type="button"
                className="btn-chip"
                aria-pressed={fontScale === scale}
                onClick={() => onFontScaleChange(scale)}
              >
                {scale}%
              </button>
            ))}
          </div>

          {import.meta.env.DEV && isDevBuild ? (
            <div
              className="control-group"
              role="group"
              aria-label={ui.gateModeLabel}
              style={{ marginLeft: 'auto' }}
            >
              <span className="control-group-label">{ui.gateModeLabel}</span>
              <button
                id="btn-gate-dev"
                type="button"
                className="btn-chip"
                aria-pressed={allowDevDrafts}
                onClick={() => onAllowDevDraftsChange(true)}
              >
                {ui.gateDevDraft}
              </button>
              <button
                id="btn-gate-strict"
                type="button"
                className="btn-chip"
                aria-pressed={!allowDevDrafts}
                onClick={() => onAllowDevDraftsChange(false)}
              >
                {ui.gateStrictStudent}
              </button>
            </div>
          ) : null}
          <div id="diagram-settings" />
          <button
            className="btn btn-primary"
            onClick={() => panel.current?.close()}
          >
            {ta ? 'முடிந்தது' : 'Done'}
          </button>
        </div>
      </dialog>
    </header>
  );
}
