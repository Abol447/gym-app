import React, { useEffect, useId, useRef, useState } from 'react';
import { getExerciseLibrary, addLibraryExercise, updateLibraryExercise, requestMeasurements } from '../api/coach.js';
import { measurementFields, emptyMeasurements } from '../utils/measurementFields.js';
import { weekdays } from '../utils/weekdays.js';
import { todayInPersian, persianDateAfterDays, persianDateToISO } from '../utils/persianDate.js';
import PersianDatePicker from './PersianDatePicker.jsx';
import InterfaceIcon from './InterfaceIcon.jsx';
import { filterExercises, normalizeExerciseName } from '../utils/exerciseName.js';

function ExercisePicker({ library, selectedId, onSelect, loading }) {
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const trigger = useRef(null);
  const panelId = useId();
  const matches = filterExercises(library, search);
  const selected = library.find(item => item.id === selectedId);

  function choose(id) {
    onSelect(id);
    setOpen(false);
    trigger.current.focus();
  }

  return <div className="exercise-picker" onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
      trigger.current.focus();
    }
  }}>
    <button ref={trigger} type="button" className="exercise-picker-trigger" disabled={loading}
      aria-controls={open ? panelId : undefined} aria-expanded={open}
      onClick={() => { setSearch(''); setOpen(!open); }}>
      <span>{selected?.name || 'انتخاب از بانک حرکات'}</span>
      <span className="exercise-picker-chevron"><InterfaceIcon name="chevronDown" /></span>
    </button>
    {open && <div className="exercise-picker-panel" id={panelId}>
      <input type="search" autoFocus aria-label="جست‌وجوی حرکت" placeholder="نام حرکت"
        value={search} onChange={event => setSearch(event.target.value)} onKeyDown={event => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (matches.length) choose(matches[0].id);
        }} />
      {matches.length ? <ul aria-label="حرکت‌ها">{matches.map(item => <li key={item.id}>
        <button type="button" aria-pressed={item.id === selectedId} onClick={() => choose(item.id)}>
          {item.name}{item.videoUrl && <small>دارای ویدئو</small>}
        </button>
      </li>)}</ul> : <p role="status">حرکتی پیدا نشد.</p>}
    </div>}
  </div>;
}

const newExercise = () => ({
  key: crypto.randomUUID(), name: '', sets: 3,
  repetitions: '۱۲', restSeconds: 60, videoUrl: '',
  days: ['sat'],
  weeks: [],
});

