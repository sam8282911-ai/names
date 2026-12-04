// 성도님들 이름 외우기: 앱 파일을 기기에 저장해 두고, 인터넷이 없어도 열리게 해요.
// 사진과 성함은 이 파일과 상관없이 쓰시는 기기 안에만 저장돼요.
// 앱을 고쳐서 다시 올릴 때는 index.html과 함께 이 파일의 VERSION을 하나 올려서(v10 → v11) 올리면
// 모든 기기에 '새 버전이 나왔어요 · 지금 업데이트' 알림이 떠요.
const VERSION = 'v10';
const PREFIX = 'names-';
const APP = PREFIX + 'app-' + VERSION, FONTS = PREFIX + 'fonts';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', e => {
  // 브라우저가 예전에 받아 둔 파일이 아니라 서버의 새 파일을 받아 둬요.
  e.waitUntil(caches.open(APP).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  // 이 앱의 예전 파일만 지워요. 같은 깃허브 주소를 쓰는 다른 앱(설교 원고 등)의 파일은 건드리지 않아요.
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== APP && k !== FONTS).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', e => {
  if (e.data === 'skipWaiting') self.skipWaiting();
  else if (e.data === 'version' && e.source) e.source.postMessage({ version: VERSION });   // 앱이 자기 버전과 비교해요
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    // 저장해 둔 화면을 바로 보여 주고, 뒤에서 새 파일을 받아 다음에 열 때 써요.
    const update = caches.open(APP).then(c => fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' })
      .then(r => { if (r.ok) c.put(req, r.clone()); return r; }));
    e.waitUntil(update.catch(() => {}));
    e.respondWith(caches.open(APP).then(async c => {
      const hit = (await c.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? await c.match('./index.html') : undefined);
      return hit || update;
    }));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    // 글꼴은 한 번 받으면 기기에 두고 써요.
    e.respondWith(caches.open(FONTS).then(async c => {
      const hit = await c.match(req);
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone());
      return r;
    }));
  }
});
