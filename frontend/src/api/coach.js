import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';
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