export default function ProgramEditor({ students, busy, onSubmit, initialProgram, editing = false }) {
  const sourceStudentAvailable = students.some(student => student.id === initialProgram?.studentId && student.status === 'active');
  const [form, setForm] = useState(() => ({
    studentId: (editing || sourceStudentAvailable ? initialProgram?.studentId : '') || new URLSearchParams(window.location.search).get('studentId') || '',
    title: initialProgram?.title || '', notes: initialProgram?.notes || '',
    validUntil: initialProgram?.validUntil ? todayInPersian(new Date(initialProgram.validUntil + 'T00:00:00Z')) : '',
    exercises: initialProgram?.exercises.length ? initialProgram.exercises.map(exercise => ({
      ...exercise, key: crypto.randomUUID(), videoUrl: exercise.videoUrl || '',
      days: exercise.days?.length ? exercise.days : ['sat'], weeks: exercise.weeks || [],
    })) : [newExercise()],
    measurements: Object.fromEntries(measurementFields.map(([field]) => [field, (editing || sourceStudentAvailable ? initialProgram?.measurements?.[field] : null) ?? ''])),
  }));
  const exerciseList = useRef(null);
  const [selectedDay, setSelectedDay] = useState(initialProgram?.exercises?.[0]?.days?.[0] || 'sat');
  const [error, setError] = useState('');
  const [requestedStudents, setRequestedStudents] = useState([]);
  const [requestBusy, setRequestBusy] = useState(false);
  const [durationDays, setDurationDays] = useState('');
  const weekly = Boolean(initialProgram?.weekCount);
  const [weekCount, setWeekCount] = useState(initialProgram?.weekCount || 4);
  const [library, setLibrary] = useState([]);
  const [libraryError, setLibraryError] = useState('');
  const [libraryLoading, setLibraryLoading] = useState(true);
  const [libraryAttempt, setLibraryAttempt] = useState(0);
  const [savingToBank, setSavingToBank] = useState(false);
  const [libraryNotice, setLibraryNotice] = useState('');
  useEffect(() => {
    const controller = new AbortController();
    setLibraryLoading(true);
    setLibraryError('');
    getExerciseLibrary(controller.signal).then(result => {
      if (!controller.signal.aborted) setLibrary(result.exercises);
    }).catch(error => {
      if (!controller.signal.aborted) setLibraryError(error.message);
    }).finally(() => { if (!controller.signal.aborted) setLibraryLoading(false); });
    return () => controller.abort();
  }, [libraryAttempt]);
  const bankByName = new Map(library.map(exercise => [normalizeExerciseName(exercise.name), exercise]));
  const student = students.find(student => student.id === form.studentId);
  const previousMeasurements = measurementFields.filter(([field]) =>
    student?.[field] != null && String(student[field]).trim() !== '');
  const disabled = busy || savingToBank;
  const change = (field, value) => setForm(current => ({ ...current, [field]: value }));
  function updateExercise(key, field, value) {
    setForm(current => ({ ...current, exercises: current.exercises.map(exercise =>
      exercise.key === key ? { ...exercise, [field]: value } : exercise) }));
  }
  function addSupersetExercise(key) {
    setForm(current => {
      const source = current.exercises.find(exercise => exercise.key === key);
      const used = new Set(current.exercises.map(exercise => exercise.superset).filter(Boolean));
      let group = source.superset || 1;
      while (!source.superset && used.has(group)) group += 1;
      const exercises = current.exercises.map(exercise => exercise.key === key ? { ...exercise, superset: group } : exercise);
      const lastIndex = exercises.findLastIndex(exercise => exercise.superset === group);
      exercises.splice(lastIndex + 1, 0, { ...newExercise(), superset: group, days: [...source.days], weeks: [...source.weeks] });
      return { ...current, exercises };
    });
  }
  function chooseLibraryExercise(key, id) {
    const selected = library.find(exercise => exercise.id === id);
    if (!selected) return;
    setForm(current => ({ ...current, exercises: current.exercises.map(exercise =>
      exercise.key === key ? { ...exercise, name: selected.name, videoUrl: selected.videoUrl } : exercise) }));
  }
  async function saveToBank(exercise) {
    if (disabled) return;
    setSavingToBank(true);
    setLibraryError('');
    setLibraryNotice('');
    try {
      const existing = bankByName.get(normalizeExerciseName(exercise.name));
      const payload = {
        name: exercise.name, videoUrl: exercise.videoUrl,
        revision: existing?.revision,
      };
      const { exercise: saved } = existing ? await updateLibraryExercise(existing.id, payload) : await addLibraryExercise(payload);
      setLibrary(current => existing ? current.map(item => item.id === saved.id ? saved : item) : [...current, saved]);
      setLibraryNotice('حرکت «' + saved.name + '» در بانک ذخیره شد.');
    } catch (error) {
      setLibraryError(error.message);
      setLibraryAttempt(value => value + 1);
    } finally { setSavingToBank(false); }
  }
  return <form className="program-editor" onSubmit={event => {
    event.preventDefault();
    if (!editing && !student?.weight) {
      setError('شاگرد باید ابتدا مشخصات بدنی خود را ثبت کند.');
      return;
    }
    const validUntil = form.validUntil.trim() ? persianDateToISO(form.validUntil) : null;
    if (form.validUntil.trim() && !validUntil) {
      setError('تاریخ شمسی معتبر را با قالب سال/ماه/روز وارد کنید، مثلاً ۱۴۰۵/۰۹/۱۲.');
      return;
    }
    if (form.exercises.some(exercise => !exercise.days.length)) {
      setError('برای هر حرکت، حداقل یک روز از هفته را انتخاب کنید.');
      return;
    }
    setError('');
    onSubmit({ ...form, validUntil, weekCount: weekly ? weekCount : null, revision: editing ? initialProgram?.revision : undefined,
      measurements: Object.fromEntries(Object.entries(form.measurements).map(([field, value]) => [field, value === '' ? null : Number(value)])),
      exercises: form.exercises.map(({ key, ...exercise }) => ({ ...exercise, weeks: weekly ? exercise.weeks : [] })) });
  }}>
    <fieldset disabled={disabled}>
      <legend>مشخصات برنامه</legend>
      <div className="coach-form">
        <label>شاگرد<select required disabled={editing} value={form.studentId} onChange={event => setForm(current => ({
          ...current, studentId: event.target.value,
          measurements: emptyMeasurements(),
        }))}>
          <option value="">انتخاب شاگرد</option>
          {students.filter(student => student.status === 'active' || (editing && student.id === initialProgram?.studentId)).map(student => <option key={student.id} value={student.id}>{student.name}</option>)}
        </select></label>
        <label>عنوان برنامه<input required maxLength={150} minLength={2} value={form.title} onChange={event => change('title', event.target.value)} placeholder="مثلاً برنامه قدرتی ماه اول" /></label>
        <label>تعداد روز اعتبار<input type="number" inputMode="numeric" min={1} step={1} value={durationDays}
          placeholder="مثلاً ۳۰" onChange={event => {
            const value = event.target.value;
            setDurationDays(value);
            change('validUntil', value ? persianDateAfterDays(Number(value)) || '' : '');
          }} /></label>
        <PersianDatePicker value={form.validUntil} disabled={disabled} onChange={value => {
          setDurationDays('');
          change('validUntil', value);
        }} />
      </div>
      {previousMeasurements.length > 0 && <details className="previous-measurements" key={student.id}>
        <summary>آخرین اندازه‌های ثبت‌شده</summary>
        <dl className="student-measurements">
          {previousMeasurements.map(([field, label]) => <div key={field}><dt>{label}</dt><dd>{student[field]}</dd></div>)}
        </dl>
        {student.measuredAt && <p>آخرین اندازه‌گیری {new Intl.DateTimeFormat('fa-IR').format(new Date(student.measuredAt))}</p>}
      </details>}
      {student?.status === 'active' && <div className="previous-measurements">
        {!student.weight && <p>شاگرد هنوز مشخصات بدنی ثبت نکرده است.</p>}
        {student.measurementRequestStatus === 'pending' || requestedStudents.includes(student.id) ? <span>درخواست ارسال شده است.</span> :
          <button type="button" disabled={requestBusy} onClick={async () => {
            setRequestBusy(true);
            try { await requestMeasurements(student.id); setRequestedStudents(current => [...current, student.id]); }
            catch (err) { setError(err.message); }
            finally { setRequestBusy(false); }
          }}>{student.weight ? 'درخواست به‌روزرسانی مشخصات بدنی' : 'درخواست ثبت مشخصات بدنی'}</button>}
      </div>}
      <label>توضیحات برنامه<textarea maxLength={5000} value={form.notes} onChange={event => change('notes', event.target.value)} /></label>
    </fieldset>
    <fieldset disabled={disabled}>
      <legend>حرکات برنامه</legend>
      <div className="program-day-tabs" aria-label="روز تمرین">
        {weekdays.map(([day, label]) => <button key={day} type="button" aria-pressed={selectedDay === day} onClick={() => setSelectedDay(day)}>
          {label} <span>({form.exercises.filter(exercise => exercise.days.includes(day)).length.toLocaleString('fa-IR')})</span>
        </button>)}
      </div>
      <div className="exercise-library-bar">
        {libraryLoading && <span role="status">در حال دریافت بانک حرکات…</span>}
      </div>
      {libraryError && <p className="coach-feedback" role="alert">{libraryError}
        <button type="button" onClick={() => setLibraryAttempt(value => value + 1)}>بارگذاری بانک</button></p>}
      {libraryNotice && <p role="status">{libraryNotice}</p>}
      {weekly && <div className="weekly-program-settings">
        <label>تعداد هفته‌ها<select value={weekCount} onChange={event => {
          const count = Number(event.target.value);
          if (form.exercises.some(exercise => exercise.weeks.some(week => week > count))) {
            setError('ابتدا انتخاب هفته‌های بالاتر را از حرکات بردارید.');
            return;
          }
          setError('');
          setWeekCount(count);
        }}>
          {Array.from({ length: 52 }, (_, index) => index + 1).map(week =>
            <option key={week} value={week}>{week} هفته</option>)}
        </select></label>
        <p>برای هر حرکت، هفته‌های اجرای آن را انتخاب کنید. حرکات «همه هفته‌ها» در تمام دوره تکرار می‌شوند.</p>
      </div>}
      <div ref={exerciseList}>
      {form.exercises.map((exercise, index) => {
        if (exercise.superset && form.exercises.findIndex(item => item.superset === exercise.superset) !== index) return null;
        const members = exercise.superset ? form.exercises.filter(item => item.superset === exercise.superset) : [exercise];
        return <div key={exercise.key} hidden={!members.some(item => item.days.includes(selectedDay))} className={exercise.superset ? 'superset-group' : undefined}>
        {exercise.superset && <>
          <strong>سوپرست {Number(exercise.superset).toLocaleString('fa-IR')}</strong>
        </>}
        {members.map(member => {
          const exercise = member;
          const index = form.exercises.indexOf(member);
          return <details open hidden={!exercise.days.includes(selectedDay)} key={exercise.key} className="exercise-editor"
        onInvalidCapture={event => { setSelectedDay(exercise.days[0]); event.currentTarget.open = true; }}>
        <summary>حرکت {Number(index + 1).toLocaleString('fa-IR')}{exercise.name && ` · ${exercise.name}`}{exercise.superset && ` · سوپرست ${Number(exercise.superset).toLocaleString('fa-IR')}`}</summary>
        <div className="coach-title">
          <button className="exercise-remove" type="button" aria-label="حذف حرکت" title="حذف حرکت" disabled={form.exercises.length === 1} onClick={() => change('exercises', form.exercises.filter(item => item.key !== exercise.key))}><InterfaceIcon name="close" /></button>
        </div>
        <div className="exercise-library-choice">
          <ExercisePicker library={library} loading={libraryLoading}
            selectedId={bankByName.get(normalizeExerciseName(exercise.name))?.videoUrl === exercise.videoUrl
              ? bankByName.get(normalizeExerciseName(exercise.name))?.id || '' : ''}
            onSelect={id => chooseLibraryExercise(exercise.key, id)} />
          {bankByName.has(normalizeExerciseName(exercise.name)) ? <>
            <span>این حرکت در بانک موجود است.</span>
            {bankByName.get(normalizeExerciseName(exercise.name)).canEdit && (bankByName.get(normalizeExerciseName(exercise.name)).videoUrl !== exercise.videoUrl) &&
              <button type="button" onClick={() => saveToBank(exercise)}>ثبت تغییرات در بانک</button>}
          </> :
            <button type="button" disabled={libraryLoading || Boolean(libraryError) || !normalizeExerciseName(exercise.name)}
              onClick={() => saveToBank(exercise)}>افزودن این حرکت به بانک</button>}
        </div>
        {weekly && <fieldset className="exercise-weekdays">
          <legend>هفته‌های اجرای این حرکت</legend>
          <div>
            <label><input type="checkbox" checked={exercise.weeks.length === 0}
              onChange={() => updateExercise(exercise.key, 'weeks', [])} />همه هفته‌ها</label>
            {Array.from({ length: weekCount }, (_, index) => index + 1).map(week => <label key={week}>
              <input type="checkbox" checked={exercise.weeks.includes(week)} onChange={event => updateExercise(exercise.key, 'weeks',
                event.target.checked ? [...exercise.weeks, week] : exercise.weeks.filter(value => value !== week))} />
              هفته {week}
            </label>)}
          </div>
        </fieldset>}
        <div className="coach-form">
          <label>نام حرکت<input required maxLength={150} value={exercise.name} onChange={event => updateExercise(exercise.key, 'name', event.target.value)} /></label>
          <label>تعداد ست<input required type="number" min={1} max={100} value={exercise.sets} onChange={event => updateExercise(exercise.key, 'sets', event.target.value)} /></label>
          <label>تکرار / مدت<input required maxLength={100} value={exercise.repetitions} onChange={event => updateExercise(exercise.key, 'repetitions', event.target.value)} placeholder="۱۲ یا ۳۰ ثانیه" /></label>
          <label>استراحت (ثانیه)<input required type="number" min={0} max={3600} value={exercise.restSeconds} onChange={event => updateExercise(exercise.key, 'restSeconds', event.target.value)} /></label>
        </div>
      </details>})}
      <button type="button" disabled={form.exercises.length >= 100} onClick={() => addSupersetExercise(exercise.key)}>+ افزودن حرکت به سوپرست</button>
      </div>})}
      </div>
      {!form.exercises.some(exercise => exercise.days.includes(selectedDay)) && <p>برای این روز حرکتی اضافه نشده است.</p>}
      <button type="button" disabled={form.exercises.length >= 100} onClick={() => {
        for (const card of exerciseList.current.querySelectorAll('details.exercise-editor')) card.open = false;
        const previous = form.exercises.filter(exercise => exercise.days.includes(selectedDay)).at(-1);
        change('exercises', [...form.exercises, {
          ...newExercise(), days: [selectedDay], weeks: [...(previous?.weeks || [])],
        }]);
      }}>+ افزودن حرکت</button>
    </fieldset>
    {error && <p className="coach-feedback" role="alert">{error}</p>}
    <button className="coach-primary" type="submit" disabled={disabled}>{busy ? 'در حال ذخیره…' : editing ? 'ذخیره تغییرات برنامه' : 'ثبت و فعال‌سازی برنامه'}</button>
  </form>;
}

