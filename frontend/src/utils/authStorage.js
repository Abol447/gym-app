const TOKEN_KEY = 'gym_token';
const USER_KEY = 'gym_user';
export const saveSession = (token, user) => { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(USER_KEY, JSON.stringify(user)); };
export const getToken = () => localStorage.getItem(TOKEN_KEY);
export function getUser() { try { return JSON.parse(localStorage.getItem(USER_KEY) || 'null'); } catch { return null; } }
export const getSession = () => ({ token: getToken(), user: getUser() });
export const clearSession = () => { localStorage.removeItem(TOKEN_KEY); localStorage.removeItem(USER_KEY); };
export const isAdminSession = () => { const { token, user } = getSession(); return Boolean(token && user?.role?.name === 'admin'); };
