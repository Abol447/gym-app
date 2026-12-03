import React from 'react';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import AdminWelcome from '../components/admin/AdminWelcome.jsx';
import StatsGrid from '../components/admin/StatsGrid.jsx';
import RecentMembers from '../components/admin/RecentMembers.jsx';
import ActivityChart from '../components/admin/ActivityChart.jsx';
import QuickActions from '../components/admin/QuickActions.jsx';
import { clearSession, getSession } from '../utils/authStorage.js';

export default function AdminDashboard() {
  const { user } = getSession();

  function logout() {
    clearSession();
    window.location.replace('/login');
  }

  return <AdminLayout onLogout={logout}>
    <AdminHeader user={user} />
    <AdminWelcome />
    <StatsGrid />
    <div className="admin-grid"><RecentMembers /><ActivityChart /></div>
    <QuickActions />
  </AdminLayout>;
}
