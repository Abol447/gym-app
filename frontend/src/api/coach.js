import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

async function request(path = '', options = {}) {
  const response = await authenticatedFetch(`${API_URL}/coach${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getToken()}`,
      ...(options.body && { 'Content-Type': 'application/json' }),
    },
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || 'ارتباط با سرور برقرار نشد.');
    error.status = response.status;
    throw error;
  }
  return data;
}

export const getCoachDashboard = (signal) => request('', { signal });
export const addProgram = (program) => request('/programs', { method: 'POST', body: JSON.stringify(program) });
export const getProgram = (id, signal) => request('/programs/' + id, { signal });
export const updateCoachProgram = (id, program) => request('/programs/' + id, { method: 'PUT', body: JSON.stringify(program) });
export const deleteCoachProgram = id => request('/programs/' + id, { method: 'DELETE' });
export const getExerciseLibrary = signal => request('/exercises', { signal });
export const addLibraryExercise = exercise => request('/exercises', { method: 'POST', body: JSON.stringify(exercise) });
export const updateLibraryExercise = (id, exercise) => request('/exercises/' + id, { method: 'PUT', body: JSON.stringify(exercise) });
export async function uploadVideo(file) {
  const response = await authenticatedFetch(API_URL + '/coach/videos', {
    method: 'POST', headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': file.type }, body: file,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'بارگذاری ویدئو ناموفق بود.');
  return data.videoUrl;
}

export async function loadVideo(url, signal) {
  const response = await authenticatedFetch(API_URL.replace(/\/api\/?$/, '') + url, {
    headers: { Authorization: 'Bearer ' + getToken() }, signal,
  });
  if (!response.ok) throw new Error('دریافت ویدئو ناموفق بود.');
  return URL.createObjectURL(await response.blob());
}
export const setProgramStatus = (id, status) => request(`/programs/${id}/status`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
});
