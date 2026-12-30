import { videoStreamUrl } from '../utils/videoStream.js';
import { readVideoCache, writeVideoCache } from '../utils/videoCache.js';
import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken, getUser } from '../utils/authStorage.js';
import { readApiResponse } from './readApiResponse.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path = '', options = {}) {
  const response = await authenticatedFetch(`${API_URL}/coach${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      ...(options.body && { 'Content-Type': 'application/json' }),
    },
  });
  return readApiResponse(response);
}

export const getCoachDashboard = (signal) => request('', { signal });
export const getWorkoutSessions = (id, page, signal) => request(`/programs/${id}/workout-sessions?page=${page}`, { signal });
export const sendCoachFeedback = message => request('/feedback', { method: 'POST', body: JSON.stringify({ message }) });
export const getSupplementPlan = (id, signal) => request('/supplements/' + id, { signal });
export const deleteSupplementPlan = id => request('/supplements/' + id, { method: 'DELETE' });
export const saveSupplementPlan = (id, plan) => request('/supplements/' + id, {
  method: 'PUT', body: JSON.stringify(Array.isArray(plan) ? { title: 'برنامه مکمل', items: plan.map(item => ({ name: item.name, amount: item.amount, instructions: item.timing })) } : plan),
});
export const getNutritionPlan = (id, signal) => request('/students/' + id + '/nutrition', { signal });
export const requestMeasurements = id => request('/students/' + id + '/measurement-request', { method: 'POST' });
export const deleteNutritionPlan = id => request('/students/' + id + '/nutrition', { method: 'DELETE' });
export const saveNutritionPlan = (id, meals, validityDays, title) => request('/students/' + id + '/nutrition', {
  method: 'PUT', body: JSON.stringify({ meals, validityDays, title }),
});
export const addCoachStudent = student => request('/students', { method: 'POST', body: JSON.stringify(student) });
export const updateCoachStudent = (id, student) => request('/students/' + id, { method: 'PUT', body: JSON.stringify(student) });
export const addProgram = (program) => request('/programs', { method: 'POST', body: JSON.stringify(program) });
export const getProgram = (id, signal) => request('/programs/' + id, { signal });
export const updateCoachProgram = (id, program) => request('/programs/' + id, { method: 'PUT', body: JSON.stringify(program) });
export const deleteCoachProgram = id => request('/programs/' + id, { method: 'DELETE' });
export const respondToExtension = (id, decision) => request('/programs/' + id + '/extension', { method: 'POST', body: JSON.stringify(decision) });
export const getExerciseLibrary = signal => request('/exercises', { signal });
export const requestLibraryExercise = name => request('/exercises/requests', { method: 'POST', body: JSON.stringify({ name }) });
export const updateLibraryExercise = (id, exercise) => request('/exercises/' + id, { method: 'PUT', body: JSON.stringify(exercise) });
export async function uploadVideo(file) {
  const body = new FormData();
  body.append('video', file);
  const response = await authenticatedFetch(API_URL + '/coach/videos', {
    method: 'POST', headers: { Authorization: 'Bearer ' + getToken() }, body,
  });
  const data = await readApiResponse(response);
  return data.videoUrl;
}

const videoCache = new Map();
const videoCacheLimit = 32 * 1024 * 1024;
let cachedVideoBytes = 0;
let videoCacheToken;

export async function loadVideo(url, signal, { stream = true } = {}) {
  const token = getToken();
  if (token !== videoCacheToken) {
    videoCache.clear();
    cachedVideoBytes = 0;
    videoCacheToken = token;
  }
  const fullUrl = API_URL.replace(/\/api\/?$/, '') + url;
  const key = JSON.stringify([getUser()?.id || 'session', fullUrl]);
  const cached = videoCache.get(url) || await readVideoCache(key);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (!cached && stream) {
    const streamUrl = await videoStreamUrl(fullUrl);
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    if (token !== getToken()) throw new Error('نشست کاربری تغییر کرده است.');
    if (streamUrl) return streamUrl;
  }
  const response = await authenticatedFetch(API_URL.replace(/\/api\/?$/, '') + url, {
    headers: {
      Authorization: 'Bearer ' + token,
      ...(cached && { 'If-None-Match': cached.etag, 'Cache-Control': 'max-age=0' }),
    },
    cache: 'no-store',
    signal,
  });
  if (token !== getToken()) throw new Error('نشست کاربری تغییر کرده است.');
  if (response.status === 304 && cached) {
    void writeVideoCache({ key, etag: cached.etag, blob: cached.blob });
    return URL.createObjectURL(cached.blob);
  }
  if (!response.ok) throw new Error('دریافت ویدئو ناموفق بود.');
  const blob = await response.blob();
  if (token !== getToken()) throw new Error('نشست کاربری تغییر کرده است.');
  const etag = response.headers.get('ETag');
  await writeVideoCache({ key, etag, blob });
  if (token !== getToken()) throw new Error('نشست کاربری تغییر کرده است.');
  if (videoCache.has(url)) {
    cachedVideoBytes -= videoCache.get(url).blob.size;
    videoCache.delete(url);
  }
  if (etag && blob.size <= videoCacheLimit) {
    while (cachedVideoBytes + blob.size > videoCacheLimit) {
      const oldest = videoCache.keys().next().value;
      cachedVideoBytes -= videoCache.get(oldest).blob.size;
      videoCache.delete(oldest);
    }
    videoCache.set(url, { etag, blob });
    cachedVideoBytes += blob.size;
  }
  return URL.createObjectURL(blob);
}
export const setProgramStatus = (id, status) => request(`/programs/${id}/status`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
});
