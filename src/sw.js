// خدمة إشعارات الموقع: تعرض الإشعار، والضغط عليه يفتح الموقع
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data ? e.data.text() : '' } }
  e.waitUntil(self.registration.showNotification(d.title || 'سجل العمل الطلابي', {
    body: d.body || 'عندك تنبيه جديد', icon: '/icon-192.png', dir: 'rtl', lang: 'ar',
    tag: d.tag || undefined, data: { url: d.url || '/' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => {
    const fin = url.includes('/finance/');
    // نفضّل نافذة من نفس الموقع (المالية أو العمل الطلابي) عشان ما نقلب وحدة على الثانية
    const pick = cs.find(c => c.url.startsWith(self.location.origin) && c.url.includes('/finance/') === fin);
    if (pick) { pick.focus(); if ('navigate' in pick) pick.navigate(url); return }
    if (fin) return self.clients.openWindow(url);
    for (const c of cs) { if (c.url.startsWith(self.location.origin)) { c.focus(); if ('navigate' in c) c.navigate(url); return } }
    return self.clients.openWindow(url);
  }));
});
