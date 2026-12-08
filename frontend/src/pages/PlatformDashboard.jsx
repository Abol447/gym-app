import SuccessToast from '../components/SuccessToast.jsx';
import React, { useEffect, useState } from 'react';
import { authenticatedFetch, clearSession, getToken } from '../utils/authStorage.js';
import './CoachDashboard.css';

const api = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const roles = { admin: 'مدیر باشگاه', coach: 'مربی', student: 'شاگرد', superadmin: 'مدیر کل' };
const statuses = { active: 'فعال', inactive: 'غیرفعال', blocked: 'مسدود' };
export default function PlatformDashboard({ user }) {
  const [result, setResult] = useState(null);
  const [search, setSearch] = useState('');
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
        const response = await authenticatedFetch(`${api}/platform/users?${new URLSearchParams({ search, page })}`, { signal: controller.signal, headers: { Authorization: 'Bearer ' + getToken() } });
        const data = await response.json();
        if (!response.ok) throw new Error(data.message);
        if (!controller.signal.aborted) { setResult(data); setError(''); }
      } catch (error) { if (!controller.signal.aborted) setError(error.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    }, 250);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [search, page, attempt]);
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
  return <main className="coach-panel" dir="rtl"><header className="coach-header"><nav className="coach-header-nav"><b>مدیریت کل سامانه · {user.name}</b><a href="/platform/exercises">بانک حرکات</a></nav><button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}>خروج از حساب</button></header>
    <div className="coach-content"><h1>کاربران سامانه</h1><p>مربی‌ها، شاگردان و وضعیت دسترسی آن‌ها</p>
      <label>جست‌وجوی نام یا شماره همراه <input value={search} disabled={busy} onChange={event => { setSearch(event.target.value); setPage(1); }} /></label>
      {error && <p className="coach-feedback" role="alert">{error}<button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button></p>}
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}{loading && <p role="status">در حال دریافت کاربران…</p>}
      {result && <section className="coach-card"><div className="coach-table"><table><thead><tr><th>نام</th><th>شماره همراه</th><th>نقش</th><th>وضعیت</th></tr></thead><tbody>{result.users.map(item => <tr key={item.id}><th scope="row">{item.name}</th><td dir="ltr">{item.mobile}</td><td>{roles[item.role] || item.role}</td><td>{item.role === 'superadmin' ? statuses[item.status] : <select aria-label={`وضعیت ${item.name}`} disabled={busy || loading} value={item.status} onChange={event => changeStatus(item.id, event.target.value)}>{Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>}</td></tr>)}</tbody></table></div>
        {!result.users.length && <p>کاربری پیدا نشد.</p>}
        <div className="student-pagination"><button disabled={busy || loading || page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button><span>صفحه {page.toLocaleString('fa-IR')} · {result.total.toLocaleString('fa-IR')} کاربر</span><button disabled={busy || loading || page >= result.pages} onClick={() => setPage(value => value + 1)}>بعدی</button></div>
      </section>}
    </div></main>;
}

