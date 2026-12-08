import SuccessToast from '../components/SuccessToast.jsx';
import React, { useEffect, useState } from 'react';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import ProgramView from '../components/ProgramView.jsx';
import DeleteProgramModal from '../components/DeleteProgramModal.jsx';
import { getPrograms, deleteAdminProgram } from '../api/programs.js';
import { clearSession, getUser } from '../utils/authStorage.js';
import './CoachDashboard.css';

const statuses = { active: 'فعال', completed: 'تکمیل‌شده', cancelled: 'لغوشده' };
const date = new Intl.DateTimeFormat('fa-IR');

export default function AdminProgramsPage() {
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [notice, setNotice] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const timer = setTimeout(() => {
      getPrograms({ search, status, page }, controller.signal).then(result => {
        if (!controller.signal.aborted) setResult(result);
      }).catch(error => {
        if (!controller.signal.aborted) setError(error.message);
      }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, status, page, attempt]);
  useEffect(() => {
    if (deleting) return;
    const timer = setInterval(() => setAttempt(value => value + 1), 60000);
    return () => clearInterval(timer);
  }, [deleting]);
  function logout() { clearSession(); window.location.replace('/login'); }
  async function removeProgram(program) {
    if (deleting) return;
    setDeleting(true);
    setError('');
    setNotice('');
    setDeleteError('');
    try {
      await deleteAdminProgram(program.id);
      setSelected(null);
      setNotice('برنامه حذف شد.');
      setDeleteTarget(null);
      if (result.programs.length === 1 && page > 1) setPage(value => value - 1);
      else setAttempt(value => value + 1);
    } catch (error) { setDeleteError(error.message); }
    finally { setDeleting(false); }
  }
  return <AdminLayout onLogout={logout}>
    <AdminHeader user={getUser()} />
    <div className="members-heading"><h2>برنامه‌های باشگاه</h2></div>
    <section className="members-card">
      <div className="members-toolbar">
        <label className="members-search">جست‌وجو<input disabled={deleting} value={search} onChange={event => {
          setSearch(event.target.value); setPage(1);
        }} placeholder="شاگرد، مربی یا عنوان برنامه" /></label>
        <select disabled={deleting} aria-label="وضعیت برنامه" value={status} onChange={event => { setStatus(event.target.value); setPage(1); }}>
          <option value="">همه وضعیت‌ها</option>
          {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </div>
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {error && <p className="members-error" role="alert">{error} <button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button></p>}
      {loading ? <p role="status">در حال دریافت برنامه‌ها…</p> : !error && <>
        <p>{result?.pagination.total || 0} برنامه</p>
        {!result?.programs.length ? <p>برنامه‌ای پیدا نشد.</p> : <div className="members-table-wrap"><table className="members-table">
          <thead><tr><th>برنامه</th><th>شاگرد</th><th>مربی</th><th>تاریخ شروع</th><th>اعتبار تا</th><th>وضعیت</th><th>جزئیات</th></tr></thead>
          <tbody>{result.programs.map(program => <tr key={program.id}>
            <td>{program.title || 'بدون عنوان'}</td><td>{program.studentName}</td><td>{program.coachName}</td>
            <td>{date.format(new Date(program.startedAt || program.createdAt))}</td>
            <td>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</td>
            <td>{statuses[program.status]}</td><td><button className="member-edit-button" type="button" onClick={() => setSelected(program.id)}>مشاهده برنامه</button>
              <button className="program-delete-button" type="button" disabled={deleting} onClick={() => { setDeleteError(''); setDeleteTarget(program); }}>حذف برنامه</button>
            </td>
          </tr>)}</tbody>
        </table></div>}
        {result?.pagination.pages > 1 && <div className="modal-actions">
          <button type="button" disabled={deleting || page === 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</button>
          <span>صفحه {page} از {result.pagination.pages}</span>
          <button type="button" disabled={deleting || page >= result.pagination.pages} onClick={() => setPage(value => value + 1)}>صفحه بعد</button>
        </div>}
      </>}
    </section>
    {selected && <div className="admin-program-details coach-panel"><ProgramView id={selected} admin onClose={() => setSelected(null)} /></div>}
    {deleteTarget && <DeleteProgramModal program={deleteTarget} busy={deleting} error={deleteError}
      onCancel={() => setDeleteTarget(null)} onConfirm={() => removeProgram(deleteTarget)} />}
  </AdminLayout>;
}
