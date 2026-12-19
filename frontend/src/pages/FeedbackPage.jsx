import React, { useEffect, useState } from 'react';
import { sendCoachFeedback } from '../api/coach.js';
import { readApiResponse } from '../api/readApiResponse.js';
import { authenticatedFetch, getToken } from '../utils/authStorage.js';
import DashboardBackLink from '../components/DashboardBackLink.jsx';
import './CoachDashboard.css';

const api = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const sentDate = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran', dateStyle: 'medium', timeStyle: 'short' });

export function CoachFeedbackPage() {
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (busy || !message.trim()) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await sendCoachFeedback(message.trim());
      setMessage('');
      setNotice(result.message);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <main className="coach-panel" dir="rtl"><div className="coach-content">
    <div className="coach-title"><h1>انتقادات و پیشنهادات</h1><DashboardBackLink /></div>
    <section className="coach-card">
      <form className="program-editor" onSubmit={submit}>
        <label>پیام به مدیریت<textarea required rows={6} maxLength={2000}
          value={message} disabled={busy} onChange={event => setMessage(event.target.value)} /></label>
        <button className="coach-primary" type="submit" disabled={busy || !message.trim()}>{busy ? 'در حال ارسال…' : 'ارسال پیام'}</button>
      </form>
      {notice && <p role="status">{notice}</p>}
      {error && <p className="coach-feedback" role="alert">{error}</p>}
    </section>
  </div></main>;
}

export function PlatformFeedbackPage() {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setResult(null);
    setError('');
    authenticatedFetch(`${api}/platform/feedback?page=${page}`, {
      signal: controller.signal, headers: { Authorization: 'Bearer ' + getToken() },
    }).then(readApiResponse).then(data => {
      if (!controller.signal.aborted) setResult(data);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, [page, attempt]);

  return <main className="coach-panel" dir="rtl"><div className="coach-content">
    <div className="coach-title"><h1>انتقادات و پیشنهادات مربیان</h1><DashboardBackLink href="/platform" /></div>
    {error && <p className="coach-feedback" role="alert">{error} <button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button></p>}
    {!result && !error && <p role="status">در حال دریافت پیام‌ها…</p>}
    {result && <section className="coach-card">
      {!result.feedback.length && <p>هنوز پیامی ثبت نشده است.</p>}
      {result.feedback.map(item => <article className="nutrition-meal" key={item.id}>
        <h2>{item.coachName}</h2>
        <div><bdi>{item.mobile}</bdi> · {sentDate.format(new Date(item.createdAt))}</div>
        <p>{item.message}</p>
      </article>)}
      {(page > 1 || result.hasNext) && <div className="student-pagination">
        <button type="button" disabled={page === 1} onClick={() => setPage(value => value - 1)}>قبلی</button>
        <span>صفحه {page.toLocaleString('fa-IR')}</span>
        <button type="button" disabled={!result.hasNext} onClick={() => setPage(value => value + 1)}>بعدی</button>
      </div>}
    </section>}
  </div></main>;
}
