import React, { useEffect, useState } from 'react';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import CoachStats from '../components/admin/CoachStats.jsx';
import CoachesToolbar from '../components/admin/CoachesToolbar.jsx';
import CoachesTable from '../components/admin/CoachesTable.jsx';
import AddCoachModal from '../components/admin/AddCoachModal.jsx';
import CoachStudentsModal from '../components/admin/CoachStudentsModal.jsx';
import * as coachApi from '../api/coaches.js';

export default function CoachesPage() {
  const user = JSON.parse(localStorage.getItem('gym_user') || 'null');
  const [coaches, setCoaches] = useState([]);
  const [stats, setStats] = useState({});
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCoach, setSelectedCoach] = useState(null);
  const [error, setError] = useState('');

  async function loadCoaches() {
    setLoading(true);
    setError('');

    try {
      const [listResult, statsResult] = await Promise.all([
        coachApi.getCoaches({ search, status, page: 1, limit: 20 }),
        coachApi.getCoachStats(),
      ]);

      setCoaches(listResult.coaches);
      setStats(statsResult.stats);
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadCoaches, 250);
    return () => clearTimeout(timer);
  }, [search, status]);

  function logout() {
    localStorage.removeItem('gym_token');
    localStorage.removeItem('gym_user');
    window.location.replace('/login');
  }

  async function changeStatus(id, nextStatus) {
    try {
      await coachApi.updateCoachStatus(id, nextStatus);
      await loadCoaches();
    } catch (updateError) {
      setError(updateError.message);
    }
  }

  async function addCoach(form) {
    await coachApi.createCoach(form);
    await loadCoaches();
  }

  return (
    <AdminLayout onLogout={logout}>
      <AdminHeader user={user} />

      <div className="members-heading">
        <div>
          <small>مدیریت باشگاه</small>
          <h2>مربی‌های باشگاه</h2>
          <p>ثبت مربی، مشاهده شاگردها و مدیریت وضعیت همکاری</p>
        </div>
      </div>

      <CoachStats stats={stats} />

      <section className="members-card">
        <CoachesToolbar
          search={search}
          status={status}
          onSearch={setSearch}
          onStatus={setStatus}
          onAdd={() => setModalOpen(true)}
        />

        {error && <p className="members-error">{error}</p>}

        <CoachesTable
          coaches={coaches}
          loading={loading}
          onStatus={changeStatus}
          onStudents={setSelectedCoach}
        />
      </section>

      <AddCoachModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={addCoach}
      />
      {selectedCoach && <CoachStudentsModal coach={selectedCoach} onClose={() => setSelectedCoach(null)} onChanged={loadCoaches} />}
    </AdminLayout>
  );
}
