import React, { useEffect, useRef, useState } from 'react';
import { getProgram, loadVideo } from '../api/coach.js';
import { weekdays } from '../utils/weekdays.js';
import { setTypeLabels } from '../utils/setTypes.js';
import { measurementFields } from '../utils/measurementFields.js';
import { getAdminProgram } from '../api/programs.js';
import { getStudentProgram, saveWorkoutSession } from '../api/student.js';
import { getProgramWeek } from '../utils/programWeek.js';
import { RecordWorkoutSet, WorkoutReport, WorkoutDialog } from './WorkoutReport.jsx';
import InterfaceIcon from './InterfaceIcon.jsx';

export function ExercisePreview({ url, name, onPlay, children }) {
  const button = useRef(null);
  const [source, setSource] = useState('');
  const [failed, setFailed] = useState(false);
  const [useFile, setUseFile] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    setSource('');
    setFailed(false);
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      observer.disconnect();
      if (!url.startsWith('/api/')) { setSource(url); return; }
      loadVideo(url, controller.signal, { stream: !useFile }).then(result => {
        if (controller.signal.aborted) { URL.revokeObjectURL(result); return; }
        objectUrl = result;
        setSource(result);
      }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    });
    observer.observe(button.current);
    return () => { observer.disconnect(); controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [url, useFile]);
  return <button ref={button} type="button" className="exercise-video-preview" aria-label={'پخش ویدئوی ' + name} onClick={onPlay}>
    {source && !failed && <video src={source + '#t=0.1'} muted playsInline preload="auto" onError={() => {
      if (source.startsWith('/__video_stream') && !useFile) setUseFile(true);
      else setFailed(true);
    }} />}
    <span className="exercise-preview-play" aria-hidden="true" />
    {children}
  </button>;
}

function ExerciseVideo({ url }) {
  const [source, setSource] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl;
    setSource('');
    setError('');
    const showOffline = () => {
      controller.abort();
      setError('اتصال اینترنت قطع است. بعد از وصل شدن دوباره تلاش کنید.');
    };
    if (!navigator.onLine) {
      showOffline();
      return;
    }
    window.addEventListener('offline', showOffline);
    if (url.startsWith('/api/')) {
      loadVideo(url, controller.signal).then(result => {
        objectUrl = result;
        if (controller.signal.aborted) URL.revokeObjectURL(result);
        else setSource(result);
      }).catch(error => {
        if (!controller.signal.aborted) setError(error instanceof TypeError ? 'ارتباط با سرور برقرار نشد.' : error.message);
      });
    } else { setSource(url); }
    return () => {
      window.removeEventListener('offline', showOffline);
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [url, attempt]);
  return <div>{error && <>
    <p role="alert">{error}</p>
    <button type="button" onClick={() => setAttempt(value => value + 1)}>تلاش دوباره</button>
  </>}
    {!source && !error && <p role="status">در حال دریافت ویدئو…</p>}
    {source && <video controls autoPlay loop playsInline preload="metadata" src={source} onError={() => setError('ویدئو در مرورگر قابل پخش نیست.')} style={{ maxWidth: '100%', width: 640 }} />}
    {!url.startsWith('/api/') && <a href={url} target="_blank" rel="noreferrer">باز کردن لینک ویدئو</a>}
  </div>;
}

export function VideoModal({ video, onClose }) {
  const dialog = useRef(null);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return <dialog ref={dialog} className="program-video-modal" dir="rtl" aria-labelledby="program-video-title"
    onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) onClose();
    }}
    onCancel={event => { event.preventDefault(); onClose(); }}>
    <div className="coach-title"><h3 id="program-video-title">ویدئوی {video.name}</h3>
      <button className="video-modal-close" type="button" aria-label="بستن ویدئو" onClick={onClose}><InterfaceIcon name="close" /></button></div>
    <ExerciseVideo url={video.url} />
  </dialog>;
}

