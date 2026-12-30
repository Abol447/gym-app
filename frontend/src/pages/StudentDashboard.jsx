import SuccessToast from '../components/SuccessToast.jsx';
import InterfaceIcon from '../components/InterfaceIcon.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { getStudentDashboard, requestExtension, saveMeasurements } from '../api/student.js';
import { measurementFields, emptyMeasurements } from '../utils/measurementFields.js';
import { clearSession } from '../utils/authStorage.js';
import ProgramView from '../components/ProgramView.jsx';
import MeasurementChart from '../components/MeasurementChart.jsx';
import ChangePassword from '../components/ChangePassword.jsx';
import './CoachDashboard.css';

const statusLabels = { active: 'فعال', completed: 'تکمیل‌شده', cancelled: 'لغوشده', pending: 'قفل' };
const number = new Intl.NumberFormat('fa-IR');
const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
function logout() { clearSession(); window.location.replace('/login'); }

export default function StudentDashboard({ user }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menu = useRef(null);
  useEffect(() => {
    const mobile = window.matchMedia('(max-width: 760px)');
    const closeOnDesktop = event => {
      if (!event.matches && menu.current?.open) menu.current.close();
    };
    mobile.addEventListener('change', closeOnDesktop);
    return () => mobile.removeEventListener('change', closeOnDesktop);
  }, []);
  const [chartOpen, setChartOpen] = useState(false);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [requesting, setRequesting] = useState('');
  const [notice, setNotice] = useState('');
  const [measurementForm, setMeasurementForm] = useState(emptyMeasurements);
  const [measurementBusy, setMeasurementBusy] = useState(false);
  const [measurementError, setMeasurementError] = useState('');
  const [measurementsOpen, setMeasurementsOpen] = useState(false);
  const measurementDialog = useRef(null);
  const measurementTrigger = useRef(null);
  useEffect(() => {
    const dialog = measurementDialog.current;
    if (!dialog) return;
    if (measurementsOpen) dialog.showModal();
    else if (dialog.open) { dialog.close(); measurementTrigger.current?.focus(); }
  }, [measurementsOpen]);
  const [selected, setSelected] = useState(new URLSearchParams(window.location.search).get('program'));
  const [programTab, setProgramTab] = useState(() => window.location.hash === '#student-nutrition' ? 'nutrition' : 'training');
  const [nutritionCoachId, setNutritionCoachId] = useState(null);
  const [supplementCoachId, setSupplementCoachId] = useState(null);
  const openSupplement = data?.supplementPlans?.find(plan => plan.coach.id === supplementCoachId && !plan.expired);
  const openNutrition = data?.nutritionPlans?.find(plan => plan.coach.id === nutritionCoachId && !plan.expired);
  const detail = useRef(null);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    getStudentDashboard(page, controller.signal).then(result => {
      if (!controller.signal.aborted) setData(result);
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401) return logout();
      setError(error instanceof TypeError ? 'ارتباط با سرور برقرار نشد.' : error.message);
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [page, attempt]);
  useEffect(() => {
    const timer = setInterval(() => setAttempt(value => value + 1), 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    if (selected) detail.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [selected]);
  useEffect(() => {
    if (data?.programs.some(program => program.id === selected && ['completed', 'pending'].includes(program.status))) setSelected(null);
  }, [data, selected]);

  async function sendExtension(id) {
    setRequesting(id);
    setNotice('');
    setError('');
    try {
      const result = await requestExtension(id);
      setNotice(result.message);
      setAttempt(value => value + 1);
    } catch (error) { setError(error.message); }
    finally { setRequesting(''); }
  }

  const shortcuts = [
    ['program', 'برنامه‌ها', '#student-programs', () => setProgramTab('training')],
    ['nutrition', 'برنامه غذایی', '#student-programs', () => setProgramTab('nutrition')],
    ['library', 'مکمل و ویتامین', '#student-programs', () => setProgramTab('supplements')],
    ['reports', 'روند تغییرات', '#student-progress', () => setChartOpen(true)],
    ['dashboard', 'مربی‌ها', '#student-coaches'],
  ];

  const trainingAction = program => (program.status === 'pending' ? <span>در انتظار فعال‌سازی مربی</span> : program.status === 'completed' ? <div>
                  {program.extensionStatus === 'pending' ? <span>در انتظار پاسخ مربی</span> : <>
                    {program.extensionStatus === 'rejected' && <p>درخواست قبلی رد شد.</p>}
                    <button type="button" disabled={Boolean(requesting)} onClick={() => sendExtension(program.id)}>درخواست تمدید</button>
                  </>}
                </div> : <button className="coach-primary" type="button" onClick={() => setSelected(program.id)}><InterfaceIcon name="eye" /> مشاهده برنامه</button>);
  return <main className="coach-panel student-panel" dir="rtl">
    <header className="coach-header">
      <a className="panel-header-brand" href="/student"><img src="/training-brand.jpeg" alt="" /><span>مربی من · پنل شاگرد</span></a>
      <button className="student-menu-trigger" type="button" aria-label="باز کردن منوی شاگرد"
        aria-controls="student-menu" aria-expanded={menuOpen} onClick={() => {
          menu.current.showModal();
          setMenuOpen(true);
        }}><InterfaceIcon name="menu" /></button>
      {data && !error && <nav className="student-quick-nav" aria-label="دسترسی سریع">
        {shortcuts.map(([, label, href, action]) => <a key={label} href={href} onClick={action}>{label}</a>)}
      </nav>}
      <div className="coach-actions"><button type="button" onClick={() => setPasswordOpen(true)}>تغییر رمز عبور</button><button type="button" onClick={logout}>خروج از حساب</button></div>
    </header>
    <dialog ref={menu} id="student-menu" className="coach-sidebar coach-drawer student-drawer" aria-label="منوی شاگرد"
      onClose={() => setMenuOpen(false)} onClick={event => {
        if (event.target === event.currentTarget && event.clientX < event.currentTarget.getBoundingClientRect().left) menu.current.close();
      }}>
      <button className="coach-drawer-close" type="button" aria-label="بستن منو" onClick={() => menu.current.close()}>
        <InterfaceIcon name="close" />
      </button>
      <a className="coach-sidebar-brand" href="/student"><img src="/training-brand.jpeg" alt="" /><span>مربی من<small>پنل شاگرد</small></span></a>
      {data && !error && <nav aria-label="دسترسی سریع">
        {shortcuts.map(([icon, label, href, action]) => <a key={label} href={href} onClick={() => {
          menu.current.close();
          action?.();
        }}><InterfaceIcon name={icon} />{label}</a>)}
      </nav>}
      <div className="coach-sidebar-bottom">
        <div className="coach-sidebar-user"><span aria-hidden="true">{user.name?.trim().charAt(0)}</span><div><strong>{user.name}</strong><small>حساب شاگرد</small></div></div>
        <button type="button" onClick={() => { menu.current.close(); setPasswordOpen(true); }}><InterfaceIcon name="lock" />تغییر رمز عبور</button>
        <button type="button" onClick={logout}><InterfaceIcon name="logout" />خروج از حساب</button>
      </div>
    </dialog>
    <div className="coach-content">
      <div className="student-welcome">
        <div><h1>سلام، {data?.student.name || user.name}</h1><p>برنامه‌های تمرینی و روند تغییر اندازه‌های بدنی شما</p></div>
        <div className="student-welcome-side"><span><InterfaceIcon name="calendar" />{date.format(new Date())}</span><a href="#student-programs" onClick={() => setProgramTab('training')}>مشاهده برنامه‌های من <InterfaceIcon name="arrow" /></a></div>
      </div>
      {error && <div className="coach-feedback" role="alert">{error}
        <button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button>
      </div>}
      {loading && <p role="status">در حال دریافت برنامه‌های شما…</p>}
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {data && !error && <>
        <dl className="coach-stats">
          {[['همه برنامه‌ها', data.stats.total, 'program'], ['برنامه‌های فعال', data.stats.active, 'library'], ['برنامه‌های تکمیل‌شده', data.stats.completed, 'reports']]
            .map(([label, count, icon]) => <div key={label}><dt><span className="student-stat-icon"><InterfaceIcon name={icon} /></span>{label}</dt><dd>{number.format(count)}</dd></div>)}
        </dl>
        <section id="student-measurements" className="coach-card">
          <div className="student-measurement-action"><h2>مشخصات بدنی</h2><button ref={measurementTrigger} type="button" className={data.measurementRequests?.length ? 'measurement-request-button' : 'coach-primary'} aria-haspopup="dialog" onClick={() => { setMeasurementError(''); setMeasurementsOpen(true); }}>ثبت مشخصات بدنی</button></div>
          {data.measurementRequests?.length > 0 && <p className="measurement-request-message" role="status">مربی به مشخصات بدنی شما نیاز دارد. درخواست از {data.measurementRequests.map(coach => coach.name).join('، ')}</p>}
          <dialog ref={measurementDialog} className="student-measurement-modal" dir="rtl" aria-labelledby="measurement-modal-title" onCancel={event => { event.preventDefault(); if (!measurementBusy) setMeasurementsOpen(false); }}>
          <div className="coach-title"><h2 id="measurement-modal-title">ثبت مشخصات بدنی</h2><button type="button" disabled={measurementBusy} onClick={() => setMeasurementsOpen(false)}>بستن</button></div>
          <form className="program-editor" onSubmit={async event => {
            event.preventDefault(); setMeasurementBusy(true); setMeasurementError('');
            try {
              await saveMeasurements(Object.fromEntries(Object.entries(measurementForm).map(([field, value]) => [field, value === '' ? null : Number(value)])));
              setMeasurementForm(emptyMeasurements()); setMeasurementsOpen(false); setData(current => ({ ...current, measurementRequests: [] })); setNotice('مشخصات بدنی ثبت شد.'); setAttempt(value => value + 1);
            } catch (err) { setMeasurementError(err.message); }
            finally { setMeasurementBusy(false); }
          }}>
            <fieldset disabled={measurementBusy}>
            {measurementError && <p className="coach-feedback" role="alert">{measurementError}</p>}
            <div className="coach-form">{measurementFields.map(([field, label]) => <label key={field}>{label}
              <input required type="number" min="0.01" max="9999.99" step="0.01" value={measurementForm[field]} onChange={event => setMeasurementForm(current => ({ ...current, [field]: event.target.value }))} />
            </label>)}</div>
            <button type="submit" className="coach-primary" disabled={measurementBusy}>{measurementBusy ? 'در حال ثبت…' : 'ثبت مشخصات بدنی'}</button>
            </fieldset>
          </form>
          </dialog>
        </section>
        <details id="student-progress" className="coach-card student-progress" open={chartOpen} onToggle={event => setChartOpen(event.currentTarget.open)}>
          <summary>روند تغییرات بدن</summary>
          {chartOpen && <MeasurementChart measurements={data.measurements} />}
        </details>
        <section id="student-coaches" className="coach-card student-section">
          <h2>مربی‌های من</h2>
          {data.coaches.length ? <div className="student-coaches">{data.coaches.map(coach =>
            <span key={coach.id}>{coach.name}</span>)}</div> : <p>هنوز مربی فعالی برای شما ثبت نشده است.</p>}
        </section>
        <div id="student-programs" className="student-section">
          <div className="student-program-switch" role="group" aria-label="نوع برنامه">
            <button type="button" aria-pressed={programTab === 'training'} onClick={() => setProgramTab('training')}><InterfaceIcon name="library" />برنامه تمرینی</button>
            <button type="button" aria-pressed={programTab === 'nutrition'} onClick={() => setProgramTab('nutrition')}><InterfaceIcon name="nutrition" />برنامه غذایی</button>
            <button type="button" aria-pressed={programTab === 'supplements'} onClick={() => setProgramTab('supplements')}><InterfaceIcon name="capsule" />مکمل و ویتامین</button>
          </div>
        {programTab === 'supplements' && <section className="coach-card student-supplement-plan"><h2>مکمل و ویتامین</h2>
          {!data.supplementPlans?.length ? <p>هنوز برنامه مکملی برای شما ثبت نشده است.</p> : <div className="coach-table student-supplement-table"><table>
            <thead><tr><th>برنامه</th><th>مربی</th><th>اعتبار تا</th><th>وضعیت</th><th>جزئیات</th></tr></thead>
            <tbody>{data.supplementPlans.map(plan => <tr key={plan.coach.id}><th scope="row">{plan.title}</th><td>{plan.coach.name}</td>
              <td>{plan.validUntil ? date.format(new Date(plan.validUntil + 'T12:00:00Z')) : 'بدون تاریخ پایان'}</td>
              <td><span className="coach-status" data-status={plan.expired ? 'completed' : 'active'}>{plan.expired ? 'پایان اعتبار' : 'فعال'}</span></td>
              <td>{plan.expired ? '—' : <button type="button" className="coach-primary" aria-expanded={openSupplement?.coach.id === plan.coach.id} onClick={() => setSupplementCoachId(current => current === plan.coach.id ? null : plan.coach.id)}>{openSupplement?.coach.id === plan.coach.id ? 'بستن برنامه' : 'مشاهده برنامه'}</button>}</td></tr>)}</tbody>
          </table></div>}
          {openSupplement && <section className="nutrition-plan-details"><h3>{openSupplement.title} · {openSupplement.coach.name}</h3><ul className="supplement-list student-supplement-items">{openSupplement.items.map((item, index) => <li key={index}><strong>{item.name}</strong><p>{item.instructions}</p></li>)}</ul></section>}
        </section>}
        {programTab === 'nutrition' && <section className="coach-card student-nutrition-plan" aria-label="برنامه غذایی">
          <h2>برنامه غذایی</h2>
          {!data.nutritionPlans?.length && <p>هنوز برنامه غذایی برای شما ثبت نشده است.</p>}
          {data.nutritionPlans?.length > 0 && <div className="coach-table"><table>
            <thead><tr><th scope="col">مربی</th><th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">جزئیات</th></tr></thead>
            <tbody>{data.nutritionPlans.map(({ coach, validUntil, expired }) => <tr key={coach.id}>
              <th scope="row">{coach.name}</th>
              <td>{validUntil ? date.format(new Date(validUntil)) : 'بدون تاریخ پایان'}</td>
              <td><span className="coach-status" data-status={expired ? 'completed' : 'active'}>{expired ? 'پایان اعتبار' : 'فعال'}</span></td>
              <td>{expired ? '—' : <button type="button" className="coach-primary" aria-expanded={openNutrition?.coach.id === coach.id} onClick={() =>
                setNutritionCoachId(current => current === coach.id ? null : coach.id)
              }>{openNutrition?.coach.id === coach.id ? 'بستن برنامه' : 'مشاهده برنامه'}</button>}</td>
            </tr>)}</tbody>
          </table></div>}
          {openNutrition && <section className="nutrition-plan-details">
            <h3>{openNutrition.title || 'برنامه غذایی'} · {openNutrition.coach.name}</h3>
            <NutritionMeals key={openNutrition.coach.id} meals={openNutrition.meals} />
          </section>}
        </section>}
        <div hidden={programTab !== 'training'}>
        <section className="coach-card">
          <h2>برنامه‌های من</h2>
          {!data.programs.length ? <p>هنوز برنامه‌ای برای شما ثبت نشده است.</p> :
            <div className="coach-table student-training-table"><table>
              <thead><tr><th scope="col">برنامه</th><th scope="col">مربی</th><th scope="col">تاریخ شروع</th>
                <th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">جزئیات</th></tr></thead>
              <tbody>{data.programs.map(program => <tr key={program.id}>
                <th scope="row">{program.title || 'بدون عنوان'}</th><td>{program.coachName}</td>
                <td>{program.status === 'pending' ? '—' : date.format(new Date(program.startedAt || program.createdAt))}</td>
                <td>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</td>
                <td><span className="coach-status" data-status={program.status}>{statusLabels[program.status]}</span></td>
                <td>{trainingAction(program)}</td>
              </tr>)}</tbody>
            </table></div>}
          {data.programs.length > 0 && <div className="student-training-cards">
            {data.programs.map(program => <article className="student-training-card" key={program.id}>
              <div className="student-training-heading">
                <span className="student-training-icon"><InterfaceIcon name="library" /></span>
                <h3>{program.title || 'بدون عنوان'}</h3>
                <span className="coach-status" data-status={program.status}><InterfaceIcon name={program.status === "pending" ? "lock" : program.status === "cancelled" ? "close" : "check"} />{statusLabels[program.status]}</span>
              </div>
              <dl>
                <div><dt><InterfaceIcon name="person" /> مربی</dt><dd>{program.coachName || '—'}</dd></div>
                <div><dt><InterfaceIcon name="calendar" /> تاریخ شروع</dt><dd>{program.status === 'pending' ? '—' : date.format(new Date(program.startedAt || program.createdAt))}</dd></div>
                <div><dt><InterfaceIcon name="clock" /> اعتبار تا</dt><dd>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</dd></div>
              </dl>
              <div className="student-training-action">{trainingAction(program)}</div>
            </article>)}
          </div>}
          {data.pagination.pages > 1 && <div className="student-pagination">
            <button type="button" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</button>
            <span>صفحه {number.format(page)} از {number.format(data.pagination.pages)}</span>
            <button type="button" disabled={loading || page >= data.pagination.pages} onClick={() => setPage(value => value + 1)}>صفحه بعد</button>
          </div>}
        </section>
        <div ref={detail}>{selected && <ProgramView id={selected} student onClose={() => setSelected(null)} />}</div>
        </div>
        </div>

      </>}
    </div>
    {passwordOpen && <ChangePassword onClose={() => setPasswordOpen(false)} />}
  </main>;
}

import NutritionMeals from '../components/NutritionMeals.jsx';
