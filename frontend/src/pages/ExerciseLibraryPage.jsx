import SuccessToast from '../components/SuccessToast.jsx';
import React, { useEffect, useState } from 'react';
import * as coachApi from '../api/coach.js';
import * as adminApi from '../api/exercises.js';
import { clearSession } from '../utils/authStorage.js';
import { filterExercises } from '../utils/exerciseName.js';
import TargetMuscleSelect from '../components/TargetMuscleSelect.jsx';
import { VideoModal } from '../components/ProgramView.jsx';
import './CoachDashboard.css';

const emptyForm = { name: '', videoUrl: '', musclesText: '' };
export default function ExerciseLibraryPage({ user, admin = false }) {
  const { getExerciseLibrary, updateLibraryExercise, uploadVideo } = admin ? adminApi : coachApi;
  const [exercises, setExercises] = useState([]);
  const [requests, setRequests] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
  const [muscle, setMuscle] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [video, setVideo] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    getExerciseLibrary(controller.signal).then(result => {
      if (!controller.signal.aborted) setExercises(result.exercises);
    }).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    if (admin) adminApi.getExerciseRequests(controller.signal).then(result => {
      if (!controller.signal.aborted) setRequests(result.requests);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [admin, attempt, getExerciseLibrary]);
  function reset() { setForm(emptyForm); setEditing(null); }
  async function remove(exercise) {
    if (!window.confirm('حرکت «' + exercise.name + '» از بانک حذف شود؟')) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await adminApi.deleteLibraryExercise(exercise.id);
      setExercises(current => current.filter(item => item.id !== exercise.id));
      if (editing?.id === exercise.id) reset();
      setNotice('حرکت از بانک حذف شد.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function importExercises(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (file.size > 1024 * 1024) throw new Error('حجم فایل JSON باید حداکثر یک مگابایت باشد.');
      let entries;
      try { entries = JSON.parse(await file.text()); }
      catch { throw new Error('فایل JSON معتبر نیست.'); }
      if (!Array.isArray(entries) || entries.length === 0) {
        throw new Error('فایل JSON باید فهرست حرکت‌ها باشد. می‌توانید از فایل خروجی بانک استفاده کنید.');
      }
      const result = await adminApi.importLibraryExercises(entries);
      reset();
      setAttempt(value => value + 1);
      setNotice(`${result.added.toLocaleString('fa-IR')} حرکت اضافه و ${result.updated.toLocaleString('fa-IR')} حرکت به‌روزرسانی شد.`);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  function exportExercises() {
    const records = exercises.map(({ id, name, videoUrl, targetMuscles }) => ({ id, name, videoUrl, targetMuscles: targetMuscles || [] }));
    const url = URL.createObjectURL(new Blob([JSON.stringify(records, null, 2)], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'exercise-library.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (!admin && !editing) {
        await coachApi.requestLibraryExercise(form.name);
        reset();
        setNotice('درخواست حرکت برای مدیریت ارسال شد.');
        return;
      }
      const { name, videoUrl, musclesText } = form;
      const targetMuscles = musclesText.split(/[,،]/).map(value => value.trim()).filter(Boolean);
      const payload = { name, videoUrl, targetMuscles, revision: editing?.revision };
      const result = editing ? await updateLibraryExercise(editing.id, payload) : await adminApi.addLibraryExercise(payload);
      setExercises(current => editing
        ? current.map(item => item.id === result.exercise.id ? result.exercise : item)
        : [...current, result.exercise]);
      reset();
      setNotice('حرکت و ویدئوی آن در بانک ذخیره شد.');
      if (admin) setAttempt(value => value + 1);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function upload(file) {
    if (!file) return;
    setError('');
    if (file.size > 10 * 1024 * 1024 || !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ویدئوی MP4، WebM یا MOV با حجم حداکثر ۱۰ مگابایت انتخاب کنید.');
      return;
    }
    setBusy(true);
    try {
      const videoUrl = await uploadVideo(file);
      setForm(current => ({ ...current, videoUrl }));
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  const visible = filterExercises(exercises, search, muscle);
  const logout = () => { clearSession(); window.location.replace('/login'); };
  const content = <div className="coach-panel" dir="rtl">
    <header className="coach-header">
      <nav className="coach-header-nav">{admin ? <a href="/platform">مدیریت کل سامانه · {user.name}</a> : <><a href="/coach">پنل مربی</a><a href="/coach/programs/new">ایجاد برنامه</a></>}</nav>
      <button type="button" onClick={logout}>خروج از حساب</button>
    </header>
    <div className="coach-content">
      <div className="coach-title"><h1>بانک مشترک حرکات</h1><DashboardBackLink href={admin ? '/platform' : '/coach'} /></div>
      {error && <p className="coach-feedback" role="alert">{error}
        <button type="button" disabled={busy} onClick={() => { setError(''); setAttempt(value => value + 1); }}>بارگذاری بانک</button></p>}
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {admin && <section className="coach-card">
        <h2>درخواست‌های حرکت مربیان</h2>
        {!requests.length && <p>درخواستی برای بررسی وجود ندارد.</p>}
        <div className="coach-student-list">{requests.map(request => <article key={request.id}>
          <div><strong>{request.name}</strong><p>{request.coachName}</p></div>
          <button type="button" disabled={busy} onClick={() => {
            setEditing(null);
            setForm({ ...emptyForm, name: request.name });
            document.getElementById('exercise-name')?.focus();
          }}>آماده‌سازی برای ثبت</button>
        </article>)}</div>
      </section>}
      <section className="coach-card">
        <h2>{editing ? 'ویرایش حرکت' : admin ? 'افزودن حرکت به بانک' : 'درخواست حرکت جدید'}</h2>
        <form className="program-editor" onSubmit={submit}>
          <fieldset disabled={busy || loading}>
            <label>نام حرکت<input id="exercise-name" required maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
            {(admin || editing) && <label>عضلات هدف<input value={form.musclesText}
              placeholder="سینه، پشت بازو" onChange={event => setForm({ ...form, musclesText: event.target.value })} /></label>}
            {(admin || editing) && <div className="coach-form">
              <label>لینک ویدئو<input dir="ltr" type={form.videoUrl.startsWith('/api/') ? 'text' : 'url'} maxLength={2000}
                value={form.videoUrl} onChange={event => setForm({ ...form, videoUrl: event.target.value })} placeholder="https://…" /></label>
              <label>بارگذاری ویدئو (حداکثر ۱۰ مگابایت)<input key={editing?.id || 'new'} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={event => upload(event.target.files[0])} /></label>
            </div>}
            {form.videoUrl && <p>ویدئو به این حرکت پیوست شده است.</p>}
            <div className="coach-actions">
              <button className="coach-primary" type="submit">{busy ? 'در حال ارسال…' : editing ? 'ذخیره تغییرات' : admin ? 'ثبت در بانک' : 'ارسال درخواست به مدیریت'}</button>
              {editing && <button type="button" onClick={reset}>انصراف از ویرایش</button>}
            </div>
          </fieldset>
        </form>
      </section>
      <section className="coach-card">
        <div className="coach-title"><h2>حرکات ذخیره‌شده</h2>
          {admin && <button type="button" disabled={loading || busy || !exercises.length} onClick={exportExercises}>دانلود فهرست حرکات (JSON)</button>}
          {admin && <label>ورود گروهی حرکات (JSON) <input type="file" accept=".json,application/json" disabled={loading || busy} onChange={importExercises} /></label>}
          <div className="exercise-library-filters">
            <label className="exercise-library-search">جست‌وجوی حرکت<input type="search" placeholder="نام حرکت" value={search} onChange={event => setSearch(event.target.value)} /></label>
            <TargetMuscleSelect exercises={exercises} value={muscle} onChange={setMuscle} />
          </div>
        </div>
        {loading ? <p role="status">در حال دریافت بانک حرکات…</p> : !visible.length ? <p>حرکتی پیدا نشد.</p> :
          <div className="coach-table"><table>
            <thead><tr><th scope="col">حرکت</th><th scope="col">ویدئو</th><th scope="col">عملیات</th></tr></thead>
            <tbody>{visible.map(exercise => <tr key={exercise.id}>
              <th scope="row">{exercise.name}{exercise.targetMuscles?.length > 0 && <div>{exercise.targetMuscles.join('، ')}</div>}</th>
              <td>{exercise.videoUrl ? <button type="button" onClick={() => setVideo({ name: exercise.name, url: admin ? exercise.videoUrl.replace('/api/coach/videos/', '/api/platform/exercises/videos/') : exercise.videoUrl })}>مشاهده ویدئو</button> : '—'}</td>
              <td>{exercise.canEdit && <button type="button" disabled={busy} onClick={() => {
                setEditing(exercise); setForm({ name: exercise.name, videoUrl: exercise.videoUrl, musclesText: exercise.targetMuscles?.join('، ') || '' }); setNotice(''); setError('');
                document.getElementById('exercise-name')?.focus();
                document.getElementById('exercise-name')?.scrollIntoView({ block: 'center' });
              }}>ویرایش حرکت</button>}
              {admin && <button type="button" disabled={busy || loading} onClick={() => remove(exercise)}>حذف حرکت</button>}</td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </div>
    {video && <VideoModal video={video} onClose={() => setVideo(null)} />}
  </div>;
  return <main>{content}</main>;
}

import DashboardBackLink from '../components/DashboardBackLink.jsx';
