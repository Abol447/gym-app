import React, { useEffect, useRef, useState } from 'react';
import { getWorkoutSessions, getCoachDashboard } from '../api/coach.js';
import InterfaceIcon from './InterfaceIcon.jsx';

export function CoachWorkoutReports() {
  const [programs, setPrograms] = useState([]);
  const [studentId, setStudentId] = useState('');
  const [selected, setSelected] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    getCoachDashboard(controller.signal).then(data => {
      if (!controller.signal.aborted) setPrograms(data.programs || []);
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, []);
  const students = new Map(programs.map(program => [program.studentId, program.studentName]));
  return <section className="reports-card workout-reports-card">
    <h2><InterfaceIcon name="reports" /> گزارش جلسه‌های تمرین</h2>
    {error && <p role="alert">{error}</p>}
    <div className="workout-report-filters">
    <label>شاگرد
      <select value={studentId} onChange={event => { setStudentId(event.target.value); setSelected(''); }}>
        <option value="">انتخاب شاگرد</option>
        {Array.from(students, ([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
    <label>برنامه
      <select disabled={!studentId} value={selected} onChange={event => setSelected(event.target.value)}>
        <option value="">{studentId ? 'انتخاب برنامه' : 'ابتدا شاگرد را انتخاب کنید'}</option>
        {programs.filter(program => program.studentId === studentId).map(program => <option key={program.id} value={program.id}>{program.title || 'بدون عنوان'}</option>)}
      </select>
    </label>
    </div>
    {selected && <WorkoutHistory key={selected} programId={selected} />}
  </section>;
}

const number = new Intl.NumberFormat('fa-IR', { maximumFractionDigits: 2 });
const date = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'medium', timeStyle: 'short' });

export function WorkoutDialog({ mode, onClose, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const cancelling = mode === 'cancel';
  return <dialog ref={dialog} className="workout-dialog" dir="rtl" aria-labelledby="workout-dialog-title"
    onCancel={onClose} onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div className="coach-title">
      <h3 id="workout-dialog-title">{cancelling ? 'لغو جلسهٔ تمرین' : 'راهنمای ثبت تمرین'}</h3>
      <button className="workout-dialog-close" type="button" aria-label="بستن پنجره" onClick={onClose}><InterfaceIcon name="close" /></button>
    </div>
    {cancelling ? <p>با لغو جلسه، ست‌های ثبت‌شدهٔ همین جلسه پاک می‌شوند. جلسه لغو شود؟</p> : <>
      <ol>
        <li>روز تمرین را بررسی کنید و «شروع تمرین» را بزنید.</li>
        <li>پس از هر ست، وزن به کیلوگرم و تعداد تکرار واقعی را وارد کنید و «ثبت ست» را بزنید. برای حرکت بدون وزنه، وزن را صفر وارد کنید.</li>
        <li>برای حذف ست اشتباه، ضربدر کنار آن را بزنید.</li>
        <li>در پایان، «پایان جلسه و مشاهده گزارش» را بزنید تا مدت جلسه، مجموع وزن × تکرار و جزئیات ست‌ها ذخیره شود و مربی گزارش را ببیند.</li>
      </ol>
      <p>زمان جلسه از شروع تا پایان محاسبه می‌شود. با «لغو جلسه» می‌توانید ثبت این جلسه را کنار بگذارید.</p>
    </>}
    <div className="coach-actions">
      {mode !== 'help' && <button type="button" className="coach-primary" onClick={onConfirm}>{cancelling ? 'بله، لغو جلسه' : 'شروع تمرین'}</button>}
      <button type="button" autoFocus onClick={onClose}>{cancelling ? 'ادامهٔ تمرین' : mode === 'help' ? 'متوجه شدم' : 'انصراف'}</button>
    </div>
  </dialog>;
}

export function WorkoutReport({ report }) {
  const minutes = Math.floor(report.durationSeconds / 60);
  return <section className="workout-report">
    <p>{date.format(new Date(report.finishedAt))}</p>
    <p><strong>{number.format(report.sets.length)} ست</strong> · {number.format(report.volume)} کیلوگرم حجم تمرین · {number.format(minutes)} دقیقه و {number.format(report.durationSeconds % 60)} ثانیه</p>
    <ol>{report.sets.map((set, index) => <li key={index}>
      {set.name} · {number.format(set.reps)} تکرار · {set.weight === 0 ? 'بدون وزنهٔ ثبت‌شده' : number.format(set.weight) + ' کیلوگرم'}
    </li>)}</ol>
  </section>;
}

export function WorkoutHistory({ programId }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [state, setState] = useState({});
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setState({});
    getWorkoutSessions(programId, page, controller.signal)
      .then(data => { if (!controller.signal.aborted) setState({ data }); })
      .catch(error => { if (!controller.signal.aborted) setState({ error: error.message }); });
    return () => controller.abort();
  }, [open, page, programId]);

  return <details onToggle={event => setOpen(event.currentTarget.open)} className="workout-report">
    <summary>گزارش جلسه‌های تمرین شاگرد</summary>
    {state.error && <p role="alert">{state.error}</p>}
    {!state.data && !state.error && open && <p role="status">در حال دریافت گزارش‌ها…</p>}
    {state.data?.reports.length === 0 && <p>هنوز جلسه‌ای ثبت نشده است.</p>}
    {state.data?.reports.map(report => <WorkoutReport key={report.id} report={report} />)}
    {page > 1 && <button type="button" onClick={() => setPage(page - 1)}>جلسه‌های جدیدتر</button>}
    {state.data?.hasMore && <button type="button" onClick={() => setPage(page + 1)}>جلسه‌های قدیمی‌تر</button>}
  </details>;
}

export function RecordWorkoutSet({ exercise, sets, onAdd, onRemove, disabled }) {
  return <div className="workout-set-entry">
    <div className="workout-recorded-sets" aria-live="polite">{sets.map((set, position) => <div className="workout-set-chip" key={set.index}>
      <strong>ست {number.format(position + 1)}</strong>
      <span>{number.format(set.reps)} تکرار · {number.format(set.weight)} کیلوگرم</span>
      <button className="workout-remove" type="button" aria-label={'حذف ست ' + (position + 1)} title="حذف ست" disabled={disabled} onClick={() => onRemove(set.index)}>×</button>
    </div>)}</div>
    <form onSubmit={event => {
      event.preventDefault();
      const form = event.currentTarget;
      const fields = new FormData(form);
      onAdd({ exerciseId: exercise.id, weight: Number(fields.get('weight')), reps: Number(fields.get('reps')) });
      form.elements.reps.focus();
      form.elements.reps.select();
    }}>
      <label>وزنه (کیلوگرم)<input name="weight" inputMode="decimal" placeholder="۰" type="number" min="0" max="2000" step="0.01" required disabled={disabled} /></label>
      <label>تکرار واقعی<input name="reps" inputMode="numeric" placeholder="۱۲" type="number" min="1" max="1000" required disabled={disabled} /></label>
      <button className="workout-save" type="submit" disabled={disabled}><span aria-hidden="true">＋</span><span>ثبت ست</span></button>
    </form>
  </div>;
}
