import { useEffect, useRef, useState } from 'react';
import type { LanguageCode } from '../types/lesson.ts';
import { lessonTitle, Subject } from './LibraryArt.tsx';
import atom from './atom.webp';
import './story.css';

interface LandingPageProps {
  language: LanguageCode;
  onSignIn: () => void;
  onGetStarted: () => void;
  onGuest: () => void;
}

const ids = [
  'reflex_arc',
  'human_blood_circulation',
  'position_time_graph',
] as const;
const kinds = ['reflex', 'circulation', 'graph'];
const samples = [
  [
    [
      'A quick reaction',
      'உடனடி எதிர்வினை',
      'Heat receptors in your skin detect a hot surface.',
      'தோலில் உள்ள வெப்ப உணர்விகள் சூடான பரப்பை உணர்கின்றன.',
    ],
    [
      'A signal travels',
      'தூண்டல் செல்கிறது',
      'A sensory neuron carries the signal to your spinal cord.',
      'உணர்வு நரம்பணு தூண்டலைத் தண்டுவடத்திற்குக் கொண்டு செல்கிறது.',
    ],
    [
      'Your hand moves',
      'கை விலகுகிறது',
      'A motor neuron carries a signal to your muscles. Your hand pulls away.',
      'இயக்க நரம்பணு தசைகளுக்குத் தூண்டலை அனுப்புகிறது. உங்கள் கை விலகுகிறது.',
    ],
  ],
  [
    [
      'From the heart',
      'இதயத்திலிருந்து',
      'The right ventricle pumps blood to the lungs.',
      'வலது வென்ட்ரிக்கிள் நுரையீரலுக்கு இரத்தத்தை அனுப்புகிறது.',
    ],
    [
      'In the lungs',
      'நுரையீரலில்',
      'The blood picks up oxygen and returns to the left atrium.',
      'இரத்தம் ஆக்சிஜனைப் பெற்று இடது ஏட்ரியத்திற்குத் திரும்புகிறது.',
    ],
    [
      'Around the body',
      'உடல் முழுவதும்',
      'Blood enters the left ventricle, which pumps it out to the body.',
      'இரத்தம் இடது வென்ட்ரிக்கிளை அடைகிறது. அங்கிருந்து உடல் முழுவதும் செல்கிறது.',
    ],
  ],
  [
    [
      'Read the time',
      'நேரத்தைப் பாருங்கள்',
      'The horizontal axis shows time in seconds.',
      'கிடைமட்ட அச்சு நேரத்தை வினாடிகளில் காட்டுகிறது.',
    ],
    [
      'Find the position',
      'நிலையைக் கண்டறியுங்கள்',
      'The vertical axis shows position in metres.',
      'செங்குத்து அச்சு நிலையை மீட்டரில் காட்டுகிறது.',
    ],
    [
      'Constant velocity',
      'மாறாத திசைவேகம்',
      'From 0 s to 6 s, position increases by 20 metres every second (+20 m/s).',
      '0 வினாடி முதல் 6 வினாடி வரை ஒவ்வொரு வினாடியும் நிலை 20 மீட்டர் அதிகரிக்கிறது (+20 மீ/வி).',
    ],
  ],
];

function Arrow() {
  return (
    <svg
      width="21"
      height="21"
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M3 12h17M13 5l7 7-7 7" />
    </svg>
  );
}

