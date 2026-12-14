import SuccessToast from '../components/SuccessToast.jsx';
import InterfaceIcon from '../components/InterfaceIcon.jsx';
import React, { useEffect, useRef, useState } from 'react';
import { getStudentDashboard, requestExtension } from '../api/student.js';
import { clearSession } from '../utils/authStorage.js';
import ProgramView from '../components/ProgramView.jsx';
import MeasurementChart from '../components/MeasurementChart.jsx';
import ChangePassword from '../components/ChangePassword.jsx';
import './CoachDashboard.css';

const statusLabels = { active: 'فعال', completed: 'تکمیل‌شده', cancelled: 'لغوشده' };
const number = new Intl.NumberFormat('fa-IR');
const date = new Intl.DateTimeFormat('fa-IR', { timeZone: 'Asia/Tehran' });
function logout() { clearSession(); window.location.replace('/login'); }

export default function StudentDashboard({ user }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [chartOpen, setChartOpen] = useState(false);
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [requesting, setRequesting] = useState('');
  const [notice, setNotice] = useState('');
  const [selected, setSelected] = useState(new URLSearchParams(window.location.search).get('program'));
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
    if (data?.programs.some(program => program.id === selected && program.status === 'completed')) setSelected(null);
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

  return <main className="coach-panel student-panel" dir="rtl">
    <header className="coach-header">
      <a href="/student">مربی من · پنل شاگرد</a>
      {data && !error && <nav className="student-quick-nav" aria-label="دسترسی سریع">
        <a href="#student-programs">برنامه‌ها</a>
        <a href="#student-progress" onClick={() => setChartOpen(true)}>روند تغییرات</a>
        <a href="#student-coaches">مربی‌ها</a>
      </nav>}
      <div className="coach-actions"><button type="button" onClick={() => setPasswordOpen(true)}>تغییر رمز عبور</button><button type="button" onClick={logout}>خروج از حساب</button></div>
    </header>
    <div className="coach-content">
      <div className="student-welcome">
        <div><h1>سلام، {data?.student.name || user.name}</h1><p>برنامه‌های تمرینی و روند تغییر اندازه‌های بدنی شما</p></div>
        <div className="student-welcome-side"><span><InterfaceIcon name="calendar" />{date.format(new Date())}</span><a href="#student-programs">مشاهده برنامه‌های من <InterfaceIcon name="arrow" /></a></div>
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
        <details id="student-progress" className="coach-card student-progress" open={chartOpen} onToggle={event => setChartOpen(event.currentTarget.open)}>
          <summary>روند تغییرات بدن</summary>
          {chartOpen && <MeasurementChart measurements={data.measurements} />}
        </details>
        <section id="student-coaches" className="coach-card student-section">
          <h2>مربی‌های من</h2>
          {data.coaches.length ? <div className="student-coaches">{data.coaches.map(coach =>
            <span key={coach.id}>{coach.name}</span>)}</div> : <p>هنوز مربی فعالی برای شما ثبت نشده است.</p>}
        </section>
        <section id="student-programs" className="coach-card student-section">
          <h2>برنامه‌های من</h2>
          {!data.programs.length ? <p>هنوز برنامه‌ای برای شما ثبت نشده است.</p> :
            <div className="coach-table"><table>
              <thead><tr><th scope="col">برنامه</th><th scope="col">مربی</th><th scope="col">تاریخ شروع</th>
                <th scope="col">اعتبار تا</th><th scope="col">وضعیت</th><th scope="col">جزئیات</th></tr></thead>
              <tbody>{data.programs.map(program => <tr key={program.id}>
                <th scope="row">{program.title || 'بدون عنوان'}</th><td>{program.coachName}</td>
                <td>{date.format(new Date(program.startedAt || program.createdAt))}</td>
                <td>{program.validUntil ? date.format(new Date(program.validUntil)) : '—'}</td>
                <td><span className="coach-status" data-status={program.status}>{statusLabels[program.status]}</span></td>
                <td>{program.status === 'completed' ? <div>
                  {program.extensionStatus === 'pending' ? <span>در انتظار پاسخ مربی</span> : <>
                    {program.extensionStatus === 'rejected' && <p>درخواست قبلی رد شد.</p>}
                    <button type="button" disabled={Boolean(requesting)} onClick={() => sendExtension(program.id)}>درخواست تمدید</button>
                  </>}
                </div> : <button className="coach-primary" type="button" onClick={() => setSelected(program.id)}>مشاهده برنامه</button>}</td>
              </tr>)}</tbody>
            </table></div>}
          {data.pagination.pages > 1 && <div className="student-pagination">
            <button type="button" disabled={loading || page === 1} onClick={() => setPage(value => value - 1)}>صفحه قبل</button>
            <span>صفحه {number.format(page)} از {number.format(data.pagination.pages)}</span>
            <button type="button" disabled={loading || page >= data.pagination.pages} onClick={() => setPage(value => value + 1)}>صفحه بعد</button>
          </div>}
        </section>
        <div ref={detail}>{selected && <ProgramView id={selected} student onClose={() => setSelected(null)} />}</div>

      </>}
    </div>
    {passwordOpen && <ChangePassword onClose={() => setPasswordOpen(false)} />}
  </main>;
}

