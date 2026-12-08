const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
import { authenticatedFetch, getToken } from '../utils/authStorage.js';

export async function changePassword(details) {
  const response = await authenticatedFetch(`${API_URL}/auth/change-password`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getToken()}` }, body: JSON.stringify(details),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'تغییر رمز انجام نشد.');
  return data;
}

export async function recoverPassword(details) {
  const path = details.code ? 'reset-password' : 'forgot-password';
  const response = await fetch(`${API_URL}/auth/${path}`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'بازیابی رمز انجام نشد.');
  return data;
}

export async function register(details) {
  const response = await fetch(`${API_URL}/auth/register`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(details),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'ثبت‌نام انجام نشد.');
  return data;
}

export async function login(credentials) {
  const response = await fetch(`${API_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(credentials),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || 'ورود انجام نشد.');
  return data;
}

