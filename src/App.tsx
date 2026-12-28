import {Access} from './components/Access.tsx';
import { useEffect, useState } from 'react';
import {
  AccessibilityToolbar,
  type ContrastTheme,
  type FontScale,
} from './components/AccessibilityToolbar.tsx';
import { LessonListScreen } from './components/LessonListScreen.tsx';
import { LessonWorkspace } from './components/LessonWorkspace.tsx';
import { UI_STRINGS } from './i18n/uiStrings.ts';
import { type BuiltInModuleId, loadBuiltInCatalog } from './lib/lessonCatalog.ts';
import type { FocusDimLevel, LanguageCode, LessonLoadResult } from './types/lesson.ts';

interface CatalogEntry {
  id: BuiltInModuleId;
  result: LessonLoadResult;
}

export function App() {
  const isDevBuild = Boolean(import.meta.env.DEV);
  // Tamil ('ta') is the primary demonstration language per project spec
  const [language, setLanguage] = useState<LanguageCode>('ta');
  const [contrast, setContrast] = useState<ContrastTheme>('day');
  const [fontScale, setFontScale] = useState<FontScale>('100');
  const [focusDim, setFocusDim] = useState<FocusDimLevel>('off');

  // Draft previews are hard-locked off in production builds (P4-SEC-01)
  const [devDraftPreference, setDevDraftPreference] = useState<boolean>(isDevBuild);
  const allowDevDrafts = isDevBuild ? devDraftPreference : false;

  const [catalog, setCatalog] = useState<CatalogEntry[]>([]);
  const [selectedModuleId, setSelectedModuleId] = useState<BuiltInModuleId | null>(
    null
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.setAttribute('data-contrast', contrast);
  }, [contrast]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font-scale', fontScale);
  }, [fontScale]);

  useEffect(() => {
    let cancelled = false;
    loadBuiltInCatalog(language, { allowDevDrafts })
      .then((entries) => {
        if (!cancelled) {
          setCatalog(entries);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCatalog([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [language, allowDevDrafts]);

  const ui = UI_STRINGS[language];
  const activeEntry = selectedModuleId
    ? catalog.find((c) => c.id === selectedModuleId)
    : null;

  // If user switches to Strict Student Gate while inside an unapproved draft, safely return to module list
  useEffect(() => {
    if (selectedModuleId && activeEntry && !activeEntry.result.ok) {
      setSelectedModuleId(null);
    }
  }, [activeEntry, selectedModuleId]);

  return (
    <div className="app-shell">
      <a href="#main-app-content" className="skip-link">
        {ui.skipToMain}
      </a>

      <AccessibilityToolbar
        language={language}
        onLanguageChange={setLanguage}
        contrast={contrast}
        onContrastChange={setContrast}
        fontScale={fontScale}
        onFontScaleChange={setFontScale}
        isDevBuild={isDevBuild}
        allowDevDrafts={allowDevDrafts}
        onAllowDevDraftsChange={(allow) => {
          if (isDevBuild) setDevDraftPreference(allow);
        }}
        ui={ui}
      />

      <Access lang={language}/>
      <main id="main-app-content" className="main-content">
        {activeEntry && activeEntry.result.ok ? (
          <LessonWorkspace
            lesson={activeEntry.result.lesson}
            onExitToLessonList={() => setSelectedModuleId(null)}
            focusDim={focusDim}
            onFocusDimChange={setFocusDim}
            ui={ui}
          />
        ) : (
          <LessonListScreen
            language={language}
            onLanguageChange={setLanguage}
            allowDevDrafts={allowDevDrafts}
            catalog={catalog}
            onOpenLesson={(id) => setSelectedModuleId(id)}
            ui={ui}
          />
        )}
      </main>
    </div>
  );
}

export default App;
