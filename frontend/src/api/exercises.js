import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';
import { readApiResponse } from './readApiResponse.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
async function request(path = '', options = {}) {
  const response = await authenticatedFetch(API_URL + '/platform/exercises' + path, {
    ...options,
    headers: { Authorization: 'Bearer ' + getToken(), ...options.headers },
  });
  return readApiResponse(response);
}
const jsonOptions = (method, exercise) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(exercise) });
export const getExerciseLibrary = signal => request('', { signal });
export const getExerciseRequests = signal => request('/requests', { signal });
export const addLibraryExercise = exercise => request('', jsonOptions('POST', exercise));
export const importLibraryExercises = exercises => request('/import', jsonOptions('POST', exercises));
export const deleteLibraryExercise = id => request('/' + id, { method: 'DELETE' });
export const updateLibraryExercise = (id, exercise) => request('/' + id, jsonOptions('PUT', exercise));
export async function uploadVideo(file) {
  const body = new FormData();
  body.append('video', file);
  return (await request('/videos', { method: 'POST', body })).videoUrl;
}
