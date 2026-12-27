import type { UiStrings } from '../i18n/uiStrings.ts';
import type { LanguageCode } from '../types/lesson.ts';

export type ContrastTheme = 'day' | 'night';
export type FontScale = '100' | '115' | '130';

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
  ui,
}: AccessibilityToolbarProps) {
  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="brand-block">
          <p className="brand-title">{ui.appName}</p>
          <p className="brand-subtitle">{ui.appSubtitle}</p>
        </div>

        <nav
          className="toolbar-controls"
          aria-label={language === 'ta' ? 'அணுகல்தன்மை கட்டுப்பாடுகள்' : 'Accessibility controls'}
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
            <div className="control-group" role="group" aria-label={ui.gateModeLabel}>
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
            <div className="control-group" role="status" aria-label={ui.gateModeLabel}>
              <span className="control-group-label">{ui.gateStrictStudent}</span>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
