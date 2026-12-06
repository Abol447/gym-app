import React, { useEffect, useState } from 'react';
import { addProgram, getProgram, updateCoachProgram, getCoachDashboard, setProgramStatus, deleteCoachProgram } from '../api/coach.js';
import { clearSession } from '../utils/authStorage.js';
import './CoachDashboard.css';
import ProgramEditor from '../components/ProgramEditor.jsx';
import ProgramView from '../components/ProgramView.jsx';
import DeleteProgramModal from '../components/DeleteProgramModal.jsx';
import CoachStudentModal from '../components/CoachStudentModal.jsx';

const labels = { active: 'فعال', completed: 'تکمیل‌شده', cancelled: 'لغوشده' };
const number = new Intl.NumberFormat('fa-IR');
const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });

function logout() {
  clearSession();
  window.location.replace('/login');
}

export default function CoachDashboard({ user, creating, editingId, copyId }) {
  const [data, setData] = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(new URLSearchParams(window.location.search).get('program'));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [editingProgram, setEditingProgram] = useState(null);
  const [studentEditor, setStudentEditor] = useState(null);

  function report(error) {
    if (error.status === 401) return logout();
    setError(error instanceof TypeError ? 'ارتباط با سرور برقرار نشد.' : error.message);
  }

  useEffect(() => {
    const controller = new AbortController();
    const sourceId = editingId || copyId;
    Promise.all([getCoachDashboard(controller.signal), sourceId ? getProgram(sourceId, controller.signal) : Promise.resolve(null)])
      .then(([dashboard, program]) => {
        if (controller.signal.aborted) return;
        setData(dashboard);
        setEditingProgram(program);
      }).catch((error) => {
      if (!controller.signal.aborted) report(error);
    });
    return () => controller.abort();
  }, [attempt, editingId, copyId]);
  useEffect(() => {
    if (creating || busy) return;
    const timer = setInterval(() => setAttempt(value => value + 1), 60000);
    return () => clearInterval(timer);
  }, [creating, busy]);

  async function submit(form) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = editingId ? await updateCoachProgram(editingId, form) : await addProgram(form);
      window.location.assign('/coach?program=' + result.id);
    } catch (error) {
      report(error);
    } finally {
      setBusy(false);
    }
  }

  async function changeStatus(id, status) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await setProgramStatus(id, status);
      setData((current) => ({
        ...current,
        programs: current.programs.map((program) => program.id === id ? { ...program, status } : program),
      }));
      setNotice('وضعیت برنامه به‌روزرسانی شد.');
    } catch (error) {
      report(error);
    } finally {
      setBusy(false);
    }
  }

  async function removeProgram(program) {
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    setDeleteError('');
    try {
      await deleteCoachProgram(program.id);
      setSelectedProgram(null);
      setData(current => ({ ...current, programs: current.programs.filter(item => item.id !== program.id) }));
      setAttempt(value => value + 1);
      setNotice('برنامه حذف شد.');
      setDeleteTarget(null);
    } catch (error) { setDeleteError(error.message); }
    finally { setBusy(false); }
  }

  const programs = data?.programs ?? [];
  const students = data?.eligibleStudents ?? [];
  const editorStudents = editingId && editingProgram && !students.some(student => student.id === editingProgram.studentId)
    ? [...students, { id: editingProgram.studentId, name: editingProgram.studentName, mobile: editingProgram.studentMobile, status: 'active' }]
    : students;
  const stats = [
    ['شاگردان من', students.length],
    ['برنامه‌های فعال', programs.filter((program) => program.status === 'active').length],
    ['برنامه‌های تکمیل‌شده', programs.filter((program) => program.status === 'completed').length],
  ];

  return <main className="coach-panel" dir="rtl">
    <header className="coach-header">
      <nav className="coach-header-nav"><a href="/coach">پنل مربی</a><a href="/coach/exercises">بانک حرکات</a><a href="/coach/reports">گزارش‌ها</a></nav>
      <button type="button" onClick={logout}>خروج از حساب</button>
    </header>
    <div className="coach-content">
      <div className="coach-title">
        <h1>{editingId ? 'ویرایش برنامه' : copyId ? 'ایجاد برنامه از روی کپی' : creating ? 'ایجاد برنامه' : `سلام، ${user.name}`}</h1>
        {creating
          ? <a href="/coach">بازگشت به داشبورد</a>
          : <a className="coach-primary" href="/coach/programs/new">ایجاد برنامه</a>}
      </div>
      {error && <div className="coach-feedback" role="alert">{error} <button type="button" onClick={() => { setError(''); setAttempt((value) => value + 1); }} disabled={busy}>بارگذاری دوباره</button></div>}
      {notice && <p role="status">{notice}</p>}
      {!data && !error && <p role="status">در حال بارگذاری پنل…</p>}
      {data && <>
        {!creating && <dl className="coach-stats">
          {stats.map(([label, count]) => <div key={label}><dt>{label}</dt><dd>{number.format(count)}</dd></div>)}
        </dl>}
        {!creating && <section className="coach-card">
          <div className="coach-title"><h2>شاگردان من</h2><button className="coach-primary" type="button" onClick={() => setStudentEditor({})}>افزودن شاگرد</button></div>
          {!students.length && <p>اولین شاگرد خود را اضافه کنید.</p>}
          <div className="coach-student-list">{students.map(student => <article key={student.id}>
            <div><strong>{student.name}</strong><p><bdi>{student.mobile}</bdi></p></div>
            <div className="coach-actions"><button type="button" onClick={() => setStudentEditor({ student })}>ویرایش شاگرد</button>{student.status === 'active'
              ? <a className="coach-primary" href={'/coach/programs/new?studentId=' + student.id}>افزودن برنامه</a>
              : <span>شاگرد غیرفعال</span>}</div>
          </article>)}</div>
        </section>}
        {!creating && selectedProgram && <ProgramView id={selectedProgram} onClose={() => setSelectedProgram(null)} />}
        {creating && <section className="coach-card" aria-label="فرم ایجاد برنامه">
          {editingId || students.some(student => student.status === 'active')
            ? <ProgramEditor key={editingId || copyId || 'new'} students={editorStudents} initialProgram={editingProgram} editing={Boolean(editingId)} busy={busy} onSubmit={submit} />
            : <p>ابتدا از داشبورد یک شاگرد فعال اضافه کنید.</p>}
        </section>}
        {!creating && <section className="coach-card">
          <h2>برنامه‌های شاگردان من</h2>
          {programs.length === 0 ? <p>هنوز برنامه‌ای ثبت نکرده‌اید.</p> :
            <div className="coach-table"><table>
              <thead><tr><th scope="col">شاگرد</th><th scope="col">برنامه</th><th scope="col">تاریخ شروع</th><th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">عملیات</th></tr></thead>
              <tbody>{programs.map((program) => <tr key={program.id}>
                <td>{program.studentName}</td>
                <td>{program.title || 'بدون عنوان'}</td>
                <td>{date.format(new Date(program.startedAt || program.createdAt))}</td>
                <td>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</td>
                <td><span className="coach-status" data-status={program.status}>{labels[program.status]}</span></td>
                <td><div className="coach-program-actions">
                  <button type="button" disabled={busy} onClick={() => setSelectedProgram(program.id)}>مشاهده</button>
                  <a className="coach-program-edit" href={'/coach/programs/' + program.id + '/edit'}>ویرایش</a>
                  <a className="coach-program-edit" href={'/coach/programs/new?copy=' + encodeURIComponent(program.id)}>کپی برنامه</a>
                  {program.status === 'cancelled' && <button className="coach-primary" type="button" disabled={busy}
                    onClick={() => changeStatus(program.id, 'active')}>فعال‌سازی</button>}
                  <button className="program-delete-button" type="button" disabled={busy} onClick={() => { setDeleteError(''); setDeleteTarget(program); }}>حذف برنامه</button>
                </div></td>
              </tr>)}</tbody>
            </table></div>}
        </section>}
      </>}
    </div>
    {deleteTarget && <DeleteProgramModal program={deleteTarget} busy={busy} error={deleteError}
      onCancel={() => setDeleteTarget(null)} onConfirm={() => removeProgram(deleteTarget)} />}
    {studentEditor && <CoachStudentModal student={studentEditor.student} onClose={() => setStudentEditor(null)} onSaved={() => { setStudentEditor(null); setAttempt(value => value + 1); }} />}
  </main>;
}
