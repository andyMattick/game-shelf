/* Game Shelf helper: shows "your turn" notifications (see account.js and supabase/functions/turn-alert).
 * It doesn't cache anything, so the shelf always loads fresh. */
self.window = self;
try { importScripts('games.js'); } catch (e) { /* names fall back to the room code */ }
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = {}; }
  const g = (self.ARCADE_GAMES || []).find(x => x.prefix === d.prefix);
  const name = g ? g.name : 'your game';
  const others = (d.players || []).slice(0, 3).join(', ');
  e.waitUntil(self.registration.showNotification('Your turn in ' + name, {
    body: (others ? 'With ' + others + '. ' : '') + 'Room ' + (d.code || '') + ' is waiting on you.',
    tag: d.key || 'game-shelf', renotify: true,
    icon: g ? 'covers/' + g.id + '.jpg' : 'icon-192.png', badge: 'icon-192.png',
    data: { url: g ? './?play=' + g.id + '&room=' + encodeURIComponent(d.code) + '&join=1' : './' }
  }));
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const w of wins) { if (w.url.startsWith(self.registration.scope) && 'focus' in w) { try { await w.navigate(url); } catch (err) { /* old browsers */ } return w.focus(); } }
    return self.clients.openWindow(url);
  })());
});
