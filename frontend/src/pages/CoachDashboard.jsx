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
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
const isPlanValid = (kind, plan) => {
  if (plan.validUntil && plan.validUntil < today()) return false;
  return kind === 'supplements' || plan.status === 'active';
};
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
  const [programStudentFilter, setProgramStudentFilter] = useState('');
  const [programValidityFilter, setProgramValidityFilter] = useState('all');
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
  const allPrograms = [
    ...programs.map(plan => ({ kind: 'training', plan, key: plan.id })),
    ...(data?.nutritionPlans ?? []).map(plan => ({ kind: 'nutrition', plan, key: `nutrition-${plan.studentId}` })),
    ...(data?.supplementPlans ?? []).map(plan => ({ kind: 'supplements', plan, key: `supplements-${plan.studentId}` })),
  ];
  const programStudents = [...new Map(allPrograms.map(({ plan }) => [String(plan.studentId), { id: String(plan.studentId), name: plan.studentName }])).values()]
    .sort((a, b) => a.name.localeCompare(b.name, 'fa'));
  const mobilePrograms = allPrograms.filter(({ kind, plan }) =>
    (programFilter === 'all' || programFilter === kind) &&
    (!programStudentFilter || String(plan.studentId) === programStudentFilter) &&
    (programValidityFilter === 'all' || isPlanValid(kind, plan) === (programValidityFilter === 'valid')),
  );
  const visibleCount = mobilePrograms.length;
  const visibleTraining = mobilePrograms.filter(item => item.kind === 'training').map(item => item.plan);
  const visibleNutrition = mobilePrograms.filter(item => item.kind === 'nutrition').map(item => item.plan);
  const visibleSupplements = mobilePrograms.filter(item => item.kind === 'supplements').map(item => item.plan);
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
          {stats.map(([label, count, icon], index) => <div key={label}>
            <dt><span className="student-stat-icon"><InterfaceIcon name={icon} /></span>
              <a className="coach-stat-link" href={index === 0 ? '#coach-students' : '#coach-programs'}>{label}</a>
            </dt>
            <dd>{number.format(count)}</dd>
          </div>)}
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
            <div className="coach-actions student-card-actions"><button type="button" className="coach-program-view" aria-haspopup="dialog" onClick={() => { setProgramStudent(student); studentProgramsDialog.current.showModal(); }}><InterfaceIcon name="eye" /><span>مشاهده برنامه‌ها</span></button><button type="button" className="student-card-edit" onClick={() => setStudentEditor({ student })}><InterfaceIcon name="person" /><span>ویرایش شاگرد</span></button>{student.status === 'active'
              ? <><a className="coach-primary" href={'/coach/programs/new?studentId=' + student.id}><InterfaceIcon name="program" /><span>افزودن برنامه</span></a>
                <a className="coach-program-edit" href={'/coach/nutrition?studentId=' + student.id}><InterfaceIcon name="nutrition" /><span>برنامه غذایی</span></a>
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
          <div className="student-program-switch coach-program-switch" role="group" aria-label="نوع برنامه">
            {[['all', 'همه', 'dashboard'], ['training', 'تمرینی', 'library'], ['nutrition', 'غذایی', 'nutrition'], ['supplements', 'مکمل و ویتامین', 'capsule']].map(([value, label, icon]) =>
              <button key={value} type="button" aria-pressed={programFilter === value}
                className={programFilter === value ? 'coach-primary' : undefined}
                onClick={() => { setProgramFilter(value); setNutritionPreview(null); setSupplementPreview(null); }}><InterfaceIcon name={icon} />{label}</button>)}
          </div>
          <div className="coach-program-filters">
            <label><InterfaceIcon name="person" /><span>شاگرد</span><select value={programStudentFilter} onChange={event => { setProgramStudentFilter(event.target.value); setNutritionPreview(null); setSupplementPreview(null); }}><option value="">همه شاگردان</option>{programStudents.map(student => <option key={student.id} value={student.id}>{student.name}</option>)}</select></label>
            <label><InterfaceIcon name="check" /><span>اعتبار برنامه</span><select value={programValidityFilter} onChange={event => { setProgramValidityFilter(event.target.value); setNutritionPreview(null); setSupplementPreview(null); }}><option value="all">همه وضعیت‌ها</option><option value="valid">معتبر</option><option value="invalid">نامعتبر</option></select></label>
          </div>
          {!visibleCount ? <p role="status">برنامه‌ای با این فیلترها پیدا نشد.</p> :
            <div className="coach-table coach-program-table"><table>
              <thead><tr><th scope="col">شاگرد</th><th scope="col">برنامه</th><th scope="col">تاریخ شروع</th><th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">عملیات</th></tr></thead>
              <tbody>{visibleTraining.map((program) => {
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
              {visibleNutrition.map(plan => {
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
              {visibleSupplements.map(plan => {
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
          {visibleCount > 0 && <div className="coach-mobile-programs" aria-label="فهرست برنامه‌های شاگردان">
            {mobilePrograms.map(({ kind, plan, key }) => <MobileProgramCard key={key} kind={kind} plan={plan} busy={busy}
              onView={() => kind === 'training' ? setSelectedProgram(plan.id) : kind === 'nutrition' ? setNutritionPreview(current => current === plan.studentId ? null : plan.studentId) : setSupplementPreview(current => current === plan.studentId ? null : plan.studentId)}
              previewOpen={kind === 'nutrition' ? nutritionPreview === plan.studentId : kind === 'supplements' ? supplementPreview === plan.studentId : false}
              onStatus={status => changeStatus(plan.id, status)}
              onDelete={async () => {
                if (kind === 'training') { setDeleteError(''); setDeleteTarget(plan); return; }
                const name = kind === 'nutrition' ? 'غذایی' : 'مکمل';
                if (!window.confirm(`برنامه ${name} ${plan.studentName} حذف شود؟`)) return;
                try {
                  await (kind === 'nutrition' ? deleteNutritionPlan(plan.studentId) : deleteSupplementPlan(plan.studentId));
                  if (kind === 'nutrition') setNutritionPreview(null); else setSupplementPreview(null);
                  setAttempt(value => value + 1);
                  setNotice(`برنامه ${name} حذف شد.`);
                } catch (error) { setError(error.message); }
              }} />)}
          </div>}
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

function MobileProgramCard({ kind, plan, busy, onView, previewOpen, onStatus, onDelete }) {
  const training = kind === 'training';
  const nutrition = kind === 'nutrition';
  const title = plan.title || (training ? 'برنامه تمرینی' : nutrition ? 'برنامه غذایی' : 'مکمل و ویتامین');
  const startedAt = training ? (plan.status === 'pending' ? null : plan.startedAt || plan.createdAt) : nutrition ? plan.createdAt : null;
  const expired = kind === 'supplements' && plan.validUntil && plan.validUntil < new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran' }).format(new Date());
  const status = expired ? 'completed' : plan.status || 'active';
  const validity = plan.validUntil ? date.format(new Date(kind === 'supplements' ? `${plan.validUntil}T12:00:00Z` : plan.validUntil)) : '—';
  const editPath = training ? `/coach/programs/${plan.id}/edit` : nutrition ? `/coach/nutrition?studentId=${plan.studentId}` : `/coach/supplements?studentId=${plan.studentId}`;
  const copyPath = training ? `/coach/programs/new?copy=${encodeURIComponent(plan.id)}` : nutrition ? `/coach/nutrition?studentId=${plan.studentId}&copy=1` : `/coach/supplements?copy=${plan.studentId}`;
  return <article className="coach-mobile-program" data-kind={kind}>
    <div className="coach-mobile-program-top"><span className="coach-mobile-program-type"><InterfaceIcon name={training ? 'library' : nutrition ? 'nutrition' : 'capsule'} />{training ? 'تمرینی' : nutrition ? 'غذایی' : 'مکمل و ویتامین'}</span><span className="coach-status" data-status={status}>{expired ? 'پایان اعتبار' : labels[status] || status}</span></div>
    <h3>{title}</h3>
    <p className="coach-mobile-program-student"><InterfaceIcon name="person" />{plan.studentName}</p>
    <div className="coach-mobile-program-meta"><div><InterfaceIcon name="calendar" /><span>تاریخ شروع</span><strong>{startedAt ? date.format(new Date(startedAt)) : '—'}</strong></div><div><InterfaceIcon name="clock" /><span>اعتبار تا</span><strong>{validity}</strong></div></div>
    {training && plan.status !== 'completed' && <label className="coach-mobile-program-status">وضعیت برنامه<select value={plan.status} disabled={busy} aria-label={`وضعیت برنامهٔ ${title} برای ${plan.studentName}`} onChange={event => onStatus(event.target.value)}>{plan.status === 'cancelled' && <option value="cancelled" disabled>لغوشده</option>}<option value="active">فعال</option>{plan.status !== 'cancelled' && <option value="pending">قفل‌شده</option>}</select></label>}
    <div className="coach-mobile-program-actions"><button type="button" className="coach-mobile-program-view" disabled={busy} aria-expanded={training ? undefined : previewOpen} onClick={onView}><InterfaceIcon name="eye" />{previewOpen ? 'بستن' : 'مشاهده برنامه'}</button><a href={editPath}><InterfaceIcon name="program" />ویرایش</a><a href={copyPath}>کپی</a><button type="button" className="coach-mobile-program-delete" disabled={busy} onClick={onDelete}>حذف</button></div>
  </article>;
}
