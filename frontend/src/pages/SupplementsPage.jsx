import React, { useEffect, useState } from 'react';
import { getCoachDashboard, getSupplementPlan, saveSupplementPlan } from '../api/coach.js';
import DashboardBackLink from '../components/DashboardBackLink.jsx';

const emptyItem = () => ({ key: crypto.randomUUID(), name: '', amount: '', instructions: '' });
export default function SupplementsPage() {
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState(() => new URLSearchParams(window.location.search).get('studentId') || '');
  const [title, setTitle] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getCoachDashboard(controller.signal).then(data => { if (!controller.signal.aborted) setStudents(data.eligibleStudents.filter(item => item.status === 'active')); }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!studentId) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    getSupplementPlan(studentId, controller.signal).then(plan => {
      if (controller.signal.aborted) return;
      setTitle(plan.title); setItems(plan.items.length ? plan.items.map(item => ({ ...item, key: crypto.randomUUID() })) : [emptyItem()]);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [studentId]);
  function change(key, field, value) { setItems(current => current.map(item => item.key === key ? { ...item, [field]: value } : item)); }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await saveSupplementPlan(studentId, { title, items: items.map(({ key, ...item }) => item) });
      sessionStorage.setItem('coach-success', 'برنامه مکمل با موفقیت ثبت شد.');
      window.location.assign('/coach');
    }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <main className="coach-panel" dir="rtl"><div className="coach-content"><div className="coach-title"><h1>برنامه مکمل</h1><DashboardBackLink label="بازگشت به داشبورد" /></div>
    {error && <p className="coach-feedback" role="alert">{error}</p>}
    <section className="coach-card"><form className="program-editor" onSubmit={submit}>
      <label>شاگرد<select required value={studentId} disabled={busy} onChange={event => setStudentId(event.target.value)}><option value="">انتخاب شاگرد</option>{students.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {loading && <p role="status">در حال دریافت برنامه…</p>}
      <fieldset disabled={!studentId || busy || loading || Boolean(error)}><label>عنوان برنامه<input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
        {items.map((item, index) => <section className="exercise-editor" key={item.key}><div className="coach-title"><h2>مورد {(index + 1).toLocaleString('fa-IR')}</h2><button type="button" disabled={items.length === 1} onClick={() => setItems(current => current.filter(value => value.key !== item.key))}>حذف</button></div><div className="coach-form"><label>نام مکمل یا ویتامین<input required maxLength={150} value={item.name} onChange={event => change(item.key, 'name', event.target.value)} /></label><label>مقدار مصرف<input maxLength={200} value={item.amount} onChange={event => change(item.key, 'amount', event.target.value)} /></label></div><label>زمان و دستور مصرف<textarea required maxLength={2000} value={item.instructions} onChange={event => change(item.key, 'instructions', event.target.value)} /></label></section>)}
        <div className="coach-actions"><button type="button" disabled={items.length >= 100} onClick={() => setItems(current => [...current, emptyItem()])}>افزودن مورد</button><button type="submit" className="coach-primary">{busy ? 'در حال ذخیره…' : 'ذخیره برنامه مکمل'}</button></div>
      </fieldset></form>
    </section></div></main>;
}
