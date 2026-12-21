const CACHE_NAME = 'mh-editor-pro-v30'; // تغيير الاسم لإجبار المتصفح على مسح الكاش القديم وتحديثه
const ASSETS = [
    './',
    './index.html',
    './student.html',
    './exam.html',
    './style.css',
    './script.js',
    './main.js',
    './icon.png'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME).then(cache => {
            return Promise.allSettled(
                ASSETS.map(url => cache.add(url).catch(err => console.warn(`فشل كاش الملف: ${url}`, err)))
            );
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(keys => {
            return Promise.all(
                keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
            );
        })
    );
    self.clients.claim();
});

self.addEventListener('fetch', event => {
    const req = event.request;
    // الدرع الواقي لفايربيز: منع كاش روابط قاعدة البيانات والمصادقة وتجديد التوكن
    if (req.url.includes('firestore.googleapis.com') ||
        req.url.includes('firebaseio.com') ||
        req.url.includes('identitytoolkit') ||
        req.url.includes('securetoken.googleapis.com') ||
        req.url.includes('?bypass=') ||
        req.method !== 'GET') {
        return; // اترك الطلب يمر للإنترنت والسيرفر مباشرة
    }

    const url = new URL(req.url);
    const isSameOrigin = url.origin === self.location.origin;
    const isCodeOrPage = req.mode === 'navigate' ||
        url.pathname.endsWith('.html') ||
        url.pathname.endsWith('.js') ||
        url.pathname.endsWith('.css') ||
        url.pathname === '/';

    // للملفات البرمجية والصفحات: Network-First علشان التحديثات توصل فوراً (مع Fallback للكاش لو النت فاصل)
    if (isSameOrigin && isCodeOrPage) {
        event.respondWith(
            fetch(req)
                .then(networkRes => {
                    if (networkRes && networkRes.status === 200) {
                        const resClone = networkRes.clone();
                        caches.open(CACHE_NAME).then(cache => cache.put(req, resClone));
                    }
                    return networkRes;
                })
                .catch(() => caches.match(req))
        );
        return;
    }

    // للأصول الثابتة (الصور والأيقونات): Cache-First لتسريع الفتح
    event.respondWith(
        caches.match(req).then(cachedResponse => {
            return cachedResponse || fetch(req);
        })
    );
});