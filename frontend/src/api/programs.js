import { authenticatedFetch } from '../utils/authStorage.js';
import { getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
async function request(path, signal, method = 'GET') {
  const response = await authenticatedFetch(API_URL + '/admin/programs' + path, {
    headers: { Authorization: 'Bearer ' + getToken() }, signal, method,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'دریافت برنامه‌ها ناموفق بود.');
  return data;
}
export const getPrograms = (params, signal) => request('?' + new URLSearchParams(params), signal);
export const getAdminProgram = id => request('/' + id);
export const deleteAdminProgram = id => request('/' + id, undefined, 'DELETE');
