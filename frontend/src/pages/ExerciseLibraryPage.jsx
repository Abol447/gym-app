import React, { useEffect, useState } from 'react';
import * as coachApi from '../api/coach.js';
import * as adminApi from '../api/exercises.js';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import { clearSession } from '../utils/authStorage.js';
import { normalizeExerciseName } from '../utils/exerciseName.js';
import { VideoModal } from '../components/ProgramView.jsx';
import './CoachDashboard.css';

const emptyForm = { name: '', notes: '', videoUrl: '' };
export default function ExerciseLibraryPage({ user, admin = false }) {
  const { getExerciseLibrary, addLibraryExercise, updateLibraryExercise, uploadVideo } = admin ? adminApi : coachApi;
  const [exercises, setExercises] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editing, setEditing] = useState(null);
  const [search, setSearch] = useState('');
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
    return () => controller.abort();
  }, [attempt, getExerciseLibrary]);
  function reset() { setForm(emptyForm); setEditing(null); }
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const payload = { ...form, revision: editing?.revision };
      const result = editing ? await updateLibraryExercise(editing.id, payload) : await addLibraryExercise(payload);
      setExercises(current => editing
        ? current.map(item => item.id === result.exercise.id ? result.exercise : item)
        : [...current, result.exercise]);
      reset();
      setNotice('حرکت و ویدئوی آن در بانک ذخیره شد.');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  async function upload(file) {
    if (!file) return;
    setError('');
    if (file.size > 50 * 1024 * 1024 || !['video/mp4', 'video/webm', 'video/quicktime'].includes(file.type)) {
      setError('ویدئوی MP4، WebM یا MOV با حجم حداکثر ۵۰ مگابایت انتخاب کنید.');
      return;
    }
    setBusy(true);
    try {
      const videoUrl = await uploadVideo(file);
      setForm(current => ({ ...current, videoUrl }));
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }
  const visible = exercises.filter(exercise => normalizeExerciseName(exercise.name).includes(normalizeExerciseName(search)));
  const logout = () => { clearSession(); window.location.replace('/login'); };
  const content = <div className={admin ? 'coach-panel admin-exercise-library' : 'coach-panel'} dir="rtl">
    {!admin && <header className="coach-header">
      <nav className="coach-header-nav"><a href="/coach">پنل مربی</a><a href="/coach/programs/new">ایجاد برنامه</a></nav>
      <button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}>خروج از حساب</button>
    </header>}
    <div className="coach-content">
      <div className="coach-title"><h1>بانک حرکات باشگاه</h1><a href={admin ? '/admin' : '/coach'}>بازگشت به داشبورد</a></div>
      {error && <p className="coach-feedback" role="alert">{error}
        <button type="button" disabled={busy} onClick={() => { setError(''); setAttempt(value => value + 1); }}>بارگذاری بانک</button></p>}
      {notice && <p role="status">{notice}</p>}
      <section className="coach-card">
        <h2>{editing ? 'ویرایش حرکت' : 'افزودن حرکت به بانک'}</h2>
        <form className="program-editor" onSubmit={submit}>
          <fieldset disabled={busy || loading}>
            <label>نام حرکت<input required maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
            <label>توضیحات حرکت<textarea maxLength={2000} value={form.notes} onChange={event => setForm({ ...form, notes: event.target.value })} /></label>
            <div className="coach-form">
              <label>لینک ویدئو<input dir="ltr" type={form.videoUrl.startsWith('/api/') ? 'text' : 'url'} maxLength={2000}
                value={form.videoUrl} onChange={event => setForm({ ...form, videoUrl: event.target.value })} placeholder="https://…" /></label>
              <label>بارگذاری ویدئو (حداکثر ۵۰ مگابایت)<input key={editing?.id || 'new'} type="file" accept="video/mp4,video/webm,video/quicktime" onChange={event => upload(event.target.files[0])} /></label>
            </div>
            {form.videoUrl && <p>ویدئو به این حرکت پیوست شده است.</p>}
            <div className="coach-actions">
              <button className="coach-primary" type="submit">{busy ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات' : 'ثبت در بانک'}</button>
              {editing && <button type="button" onClick={reset}>انصراف از ویرایش</button>}
            </div>
          </fieldset>
        </form>
      </section>
      <section className="coach-card">
        <div className="coach-title"><h2>حرکات ذخیره‌شده</h2>
          <label className="exercise-library-search">جست‌وجوی حرکت<input value={search} onChange={event => setSearch(event.target.value)} /></label>
        </div>
        {loading ? <p role="status">در حال دریافت بانک حرکات…</p> : !visible.length ? <p>حرکتی پیدا نشد.</p> :
          <div className="coach-table"><table>
            <thead><tr><th scope="col">حرکت</th><th scope="col">توضیحات</th><th scope="col">ویدئو</th><th scope="col">عملیات</th></tr></thead>
            <tbody>{visible.map(exercise => <tr key={exercise.id}>
              <th scope="row">{exercise.name}</th><td className="program-exercise-notes">{exercise.notes || '—'}</td>
              <td>{exercise.videoUrl ? <button type="button" onClick={() => setVideo({ name: exercise.name, url: admin ? exercise.videoUrl.replace('/api/coach/videos/', '/api/admin/exercises/videos/') : exercise.videoUrl })}>مشاهده ویدئو</button> : '—'}</td>
              <td><button type="button" disabled={busy} onClick={() => {
                setEditing(exercise); setForm({ name: exercise.name, notes: exercise.notes, videoUrl: exercise.videoUrl }); setNotice(''); setError('');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}>ویرایش</button></td>
            </tr>)}</tbody>
          </table></div>}
      </section>
    </div>
    {video && <VideoModal video={video} onClose={() => setVideo(null)} />}
  </div>;
  return admin ? <AdminLayout onLogout={logout}><AdminHeader user={user} />{content}</AdminLayout> : <main>{content}</main>;
}
