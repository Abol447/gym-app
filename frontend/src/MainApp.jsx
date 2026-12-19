import React, { useEffect } from 'react';
import SupplementsPage from './pages/SupplementsPage.jsx';
import LandingPage from './pages/LandingPage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import PlatformDashboard from './pages/PlatformDashboard.jsx';
import ReportsPage from './pages/ReportsPage.jsx';
import CoachDashboard from './pages/CoachDashboard.jsx';
import NutritionPage from './pages/NutritionPage.jsx';
import StudentDashboard from './pages/StudentDashboard.jsx';
import ExerciseLibraryPage from './pages/ExerciseLibraryPage.jsx';
import CoachLayout from './components/CoachLayout.jsx';
import { clearSession, getSession, getTokenExpiry } from './utils/authStorage.js';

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
  if (isPlatformAdmin && path === '/platform/exercises') return <ExerciseLibraryPage user={user} admin />;
  if (isPlatformAdmin && path === '/platform/feedback') return <PlatformFeedbackPage />;
  if (isPlatformAdmin) return <PlatformDashboard user={user} />;
  if (path === '/platform' || path === '/platform/feedback') { window.location.replace('/login'); return null; }
  const isStudent = Boolean(token && user?.role?.name === 'student');
  if (path === '/admin' || path.startsWith('/admin/')) {
    window.location.replace(isCoach ? '/coach' : '/login');
    return null;
  }
  if (path === '/student') {
    if (isStudent) return <StudentDashboard user={user} />;
    window.location.replace(isCoach ? '/coach' : '/login');
    return null;
  }
  if (isStudent && (path === '/' || path === '/login')) {
    window.location.replace('/student');
    return null;
  }
  const editMatch = path.match(/^\/coach\/programs\/([^/]+)\/edit$/);
  const copyId = path === '/coach/programs/new' ? new URLSearchParams(window.location.search).get('copy') : null;
  if (path === '/coach' || path === '/coach/feedback' || path === '/coach/supplements' || path === '/coach/nutrition' || path === '/coach/programs/new' || path === '/coach/exercises' || path === '/coach/reports' || editMatch) {
    if (isCoach && path === '/coach/feedback') return <CoachLayout user={user}><CoachFeedbackPage /></CoachLayout>;
    if (isCoach && path === '/coach/supplements') return <CoachLayout user={user}><SupplementsPage /></CoachLayout>;
    if (isCoach && path === '/coach/nutrition') return <CoachLayout user={user}><NutritionPage /></CoachLayout>;
    if (isCoach && path === '/coach/reports') return <CoachLayout user={user}><ReportsPage /></CoachLayout>;
    if (isCoach && path === '/coach/exercises') return <CoachLayout user={user}><ExerciseLibraryPage user={user} /></CoachLayout>;
    if (isCoach) return <CoachLayout user={user}><CoachDashboard user={user} creating={path === '/coach/programs/new' || Boolean(editMatch)} editingId={editMatch?.[1]} copyId={copyId} /></CoachLayout>;
    window.location.replace('/login');
    return null;
  }
  if (isCoach && (path === '/' || path === '/login')) {
    window.location.replace('/coach');
    return null;
  }
  if (path === '/login') return <LoginPage />;
  if (path === '/forgot-password') return <ForgotPasswordPage />;
  if (path === '/register') return <RegisterPage />;
  return <LandingPage />;
}
import { CoachFeedbackPage, PlatformFeedbackPage } from './pages/FeedbackPage.jsx';
