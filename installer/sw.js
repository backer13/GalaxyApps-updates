// Online installer: always fetch current catalog, scripts and APKs from the network.
// No offline cache: a saved APK must never substitute for the selected release.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', event => {
  if (event.request.method === 'GET') event.respondWith(fetch(event.request));
});
