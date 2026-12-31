import SuccessToast from '../components/SuccessToast.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { authenticatedFetch, clearSession, getToken } from '../utils/authStorage.js';
import './CoachDashboard.css';

const api = import.meta.env.VITE_API_URL || '/api';
const roles = { admin: 'مدیر باشگاه', coach: 'مربی', student: 'شاگرد', superadmin: 'مدیر کل' };
const statuses = { active: 'فعال', inactive: 'غیرفعال', blocked: 'مسدود' };
const registrationDate = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium' });

function CoachRoster({ coach, onClose }) {
  const dialog = useRef(null);
  const [students, setStudents] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    authenticatedFetch(`${api}/platform/coaches/${coach.id}/students`, {
      signal: controller.signal, headers: { Authorization: 'Bearer ' + getToken() },
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      if (!controller.signal.aborted) setStudents(data.students);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [coach.id]);

  return <dialog ref={dialog} className="program-video-modal coach-panel nutrition-dialog" dir="rtl"
    aria-labelledby="coach-roster-title" onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="coach-title">
      <h2 id="coach-roster-title">شاگردان {coach.name} ({Number(students?.length ?? coach.studentCount).toLocaleString('fa-IR')})</h2>
      <button type="button" onClick={onClose}>بستن</button>
    </div>
    {error && <p role="alert">{error}</p>}
    {!students && !error && <p role="status">در حال دریافت فهرست شاگردان…</p>}
    {students?.length === 0 && <p>شاگردی به این مربی اختصاص داده نشده است.</p>}
    {students?.length > 0 && <div className="coach-table"><table>
      <thead><tr><th>نام</th><th>شماره همراه</th><th>وضعیت</th><th>تعداد برنامه تمرینی</th><th>برنامه غذایی</th></tr></thead>
      <tbody>{students.map(student => <tr key={student.id}>
        <th scope="row">{student.name}</th><td><bdi>{student.mobile}</bdi></td><td>{statuses[student.status]}</td>
        <td>{Number(student.trainingCount).toLocaleString('fa-IR')}</td><td>{student.hasNutrition ? 'ثبت شده' : 'ثبت نشده'}</td>
      </tr>)}</tbody>
    </table></div>}
  </dialog>;
}

export default function PlatformDashboard({ user }) {
  const canAddCoachCredit = user?.role?.name === 'superadmin' && user.phone === '09015524449';
  const [selectedCoach, setSelectedCoach] = useState(null);
  const [managerFormOpen, setManagerFormOpen] = useState(false);
  const [initialPassword, setInitialPassword] = useState('');
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    const timer = setTimeout(async () => {
      try {
        const response = await authenticatedFetch(`${api}/platform/users?${new URLSearchParams({ search, page, sort })}`, { signal: controller.signal, headers: { Authorization: 'Bearer ' + getToken() } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (!controller.signal.aborted) { setResult(data); setError(''); }
      } catch (error) { if (!controller.signal.aborted) setError(error.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, page, sort, attempt]);
  async function changeStatus(id, status) {
    setBusy(true); setError(''); setNotice('');
    try {
      const response = await authenticatedFetch(`${api}/platform/users/${id}/status`, { method: 'PATCH', headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setNotice(data.message); setAttempt(value => value + 1);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function addCoachCredit(event, coachId) {
    event.preventDefault();
    const form = event.currentTarget;
    const days = Number(new FormData(form).get('days'));
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await authenticatedFetch(`${api}/platform/coaches/${coachId}/credit`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ days }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      form.reset();
      setNotice(data.message);
      setAttempt(value => value + 1);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function saveManagementAccess(path, method, payload) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await authenticatedFetch(api + '/platform/' + path, {
        method,
        headers: { Authorization: 'Bearer ' + getToken(), 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message);
      setNotice(data.message);
      setAttempt(value => value + 1);
      return data;
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  async function createManager(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const result = await saveManagementAccess('managers', 'POST', {
      name: fields.get('name'),
      mobile: fields.get('mobile').replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)),
    });
    if (result) {
      form.reset();
      setInitialPassword(result.password);
      setManagerFormOpen(false);
    }
  }

  function toggleManagementAccess(item) {
    const enabled = item.role !== 'superadmin';
    const action = enabled ? 'اعطا' : 'لغو';
    if (window.confirm('دسترسی مدیر کل برای «' + item.name + '» ' + action + ' شود؟')) {
      void saveManagementAccess('users/' + item.id + '/management-access', 'PATCH', { enabled });
    }
  }
  return <main className="coach-panel" dir="rtl"><header className="coach-header"><nav className="coach-header-nav"><b>مدیریت کل سامانه · {user.name}</b><a href="/platform/exercises">بانک حرکات</a><a href="/platform/feedback">انتقادات و پیشنهادات</a></nav><button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}>خروج از حساب</button></header>
    <div className="coach-content">
      <div className="coach-title"><h1>کاربران سامانه</h1>
        <button type="button" className="coach-primary" aria-expanded={managerFormOpen} disabled={busy}
          onClick={() => setManagerFormOpen(value => !value)}>افزودن مدیر کل</button>
      </div>
      {managerFormOpen && <form className="coach-card program-editor" onSubmit={createManager}>
        <div className="coach-form">
          <label>نام مدیر<input name="name" required minLength={2} maxLength={150} disabled={busy} /></label>
          <label>شماره همراه<input name="mobile" type="tel" inputMode="numeric" dir="ltr" required maxLength={11} disabled={busy} /></label>
        </div>
        <button type="submit" className="coach-primary" disabled={busy}>ساخت حساب مدیر</button>
      </form>}
      {initialPassword && <section className="coach-card">
        <p>رمز اولیه مدیر جدید را ذخیره کنید.</p>
        <p><code dir="ltr">{initialPassword}</code></p>
        <button type="button" onClick={() => setInitialPassword('')}>بستن</button>
      </section>}
      <div className="coach-student-filters">
        <label>جست‌وجوی نام یا شماره همراه<input value={search} disabled={busy} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
        <label>مرتب‌سازی<select value={sort} disabled={busy} onChange={event => { setSort(event.target.value); setPage(1); }}>
          <option value="newest">جدیدترین ثبت‌نام</option>
          <option value="leastCredit">کمترین روز باقی‌مانده</option>
          <option value="mostCredit">بیشترین روز باقی‌مانده</option>
        </select></label>
      </div>
      {error && <p className="coach-feedback" role="alert">{error}<button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button></p>}
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}{loading && <p role="status">در حال دریافت کاربران…</p>}
      {result && <section className="coach-card"><div className="coach-table"><table><thead><tr><th>نام</th><th>شماره همراه</th><th>نقش</th><th>تاریخ ثبت‌نام</th><th>شاگردان</th><th>اعتبار پنل</th><th>وضعیت</th><th>دسترسی مدیریت</th></tr></thead><tbody>{result.users.map(item => <tr key={item.id}><th scope="row">{item.name}</th><td dir="ltr">{item.mobile}</td><td>{roles[item.role] || item.role}</td><td>{item.createdAt ? registrationDate.format(new Date(item.createdAt)) : "—"}</td><td>{item.role === "coach" ? <button type="button" onClick={() => setSelectedCoach(item)}>{Number(item.studentCount ?? 0).toLocaleString("fa-IR")} شاگرد · جزئیات</button> : "—"}</td><td className={canAddCoachCredit && item.role === 'coach' ? 'platform-credit-cell' : undefined}>{item.role === 'coach' ? <>
  <span>{Number(item.remainingDays) > 0 ? Number(item.remainingDays).toLocaleString('fa-IR') + ' روز مانده' : '۰ روز · منقضی'}</span>
  {canAddCoachCredit && <form className="coach-actions coach-credit-form" onSubmit={event => addCoachCredit(event, item.id)}>
    <label>روزهای تمدید<input name="days" type="number" min={1} max={3650} step={1} required placeholder="مثلاً ۳۰" aria-label={'روزهای تمدید ' + item.name} disabled={busy || loading} /></label>
    <button type="submit" disabled={busy || loading}>افزودن روز</button>
  </form>}
</> : '—'}</td><td>{item.id === user.id ? statuses[item.status] : <select aria-label={`وضعیت ${item.name}`} disabled={busy || loading} value={item.status} onChange={event => changeStatus(item.id, event.target.value)}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</td>
    <td>{item.id !== user.id && (item.role === 'superadmin' ? item.previousManagementRole : item.status === 'active')
      ? <button type="button" disabled={busy || loading} onClick={() => toggleManagementAccess(item)}>
          {item.role === 'superadmin' ? 'لغو دسترسی مدیر کل' : 'اعطای دسترسی مدیر کل'}
        </button>
      : '—'}</td></tr>)}</tbody></table></div>
        {!result.users.length && <p>کاربری پیدا نشد.</p>}
        <div className="student-pagination"><button disabled={busy || loading || page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button><span>صفحه {page.toLocaleString('fa-IR')} · {result.total.toLocaleString('fa-IR')} کاربر</span><button disabled={busy || loading || page >= result.pages} onClick={() => setPage(value => value + 1)}>بعدی</button></div>
      </section>}
    </div>
    {selectedCoach && <CoachRoster coach={selectedCoach} onClose={() => setSelectedCoach(null)} />}
  </main>;
}

