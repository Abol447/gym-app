import React, { useEffect } from 'react';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import PlatformDashboard from './pages/PlatformDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';
import MembersPage from './pages/MembersPage.jsx';
import CoachesPage from './pages/CoachesPage.jsx';
import ProtectedAdminRoute from './components/auth/ProtectedAdminRoute.jsx';
import CoachDashboard from './pages/CoachDashboard.jsx';
import AdminProgramsPage from './pages/AdminProgramsPage.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import ExerciseLibraryPage from './pages/ExerciseLibraryPage.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import { clearSession, getSession, getTokenExpiry, isAdminSession } from './utils/authStorage.js';

export default function MainApp() {
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  const { token, user } = getSession();
  const expiry = token ? getTokenExpiry(token) : null;
  useEffect(() => {
    if (!token || expiry === null) return;
    let timer;
    function checkExpiry() {
      if (getSession().token !== token) return;
      const remaining = expiry - Date.now();
      if (remaining <= 0) {
        clearSession();
        window.location.replace('/login');
        return;
      }
      timer = window.setTimeout(checkExpiry, Math.min(remaining, 2147483647));
    }
    checkExpiry();
    return () => window.clearTimeout(timer);
  }, [token, expiry]);
  if (token && expiry !== null && expiry <= Date.now()) {
    clearSession();
    window.location.replace('/login');
    return null;
  }
  const isCoach = Boolean(token && user?.role?.name === 'coach');
  const isPlatformAdmin = Boolean(token && user?.role?.name === 'superadmin');
  if (isPlatformAdmin) return <PlatformDashboard user={user} />;
  if (path === '/platform') { window.location.replace('/login'); return null; }
  const isStudent = Boolean(token && user?.role?.name === 'student');
  if (path === '/student') {
    if (isStudent) return <StudentDashboard user={user} />;
    window.location.replace(isAdminSession() ? '/admin' : isCoach ? '/coach' : '/login');
    return null;
  }
  if (isStudent && (path === '/' || path === '/login')) {
    window.location.replace('/student');
    return null;
  }
  const editMatch = path.match(/^\/coach\/programs\/([^/]+)\/edit$/);
  if (path === '/coach' || path === '/coach/programs/new' || path === '/coach/exercises' || editMatch) {
    if (isCoach && path === '/coach/exercises') return <ExerciseLibraryPage user={user} />;
    if (isCoach) return <CoachDashboard user={user} creating={path === '/coach/programs/new' || Boolean(editMatch)} editingId={editMatch?.[1]} />;
    window.location.replace(isAdminSession() ? '/admin' : '/login');
    return null;
  }
  if (isCoach && (path === '/' || path === '/login')) {
    window.location.replace('/coach');
    return null;
  }
  if (path === '/login') return isAdminSession() ? <AdminDashboard /> : <LoginPage />;
  if (path === '/register') return <RegisterPage />;
  if (path === '/admin') return <ProtectedAdminRoute><AdminDashboard /></ProtectedAdminRoute>;
  if (path === '/admin/members') return <ProtectedAdminRoute><MembersPage /></ProtectedAdminRoute>;
  if (path === '/admin/coaches') return <ProtectedAdminRoute><CoachesPage /></ProtectedAdminRoute>;
  if (path === '/admin/programs') return <ProtectedAdminRoute><AdminProgramsPage /></ProtectedAdminRoute>;
  if (path === '/admin/reports') return <ProtectedAdminRoute><ReportsPage /></ProtectedAdminRoute>;
  if (path === '/admin/exercises') return <ProtectedAdminRoute><ExerciseLibraryPage user={user} admin /></ProtectedAdminRoute>;
  if (path === '/' && isAdminSession()) return <AdminDashboard />;
  return <LandingPage />;
}
