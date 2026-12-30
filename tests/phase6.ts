import assert from 'node:assert/strict';
import { rate, speak, zoomOrigin, vibrator } from '../src/lib/access.ts';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
for (const x of [0.75, 1, 1.25, 1.5]) assert.equal(rate(String(x)), x);
for (const x of [null, 'bad', 2, -1]) assert.equal(rate(x), 1);
assert.equal(
  speak('3 s, 60 m, 20 m/s', 'en'),
  '3 seconds, 60 metres, 20 metres per second',
);
assert.equal(speak('3 s, 60 m', 'ta'), '3 வினாடி, 60 மீட்டர்');
assert.equal(
  zoomOrigin({ left: 10, top: 40, width: 16, height: 24 }),
  '18px 52px',
);
let calls = 0;
const send = () => {
  calls++;
  return true;
};
const pulse = vibrator();
assert.equal(pulse(false, 0, send), false);
assert.equal(pulse(true, 1, send), true);
assert.equal(pulse(true, 100, send), false);
assert.equal(pulse(true, 1300, send), true);
assert.equal(calls, 2);
const hash = (p: string) =>
  createHash('sha256').update(readFileSync(p)).digest('hex');
const path = 'dist/offline-manifest.json';
const m = JSON.parse(readFileSync(path, 'utf8'));
assert.equal(
  m.complete,
  m.packs === 6 && m.expected > 0 && m.expected === m.found,
);
assert.ok(readFileSync('dist/sw.js', 'utf8').includes(hash(path)));
assert.ok(m.files.some((f: { url: string }) => f.url === '/index.html'));
for (const f of m.files) assert.equal(hash('dist' + f.url), f.sha256);
assert.equal(speak('1 s, -1 m, 0 s, 1.5 m/s', 'en'), '1 second, -1 metre, 0 seconds, 1.5 metres per second');
const accessSrc = readFileSync('src/components/Access.tsx', 'utf8');
assert.ok(accessSrc.includes('onPause='), 'Clip must sync external audio pause events');
assert.ok(!accessSrc.includes('disabled={!haptic}'), 'Preview vibration must remain usable before enabling');
const wsSrc = readFileSync('src/components/LessonWorkspace.tsx', 'utf8');
assert.ok(!wsSrc.includes("label={linkText?.label ?? ''}"), 'Link Clip labels must disambiguate endpoints');
const workerSrc = readFileSync('scripts/worker.js', 'utf8');
assert.ok(workerSrc.includes('caches.delete(name)'), 'Failed SW install must clean up partial cache');
const indexSrc = readFileSync('index.html', 'utf8');
const distIndex = readFileSync('dist/index.html', 'utf8');
assert.ok(!indexSrc.includes('fonts.googleapis.com') && !indexSrc.includes('fonts.gstatic.com'), 'index.html must not depend on external Google Fonts');
assert.ok(!distIndex.includes('fonts.googleapis.com') && !distIndex.includes('fonts.gstatic.com'), 'dist/index.html must not depend on external Google Fonts');
const fontEntries = m.files.filter((f: { url: string }) => f.url.endsWith('.woff2'));
for (const weight of [400, 600, 700]) {
  assert.ok(
    fontEntries.some((f: { url: string }) => f.url.includes(`mukta-malar-tamil-${weight}-normal`)),
    `Offline manifest must include Mukta Malar Tamil weight ${weight}`,
  );
}
assert.ok(fontEntries.some((f: { url: string }) => f.url.includes('atkinson-hyperlegible')), 'Offline manifest must cache bundled Latin .woff2 fonts');
const prodJs = m.files.filter((f: { url: string }) => f.url.endsWith('.js')).map((f: { url: string }) => readFileSync('dist' + f.url, 'utf8')).join('');
assert.ok(!prodJs.includes('Preview vibration') && !prodJs.includes('navigator.vibrate'), 'Optional haptics must stay stripped from default production build');
console.log('Phase 6 checks passed');
