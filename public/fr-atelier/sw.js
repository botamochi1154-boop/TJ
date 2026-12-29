/* build.mjs が自動生成。直接編集しない（元は template/sw.js） */
const PREFIX = 'app-fr-atelier@', CACHE = PREFIX + '5acf930d4402', FONTS = 'shared-fonts-v1';
const FILES = ["./css/app.css","./icon-192.png","./icon-512.png","./","./js/ai.js","./js/data/extra.js","./js/data/lessons.js","./js/data/more.js","./js/data/nouns.js","./js/data/verbs.js","./js/lang.js","./js/quiz.js","./js/screens.js","./js/session.js","./js/store.js","./js/voice.js","./manifest.json"];
const SCOPE = new URL('./', self.location.href).pathname, IS_ROOT = SCOPE === '/';

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await Promise.all(FILES.map(async f => {
    const r = await fetch(new Request(f, { cache: 'reload' }));
    if (!r.ok) throw new Error(f + ' ' + r.status);
    await c.put(f, r);
  }));
  await self.skipWaiting();
})()));

// 消すのは自分の古い保存分だけ（同じURLに同居する他のアプリの分は触らない）
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith(PREFIX) && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

const within = (p, ms) => Promise.race([p, new Promise((_, ng) => setTimeout(() => ng(new Error('timeout')), ms))]);

// 画面: つながれば最新版、だめなら保存済み
async function page(req) {
  const c = await caches.open(CACHE);
  const key = new URL(req.url).pathname === SCOPE ? './' : req;
  const net = fetch(req).then(async r => { if (r.ok && !r.redirected) await c.put(key, r.clone()); return r; });
  net.catch(() => {});
  try { const r = await within(net, 3000); if (r.status < 500) return r; } catch (_) {}
  return (await c.match(key, { ignoreSearch: true })) || (await c.match('./')) || net;
}
// 画像など: 保存済みを優先
async function asset(req) {
  const c = await caches.open(CACHE);
  const hit = await c.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const r = await fetch(req);
  if (r.ok && !r.redirected) await c.put(req, r.clone());
  return r;
}
async function font(req) {
  const c = await caches.open(FONTS), hit = await c.match(req.url);
  if (hit) return hit;
  try {
    const r = await within(fetch(req.url, { mode: 'cors', credentials: 'omit' }), 3000);
    if (r.ok) await c.put(req.url, r.clone());
    return r;
  } catch (_) { return Response.error(); }
}

self.addEventListener('fetch', e => {
  const req = e.request, u = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return e.respondWith(font(req));
  if (u.origin !== self.location.origin || !u.pathname.startsWith(SCOPE)) return;
  if (IS_ROOT && req.mode === 'navigate' && u.pathname !== '/') return;
  if (IS_ROOT && req.mode !== 'navigate' && !FILES.includes('.' + u.pathname)) return;
  e.respondWith(req.mode === 'navigate' ? page(req) : asset(req));
});
