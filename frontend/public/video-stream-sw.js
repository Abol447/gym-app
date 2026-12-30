self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
function credentials(client) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel();
    const timer = setTimeout(() => { channel.port1.close(); reject(new Error('No active session')); }, 5000);
    channel.port1.onmessage = event => { clearTimeout(timer); channel.port1.close(); resolve(event.data); };
    client.postMessage({ type: 'video-credentials' }, [channel.port2]);
  });
}
async function saveVideo(key, response) {
  const etag = response.headers.get('ETag');
  const limit = 192 * 1024 * 1024;
  const length = Number(response.headers.get('Content-Length'));
  if (!etag || !length || length > limit) { await response.body?.cancel(); return; }
  const blob = await response.blob();
  if (blob.size !== length) return;
  const db = await new Promise((resolve, reject) => {
    const request = indexedDB.open('gym-video-cache', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos', { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const request = store.getAll();
      request.onsuccess = () => {
        const entries = request.result.filter(item => item.key !== key).sort((a,b) => a.used - b.used);
        let size = entries.reduce((sum,item) => sum + item.blob.size, blob.size);
        for (const item of entries) { if (size <= limit) break; store.delete(item.key); size -= item.blob.size; }
        store.put({ key, etag, blob, used: Date.now() });
      };
      tx.oncomplete = resolve;
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  } finally { db.close(); }
}
async function stream(event) {
  const client = await self.clients.get(event.clientId);
  if (!client) return new Response(null, { status: 401 });
  const auth = await credentials(client);
  const target = new URL(new URL(event.request.url).searchParams.get('url'));
  if (!auth.token || target.origin !== auth.origin || !/^\/api\/.*\/videos\/[^/]+$/.test(target.pathname)) return new Response(null, { status: 403 });
  const headers = new Headers({ Authorization: 'Bearer ' + auth.token });
  const range = event.request.headers.get('Range');
  // An initial open-ended request streams a complete response while a clone is
  // persisted. Seeking and Safari's small probe requests keep their byte range.
  if (range && range !== 'bytes=0-') headers.set('Range', range);
  const response = await fetch(target.href, { headers, cache: 'no-store', redirect: 'error' });
  if (response.status === 200) {
    event.waitUntil(saveVideo(JSON.stringify([auth.userId, target.href]), response.clone()).catch(() => {}));
  }
  return response;
}
self.addEventListener('fetch', event => {
  if (new URL(event.request.url).origin !== self.location.origin || new URL(event.request.url).pathname !== '/__video_stream') return;
  event.respondWith(stream(event).catch(() => new Response(null, { status: 503 })));
});
