// IndexedDB stores complete videos across reloads. Reads are always revalidated
// by the authenticated video endpoint before a cached Blob is played.
const LIMIT = 192 * 1024 * 1024;
function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('gym-video-cache', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('videos', { keyPath: 'key' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Video cache unavailable'));
  });
}
export async function readVideoCache(key) {
  let db;
  try {
    db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const request = db.transaction('videos').objectStore('videos').get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } catch { return undefined; }
  finally { db?.close(); }
}
export async function writeVideoCache(entry) {
  if (!entry.etag || entry.blob.size > LIMIT) return;
  let db;
  try {
    db = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction('videos', 'readwrite');
      const store = tx.objectStore('videos');
      const request = store.getAll();
      request.onsuccess = () => {
        const entries = request.result.filter(item => item.key !== entry.key).sort((a, b) => a.used - b.used);
        let size = entries.reduce((sum, item) => sum + item.blob.size, entry.blob.size);
        for (const item of entries) {
          if (size <= LIMIT) break;
          store.delete(item.key);
          size -= item.blob.size;
        }
        store.put({ ...entry, used: Date.now() });
      };
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } catch { /* Storage restrictions or quota must not prevent playback. */ }
  finally { db?.close(); }
}
