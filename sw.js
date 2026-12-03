// Service Worker for Java & Spring Boot SDE-2 Hub
// Supports offline caching and Safari/Chrome HTTP Range requests (206 Partial Content) for audio

const CACHE_NAME = 'jsb-hub-v6';
const AUDIO_CACHE = 'jsb-audio-v1';

const UPDATED_AUDIO_REVISIONS = {
  'apache-kafka-mastery': '2',
  'coding-spring-machine': '2',
  'java-core-collections': '2',
  'jvm-internals': '2',
  'mongodb-nosql': '2',
  'redis-caching-locks': '2',
  'spring-observability-testing': '2',
  'transactions-locking': '2'
};

async function refreshUpdatedAudioAssets() {
  try {
    const audioCache = await caches.open(AUDIO_CACHE);
    await audioCache.delete('/audio/metadata.json');
    await Promise.all(
      Object.entries(UPDATED_AUDIO_REVISIONS).map(async ([slug, rev]) => {
        await audioCache.delete(`/audio-scripts/${slug}.txt`);
        const mp3Path = `/audio/${slug}.mp3`;
        if (await audioCache.match(mp3Path)) {
          const fresh = await fetch(`${mp3Path}?v=${rev}`, { cache: 'no-cache' });
          if (fresh && fresh.ok) {
            await audioCache.put(mp3Path, fresh);
          }
        }
      })
    );
  } catch {
    // Offline during SW activation; keep existing entries until next online refresh
  }
}

const CORE_ASSETS = [
  '/',
  '/index.html',
  '/privacy.html',
  '/favicon.ico',
  '/css/style.css',
  '/js/sync-config.js',
  '/js/cloud-sync.js',
  '/js/app.js',
  '/js/audio-player.js',
  '/manifest.json',
  '/icons/favicon.svg',
  '/icons/favicon-32.png',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/audio/metadata.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(url).catch(() => {}))
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) => {
        return Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== AUDIO_CACHE)
            .map((key) => caches.delete(key))
        );
      }),
      refreshUpdatedAudioAssets()
    ])
  );
  self.clients.claim();
});

// Build a proper 206 Partial Content response from a cached full 200 Response.
// Required by iOS Safari & macOS Safari for <audio> playback from Cache API.
async function handleRangeRequest(request, cachedResponse) {
  const rangeHeader = request.headers.get('range');
  const fullBuffer = await cachedResponse.arrayBuffer();
  const totalBytes = fullBuffer.byteLength;

  if (!rangeHeader) {
    return new Response(fullBuffer, {
      status: 200,
      statusText: 'OK',
      headers: {
        'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
        'Content-Length': String(totalBytes),
        'Accept-Ranges': 'bytes'
      }
    });
  }

  const match = /bytes=(\d*)-(\d*)/.exec(rangeHeader);
  if (!match) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${totalBytes}` }
    });
  }

  let start = match[1] ? parseInt(match[1], 10) : 0;
  let end = match[2] ? parseInt(match[2], 10) : totalBytes - 1;

  if (!match[1] && match[2]) {
    const suffixLength = parseInt(match[2], 10);
    start = Math.max(0, totalBytes - suffixLength);
    end = totalBytes - 1;
  }

  end = Math.min(end, totalBytes - 1);

  if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= totalBytes) {
    return new Response(null, {
      status: 416,
      headers: { 'Content-Range': `bytes */${totalBytes}` }
    });
  }

  const sliced = fullBuffer.slice(start, end + 1);
  return new Response(sliced, {
    status: 206,
    statusText: 'Partial Content',
    headers: {
      'Content-Type': cachedResponse.headers.get('Content-Type') || 'audio/mpeg',
      'Content-Range': `bytes ${start}-${end}/${totalBytes}`,
      'Content-Length': String(sliced.byteLength),
      'Accept-Ranges': 'bytes'
    }
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/audio/') && url.pathname.endsWith('.mp3')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(url.pathname);
        if (cached) {
          return handleRangeRequest(request, cached);
        }
        try {
          return await fetch(request);
        } catch {
          return new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  if (url.pathname.startsWith('/audio-scripts/')) {
    event.respondWith(
      caches.open(AUDIO_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          const fallback = await caches.match(request);
          return fallback || new Response('Offline', { status: 503, statusText: 'Offline' });
        }
      })
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.status === 200) {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, clone));
        }
        return response;
      })
      .catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = (await cache.match(request)) || (await caches.match(request));
        if (cached) return cached;
        if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
          if (url.pathname.indexOf('/', 1) === -1) {
            const indexCached = (await cache.match('/index.html')) || (await caches.match('/index.html'));
            if (indexCached) return indexCached;
          }
          return new Response(
            `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Offline — Java &amp; Spring Boot Hub</title>
  <style>
    :root { color-scheme: dark light; }
    body {
      margin: 0;
      min-height: 100vh;
      display: grid;
      place-items: center;
      padding: 1.5rem;
      background: #010102;
      color: #f7f8f8;
      font-family: Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
    .offline-card {
      max-width: 440px;
      width: 100%;
      padding: 1.75rem;
      background: #0f1011;
      border: 1px solid #23252a;
      border-radius: 10px;
      text-align: center;
    }
    h1 { font-size: 1.25rem; margin: 0 0 0.65rem; }
    p { font-size: 0.92rem; line-height: 1.6; color: #d0d6e0; margin: 0 0 1.25rem; }
    a.btn {
      display: inline-block;
      padding: 0.65rem 1.2rem;
      border-radius: 6px;
      background: #5e6ad2;
      color: #ffffff;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.9rem;
    }
  </style>
</head>
<body>
  <main class="offline-card">
    <h1>Page Not Cached Offline</h1>
    <p>This module has not been cached for offline reading yet. Return home to browse cached modules or play saved offline audio.</p>
    <a class="btn" href="/">Back to Home</a>
  </main>
</body>
</html>`,
            {
              status: 503,
              statusText: 'Offline',
              headers: { 'Content-Type': 'text/html; charset=utf-8' }
            }
          );
        }
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      })
  );
});
