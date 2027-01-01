const digest = '__DIGEST__',
  prefix = 'diagram-walkthrough-',
  name = prefix + digest;
const baseUrl = new URL('./', self.location.href);
const basePath = baseUrl.pathname.endsWith('/')
  ? baseUrl.pathname
  : baseUrl.pathname + '/';
const manifestUrl = basePath + 'offline-manifest.json';

function toFetchUrl(canonicalPath) {
  return basePath + canonicalPath.replace(/^\/+/, '');
}

function toCanonicalPath(pathname) {
  if (pathname.startsWith(basePath)) {
    const rest = pathname.slice(basePath.length);
    return '/' + (rest === '' ? 'index.html' : rest);
  }
  if (pathname === '/' || pathname === basePath.slice(0, -1)) {
    return '/index.html';
  }
  return pathname;
}

async function checked(response, expected) {
  if (!response || response.status !== 200) throw Error('Missing asset');
  const bytes = await response.clone().arrayBuffer();
  const actual = Array.from(
    new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
    (x) => x.toString(16).padStart(2, '0'),
  ).join('');
  if (actual !== expected) throw Error('Asset mismatch');
  return response;
}

const CONCURRENCY = 6;
const MAX_INSTALL_ATTEMPTS = 3;
const MAX_FAILED_REPAIR_ROUNDS = 2;

let inFlightRepair = null;
let failedRepairRounds = 0;

async function fetchVerifiedWithRetry(url, expected) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_INSTALL_ATTEMPTS; attempt++) {
    try {
      const resp = await fetch(url, { cache: 'no-store' });
      if (resp.status >= 500 || resp.status === 429) {
        throw Error('Transient HTTP ' + resp.status);
      }
      return await checked(resp, expected);
    } catch (err) {
      lastErr = err;
      // Never retry a deterministic SHA-256 mismatch or non-retryable HTTP 4xx.
      const msg = String((err && err.message) || '');
      if (msg === 'Asset mismatch' || msg === 'Missing asset') throw err;
      if (attempt < MAX_INSTALL_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 500 * attempt));
      }
    }
  }
  throw lastErr;
}

async function verify(install) {
  const cache = await caches.open(name);
  async function load(canonicalKey, sha) {
    const r = install
      ? await fetchVerifiedWithRetry(toFetchUrl(canonicalKey), sha)
      : await checked(await cache.match(canonicalKey), sha);
    if (install) await cache.put(canonicalKey, r.clone());
    return r;
  }
  const data = await (await load('/offline-manifest.json', digest)).json();
  const files = data.files;
  let next = 0;
  let firstError = null;
  async function worker() {
    while (!firstError) {
      const idx = next++;
      if (idx >= files.length) return;
      const f = files[idx];
      try {
        await load(f.url, f.sha256);
      } catch (err) {
        firstError = err;
        throw err;
      }
    }
  }
  const workers = Array.from(
    { length: Math.min(CONCURRENCY, files.length) },
    () => worker(),
  );
  await Promise.allSettled(workers);
  if (firstError) throw firstError;
  return data.complete ? 'ready' : 'partial';
}

async function repairCache() {
  if (inFlightRepair) return inFlightRepair;
  if (failedRepairRounds >= MAX_FAILED_REPAIR_ROUNDS) return 'failed';

  inFlightRepair = (async () => {
    const cache = await caches.open(name);
    let manifestResp;
    try {
      manifestResp = await checked(await cache.match('/offline-manifest.json'), digest);
    } catch {
      try {
        manifestResp = await fetchVerifiedWithRetry(toFetchUrl('/offline-manifest.json'), digest);
        await cache.put('/offline-manifest.json', manifestResp.clone());
      } catch (err) {
        if (err && err.message === 'Asset mismatch') return 'update-available';
        failedRepairRounds++;
        return 'failed';
      }
    }

    const data = await manifestResp.json();
    const files = Array.isArray(data.files) ? data.files : [];
    let next = 0;
    let firstError = null;
    let sawReleaseMismatch = false;

    async function repairWorker() {
      while (!firstError && !sawReleaseMismatch) {
        const idx = next++;
        if (idx >= files.length) return;
        const f = files[idx];
        const existing = await cache.match(f.url);
        if (existing) {
          try {
            await checked(existing, f.sha256);
            continue; // Intact asset: leave untouched.
          } catch {
            // Corrupt entry: remove before attempting verified replacement.
            await cache.delete(f.url);
          }
        }
        try {
          const fresh = await fetchVerifiedWithRetry(toFetchUrl(f.url), f.sha256);
          await cache.put(f.url, fresh.clone());
        } catch (err) {
          if (err && err.message === 'Asset mismatch') {
            sawReleaseMismatch = true;
            return;
          }
          firstError = err;
          return;
        }
      }
    }

    const workers = Array.from(
      { length: Math.min(CONCURRENCY, files.length) },
      () => repairWorker(),
    );
    await Promise.allSettled(workers);

    if (sawReleaseMismatch) {
      return 'update-available';
    }
    if (firstError) {
      failedRepairRounds++;
      return 'failed';
    }

    // Re-verify full cache read-only after repair before reporting readiness.
    const verified = await verify(false).catch(() => 'failed');
    if (verified === 'ready' || verified === 'partial') {
      failedRepairRounds = 0;
    } else {
      failedRepairRounds++;
    }
    return verified;
  })().finally(() => {
    inFlightRepair = null;
  });

  return inFlightRepair;
}

self.addEventListener('install', (event) =>
  event.waitUntil(
    verify(true).catch(async (err) => {
      await caches.delete(name);
      throw err;
    }),
  ),
);

self.addEventListener('activate', (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);

self.addEventListener('message', (e) => {
  if (!e.ports[0]) return;
  if (e.data === 'verify') {
    e.waitUntil(
      verify(false)
        .catch(() => 'failed')
        .then((s) => e.ports[0].postMessage(s)),
    );
  } else if (e.data === 'repair') {
    e.waitUntil(
      repairCache()
        .catch(() => 'failed')
        .then((s) => e.ports[0].postMessage(s)),
    );
  }
});

async function serve(req, url) {
  const cache = await caches.open(name);
  const key = toCanonicalPath(url.pathname);
  const r = await cache.match(key);
  if (!r) return fetch(req);
  const range = req.headers.get('range');
  if (!range || !key.startsWith('/clips/')) return r;
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  const data = await r.arrayBuffer(),
    size = data.byteLength;
  const start = match?.[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match?.[2]));
  const end =
    match?.[1] && match[2] ? Math.min(size - 1, Number(match[2])) : size - 1;
  if (!match || !(start <= end))
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': 'bytes */' + size },
    });
  return new Response(data.slice(start, end + 1), {
    status: 206,
    headers: {
      'Content-Type':
        r.headers.get('Content-Type') || 'application/octet-stream',
      'Content-Range': 'bytes ' + start + '-' + end + '/' + size,
      'Content-Length': String(end - start + 1),
      'Accept-Ranges': 'bytes',
    },
  });
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin === location.origin &&
    e.request.method === 'GET' &&
    (url.pathname.startsWith(basePath) || url.pathname === basePath.slice(0, -1))
  ) {
    e.respondWith(serve(e.request, url));
  }
});
