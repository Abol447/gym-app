import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
async function request(path = '', options = {}) {
  const response = await authenticatedFetch(API_URL + '/admin/exercises' + path, {
    ...options,
    headers: { Authorization: 'Bearer ' + getToken(), ...options.headers },
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'ارتباط با بانک حرکات برقرار نشد.');
  return data;
}
const jsonOptions = (method, exercise) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exercise) });
export const getExerciseLibrary = signal => request('', { signal });
export const addLibraryExercise = exercise => request('', jsonOptions('POST', exercise));
export const updateLibraryExercise = (id, exercise) => request('/' + id, jsonOptions('PUT', exercise));
export const uploadVideo = async file => (await request('/videos', { method: 'POST', headers: { 'Content-Type': file.type }, body: file })).videoUrl;
