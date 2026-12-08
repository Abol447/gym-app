import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
async function request(path, signal, method = 'GET') {
  const response = await authenticatedFetch(API_URL + '/student' + path, {
    headers: { Authorization: 'Bearer ' + getToken() }, signal, method,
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
export const requestExtension = id => request('/programs/' + id + '/extension', undefined, 'POST');
