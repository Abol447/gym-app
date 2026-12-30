import SuccessToast from '../components/SuccessToast.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { addProgram, getProgram, updateCoachProgram, getCoachDashboard, setProgramStatus, deleteCoachProgram, deleteNutritionPlan, deleteSupplementPlan, respondToExtension } from '../api/coach.js';
import { clearSession } from '../utils/authStorage.js';
import './CoachDashboard.css';
import ProgramEditor from '../components/ProgramEditor.jsx';
import ProgramView from '../components/ProgramView.jsx';
import DeleteProgramModal from '../components/DeleteProgramModal.jsx';
import CoachStudentModal from '../components/CoachStudentModal.jsx';

const labels = { active: 'فعال', completed: 'تکمیل‌شده', cancelled: 'لغوشده', pending: 'در انتظار فعال‌سازی' };
const number = new Intl.NumberFormat('fa-IR');
const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
const normalizeSearch = value => String(value ?? '').normalize('NFKC')
  .replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16))
  .replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[\s\u200c]+/g, ' ').trim().toLowerCase();

function logout() {
  clearSession();
  window.location.replace('/login');
}

export default function CoachDashboard({ user, creating, editingId, copyId }) {
  const [data, setData] = useState(null);
  const [selectedProgram, setSelectedProgram] = useState(new URLSearchParams(window.location.search).get('program'));
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(() => sessionStorage.getItem('coach-success') || '');
  useEffect(() => { sessionStorage.removeItem('coach-success'); }, []);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState('');
  const [editingProgram, setEditingProgram] = useState(null);
  const [studentEditor, setStudentEditor] = useState(null);
  const [programFilter, setProgramFilter] = useState('all');
  const [programStudent, setProgramStudent] = useState(null);
  const studentProgramsDialog = useRef(null);
  const [nutritionPreview, setNutritionPreview] = useState(null);
  const [studentSearch, setStudentSearch] = useState('');
  const [studentStatus, setStudentStatus] = useState('');
  const [extensionDays, setExtensionDays] = useState({});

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
  useEffect(() => {
    if (!data || creating) return;
    const target = window.location.hash.slice(1);
    if (target === 'coach-students' || target === 'coach-programs') document.getElementById(target)?.scrollIntoView();
  }, [Boolean(data), creating]);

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
    if (busy) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await setProgramStatus(id, status);
      setData((current) => ({
        ...current,
        programs: current.programs.map((program) => program.id === id ? { ...program, status } : program),
      }));
      setAttempt(value => value + 1);
      setNotice(status === 'pending' ? 'برنامه برای شاگرد قفل شد.' : 'برنامه برای شاگرد فعال شد.');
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

  async function respond(programId, action) {
    const days = Number(extensionDays[programId]);
    if (action === 'approve' && (!Number.isInteger(days) || days < 1 || days > 3650)) {
      setError('تعداد روز تمدید باید بین ۱ تا ۳۶۵۰ باشد.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const result = await respondToExtension(programId, action === 'approve' ? { action, days } : { action });
      setNotice(result.message);
      setAttempt(value => value + 1);
    } catch (error) { report(error); }
    finally { setBusy(false); }
  }


  const programs = data?.programs ?? [];
  const students = data?.eligibleStudents ?? [];
  const [supplementPreview, setSupplementPreview] = useState(null);
  const matchesStudent = plan => !programStudent || plan.studentId === programStudent.id;
  const trainingPlans = programs.filter(matchesStudent);
  const nutritionPlans = (data?.nutritionPlans ?? []).filter(matchesStudent);
  const supplementPlans = (data?.supplementPlans ?? []).filter(matchesStudent);
  const visibleCount = (programFilter === 'all' || programFilter === 'training' ? programs.length : 0)
    + (programFilter === 'all' || programFilter === 'nutrition' ? (data?.nutritionPlans?.length ?? 0) : 0)
    + (programFilter === 'all' || programFilter === 'supplements' ? (data?.supplementPlans?.length ?? 0) : 0);
  const search = normalizeSearch(studentSearch);
  const filteredStudents = students.filter(student =>
    (!studentStatus || student.status === studentStatus) &&
    (!search || normalizeSearch(student.name).includes(search) || normalizeSearch(student.mobile).includes(search)),
  );
  const editorStudents = editingId && editingProgram && !students.some(student => student.id === editingProgram.studentId)
    ? [...students, { id: editingProgram.studentId, name: editingProgram.studentName, mobile: editingProgram.studentMobile, status: 'active' }]
    : students;
  const stats = [
    ['شاگردان من', students.length, 'dashboard'],
    ['برنامه‌های فعال', programs.filter((program) => program.status === 'active').length, 'program'],
    ['برنامه‌های تکمیل‌شده', programs.filter((program) => program.status === 'completed').length, 'reports'],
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
          ? <DashboardBackLink />
          : <a className="coach-primary" href="/coach/programs/new">ایجاد برنامه</a>}
      </div>
      {error && <div className="coach-feedback" role="alert">{error} <button type="button" onClick={() => { setError(''); setAttempt((value) => value + 1); }} disabled={busy}>بارگذاری دوباره</button></div>}
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {!data && !error && <p role="status">در حال بارگذاری پنل…</p>}
      {data && <>
        {!creating && <dl className="coach-stats coach-dashboard-stats">
          {stats.map(([label, count, icon]) => <div key={label}><dt><span className="student-stat-icon"><InterfaceIcon name={icon} /></span>{label}</dt><dd>{number.format(count)}</dd></div>)}
        </dl>}
        {!creating && data.extensionRequests?.length > 0 && <section className="coach-card">
          <h2>درخواست‌های تمدید</h2>
          <div className="coach-student-list">{data.extensionRequests.map(request => <article key={request.programId}>
            <div><strong>{request.studentName}</strong><p>{request.title || 'برنامه بدون عنوان'}</p></div>
            <div className="coach-actions"><label>تعداد روز <input type="number" min="1" max="3650" inputMode="numeric" value={extensionDays[request.programId] ?? ''} onChange={event => setExtensionDays(current => ({ ...current, [request.programId]: event.target.value }))} style={{ width: 90 }} /></label>
              <button className="coach-primary" disabled={busy} type="button" onClick={() => respond(request.programId, 'approve')}>تأیید و تمدید</button>
              <button disabled={busy} type="button" onClick={() => respond(request.programId, 'reject')}>رد درخواست</button></div>
          </article>)}</div>
        </section>}
        {!creating && <section id="coach-students" className="coach-card coach-quick-target">
          <div className="coach-title"><h2>شاگردان من</h2><button className="coach-primary" type="button" onClick={() => setStudentEditor({})}>افزودن شاگرد</button></div>
          {!students.length && <p>اولین شاگرد خود را اضافه کنید.</p>}
          {students.length > 0 && <div className="coach-student-filters">
            <label>جست‌وجوی شاگرد<input type="search" value={studentSearch} onChange={event => setStudentSearch(event.target.value)} placeholder="نام یا شماره همراه" /></label>
            <label>وضعیت<select value={studentStatus} onChange={event => setStudentStatus(event.target.value)}>
              <option value="">همه وضعیت‌ها</option><option value="active">فعال</option><option value="inactive">غیرفعال</option><option value="blocked">مسدود</option>
            </select></label>
          </div>}
          {students.length > 0 && !filteredStudents.length && <p role="status">شاگردی با این مشخصات پیدا نشد.</p>}
          <div className="coach-student-list">{filteredStudents.map(student => <article key={student.id}>
            <div><strong>{student.name}</strong><p><bdi>{student.mobile}</bdi></p></div>
            <div className="coach-actions"><button type="button" className="coach-program-view" aria-haspopup="dialog" onClick={() => { setProgramStudent(student); studentProgramsDialog.current.showModal(); }}>مشاهده برنامه‌ها</button><button type="button" onClick={() => setStudentEditor({ student })}>ویرایش شاگرد</button>{student.status === 'active'
              ? <><a className="coach-primary" href={'/coach/programs/new?studentId=' + student.id}>افزودن برنامه</a>
                <a className="coach-program-edit" href={'/coach/nutrition?studentId=' + student.id}>برنامه غذایی</a>
                </>
              : <span>شاگرد غیرفعال</span>}</div>
          </article>)}</div>
        </section>}
        {!creating && selectedProgram && <ProgramView id={selectedProgram} onClose={() => setSelectedProgram(null)} />}
        {creating && <section className="coach-card" aria-label="فرم ایجاد برنامه">
          {editingId || students.some(student => student.status === 'active')
            ? <ProgramEditor key={editingId || copyId || 'new'} students={editorStudents} initialProgram={editingProgram} editing={Boolean(editingId)} busy={busy} onSubmit={submit} />
            : <p>ابتدا از داشبورد یک شاگرد فعال اضافه کنید.</p>}
        </section>}
        {!creating && <section id="coach-programs" className="coach-card coach-quick-target">
          <h2>برنامه‌های شاگردان من</h2>
          <div className="student-program-switch" role="group" aria-label="نوع برنامه">
            {[['all', 'همه'], ['training', 'تمرینی'], ['nutrition', 'غذایی'], ['supplements', 'مکمل و ویتامین']].map(([value, label]) =>
              <button key={value} type="button" aria-pressed={programFilter === value}
                className={programFilter === value ? 'coach-primary' : undefined}
                onClick={() => { setProgramFilter(value); setNutritionPreview(null); setSupplementPreview(null); }}>{label}</button>)}
          </div>
          {!visibleCount ? <p>برنامه‌ای برای این فیلتر ثبت نشده است.</p> :
            <div className="coach-table coach-program-table"><table>
              <thead><tr><th scope="col">شاگرد</th><th scope="col">برنامه</th><th scope="col">تاریخ شروع</th><th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">عملیات</th></tr></thead>
              <tbody>{(programFilter === 'all' || programFilter === 'training') && programs.map((program) => {
                const menuId = 'program-actions-' + program.id;
                const actions = <>
                  <button className="coach-program-view" type="button" disabled={busy} onClick={() => setSelectedProgram(program.id)}>مشاهده</button>
                  <a className="coach-program-edit" href={'/coach/programs/' + program.id + '/edit'}>ویرایش</a>
                  <a className="coach-program-edit" href={'/coach/programs/new?copy=' + encodeURIComponent(program.id)}>کپی برنامه</a>
                  <button className="program-delete-button" type="button" disabled={busy} onClick={() => { setDeleteError(''); setDeleteTarget(program); }}>حذف برنامه</button>
                </>;
                return <tr key={program.id}>
                <td>{program.studentName}</td>
                <td>{program.title || 'بدون عنوان'}</td>
                <td>{program.status === 'pending' ? '—' : date.format(new Date(program.startedAt || program.createdAt))}</td>
                <td>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</td>
                <td>{program.status === 'completed' ? (
                  <span className="coach-status" data-status={program.status}>{labels[program.status]}</span>
                ) : (
                  <select value={program.status} disabled={busy}
                    aria-label={`وضعیت برنامهٔ ${program.title || 'بدون عنوان'} برای ${program.studentName}`}
                    onChange={event => changeStatus(program.id, event.target.value)}>
                    {program.status === 'cancelled' && <option value="cancelled" disabled>لغوشده</option>}
                    <option value="active">فعال</option>
                    {program.status !== 'cancelled' && <option value="pending">قفل‌شده</option>}
                  </select>
                )}</td>
                <td>
                  <div className="coach-program-actions">{actions}</div>
                  <div className="coach-program-mobile-actions">
                    <button className="coach-program-menu-trigger" type="button" popoverTarget={menuId}
                      aria-label={'عملیات ' + (program.title || 'برنامه')}>⋯</button>
                    <div id={menuId} popover="auto" className="coach-program-menu coach-program-actions"
                      onClick={event => { if (event.target.closest('button, a')) event.currentTarget.hidePopover(); }}>
                      {actions}
                    </div>
                  </div>
                </td>
              </tr>;
              })}
              {(programFilter === 'all' || programFilter === 'nutrition') && data.nutritionPlans?.map(plan => {
                const menuId = 'nutrition-actions-' + plan.studentId;
                const actions = <>
                  <button className="coach-program-view" type="button" aria-expanded={nutritionPreview === plan.studentId}
                    onClick={() => setNutritionPreview(current => current === plan.studentId ? null : plan.studentId)}>
                    {nutritionPreview === plan.studentId ? 'بستن' : 'مشاهده'}
                  </button>
                  <a className="coach-program-edit" href={'/coach/nutrition?studentId=' + plan.studentId}>ویرایش</a>
                  <a className="coach-program-edit" href={'/coach/nutrition?studentId=' + plan.studentId + '&copy=1'}>کپی برنامه</a>
                  <button type="button" className="program-delete-button" onClick={async () => {
                    if (!window.confirm('برنامه غذایی ' + plan.studentName + ' حذف شود؟')) return;
                    try {
                      await deleteNutritionPlan(plan.studentId);
                      setNutritionPreview(null);
                      setAttempt(value => value + 1);
                      setNotice('برنامه غذایی حذف شد.');
                    } catch (error) { setError(error.message); }
                  }}>حذف برنامه</button>
                </>;
                return <tr key={'nutrition-' + plan.studentId}>
                <td>{plan.studentName}</td><td>{plan.title || 'برنامه غذایی'}</td>
                <td>{plan.createdAt ? date.format(new Date(plan.createdAt)) : '—'}</td>
                <td>{plan.validUntil ? date.format(new Date(plan.validUntil)) : '—'}</td>
                <td><span className="coach-status" data-status={plan.status}>{labels[plan.status]}</span></td>
                <td>
                  <div className="coach-program-actions">{actions}</div>
                  <div className="coach-program-mobile-actions">
                    <button className="coach-program-menu-trigger" type="button" popoverTarget={menuId} aria-label="عملیات برنامه غذایی">⋯</button>
                    <div id={menuId} popover="auto" className="coach-program-menu coach-program-actions"
                      onClick={event => { if (event.target.closest('button')) event.currentTarget.hidePopover(); }}>{actions}</div>
                  </div>
                </td>
              </tr>;
              })}
              {(programFilter === 'all' || programFilter === 'supplements') && data.supplementPlans?.map(plan => {
                const menuId = 'supplement-actions-' + plan.studentId;
                const actions = <><button className="coach-program-view" type="button" aria-expanded={supplementPreview === plan.studentId} onClick={() => setSupplementPreview(current => current === plan.studentId ? null : plan.studentId)}>{supplementPreview === plan.studentId ? 'بستن' : 'مشاهده'}</button><a className="coach-program-edit" href={'/coach/supplements?studentId=' + plan.studentId}>ویرایش</a><a className="coach-program-edit" href={'/coach/supplements?copy=' + plan.studentId}>کپی برنامه</a><button type="button" className="program-delete-button" onClick={async () => {
                  if (!window.confirm('برنامه مکمل ' + plan.studentName + ' حذف شود؟')) return;
                  try { await deleteSupplementPlan(plan.studentId); setSupplementPreview(null); setAttempt(value => value + 1); setNotice('برنامه مکمل حذف شد.'); }
                  catch (error) { setError(error.message); }
                }}>حذف برنامه</button></>;
                return <tr key={'supplement-' + plan.studentId}>
                <td>{plan.studentName}</td><td>{plan.title || 'مکمل و ویتامین'}</td><td>—</td><td>{plan.validUntil ? date.format(new Date(plan.validUntil + 'T12:00:00Z')) : '—'}</td><td><span className="coach-status" data-status={plan.validUntil && plan.validUntil < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date()) ? 'completed' : 'active'}>{plan.validUntil && plan.validUntil < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date()) ? 'پایان اعتبار' : 'فعال'}</span></td>
                <td><div className="coach-program-actions">{actions}</div><div className="coach-program-mobile-actions"><button className="coach-program-menu-trigger" type="button" popoverTarget={menuId} aria-label="عملیات برنامه مکمل">⋯</button><div id={menuId} popover="auto" className="coach-program-menu coach-program-actions" onClick={event => { if (event.target.closest('button, a')) event.currentTarget.hidePopover(); }}>{actions}</div></div></td>
              </tr>;
              })}</tbody>
            </table></div>}
          {data.nutritionPlans?.filter(plan => plan.studentId === nutritionPreview).map(plan => <section key={plan.studentId}>
            <h3>برنامه غذایی {plan.studentName}</h3>
            <NutritionMeals meals={plan.meals} />
          </section>)}
          {data.supplementPlans?.filter(plan => plan.studentId === supplementPreview).map(plan => <section key={plan.studentId}><h3>{plan.title} · {plan.studentName}</h3><ul className="supplement-list">{plan.items.map((item, index) => <li key={index}><strong>{item.name}</strong><p>{item.instructions}</p></li>)}</ul></section>)}
        </section>}
      </>}
    </div>
    <dialog ref={studentProgramsDialog} className="coach-card student-programs-dialog" aria-labelledby="student-programs-title" onClose={() => setProgramStudent(null)}>
      {programStudent && <>
        <div className="coach-title">
          <h2 id="student-programs-title">برنامه‌های {programStudent.name}</h2>
          <button type="button" onClick={() => studentProgramsDialog.current.close()}>بستن</button>
        </div>
        {!trainingPlans.length && !nutritionPlans.length && !supplementPlans.length && <p>برای این شاگرد هنوز برنامه‌ای ثبت نشده است.</p>}
        {trainingPlans.map(program => <article className="student-program-training" key={program.id}>
          <h3>{program.title || 'برنامه تمرینی'}</h3>
          <p>تمرینی · {labels[program.status] || program.status}{program.validUntil && ' · اعتبار تا ' + date.format(new Date(program.validUntil))}</p>
          <button type="button" onClick={() => { studentProgramsDialog.current.close(); setSelectedProgram(program.id); }}>جزئیات تمرین</button>
        </article>)}
        {nutritionPlans.map(plan => <details className="student-program-nutrition" key={plan.studentId}>
          <summary>{plan.title || 'برنامه غذایی'} · غذایی</summary>
          <NutritionMeals meals={plan.meals} />
        </details>)}
        {supplementPlans.map(plan => <details className="student-program-supplements" key={plan.studentId}>
          <summary>{plan.title || 'برنامه مکمل'} · مکمل</summary>
          <ul>{plan.items.map((item, index) => <li key={index}><strong>{item.name}</strong> · {item.amount}<p>{item.instructions}</p></li>)}</ul>
        </details>)}
      </>}
    </dialog>
    {deleteTarget && <DeleteProgramModal program={deleteTarget} busy={busy} error={deleteError}
      onCancel={() => setDeleteTarget(null)} onConfirm={() => removeProgram(deleteTarget)} />}
    {studentEditor && <CoachStudentModal student={studentEditor.student} onClose={() => setStudentEditor(null)} onSaved={() => { setStudentEditor(null); setAttempt(value => value + 1); }} />}
  </main>;
}
import DashboardBackLink from '../components/DashboardBackLink.jsx';
import InterfaceIcon from '../components/InterfaceIcon.jsx';
import NutritionMeals from '../components/NutritionMeals.jsx';
