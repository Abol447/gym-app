import React, { useEffect, useState } from 'react';
import { getCoachDashboard, getSupplementPlan, saveSupplementPlan } from '../api/coach.js';
import DashboardBackLink from '../components/DashboardBackLink.jsx';

const emptyItem = () => ({ key: crypto.randomUUID(), name: '', instructions: '' });
export default function SupplementsPage() {
  const copyId = new URLSearchParams(window.location.search).get('copy');
  const [students, setStudents] = useState([]);
  const [studentId, setStudentId] = useState(() => new URLSearchParams(window.location.search).get('studentId') || '');
  const [title, setTitle] = useState('');
  const [validityDays, setValidityDays] = useState('');
  const [items, setItems] = useState([emptyItem()]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getCoachDashboard(controller.signal).then(data => { if (!controller.signal.aborted) setStudents(data.eligibleStudents.filter(item => item.status === 'active' && (!copyId || !data.supplementPlans?.some(plan => plan.studentId === item.id)))); }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [copyId]);
  useEffect(() => {
    const sourceId = copyId || studentId;
    if (!sourceId) return;
    const controller = new AbortController();
    setLoading(true); setError('');
    getSupplementPlan(sourceId, controller.signal).then(plan => {
      if (controller.signal.aborted) return;
      if (copyId && !plan.items.length) { setError('برنامه مکمل برای کپی پیدا نشد.'); return; }
      setTitle(plan.title); setValidityDays(plan.remainingDays || ''); setItems(plan.items.length ? plan.items.map(item => ({ ...item, key: crypto.randomUUID() })) : [emptyItem()]);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [copyId, copyId ? null : studentId]);
  function change(key, field, value) { setItems(current => current.map(item => item.key === key ? { ...item, [field]: value } : item)); }
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      await saveSupplementPlan(studentId, { title, validityDays: Number(validityDays), copy: Boolean(copyId), items: items.map(({ key, timing, ...item }) => item) });
      sessionStorage.setItem('coach-success', 'برنامه مکمل با موفقیت ثبت شد.');
      window.location.assign('/coach');
    }
    catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  return <main className="coach-panel supplements-editor-page" dir="rtl"><div className="coach-content"><div className="coach-title"><h1>{copyId ? 'کپی برنامه مکمل' : 'برنامه مکمل'}</h1><DashboardBackLink label="بازگشت به داشبورد" /></div>
    {error && <p className="coach-feedback" role="alert">{error}</p>}
    <section className="coach-card"><form className="program-editor" onSubmit={submit}>
      <label>{copyId ? 'شاگرد مقصد' : 'شاگرد'}<select required value={studentId} disabled={busy} onChange={event => setStudentId(event.target.value)}><option value="">انتخاب شاگرد</option>{students.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      {loading && <p role="status">در حال دریافت برنامه…</p>}
      <fieldset disabled={!studentId || busy || loading}><label>عنوان برنامه<input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label>تعداد روزهای اعتبار<input required type="number" min="1" max="3650" step="1" value={validityDays} onChange={event => setValidityDays(event.target.value)} /></label>
        {items.map((item, index) => <section className="exercise-editor" key={item.key}><div className="coach-title"><h2>مورد {(index + 1).toLocaleString('fa-IR')}</h2><button type="button" disabled={items.length === 1} onClick={() => setItems(current => current.filter(value => value.key !== item.key))}>حذف</button></div><label>نام مکمل یا ویتامین<input required maxLength={150} value={item.name} onChange={event => change(item.key, 'name', event.target.value)} /></label><label>توضیحات<textarea required maxLength={2000} value={item.instructions} onChange={event => change(item.key, 'instructions', event.target.value)} /></label></section>)}
        <div className="coach-actions"><button type="button" disabled={items.length >= 100} onClick={() => setItems(current => [...current, emptyItem()])}>افزودن مورد</button><button type="submit" className="coach-primary">{busy ? 'در حال ذخیره…' : 'ذخیره برنامه مکمل'}</button></div>
      </fieldset></form>
    </section></div></main>;
}
