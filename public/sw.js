/**
 * 인터넷이 없어도 켜지게 (서비스 워커). 배포된 페이지에서만 등록된다 (src/pwa.ts).
 * - 페이지(HTML): 늘 인터넷 먼저 → 새 버전이 바로 보인다. 3.5초 안에 답이 없으면 저장해 둔 것
 * - assets/: 이름에 내용 표시(해시)가 붙어 있어 바뀌지 않음 → 저장해 둔 것 먼저
 * - 모델·아이콘: 저장해 둔 것을 바로 쓰고, 뒤에서 새것으로 바꿔 둔다
 * - 글꼴(구글): 저장해 둔 것 먼저
 */
const APP = 'xq-app-' + new URL(self.location.href).searchParams.get('v');
const KEEP = 'xq-files'; // 버전이 바뀌어도 두는 것

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(APP);
      const res = await fetch('./', { cache: 'no-cache' });
      const html = await res.clone().text();
      await cache.put('./', res);
      await cache.addAll([...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => m[1]));
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('xq-app-') && k !== APP) await caches.delete(k);
      await self.clients.claim();
    })(),
  );
});

/** 첫 방문 때 이미 받은 것(모델·글꼴)은 여기를 거치지 않았으므로, 페이지가 목록을 알려 주면 담아 둔다 */
self.addEventListener('message', (e) => {
  const urls = Array.isArray(e.data?.keep) ? e.data.keep.filter((u) => typeof u === 'string' && wants(new URL(u, self.location.href))) : [];
  e.waitUntil(
    caches.open(KEEP).then(async (cache) => {
      for (const u of urls) if (!(await cache.match(u, { ignoreVary: true }))) await cache.add(new Request(u, { mode: 'cors' })).catch(() => {});
    }),
  );
});

const isFont = (url) => url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
const isFile = (url) => url.origin === self.location.origin && /\/(models|icons)\//.test(url.pathname);
const wants = (url) => isFont(url) || isFile(url);

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (request.mode === 'navigate' && url.origin === self.location.origin) e.respondWith(page());
  else if (url.origin === self.location.origin && url.pathname.includes('/assets/')) e.respondWith(stored(APP, request));
  else if (isFont(url)) e.respondWith(stored(KEEP, request));
  else if (isFile(url)) e.respondWith(fresh(e, request));
});

async function page() {
  const cache = await caches.open(APP);
  const online = fetch('./', { cache: 'no-cache' }).then((res) => {
    if (!res.ok) throw new Error(String(res.status));
    void cache.put('./', res.clone());
    return res;
  });
  const old = await cache.match('./');
  if (!old) return online;
  const late = new Promise((done) => setTimeout(() => done(old.clone()), 3500));
  return Promise.race([online.catch(() => old), late]);
}

async function stored(name, request) {
  const cache = await caches.open(name);
  const hit = await cache.match(request, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok) void cache.put(request, res.clone());
  return res;
}

async function fresh(e, request) {
  const cache = await caches.open(KEEP);
  const hit = await cache.match(request, { ignoreVary: true });
  const online = fetch(request).then((res) => {
    if (res.ok) void cache.put(request, res.clone());
    return res;
  });
  if (!hit) return online;
  e.waitUntil(online.catch(() => {}));
  return hit;
}
