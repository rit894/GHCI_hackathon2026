import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { rate, speeds, vibrator } from '../lib/access.ts';
import { isSafeRelativeAudioPath } from '../lib/lessonLoader.ts';

let current: HTMLAudioElement | null = null;
let speed = 1;
try {
  speed = rate(localStorage.getItem('dw-speed'));
} catch {
  /* storage optional */
}
const pulse = vibrator();
let enabled = false;
const listeners = new Set<() => void>();
function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
function notify() {
  listeners.forEach((fn) => fn());
}
function stop() {
  current?.pause();
  current = null;
  notify();
}
function playing() {
  return current;
}
export function Clip({
  file,
  label,
  lang,
}: {
  file?: string | null;
  label: string;
  lang: string;
}) {
  const ref = useRef<HTMLAudioElement>(null);
  const [error, setError] = useState(false);
  const active = useSyncExternalStore(subscribe, playing);
  const ta = lang === 'ta';
  useEffect(() => {
    const audio = ref.current;
    setError(false);
    return () => {
      if (audio && current === audio) stop();
    };
  }, [file, label]);
  if (!file || !isSafeRelativeAudioPath(file)) return null;
  function play(reset: boolean) {
    const a = ref.current!;
    if (current !== a) stop();
    current = a;
    setError(false);
    if (reset) a.currentTime = 0;
    a.playbackRate = speed;
    notify();
    a.play()
      .then(() => {
        // Guard against rapid alternating clicks where another clip took over mid-play().
        if (current !== a && !a.paused) a.pause();
      })
      .catch((e) => {
        if (e.name !== 'AbortError' && current === a) {
          stop();
          setError(true);
        }
      });
  }
  const running = !!active && active === ref.current;
  const clipUrl = `${import.meta.env.BASE_URL}clips/${file}`;
  return (
    <div className="action-row clip-controls" role="group" aria-label={label}>
      <audio
        key={file}
        ref={ref}
        preload="none"
        src={clipUrl}
        onPause={(e) => {
          if (current === e.currentTarget && !e.currentTarget.ended) {
            current = null;
            notify();
          }
        }}
        onEnded={(e) => {
          if (current === e.currentTarget) stop();
        }}
        onError={(e) => {
          if (current === e.currentTarget) {
            stop();
            setError(true);
          }
        }}
      />
      <button
        type="button"
        className="btn btn-compact"
        onClick={() => (running ? stop() : play(false))}
      >
        {running ? (ta ? 'இடைநிறுத்து' : 'Pause') : ta ? 'கேள்' : 'Play'}
        <span className="sr-only"> {label}</span>
      </button>
      <button type="button" className="btn btn-compact" onClick={() => play(true)}>
        {ta ? 'மீண்டும் கேள்' : 'Replay'}
        <span className="sr-only"> {label}</span>
      </button>
      {error && (
        <span role="status" className="module-meta">
          {ta ? 'ஒலி கிடைக்கவில்லை' : 'Recording unavailable'}
        </span>
      )}
    </div>
  );
}
const states = {
  dev: [
    'Development preview · offline saving disabled',
    'சோதனைப் பதிப்பு · ஆஃப்லைன் சேமிப்பு இல்லை',
  ],
  checking: ['Checking offline files…', 'கோப்புகள் சரிபார்க்கப்படுகின்றன…'],
  repairing: [
    'Repairing missing offline files…',
    'விடுபட்ட ஆஃப்லைன் கோப்புகள் மீட்டெடுக்கப்படுகின்றன…',
  ],
  update: [
    'A newer version is available — reload when online',
    'புதிய பதிப்பு கிடைத்துள்ளது — இணையத்தில் மீண்டும் ஏற்றவும்',
  ],
  partial: [
    'App saved. Lessons or recordings are incomplete.',
    'செயலி சேமிக்கப்பட்டது. பாடங்கள் அல்லது ஒலிப்பதிவுகள் முழுமையாக இல்லை.',
  ],
  ready: [
    'All lessons and recordings saved offline',
    'அனைத்துப் பாடங்களும் ஒலிப்பதிவுகளும் சேமிக்கப்பட்டன',
  ],
  failed: [
    'Offline files could not be verified',
    'சேமித்த கோப்புகளைச் சரிபார்க்க முடியவில்லை',
  ],
};
export function Access({
  lang,
  speedValue,
  onSpeedChange,
}: {
  lang: string;
  speedValue?: number;
  onSpeedChange?: (nextSpeed: number) => void;
}) {
  const ta = lang === 'ta';
  const [internalSpeed, setInternalSpeed] = useState(speed);
  const value = speedValue !== undefined ? rate(speedValue) : internalSpeed;
  const [state, setState] = useState<keyof typeof states>(
    import.meta.env.DEV ? 'dev' : 'checking',
  );
  const repairRoundsRef = useRef(0);
  const [haptic, setHaptic] = useState(false);
  const [message, setMessage] = useState('');
  const gate = import.meta.env.VITE_HAPTICS === 'true';

  useEffect(() => {
    speed = value;
    if (current) current.playbackRate = value;
  }, [value]);

  useEffect(() => {
    if (import.meta.env.DEV) return;
    let live = true;
    const timeouts = new Set<ReturnType<typeof setTimeout>>();

    function sendWorkerCommand(
      target: ServiceWorker,
      command: 'verify' | 'repair',
      timeoutMs: number,
    ): Promise<string> {
      return new Promise((resolve) => {
        const ch = new MessageChannel();
        const timer = setTimeout(() => {
          timeouts.delete(timer);
          ch.port1.close();
          resolve('failed');
        }, timeoutMs);
        timeouts.add(timer);
        ch.port1.onmessage = (ev) => {
          clearTimeout(timer);
          timeouts.delete(timer);
          ch.port1.close();
          resolve(typeof ev.data === 'string' ? ev.data : 'failed');
        };
        target.postMessage(command, [ch.port2]);
      });
    }

    async function runCheckAndBoundedRepair(allowRepair: boolean) {
      try {
        const base = import.meta.env.BASE_URL;
        const first = await navigator.serviceWorker.register(`${base}sw.js`, { scope: base });
        const installing = first.installing;
        installing?.addEventListener('statechange', () => {
          if (installing.state === 'redundant' && !first.active && live) {
            setState('failed');
          }
        });
        // The first install downloads every recording and can take minutes,
        // so the time limit starts only after the worker is ready.
        const reg = await navigator.serviceWorker.ready;
        if (!live) return;
        const target = navigator.serviceWorker.controller ?? reg.active;
        if (!target) {
          setState('failed');
          return;
        }
        const checkResult = await sendWorkerCommand(target, 'verify', 60000);
        if (!live) return;
        if (checkResult === 'ready' || checkResult === 'partial') {
          repairRoundsRef.current = 0;
          setState(checkResult);
          return;
        }
        if (
          allowRepair &&
          navigator.onLine !== false &&
          repairRoundsRef.current < 2
        ) {
          repairRoundsRef.current += 1;
          setState('repairing');
          const repairResult = await sendWorkerCommand(target, 'repair', 120000);
          if (!live) return;
          if (repairResult === 'update-available') {
            setState('update');
            void reg.update().catch(() => {});
            return;
          }
          if (repairResult === 'ready' || repairResult === 'partial') {
            repairRoundsRef.current = 0;
            setState(repairResult);
            return;
          }
        }
        setState('failed');
      } catch {
        if (live) setState('failed');
      }
    }

    void runCheckAndBoundedRepair(true);
    const onOnline = () => {
      if (live) {
        repairRoundsRef.current = 0;
        void runCheckAndBoundedRepair(true);
      }
    };
    window.addEventListener('online', onOnline);
    return () => {
      live = false;
      window.removeEventListener('online', onOnline);
      for (const t of timeouts) clearTimeout(t);
      timeouts.clear();
    };
  }, []);
  useEffect(() => {
    setMessage('');
    return () => stop();
  }, [lang]);
  useEffect(() => {
    enabled = haptic;
    return () => {
      enabled = false;
    };
  }, [haptic]);
  useEffect(() => {
    if (!gate || !haptic) return;
    function activate(e: MouseEvent) {
      if (
        e.isTrusted &&
        e.target instanceof Element &&
        e.target.closest('[data-feedback]')
      )
        pulse(enabled, Date.now(), (ms) => navigator.vibrate(ms));
    }
    document.addEventListener('click', activate, true);
    return () => document.removeEventListener('click', activate, true);
  }, [gate, haptic]);
  return (
    <section
      className="dw-access"
      aria-label={ta ? 'ஒலி மற்றும் சேமிப்பு' : 'Audio and offline access'}
    >
      <div className="dw-access-inner">
        <label className="speed-control">
          <span>{ta ? 'ஒலிப்பதிவு வேகம்' : 'Recording speed'}</span>{' '}
          <select
            className="btn speed-select"
            value={value}
            onChange={(e) => {
              const next = rate(e.target.value);
              speed = next;
              setInternalSpeed(next);
              onSpeedChange?.(next);
              if (current) current.playbackRate = next;
              const speedMsg =
                (ta ? 'ஒலிப்பதிவு வேகம் ' : 'Recording speed ') + next + '×';
              setMessage(speedMsg);
              try {
                localStorage.setItem('dw-speed', String(next));
              } catch {
                setMessage(
                  speedMsg +
                    (ta
                      ? ' (இந்தப் பார்வைக்கு மட்டும் சேமிக்கப்பட்டது)'
                      : ' (saved for this visit only)'),
                );
              }
            }}
          >
            {speeds.map((s) => (
              <option key={s} value={s}>
                {s}×
              </option>
            ))}
          </select>
        </label>
        <span role="status" className="offline-pill" data-state={state}>
          <span className="status-dot" data-offline={state} aria-hidden="true" />
          {states[state][ta ? 1 : 0]}
        </span>
        {gate &&
          ('vibrate' in navigator ? (
            <div className="haptic-controls">
              <label className="haptic-toggle">
                <input
                  type="checkbox"
                  checked={haptic}
                  onChange={(e) => {
                    enabled = e.target.checked;
                    setHaptic(enabled);
                    setMessage('');
                  }}
                />{' '}
                {ta ? 'அதிர்வு' : 'Vibration'}
              </label>
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => {
                  setMessage(
                    pulse(true, Date.now(), (ms) => navigator.vibrate(ms))
                      ? ta
                        ? 'அதிர்வு கோரப்பட்டது'
                        : 'Vibration requested'
                      : ta
                        ? 'சிறிது நேரம் கழித்து முயலவும்'
                        : 'Unavailable or cooling down',
                  );
                }}
              >
                {ta ? 'அதிர்வைச் சோதிக்கவும்' : 'Preview vibration'}
              </button>
            </div>
          ) : (
            <span className="module-meta">
              {ta ? 'அதிர்வு கிடைக்கவில்லை' : 'Vibration unavailable'}
            </span>
          ))}
        {message && (
          <span role="status" className="access-message">
            {message}
          </span>
        )}
      </div>
    </section>
  );
}