export function LandingPage({
  language,
  onSignIn,
  onGetStarted,
  onGuest,
}: LandingPageProps) {
  const ta = language === 'ta';
  const tx = (en: string, tamil: string) => (ta ? tamil : en);
  const [topic, setTopic] = useState(0);
  const [step, setStep] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const close = () => {
    setExpanded(false);
    toggle.current?.focus({ preventScroll: true });
  };
  const root = useRef<HTMLDivElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const target = useRef<HTMLHeadingElement>(null);
  const sample = samples[topic][step];
  useEffect(() => {
    const node = root.current,
      art = hero.current;
    if (!node || !art) return;
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const render = () => {
      frame = 0;
      const pos = art.getBoundingClientRect();
      node.style.setProperty(
        '--journey',
        String(Math.max(0, Math.min(1, -pos.top / pos.height))),
      );
      const y = target.current?.getBoundingClientRect().top ?? 0;
      node.style.setProperty(
        '--fan',
        String(Math.max(0, Math.min(1, (y / innerHeight - 0.36) * 1.75))),
      );
    };
    const scroll = () => {
      if (!frame && !media.matches) frame = requestAnimationFrame(render);
    };
    const move = (e: PointerEvent) => {
      if (media.matches || e.pointerType !== 'mouse') return;
      const box = art.getBoundingClientRect();
      art.style.setProperty(
        '--dx',
        (e.clientX - box.left) / box.width - 0.5 + '',
      );
      art.style.setProperty(
        '--dy',
        (e.clientY - box.top) / box.height - 0.5 + '',
      );
    };
    const reset = () => {
      art.style.removeProperty('--dx');
      art.style.removeProperty('--dy');
    };
    scroll();
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    media.addEventListener('change', scroll);
    art.addEventListener('pointermove', move);
    art.addEventListener('pointerleave', reset);
    return () => {
      cancelAnimationFrame(frame);
      reset();
      node.style.removeProperty('--journey');
      node.style.removeProperty('--fan');
      window.removeEventListener('scroll', scroll);
      window.removeEventListener('resize', scroll);
      media.removeEventListener('change', scroll);
      art.removeEventListener('pointermove', move);
      art.removeEventListener('pointerleave', reset);
    };
  }, []);
  return (
    <div
      ref={root}
      className="journey"
      data-still="false"
      data-expanded={expanded}
      onKeyDown={(e) => {
        if (expanded && e.key === 'Escape') close();
      }}
    >
      <section className="intro" aria-labelledby="lp-hero-title">
        <div className="pitch" id="planet-content" aria-live="polite">
          {expanded ? (
            <div className="planet-copy">
              <div className="eyeline">
                <i />
                {lessonTitle(ids[topic], ta)} · {step + 1} / 3
              </div>
              <h1 id="lp-hero-title">{sample[ta ? 1 : 0]}</h1>
              <p>{sample[ta ? 3 : 2]}</p>
              <div className="story-actions">
                <button
                  className="go"
                  onClick={() => {
                    if (step === 2) setTopic((topic + 1) % ids.length);
                    setStep((step + 1) % 3);
                  }}
                >
                  {step === 2
                    ? tx('Next diagram', 'அடுத்த படம்')
                    : tx('Next step', 'அடுத்த படி')}{' '}
                  <Arrow />
                </button>
                <button className="story-link" onClick={close}>
                  {tx('Close', 'மூடு')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className="eyeline">
                <i /> {tx('Science & maths', 'அறிவியல் & கணிதம்')} <b>·</b>{' '}
                {tx('Grades 9–10', 'வகுப்புகள் 9–10')}
              </div>
              <h1 id="lp-hero-title">
                {tx('Diagrams,', 'வரைபடங்களை')}{' '}
                <em>{tx('step by step.', 'படிப்படியாகக் கற்போம்.')}</em>
              </h1>
              <p>
                {tx(
                  'Follow each connection with guided audio in Tamil or English. Explore at your own pace, even offline.',
                  'தமிழ் அல்லது ஆங்கிலத்தில் ஒலி வழிகாட்டுதலுடன் கற்கலாம். பாடங்களைப் பதிவிறக்கிய பின் இணையம் தேவையில்லை.',
                )}
              </p>
              <div className="story-actions">
                <button className="go" id="btn-lp-hero-guest" onClick={onGuest}>
                  {tx('Explore lessons', 'பாடங்களைப் பார்')}
                  <Arrow />
                </button>
                <button
                  className="story-link"
                  onClick={() => {
                    target.current?.focus({ preventScroll: true });
                    target.current?.scrollIntoView({
                      block: 'start',
                      behavior: matchMedia('(prefers-reduced-motion: reduce)')
                        .matches
                        ? 'instant'
                        : 'smooth',
                    });
                  }}
                >
                  {tx('Try a preview', 'முன்னோட்டம்')}{' '}
                  <span aria-hidden="true">↓</span>
                </button>
              </div>
            </>
          )}
        </div>
        <div ref={hero} className="specimen">
          <div className="dial" />
          <div className="halo" />
          <img
            src={atom}
            width="1100"
            height="1100"
            alt=""
            fetchPriority="high"
          />
          <i className="pearl one" />
          <i className="pearl two" />
          <i className="pearl three" />
          <span aria-hidden="true" className="formula">
            e⁻
          </span>
          <span aria-hidden="true" className="splash">
            ✦
          </span>
          <button
            type="button"
            ref={toggle}
            aria-expanded={expanded}
            aria-controls="planet-content"
            className="planet-hit"
            onClick={() => setExpanded(!expanded)}
            aria-label={
              expanded
                ? tx('Close diagram preview', 'முன்னோட்டத்தை மூடு')
                : tx(
                    'Enlarge and preview a diagram',
                    'பெரிதாக்கி முன்னோட்டத்தைப் பார்',
                  )
            }
          >
            <span aria-hidden="true">{expanded ? '−' : '+'}</span>
          </button>
        </div>
        <div className="scrollbar">
          <span>
            <b aria-hidden="true">↓</b>{' '}
            {tx('Scroll to discover', 'கீழே நகர்த்துங்கள்')}
          </span>
        </div>
      </section>
      <section className="tryout" aria-labelledby="lesson-preview">
        <div className="eyeline">
          {tx('01  /  Interactive preview', '01  /  முன்னோட்டம்')}
        </div>
        <h2 id="lesson-preview" ref={target} tabIndex={-1}>
          {tx('Pick a diagram.', 'பாடத்தைத் தேர்ந்தெடுங்கள்.')}
        </h2>
        <div className="fan">
          {ids.map((id, i) => (
            <button
              key={id}
              id={'btn-lp-preview-' + kinds[i]}
              aria-pressed={topic === i}
              aria-controls="sample"
              onClick={() => {
                setTopic(i);
                setStep(0);
              }}
            >
              <Subject id={id} ta={ta} />
              <strong>{lessonTitle(id, ta)}</strong>
              <span aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  width="21"
                  height="21"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    d={topic === i ? 'M4 12l5 5L21 5' : 'M5 19L19 5M6 5H19V18'}
                  />
                </svg>
              </span>
            </button>
          ))}
        </div>
        <div id="sample">
          <div aria-live="polite" aria-atomic="true">
            <div className="eyeline">
              {lessonTitle(ids[topic], ta)} · {step + 1} / 3
            </div>
            <h3>{sample[ta ? 1 : 0]}</h3>
            <p>{sample[ta ? 3 : 2]}</p>
          </div>
          <button className="go" onClick={() => setStep((step + 1) % 3)}>
            {step === 2
              ? tx('Start again', 'மீண்டும் தொடங்கு')
              : tx('Next step', 'அடுத்த படி')}
            <Arrow />
          </button>
        </div>
      </section>
      <section className="finish">
        <div className="eyeline">
          {tx('02  /  Your turn', '02  /  உங்கள் முறை')}
        </div>
        <h2>{tx('Ready to explore?', 'தொடங்கலாமா?')}</h2>
        <div className="story-actions">
          <button className="go" onClick={onGuest}>
            {tx('Continue as guest', 'விருந்தினராகத் தொடர்')} <Arrow />
          </button>
          <button
            className="story-link"
            id="btn-lp-footer-signup"
            onClick={onGetStarted}
          >
            {tx('Create account', 'கணக்கை உருவாக்கு')}
          </button>
          <button
            className="story-link"
            id="btn-lp-footer-signin"
            onClick={onSignIn}
          >
            {tx('Sign in', 'உள்நுழை')}
          </button>
        </div>
      </section>
    </div>
  );
}
