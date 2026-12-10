const CACHE = 'sams-public-v14';
const ASSETS = [
  './',
  './index.html',
  './about.html',
  './how-it-works.html',
  './portal.html',
  './choose-section.html',
  './section-access.html',
  './preschool/admin/preschool-dashboard.html',
  './preschool/teacher/preschool-dashboard.html',
  './preschool/student/preschool-dashboard.html',
  './lower-primary/admin/lower-primary-dashboard.html',
  './lower-primary/teacher/lower-primary-dashboard.html',
  './lower-primary/student/lower-primary-dashboard.html',
  './upper-primary/admin/upper-primary-dashboard.html',
  './upper-primary/teacher/upper-primary-dashboard.html',
  './upper-primary/student/upper-primary-dashboard.html',
  './college/admin/college-dashboard.html',
  './college/class-teacher/dashboard.html',
  './college/subject-teacher/dashboard.html',
  './college/student/college-dashboard.html',
  './css/style.css',
  './css/enhance.css',
  './css/choose-section.css',
  './js/main.js',
  './js/enhance.js',
  './js/section-sidebar.js',
  './js/theme.js',
  './assets/images/logo.jpeg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './manifest.json'
];
// Take over straight away so people see updates without clearing anything.
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
// Network first: you always get the newest design when online, and the saved copy when offline.
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/api/') ||
      /dashboard|login|signup|result|attendance|profile|accounts|calendar|directory/i.test(u.pathname)) return;
  e.respondWith(
    fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => caches.match(e.request).then(c => c || caches.match('./index.html')))
  );
});
