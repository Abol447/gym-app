import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
async function request(path, signal, method = 'GET', body) {
  const response = await authenticatedFetch(API_URL + '/student' + path, {
    headers: { Authorization: 'Bearer ' + getToken(), ...(body && { 'Content-Type': 'application/json' }) }, signal, method, ...(body && { body: JSON.stringify(body) }),
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || 'دریافت اطلاعات ناموفق بود.');
    error.status = response.status;
    throw error;
  }
  return data;
}
export const getStudentDashboard = (page, signal) => request('?page=' + page, signal);
export const getStudentProgram = id => request('/programs/' + id);
export const saveWorkoutSession = (programId, session) => request('/programs/' + programId + '/workout-sessions', undefined, 'POST', session);
export const requestExtension = id => request('/programs/' + id + '/extension', undefined, 'POST');
export const saveMeasurements = measurements => request('/measurements', undefined, 'POST', measurements);
