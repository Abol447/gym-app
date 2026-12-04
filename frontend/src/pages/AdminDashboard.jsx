import React, { useEffect, useState } from 'react';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import AdminWelcome from '../components/admin/AdminWelcome.jsx';
import StatsGrid from '../components/admin/StatsGrid.jsx';
import RecentMembers from '../components/admin/RecentMembers.jsx';
import ActivityChart from '../components/admin/ActivityChart.jsx';
import QuickActions from '../components/admin/QuickActions.jsx';
import { authenticatedFetch, clearSession, getSession, getToken } from '../utils/authStorage.js';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';

export default function AdminDashboard() {
  const { user } = getSession();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setError('');
    authenticatedFetch(`${API_URL}/admin/dashboard`, {
      headers: { Authorization: `Bearer ${getToken()}` }, signal: controller.signal,
    }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.message || 'دریافت اطلاعات داشبورد ناموفق بود.');
      return result;
    }).then(result => setData(result))
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [attempt]);

  function logout() {
    clearSession();
    window.location.replace('/login');
  }

  return <AdminLayout onLogout={logout}>
    <AdminHeader user={user} />
    <AdminWelcome />
    {error ? <div role="alert" className="dashboard-error">{error} <button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button></div>
      : !data ? <p role="status">در حال دریافت اطلاعات داشبورد…</p>
        : <><StatsGrid stats={data.stats} />
          <div className="admin-grid"><RecentMembers members={data.recentMembers} /><ActivityChart activity={data.activity} today={data.today} /></div></>}
    <QuickActions />
  </AdminLayout>;
}
