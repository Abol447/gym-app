import { authenticatedFetch } from '../utils/authStorage.js';
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

const headers = () => ({
  'Content-Type': 'application/json',
  Authorization: `Bearer ${localStorage.getItem('gym_token')}`,
});

function getErrorMessage(data) {
  const firstFieldError = data?.errors
    ? Object.values(data.errors).flat().find(Boolean)
    : null;

  return firstFieldError || data?.message || 'خطا در ارتباط با سرور';
}

async function request(path, options = {}) {
  const response = await authenticatedFetch(`${API_URL}${path}`, {
    ...options,
    headers: headers(),
  });
  const data = await response.json();

  if (!response.ok) throw new Error(getErrorMessage(data));
  return data;
}

export function getCoaches(params) {
  const clean = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value != null),
  );

  return request(`/admin/coaches?${new URLSearchParams(clean)}`);
}

export const getCoachStats = () => request('/admin/coaches/stats');
export const getCoachStudents = (id) => request('/admin/coaches/' + id + '/students');
export const assignStudent = (id, studentId, assigned) => request('/admin/coaches/' + id + '/students/' + studentId, {
  method: 'PUT', body: JSON.stringify({ assigned }),
});

export const createCoach = (body) => request('/admin/coaches', {
  method: 'POST',
  body: JSON.stringify(body),
});

export const updateCoachStatus = (id, status) => request(`/admin/coaches/${id}/status`, {
  method: 'PATCH',
  body: JSON.stringify({ status }),
});
