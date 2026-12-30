// Only wakes up to show a reminder. It stores nothing and never touches the page's requests.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(m.title || 'Auntie Tinsel', { body: m.body || 'She would like a word, dear.', icon: '/icon-192.png', tag: 'auntie', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(all => all[0] ? all[0].focus() : self.clients.openWindow('/')));
});
