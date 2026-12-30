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

async function verify(install) {
  const cache = await caches.open(name);
  async function load(canonicalKey, sha) {
    const r = await checked(
      install
        ? await fetch(toFetchUrl(canonicalKey), { cache: 'no-store' })
        : await cache.match(canonicalKey),
      sha,
    );
    if (install) await cache.put(canonicalKey, r.clone());
    return r;
  }
  const data = await (await load('/offline-manifest.json', digest)).json();
  for (const f of data.files) await load(f.url, f.sha256);
  return data.complete ? 'ready' : 'partial';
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
  if (e.data === 'verify' && e.ports[0])
    e.waitUntil(
      verify(false)
        .catch(() => 'failed')
        .then((s) => e.ports[0].postMessage(s)),
    );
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
