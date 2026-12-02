self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    await self.clients.claim();
    for (const key of await caches.keys()) {
      if (key.startsWith('hoopknowledge-')) await caches.delete(key);
    }
    await self.registration.unregister();
    const tabs = await self.clients.matchAll({ type: 'window' });
    // Do not wait for navigation, which can wait for activation to finish.
    for (const tab of tabs) void tab.navigate(tab.url).catch(() => {});
  })());
});
