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
  guestMode = false,
  ui,
}: AccessibilityToolbarProps) {
  const ta = language === 'ta';
  const hasAppAccess = Boolean(currentUser || guestMode);

  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="header-top-row">
          <button
            id="btn-brand-home"
            type="button"
            className="brand-button"
            onClick={() => onNavigateView(hasAppAccess ? 'dashboard' : 'home')}
          >
            <img
              src={`${import.meta.env.BASE_URL}icon.svg`}
              alt=""
              width="40"
              height="40"
              className="brand-mark"
              aria-hidden="true"
            />
            <span className="brand-text">
              <span className="brand-title">{ui.appName}</span>
              <span className="brand-subtitle">{ui.appSubtitle}</span>
            </span>
          </button>

          <nav
            className="primary-nav"
            aria-label={ta ? 'முதன்மை வழிசெலுத்தல்' : 'Primary navigation'}
          >
            {hasAppAccess ? (
              <>
                <button
                  id="btn-nav-dashboard"
                  type="button"
                  className="nav-tab"
                  aria-current={activeView === 'dashboard' ? 'page' : undefined}
                  onClick={() => onNavigateView('dashboard')}
                >
                  {ta ? 'முகப்பு பலகை' : 'Dashboard'}
                </button>
                <button
                  id="btn-nav-modules"
                  type="button"
                  className="nav-tab"
                  aria-current={activeView === 'explore' ? 'page' : undefined}
                  onClick={() => onNavigateView('explore')}
                >
                  {ta ? 'பாடங்கள்' : 'Lessons'}
                </button>
                <button
                  id="btn-nav-account"
                  type="button"
                  className="nav-tab nav-tab-account"
                  aria-current={activeView === 'auth' ? 'page' : undefined}
                  onClick={() => onNavigateView('auth')}
                >
                  <span
                    className="status-dot"
                    data-signed-in={currentUser ? 'true' : 'false'}
                    aria-hidden="true"
                  />
                  {currentUser
                    ? currentUser.displayName || (ta ? 'என் கணக்கு' : 'Account')
                    : ta
                      ? 'விருந்தினர் · உள்நுழை'
                      : 'Guest · Sign In'}
                </button>
              </>
            ) : (
              <>
                <button
                  id="btn-nav-home"
                  type="button"
                  className="nav-tab"
                  aria-current={activeView === 'home' ? 'page' : undefined}
                  onClick={() => onNavigateView('home')}
                >
                  {ta ? 'அறிமுகம்' : 'Overview'}
                </button>
                <button
                  id="btn-nav-account"
                  type="button"
                  className="nav-tab nav-tab-account"
                  aria-current={activeView === 'auth' ? 'page' : undefined}
                  onClick={() => onNavigateView('auth')}
                >
                  <span
                    className="status-dot"
                    data-signed-in="false"
                    aria-hidden="true"
                  />
                  {ta ? 'உள்நுழை' : 'Sign In'}
                </button>
              </>
            )}
          </nav>
        </div>

        <nav
          className="toolbar-controls"
          aria-label={ta ? 'மொழி மற்றும் வாசிப்பு வசதி' : 'Language and reading comfort'}
        >
          <div className="control-group" role="group" aria-label={ui.languageLabel}>
            <span className="control-group-label">{ui.languageLabel}</span>
            <button
              id="btn-lang-ta"
              type="button"
              className="btn-chip"
              lang="ta"
              aria-pressed={language === 'ta'}
              onClick={() => onLanguageChange('ta')}
            >
              தமிழ்
            </button>
            <button
              id="btn-lang-en"
              type="button"
              className="btn-chip"
              lang="en"
              aria-pressed={language === 'en'}
              onClick={() => onLanguageChange('en')}
            >
              English
            </button>
          </div>

          <div className="control-group" role="group" aria-label={ui.contrastLabel}>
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

          <div className="control-group" role="group" aria-label={ui.textSizeLabel}>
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
          ) : (
            <div
              className="control-group gate-status-pill"
              role="status"
              aria-label={ui.gateModeLabel}
              style={{ marginLeft: 'auto' }}
            >
              <span className="control-group-label">{ui.gateStrictStudent}</span>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
