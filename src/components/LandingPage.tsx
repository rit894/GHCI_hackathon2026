import { useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types/lesson.ts';

interface LandingPageProps {
  language: LanguageCode;
  onSignIn: () => void;
  onGetStarted: () => void;
}

type PreviewKind = 'reflex' | 'circulation' | 'graph';

export function LandingPage({
  language,
  onSignIn,
  onGetStarted,
}: LandingPageProps) {
  const ta = language === 'ta';
  const [preview, setPreview] = useState<PreviewKind>('reflex');
  const rootRef = useRef<HTMLDivElement | null>(null);

  // Progressive scroll-triggered reveal; respects prefers-reduced-motion and never hijacks scroll.
  useEffect(() => {
    const container = rootRef.current;
    if (!container || typeof IntersectionObserver === 'undefined') return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const nodes = Array.from(container.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (reduced) {
      nodes.forEach((n) => n.classList.add('is-visible'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    );
    nodes.forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const pipelineSteps = ta
    ? [
        {
          title: 'பாடநூல் வரைபடம்',
          body: 'NCERT வகுப்பு 9–10 அறிவியல் மற்றும் கணிதப் படங்கள் ஆதாரமாக எடுத்துக்கொள்ளப்படுகின்றன.',
        },
        {
          title: 'AI பகுப்பாய்வு',
          body: 'Gemini பார்வை-மொழி மாதிரி பகுதிகள், அம்புகள் மற்றும் அளவுகோல்களை வரைவாகப் பிரித்தெடுக்கிறது.',
        },
        {
          title: 'அறிவு வரைபடம்',
          body: 'மொழி-சாராத JSON வரைபடம் பகுதிகள், திசை இணைப்புகள் மற்றும் ஆயத்தொலைவுகளை ஒழுங்குபடுத்துகிறது.',
        },
        {
          title: 'ஆசிரியர் சரிபார்ப்பு',
          body: 'மனித ஆசிரியர் சரிபார்ப்பு மற்றும் SHA-256 ஒருமைப்பாடு இன்றி எதுவும் மாணவர்களை அடையாது.',
        },
        {
          title: 'அணுகத்தக்க கற்றல்',
          body: 'TalkBack பொத்தான்கள், தமிழ்/ஆங்கில ஒலி மற்றும் ஆஃப்லைன் PWA மூலம் சுயமாகக் கற்கலாம்.',
        },
      ]
    : [
        {
          title: 'Textbook diagram',
          body: 'Starts with NCERT Class 9–10 science and linear mathematics figures.',
        },
        {
          title: 'AI extraction',
          body: 'Gemini proposes components, arrows, coordinates, and graph scales as a draft.',
        },
        {
          title: 'Structured knowledge graph',
          body: 'A language-neutral JSON graph stores directed links, cycles, and verified values.',
        },
        {
          title: 'Human verification',
          body: 'Automated checks and teacher sign-off with SHA-256 hashing gate every lesson.',
        },
        {
          title: 'Accessible learning',
          body: 'TalkBack-first buttons, Tamil & English audio, and offline quizzes let learners explore independently.',
        },
      ];

  const features = ta
    ? [
        { tag: 'வரிசைப் பாதை', title: 'அனிச்சை வில் ஆய்வு', body: 'தூண்டல் முதல் விளைவுறுப்பு வரை உள்ள முக்கியப் பாதையையும் மூளைக்குச் செல்லும் கிளை வழியையும் படிகளாக அறியலாம்.' },
        { tag: 'சுழற்சி', title: 'மனித இரத்த ஓட்டம்', body: 'நுரையீரல் மற்றும் உடல் சுழற்சிகளை இணைக்கும் இரட்டை இரத்த ஓட்ட வளையத்தைத் திசை தவறாமல் பின்தொடரலாம்.' },
        { tag: 'கணிதம்', title: 'நிலை–நேர வரைபடம்', body: 'அச்சுகள், புள்ளிகள், சாய்வு மற்றும் அணுகத்தக்க எண் அட்டவணையைத் தனித்தனியாக ஆராயலாம்.' },
        { tag: 'இருமொழி ஒலி', title: 'தமிழ் & ஆங்கில விவரிப்பு', body: '0.75×, 1.0×, 1.25× மற்றும் 1.5× வேகக் கட்டுப்பாடு கொண்ட AI-உருவாக்கிய (TTS) ஒலிப்பதிவுகள்.' },
        { tag: 'வழிசெலுத்தல்', title: 'வழிகாட்டப்பட்ட & சுதந்திர ஆய்வு', body: 'வரிசையான பாதையிலும், உள்வரும்/வெளிச்செல்லும் இணைப்புகள் வழியாகச் சுதந்திரமாகவும் நகரலாம்.' },
        { tag: 'குறைந்த பார்வை', title: 'கவன முறை (Focus Mode)', body: 'தேர்ந்தெடுக்கப்பட்ட பகுதியை மட்டும் முன்னிலைப்படுத்தி, சுற்றியுள்ள பகுதிகளை மென்மையாக்கும் வசதி.' },
        { tag: 'மதிப்பீடு', title: 'அணுகத்தக்க வினாடி வினா', body: 'நேரடி, இரு-படி, தலைகீழ் மற்றும் வரிசைப்படுத்தும் கேள்விகள் — தவறான பதிலில் திருத்த இணைப்புக்குத் தாவுகிறது.' },
        { tag: 'கணக்கு', title: 'தனிப்பட்ட கற்றல் முன்னேற்றம்', body: 'Supabase கணக்கு மூலம் ஒவ்வொரு மாணவரின் முன்னேற்றம், மதிப்பெண்கள் மற்றும் விருப்பங்கள் தனித்தனியே சேமிக்கப்படும்.' },
        { tag: 'ஆஃப்லைன்', title: 'இணையமில்லா கற்றல்', body: 'முதல் உள்நுழைவு மற்றும் பதிவிறக்கத்திற்குப் பிறகு Service Worker வழியே பாடங்களும் ஒலியும் ஆஃப்லைனில் இயங்கும்.' },
      ]
    : [
        { tag: 'Sequence', title: 'Reflex arc exploration', body: 'Step cleanly from stimulus to effector muscle, including the ascending branch toward the brain.' },
        { tag: 'Cycle', title: 'Human blood circulation', body: 'Follow the closed double-circulation loop without getting lost in crossing arrows or chamber labels.' },
        { tag: 'Linear maths', title: 'Position–time graph', body: 'Inspect calibrated axes, plotted pairs, steady slope trends, and an accessible numeric table.' },
        { tag: 'Bilingual audio', title: 'Tamil & English narration', body: 'AI-generated text-to-speech (TTS) clips with adjustable 0.75×, 1.0×, 1.25×, and 1.5× speed independent of TalkBack rate.' },
        { tag: 'Navigation', title: 'Guided & free exploration', body: 'Follow a preset route or branch freely through incoming and outgoing links with “Where am I?” context.' },
        { tag: 'Low vision', title: 'Focus Mode', body: 'Highlight one selected part and dim surrounding clutter with zoom-friendly responsive coordinates.' },
        { tag: 'Assessment', title: 'Accessible quizzes', body: 'Direct, two-step, reverse, and tap-to-order questions that jump straight to missed connections for revision.' },
        { tag: 'Personal', title: 'Individual learning progress', body: 'Per-user Supabase profiles store completed stops, quiz scores, language, theme, and playback speed.' },
        { tag: 'Offline PWA', title: 'Offline-ready learning', body: 'After signing in online and downloading assets, bundled Tamil fonts, lessons, and 130 clips work offline.' },
      ];

  const previewMeta: Record<PreviewKind, { label: string; caption: string; alt: string }> = {
    reflex: {
      label: ta ? 'அனிச்சை வில்' : 'Reflex Arc',
      caption: ta
        ? 'மாதிரித் தோற்றம்: தூண்டல் → உணர்வு நரம்பணு → தண்டுவடம் → இயக்க நரம்பணு → கைத் தசை.'
        : 'Conceptual preview: a sequential signal chain with one ascending branch to the brain. Full lesson unlocks after sign-in.',
      alt: ta ? 'அனிச்சை வில் மாதிரி வரிசைப் படம்' : 'Schematic reflex arc chain illustration',
    },
    circulation: {
      label: ta ? 'இரத்த ஓட்டம்' : 'Blood Circulation',
      caption: ta
        ? 'மாதிரித் தோற்றம்: நுரையீரல் மற்றும் உடல் உறுப்புகளை இணைக்கும் மூடிய இரட்டை வளையம்.'
        : 'Conceptual preview: a closed two-loop figure connecting lungs, heart, and body organs. Full lesson unlocks after sign-in.',
      alt: ta ? 'மனித இரட்டை இரத்த ஓட்ட மாதிரி வளையம்' : 'Schematic double circulation loop illustration',
    },
    graph: {
      label: ta ? 'நிலை–நேர வரைபடம்' : 'Position–Time Graph',
      caption: ta
        ? 'மாதிரித் தோற்றம்: மாறாத சாய்வு கொண்ட நேர்க்கோட்டு கார்ட்டீசியன் வரைபடம்.'
        : 'Conceptual preview: calibrated Cartesian axes separating screen coordinates from real values. Full lesson unlocks after sign-in.',
      alt: ta ? 'நிலை-நேர நேர்க்கோட்டு வரைபட மாதிரி' : 'Schematic linear Cartesian graph illustration',
    },
  };

  return (
    <div ref={rootRef} className="landing-page">
      {/* SECTION A — HERO */}
      <section className="lp-hero" aria-labelledby="lp-hero-title">
        <div className="lp-hero-copy">
          <div className="badge-row">
            <span className="badge badge-ok">
              {ta ? 'GHCI 2026 · அணுகத்தக்க கற்றல்' : 'GHCI 2026 · Accessible Learning'}
            </span>
            <span className="badge">
              {ta ? 'தமிழ் & ஆங்கிலம் · ஆஃப்லைன் PWA' : 'Tamil & English · Offline PWA'}
            </span>
          </div>

          <h1 id="lp-hero-title" className="lp-hero-title">
            {ta ? 'வரைபட வழிகாட்டி' : 'Diagram Walkthrough'}
          </h1>
          <p className="lp-hero-kicker" lang={ta ? 'en' : 'ta'}>
            {ta ? 'Diagram Walkthrough' : 'வரைபட வழிகாட்டி'}
          </p>
          <p className="lp-hero-lead">
            {ta
              ? 'பார்வையற்ற மற்றும் குறைந்த பார்வை கொண்ட வகுப்பு 9–10 மாணவர்கள் பாடநூல் வரைபடங்களின் இணைப்புகளையும் வரிசைகளையும் தொடுதல் மற்றும் ஒலி வழியே சுயமாகப் புரிந்துகொள்ள உதவும் தளம்.'
              : 'Making science diagrams and mathematical graphs independently navigable through touch, structure, and bilingual audio for blind and low-vision Class 9–10 students.'}
          </p>

          <div className="lp-cta-row">
            <button
              id="btn-lp-hero-signin"
              type="button"
              className="btn btn-primary lp-cta-btn"
              onClick={onSignIn}
            >
              {ta ? 'உள்நுழைக' : 'Sign In'}
            </button>
            <button
              id="btn-lp-hero-get-started"
              type="button"
              className="btn lp-cta-btn"
              onClick={onGetStarted}
            >
              {ta ? 'தொடங்குங்கள் →' : 'Get Started →'}
            </button>
          </div>
          <p className="lp-hero-note">
            {ta
              ? 'ஆசிரியர் சரிபார்ப்புப் பெற்ற பாடங்கள் · முதல் உள்நுழைவுக்கு இணையம் தேவை; பின்னர் ஆஃப்லைனில் கற்கலாம்.'
              : 'Teacher-verified lessons · Internet is needed once to sign in and download; offline study continues afterward.'}
          </p>
        </div>

        <div className="lp-hero-visual" aria-hidden="true">
          <svg
            viewBox="0 0 460 360"
            className="lp-hero-svg"
            role="presentation"
            focusable="false"
          >
            <defs>
              <pattern id="lp-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.08"
                  strokeWidth="1"
                />
              </pattern>
            </defs>
            <rect x="8" y="8" width="444" height="344" rx="24" fill="url(#lp-grid)" className="lp-svg-frame" />

            {/* Subtle directed loop (circulation motif) */}
            <ellipse cx="325" cy="130" rx="82" ry="62" fill="none" className="lp-svg-loop" strokeWidth="3.5" strokeDasharray="8 6" />
            <circle cx="325" cy="68" r="14" className="lp-svg-node-alt" />
            <circle cx="325" cy="192" r="14" className="lp-svg-node-alt" />
            <circle cx="246" cy="130" r="12" className="lp-svg-node-warm" />
            <circle cx="404" cy="130" r="12" className="lp-svg-node-primary" />

            {/* Subtle rising linear graph motif */}
            <g transform="translate(238, 224)">
              <path d="M 10 92 L 180 92 M 10 92 L 10 8" fill="none" className="lp-svg-axis" strokeWidth="2.5" />
              <path d="M 10 92 L 164 16" fill="none" className="lp-svg-curve" strokeWidth="3.5" />
              <circle cx="48" cy="73" r="6" className="lp-svg-node-primary" />
              <circle cx="96" cy="50" r="6" className="lp-svg-node-primary" />
              <circle cx="144" cy="26" r="6" className="lp-svg-node-warm" />
            </g>

            {/* Primary sequential signal chain motif */}
            <path
              d="M 58 76 C 110 76, 108 156, 152 156 S 176 244, 118 286"
              fill="none"
              className="lp-svg-flow"
              strokeWidth="4.5"
              strokeLinecap="round"
            />
            <circle cx="58" cy="76" r="18" className="lp-svg-node-warm" />
            <circle cx="152" cy="156" r="20" className="lp-svg-node-primary" />
            <circle cx="118" cy="286" r="18" className="lp-svg-node-alt" />
            <circle cx="58" cy="76" r="26" fill="none" className="lp-svg-halo" strokeWidth="2" />
            <circle cx="152" cy="156" r="29" fill="none" className="lp-svg-halo-alt" strokeWidth="2" />

            <text x="58" y="81" textAnchor="middle" className="lp-svg-num">1</text>
            <text x="152" y="161" textAnchor="middle" className="lp-svg-num">2</text>
            <text x="118" y="291" textAnchor="middle" className="lp-svg-num">3</text>
          </svg>
        </div>
      </section>

      {/* SECTION B — THE PROBLEM */}
      <section className="lp-section" data-reveal aria-labelledby="lp-problem-title">
        <div className="lp-section-head">
          <span className="lp-eyebrow">{ta ? 'பிரச்சினை' : 'The Problem'}</span>
          <h2 id="lp-problem-title" className="lp-section-title">
            {ta
              ? 'பாகங்களின் பெயர்கள் மட்டும் போதாது — இணைப்புகளே பொருள் தருகின்றன.'
              : 'Naming parts is not enough — the arrows carry the science.'}
          </h2>
          <p className="lp-section-desc">
            {ta
              ? 'சாதாரண மாற்று உரை (alt-text) ஒரு படத்தில் உள்ள பெயர்களைப் பட்டியலிடும். ஆனால் எந்தப் பகுதி அடுத்து வருகிறது, எங்கே சுழற்சி திரும்புகிறது, சாய்வு எவ்வாறு மாறுகிறது என்பது TalkBack மாணவர்களுக்கு மறைந்தே இருக்கும்.'
              : 'Conventional captions list labels in a textbook figure while leaving direction, branching, loops, and numerical slope inaccessible — forcing blind and low-vision learners to ask for sighted help.'}
          </p>
        </div>

        <div className="lp-compare-grid">
          <article className="lp-compare-card lp-compare-before">
            <span className="badge badge-err">
              {ta ? 'பாரம்பரிய மாற்று உரை' : 'Conventional caption'}
            </span>
            <h3>{ta ? 'பெயர் பட்டியல் மட்டும்' : 'Static list of labels'}</h3>
            <p className="lp-quote">
              {ta
                ? '“இந்தப் படத்தில் இதயம், நுரையீரல், பெருந்தமனி, பெருஞ்சிரை, உடல் தந்துகிகள் ஆகியவை உள்ளன.”'
                : '“This diagram shows the lungs, pulmonary vein, heart, aorta, body capillaries, vena cava, and pulmonary artery.”'}
            </p>
            <p className="module-meta">
              {ta
                ? 'திசை இல்லை · எந்த அறை எதற்கு உந்துகிறது என்பதில் குழப்பம் · சுய ஆய்வு சாத்தியமில்லை.'
                : 'No direction, no sequence, no branch context — the learner must still memorize or ask someone nearby.'}
            </p>
          </article>

          <article className="lp-compare-card lp-compare-after">
            <span className="badge badge-ok">
              {ta ? 'வரைபட வழிகாட்டி' : 'Diagram Walkthrough'}
            </span>
            <h3>{ta ? 'இணைப்பு-முதன்மை வழிகாட்டல்' : 'Navigable relationships'}</h3>
            <div className="lp-demo-chain" role="list">
              <span role="listitem" className="lp-demo-pill">
                {ta ? 'நுரையீரல் தந்துகிகள்' : 'Lung capillaries'}
              </span>
              <span aria-hidden="true" className="lp-demo-arrow">→</span>
              <span role="listitem" className="lp-demo-pill">
                {ta ? 'நுரையீரல் சிரை' : 'Pulmonary vein'}
              </span>
              <span aria-hidden="true" className="lp-demo-arrow">→</span>
              <span role="listitem" className="lp-demo-pill">
                {ta ? 'இதயத்தின் இடது பகுதி' : 'Left side of heart'}
              </span>
            </div>
            <p className="module-meta">
              {ta
                ? 'ஒவ்வொரு இணைப்பும் தனிப் பொத்தானாகவும் ஒலிப்பதிவாகவும் இயங்குகிறது; “நான் எங்கே இருக்கிறேன்?” எப்போதும் கிடைக்கும்.'
                : 'Every arrow becomes an accessible button with spoken context, English scientific terms on demand, and instant “Where am I?” orientation.'}
            </p>
          </article>
        </div>
      </section>

      {/* SECTION C — OUR SOLUTION */}
      <section className="lp-section" data-reveal aria-labelledby="lp-solution-title">
        <div className="lp-section-head">
          <span className="lp-eyebrow">{ta ? 'எங்கள் தீர்வு' : 'Our Solution'}</span>
          <h2 id="lp-solution-title" className="lp-section-title">
            {ta
              ? 'AI வரைவை உருவாக்கும் — ஆசிரியர் சரிபார்த்த பிறகே மாணவர்களிடம் செல்லும்.'
              : 'From textbook page to verified, offline walkthrough.'}
          </h2>
        </div>

        <ol className="lp-pipeline">
          {pipelineSteps.map((step, idx) => (
            <li key={step.title} className="lp-pipeline-step">
              <span className="lp-step-num" aria-hidden="true">
                {idx + 1}
              </span>
              <h3 className="lp-step-title">{step.title}</h3>
              <p className="lp-step-body">{step.body}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* SECTION D — INTERACTIVE FEATURE SHOWCASE */}
      <section className="lp-section" data-reveal aria-labelledby="lp-features-title">
        <div className="lp-section-head">
          <span className="lp-eyebrow">{ta ? 'சிறப்பம்சங்கள்' : 'Interactive Showcase'}</span>
          <h2 id="lp-features-title" className="lp-section-title">
            {ta
              ? 'மூன்று முக்கியப் பாட மாதிரிகளும் முழுமையான அணுகல்தன்மைக் கருவிகளும்.'
              : 'Three representative modules — previewed without spoiling the full lessons.'}
          </h2>
        </div>

        <div className="lp-showcase-shell">
          <div
            className="lp-preview-tabs"
            role="tablist"
            aria-label={ta ? 'பாட மாதிரித் தேர்வு' : 'Conceptual module preview'}
          >
            {(['reflex', 'circulation', 'graph'] as const).map((kind) => (
              <button
                key={kind}
                id={`btn-lp-preview-${kind}`}
                type="button"
                role="tab"
                className="btn-chip"
                aria-selected={preview === kind}
                onClick={() => setPreview(kind)}
              >
                {previewMeta[kind].label}
              </button>
            ))}
          </div>

          <div className="lp-preview-panel" role="tabpanel" aria-labelledby={`btn-lp-preview-${preview}`}>
            <div className="lp-preview-graphic">
              {preview === 'reflex' && (
                <svg viewBox="0 0 420 140" className="lp-mini-svg" role="img" aria-label={previewMeta.reflex.alt}>
                  <path d="M 48 88 L 154 88 L 266 88 L 368 88" className="lp-mini-line" fill="none" strokeWidth="4" />
                  <path d="M 266 88 L 266 28 L 352 28" className="lp-mini-branch" fill="none" strokeWidth="3" strokeDasharray="6 4" />
                  <circle cx="48" cy="88" r="14" className="lp-svg-node-warm" />
                  <circle cx="154" cy="88" r="14" className="lp-svg-node-primary" />
                  <circle cx="266" cy="88" r="16" className="lp-svg-node-alt" />
                  <circle cx="368" cy="88" r="14" className="lp-svg-node-primary" />
                  <circle cx="352" cy="28" r="10" className="lp-svg-node-warm" />
                  <text x="48" y="122" textAnchor="middle" className="lp-mini-label">{ta ? 'தூண்டல்' : 'Stimulus'}</text>
                  <text x="154" y="122" textAnchor="middle" className="lp-mini-label">{ta ? 'நரம்பணு' : 'Neuron'}</text>
                  <text x="266" y="122" textAnchor="middle" className="lp-mini-label">{ta ? 'தண்டுவடம்' : 'Cord'}</text>
                  <text x="368" y="122" textAnchor="middle" className="lp-mini-label">{ta ? 'தசை' : 'Muscle'}</text>
                  <text x="308" y="20" textAnchor="middle" className="lp-mini-label">{ta ? 'மூளைக் கிளை' : 'Brain branch'}</text>
                </svg>
              )}
              {preview === 'circulation' && (
                <svg viewBox="0 0 420 140" className="lp-mini-svg" role="img" aria-label={previewMeta.circulation.alt}>
                  <ellipse cx="210" cy="70" rx="120" ry="44" fill="none" className="lp-mini-line" strokeWidth="4" />
                  <circle cx="210" cy="26" r="12" className="lp-svg-node-alt" />
                  <circle cx="330" cy="70" r="14" className="lp-svg-node-warm" />
                  <circle cx="210" cy="114" r="12" className="lp-svg-node-primary" />
                  <circle cx="90" cy="70" r="14" className="lp-svg-node-primary" />
                  <text x="210" y="12" textAnchor="middle" className="lp-mini-label">{ta ? 'நுரையீரல்' : 'Lungs'}</text>
                  <text x="372" y="74" textAnchor="middle" className="lp-mini-label">{ta ? 'இடது' : 'Left'}</text>
                  <text x="210" y="136" textAnchor="middle" className="lp-mini-label">{ta ? 'உடல் உறுப்புகள்' : 'Body organs'}</text>
                  <text x="48" y="74" textAnchor="middle" className="lp-mini-label">{ta ? 'வலது' : 'Right'}</text>
                </svg>
              )}
              {preview === 'graph' && (
                <svg viewBox="0 0 420 140" className="lp-mini-svg" role="img" aria-label={previewMeta.graph.alt}>
                  <path d="M 70 112 L 360 112 M 70 112 L 70 18" className="lp-svg-axis" fill="none" strokeWidth="2.5" />
                  <path d="M 70 112 L 330 28" className="lp-svg-curve" fill="none" strokeWidth="4" />
                  <circle cx="135" cy="91" r="6" className="lp-svg-node-primary" />
                  <circle cx="200" cy="70" r="6" className="lp-svg-node-primary" />
                  <circle cx="265" cy="49" r="6" className="lp-svg-node-warm" />
                  <circle cx="330" cy="28" r="6" className="lp-svg-node-alt" />
                  <text x="215" y="132" textAnchor="middle" className="lp-mini-label">{ta ? 'நேரம் (s)' : 'Time (s)'}</text>
                  <text x="36" y="68" textAnchor="middle" className="lp-mini-label">{ta ? 'நிலை (m)' : 'Pos. (m)'}</text>
                </svg>
              )}
            </div>
            <div className="lp-preview-copy">
              <h3>{previewMeta[preview].label}</h3>
              <p>{previewMeta[preview].caption}</p>
              <button
                type="button"
                className="btn btn-compact"
                onClick={onSignIn}
              >
                {ta ? 'முழுப் பாடத்தைத் திறக்க உள்நுழை' : 'Sign In to Open Full Lesson'}
              </button>
            </div>
          </div>
        </div>

        <div className="lp-feature-grid">
          {features.map((feat) => (
            <article key={feat.title} className="lp-feature-card">
              <span className="lp-feature-tag">{feat.tag}</span>
              <h3>{feat.title}</h3>
              <p>{feat.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* SECTION E — TECHNOLOGY & IMPACT */}
      <section className="lp-section" data-reveal aria-labelledby="lp-tech-title">
        <div className="lp-section-head">
          <span className="lp-eyebrow">{ta ? 'தொழில்நுட்பம் & நேர்மை' : 'Technology & Integrity'}</span>
          <h2 id="lp-tech-title" className="lp-section-title">
            {ta
              ? 'ஆஃப்லைனில் நம்பகமான, சரிபார்க்கப்பட்ட அணுகல்தன்மைக் கட்டமைப்பு.'
              : 'Engineered for reliability, human oversight, and low-bandwidth access.'}
          </h2>
        </div>

        <div className="lp-tech-grid">
          <div className="lp-tech-item">
            <h3>{ta ? 'Gemini உதவிப் பகுப்பாய்வு' : 'Gemini-assisted extraction'}</h3>
            <p>
              {ta
                ? 'வரைபடப் பகுதிகளை வரைவாக மட்டும் உருவாக்குகிறது; மாணவர் செயலியில் இயக்க நேர AI தேவையில்லை.'
                : 'Runs strictly at authoring time to draft graphs — zero runtime AI dependency on the learner’s device.'}
            </p>
          </div>
          <div className="lp-tech-item">
            <h3>{ta ? 'சரிபார்க்கப்பட்ட உள்ளடக்கம்' : 'Verified content gates'}</h3>
            <p>
              {ta
                ? 'Pydantic & TypeScript சரிபார்ப்புடன், ஆசிரியர் ஒப்புதல் மற்றும் SHA-256 மாற்றக் கண்டறிதல் இணைக்கப்பட்டுள்ளது.'
                : 'Deterministic Python/TypeScript validation plus SHA-256 approval locks catch any silent edit automatically.'}
            </p>
          </div>
          <div className="lp-tech-item">
            <h3>{ta ? 'இருமொழி ஒலி & எழுத்துரு' : 'Bilingual audio & offline fonts'}</h3>
            <p>
              {ta
                ? '130 MP3 ஒலிப்பதிவுகளும், Mukta Malar & Atkinson Hyperlegible எழுத்துருக்களும் ஆஃப்லைனில் சேமிக்கப்படுகின்றன.'
                : '130 approved Tamil & English MP3 clips and OFL-1.1 fonts are bundled and SHA-256-checked by the Service Worker.'}
            </p>
          </div>
          <div className="lp-tech-item">
            <h3>{ta ? 'ஆய்வு நிலை வெளிப்படைத்தன்மை' : 'Honest evaluation status'}</h3>
            <p>
              {ta
                ? 'இப்பக்கத்தில் கற்பனைப் புள்ளிவிவரங்கள் இல்லை. நேரடி Android TalkBack சோதனையும் மாணவர் முன்னோட்ட மதிப்பீடும் நடைபெறவுள்ளன.'
                : 'We report no fabricated learner statistics or certifications. Physical Android TalkBack QA and consented pilot testing are pending.'}
            </p>
          </div>
        </div>
      </section>

      {/* SECTION F — GET STARTED */}
      <section className="lp-section lp-final-cta" data-reveal aria-labelledby="lp-cta-title">
        <h2 id="lp-cta-title" className="lp-section-title" style={{ marginBottom: '0.5rem' }}>
          {ta ? 'உங்கள் கற்றல் பயணத்தைத் தொடங்குங்கள்' : 'Ready to explore verified science diagrams?'}
        </h2>
        <p className="lp-section-desc" style={{ margin: '0 auto 1.4rem' }}>
          {ta
            ? 'புதிய கணக்கை உருவாக்குவதற்கும் உள்நுழைவதற்கும் இணைய இணைப்பு தேவை. பதிவிறக்கம் செய்த பாடங்களைப் பின்னர் ஆஃப்லைனில் படிக்கலாம்.'
            : 'Initial account registration and sign-in require an internet connection. Downloaded lessons and recordings stay accessible offline afterward.'}
        </p>
        <div className="lp-cta-row" style={{ justifyContent: 'center' }}>
          <button
            id="btn-lp-footer-signin"
            type="button"
            className="btn btn-primary lp-cta-btn"
            onClick={onSignIn}
          >
            {ta ? 'உள்நுழைக' : 'Sign In'}
          </button>
          <button
            id="btn-lp-footer-signup"
            type="button"
            className="btn lp-cta-btn"
            onClick={onGetStarted}
          >
            {ta ? 'கணக்கை உருவாக்கு' : 'Create Account'}
          </button>
        </div>
        <p className="lp-static-note">
          {ta
            ? 'பாதுகாப்புக் குறிப்பு: GitHub Pages பொது நிலையான கோப்புகளை வழங்குகிறது. உள்நுழைவு நுழைவு UI வழிசெலுத்தலை ஒழுங்குபடுத்துகிறது; முழு ரகசியக் கோப்புப் பாதுகாப்புக்கு அங்கீகரிக்கப்பட்ட சேமிப்பகம் (authenticated storage) தேவை.'
            : 'Transparency note: GitHub Pages serves public static files. Client-side login gates the app experience and per-user Supabase progress, not cryptographic privacy of static lesson assets.'}
        </p>
      </section>
    </div>
  );
}