export default function ProgramView({ id, onClose, admin = false, student = false }) {
  const [program, setProgram] = useState(null);
  const [error, setError] = useState('');
  const [day, setDay] = useState(() => student ? new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Tehran' }).format(new Date()).toLowerCase() : '');
  const [week, setWeek] = useState('auto');
  const [now, setNow] = useState(() => new Date());
  const [video, setVideo] = useState(null);
  const [workout, setWorkout] = useState(null);
  const [workoutBusy, setWorkoutBusy] = useState(false);
  const [workoutError, setWorkoutError] = useState('');
  const [workoutReport, setWorkoutReport] = useState(null);
  const [workoutDialog, setWorkoutDialog] = useState(null);
  useEffect(() => {
    let active = true;
    setProgram(null);
    setDay(student ? new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'Asia/Tehran' }).format(new Date()).toLowerCase() : '');
    setWeek('auto');
    setVideo(null);
    setWorkout(null);
    setWorkoutReport(null);
    setWorkoutError('');
    setError('');
    (admin ? getAdminProgram(id) : student ? getStudentProgram(id) : getProgram(id)).then(result => {
      if (!active) return;
      setProgram(result);
      if (student) {
        try {
          setWorkout(JSON.parse(sessionStorage.getItem('workout:' + result.id)));
        } catch { /* The session can still be recorded with browser storage disabled. */ }
      }
    })
      .catch(error => { if (active) setError(error.message); });
    return () => { active = false; };
  }, [id, admin, student]);
  useEffect(() => {
    if (workout?.programId !== id) return;
    try { sessionStorage.setItem('workout:' + id, JSON.stringify(workout)); }
    catch { /* Keep the draft in memory if browser storage is unavailable. */ }
  }, [id, workout]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const hasWeeks = Boolean(program?.weekCount);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const expired = student && program?.validUntil && program.validUntil < today;
  const currentWeek = getProgramWeek(program?.startedAt || program?.createdAt, program?.weekCount, now);
  const selectedWeek = hasWeeks ? (week === 'auto' ? String(currentWeek?.selectedWeek || 1) : week) : '';
  const visibleExercises = (program?.exercises || []).filter(exercise =>
    (!day || exercise.days?.includes(day)) &&
    (!selectedWeek || !exercise.weeks?.length || exercise.weeks.includes(Number(selectedWeek))));
  function exerciseVideoUrl(exercise) {
    let url = exercise.videoUrl;
    if (url.startsWith('/api/coach/videos/') && (admin || student)) {
      const prefix = admin ? '/api/admin/programs/' : '/api/student/programs/';
      url = prefix + id + '/videos/' + url.split('/').at(-1);
    }
    return url;
  }
  function showExerciseVideo(exercise) {
    setVideo({ name: exercise.name, url: exerciseVideoUrl(exercise) });
  }
  async function finishWorkout() {
    if (workoutBusy || !workout?.sets.length) return;
    setWorkoutBusy(true);
    setWorkoutError('');
    try {
      const report = await saveWorkoutSession(id, {
        id: workout.id, sets: workout.sets,
        durationSeconds: Math.max(0, Math.floor((Date.now() - workout.startedAt) / 1000)),
      });
      setWorkoutReport(report);
      setWorkout(null);
      try { sessionStorage.removeItem('workout:' + id); }
      catch { /* The session is already saved on the server. */ }
    } catch (error) {
      setWorkoutError(error.message);
    } finally {
      setWorkoutBusy(false);
    }
  }
  return <section className="coach-card">
    <div className="coach-title"><h2>{program?.title || 'جزئیات برنامه'}</h2><button type="button" onClick={onClose}>بستن جزئیات</button></div>
    {error && <p role="alert">{error}</p>}
    {!program && !error && <p role="status">در حال دریافت برنامه…</p>}
    {expired && <p role="status">اعتبار برنامه به پایان رسیده است. برای دسترسی دوباره درخواست تمدید بفرستید.</p>}
    {program && !expired && <>
      <details className="previous-measurements" key={id}>
        <summary>اطلاعات برنامه و مشخصات بدنی</summary>
        <p>شاگرد {program.studentName}</p>
        <p>مربی {program.coachName} · <bdi>{program.studentMobile}</bdi></p>
        <p>تاریخ ثبت {new Intl.DateTimeFormat('fa-IR').format(new Date(program.createdAt))}
          {program.validUntil && ' · اعتبار تا ' + new Intl.DateTimeFormat('fa-IR').format(new Date(program.validUntil))}</p>
        <p>تاریخ شروع {new Intl.DateTimeFormat('fa-IR').format(new Date(program.startedAt || program.createdAt))}</p>
        <h3>مشخصات بدنی هنگام ثبت این برنامه</h3>
        {!program.measurements ? <p>برای این برنامه قدیمی، اندازه‌های مستقل ثبت نشده است.</p> :
          <div className="coach-table"><table>
            <thead><tr><th>مشخصه</th><th>این برنامه</th><th>برنامه قبلی</th><th>تغییر</th></tr></thead>
            <tbody>{measurementFields.map(([field, label]) => {
              const current = program.measurements[field];
              const previous = program.previousMeasurements?.[field];
              const difference = current != null && previous != null ? Number(current) - Number(previous) : null;
              return <tr key={field}><th scope="row">{label}</th><td>{current ?? '—'}</td><td>{previous ?? '—'}</td>
                <td dir="ltr">{difference === null ? '—' : (difference > 0 ? '+' : '') + difference.toFixed(2)}</td></tr>;
            })}</tbody>
          </table></div>}
        {program.previousMeasurements && <p>مقایسه با {program.previousMeasurements.programTitle || 'برنامه قبلی'} ثبت‌شده در {new Intl.DateTimeFormat('fa-IR').format(new Date(program.previousMeasurements.measuredAt))}</p>}
        {program.notes && <p style={{ whiteSpace: 'pre-wrap' }}>{program.notes}</p>}
      </details>
      {!program.exercises.length && <p>برای این برنامه جزئیات حرکت ثبت نشده است.</p>}
      {currentWeek && <p className="program-current-week" role="status">
        {currentWeek.finished
          ? 'دوره ' + program.weekCount + ' هفته‌ای به پایان رسیده است. انتخاب خودکار، هفته آخر را نمایش می‌دهد.'
          : 'هفته جاری برنامه شما ' + currentWeek.currentWeek + ' از ' + program.weekCount + ' است.'}
      </p>}
      {program.exercises.length > 0 && <div className="program-filter-toolbar">
        {hasWeeks && <label className="program-day-filter"><span>هفته تمرین</span>
          <span className="program-day-select">
            <select value={week} onChange={event => setWeek(event.target.value)}>
              <option value="auto">خودکار · هفته {currentWeek?.selectedWeek || 1}</option>
              <option value="">همه هفته‌ها</option>
              {Array.from({ length: program.weekCount }, (_, index) => index + 1).map(value =>
                <option key={value} value={value}>هفته {value}</option>)}
            </select>
          </span>
        </label>}
        <label className="program-day-filter"><span>روز تمرین</span>
        <span className="program-day-select">
        <select value={day} onChange={event => setDay(event.target.value)}>
          <option value="">همه روزها</option>
          {weekdays.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        </span>
      </label></div>}
      {(day || selectedWeek) && !visibleExercises.length && <p>برای هفته و روز انتخاب‌شده حرکتی ثبت نشده است.</p>}
      {student && program.status === 'active' && <section className="workout-report workout-session-card">
        <div className="workout-session-heading">
          <span className="workout-session-icon"><InterfaceIcon name="library" /></span>
          <div><h3>ثبت جلسهٔ تمرین</h3><p>ست‌ها رو ثبت کن و در پایان گزارش جلسه‌ات رو ببین.</p></div>
        </div>
        <div className="workout-session-actions">
          {!workout && <button type="button" className="workout-start" onClick={() => setWorkoutDialog('start')}>شروع تمرین <InterfaceIcon name="arrow" /></button>}
          <button type="button" className="workout-help" onClick={() => setWorkoutDialog('help')}><InterfaceIcon name="feedback" />راهنمای ثبت تمرین</button>
        </div>
        {workoutDialog && <WorkoutDialog mode={workoutDialog} onClose={() => setWorkoutDialog(null)}
          onConfirm={() => {
            if (workoutDialog === 'cancel') {
              setWorkout(null);
              setWorkoutError('');
              try { sessionStorage.removeItem('workout:' + id); } catch { /* Draft is cleared in memory. */ }
            } else {
              setWorkoutReport(null);
              setWorkout({ id: crypto.randomUUID(), programId: id, startedAt: Date.now(), sets: [] });
            }
            setWorkoutDialog(null);
          }} />}
        {workoutReport && <WorkoutReport report={workoutReport} />}
        {workoutError && <p role="alert">{workoutError}</p>}
        {workout ? <>
          <p>ست‌های ثبت‌شده {workout.sets.length.toLocaleString('fa-IR')}</p>
          <button type="button" disabled={workoutBusy || !workout.sets.length} onClick={finishWorkout}>
            {workoutBusy ? 'در حال ذخیره…' : 'پایان جلسه و مشاهده گزارش'}
          </button>
          <button type="button" disabled={workoutBusy} onClick={() => setWorkoutDialog('cancel')}>لغو جلسه</button>
        </> : null}
      </section>}
      {student && <div className="student-exercise-list">
        {visibleExercises.map((exercise, index) => {
          if (exercise.superset && visibleExercises.findIndex(item => item.superset === exercise.superset) !== index) return null;
          const members = exercise.superset ? visibleExercises.filter(item => item.superset === exercise.superset) : [exercise];
          const content = <>
            {members.map((member, memberIndex) => <article className="student-exercise" key={member.id}>
              <span className="exercise-index-column" aria-label="شماره حرکت">{(exercise.superset ? memberIndex + 1 : index + 1).toLocaleString('fa-IR')}</span>
              <div className="student-exercise-info">
              <h4>{member.name}</h4>
              <p><bdi dir="ltr" aria-label={member.sets + ' ست، ' + member.repetitions + ' تکرار یا مدت'}>{Number(member.sets).toLocaleString('fa-IR')} × {String(member.repetitions).replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])}</bdi> · {member.restSeconds} ثانیه استراحت</p>
              {member.setLoad && <p>وزنه این مرحله {member.setLoad}</p>}
              {hasWeeks && <p>{member.weeks?.length ? 'هفته ' + member.weeks.join('، ') : 'همه هفته‌ها'}</p>}
              </div>
              {workout && <RecordWorkoutSet exercise={member}
                sets={workout.sets.map((set, index) => ({ ...set, index })).filter(set => set.exerciseId === member.id)}
                disabled={workoutBusy}
                onAdd={set => {
                  if (workout.sets.length >= 500) {
                    setWorkoutError('حداکثر ۵۰۰ ست در هر جلسه قابل ثبت است.');
                    return;
                  }
                  setWorkoutError('');
                  setWorkout(current => ({ ...current, sets: [...current.sets, set] }));
                }}
                onRemove={index => setWorkout(current => ({ ...current, sets: current.sets.filter((_, position) => position !== index) }))}
              />}
              {member.videoUrl && <ExercisePreview url={exerciseVideoUrl(member)} name={member.name} onPlay={() => showExerciseVideo(member)} />}
            </article>)}
          </>;
          return exercise.superset
            ? <details className="student-superset" key={'superset-' + exercise.superset}>
                <summary>{setTypeLabels[exercise.setType || 'super']} {Number(exercise.superset).toLocaleString('fa-IR')} <span>{members.length.toLocaleString('fa-IR')} {exercise.setType === 'drop' ? 'مرحله' : 'حرکت'}</span></summary>
                <div className="student-superset-content">
                  {exercise.setDescription && <p className="set-description" dir="auto">{exercise.setDescription}</p>}
                  {content}
                </div>
              </details>
            : <div className="student-single-exercise" key={exercise.id}>{content}</div>;
        })}
      </div>}
      {!student && program.exercises.length > 0 && <div className="coach-table"><table className="program-exercises-table">
        <thead><tr><th scope="col">حرکت</th>{hasWeeks && <th scope="col">هفته‌های تمرین</th>}<th scope="col">روزهای تمرین</th><th scope="col">ست</th>
          <th scope="col">تکرار / مدت</th><th scope="col">استراحت (ثانیه)</th><th scope="col">ویدئو</th></tr></thead>
        <tbody>{visibleExercises.map((exercise, index) => <tr key={exercise.id}>
          <th scope="row">{exercise.name}{exercise.superset && <span> · {setTypeLabels[exercise.setType || 'super']} {Number(exercise.superset).toLocaleString('fa-IR')}</span>}{exercise.setLoad && <div>{exercise.setLoad}</div>}
            {exercise.superset && exercise.setDescription && visibleExercises.findIndex(item => item.superset === exercise.superset) === index &&
              <p className="set-description" dir="auto">{exercise.setDescription}</p>}
          </th>
          {hasWeeks && <td>{exercise.weeks?.length ? 'هفته ' + exercise.weeks.join('، ') : 'همه هفته‌ها'}</td>}
          <td>{exercise.days?.length ? weekdays.filter(([value]) => exercise.days.includes(value)).map(([, label]) => label).join('، ') : 'تعیین نشده'}</td>
          <td>{exercise.sets}</td><td>{exercise.repetitions}</td><td>{exercise.restSeconds}</td>
          <td>{exercise.videoUrl ? <button type="button" aria-label={'مشاهده ویدئوی ' + exercise.name} onClick={() => showExerciseVideo(exercise)}>مشاهده ویدئو</button> : '—'}</td>
        </tr>)}</tbody>
      </table></div>}
    </>}
    {video && !expired && <VideoModal video={video} onClose={() => setVideo(null)} />}
  </section>;
}
