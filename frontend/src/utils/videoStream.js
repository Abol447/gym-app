import { getToken, getUser } from './authStorage.js';
const API = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
let ready;
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data?.type !== 'video-credentials') return;
    event.ports[0]?.postMessage({ token: getToken(), userId: getUser()?.id || 'session', origin: new URL(API, location.href).origin });
  });
}
export async function videoStreamUrl(url) {
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return null;
  if (!ready) ready = (async () => {
    await navigator.serviceWorker.register('/video-stream-sw.js', { scope: '/' });
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) await new Promise((resolve, reject) => {
      const changed = () => { clearTimeout(timer); navigator.serviceWorker.removeEventListener('controllerchange', changed); resolve(); };
      const timer = setTimeout(() => { navigator.serviceWorker.removeEventListener('controllerchange', changed); reject(new Error('Video worker unavailable')); }, 5000);
      navigator.serviceWorker.addEventListener('controllerchange', changed);
    });
  })().catch(error => { ready = null; throw error; });
  try { await ready; } catch { return null; }
  return '/__video_stream?url=' + encodeURIComponent(url);
}
