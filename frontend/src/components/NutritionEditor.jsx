import React, { useEffect, useState } from 'react';
import { getNutritionPlan, saveNutritionPlan } from '../api/coach.js';

import { weekdays } from '../utils/weekdays.js';
import DashboardBackLink from './DashboardBackLink.jsx';

const newMeal = day => ({ key: crypto.randomUUID(), title: '', instructions: '', day });
const mealTitles = [
  'ناشتا', 'صبحانه', 'میان‌وعده صبح', 'قبل از ناهار', 'ناهار',
  'عصرانه', 'قبل از تمرین', 'بعد از تمرین', 'شام', 'قبل از خواب',
];

export default function NutritionEditor({ student, onClose, copyMeals, chooser, recipients = [] }) {
  const [day, setDay] = useState('sat');
  const [meals, setMeals] = useState([]);
  const [title, setTitle] = useState('');
  const [openMeal, setOpenMeal] = useState(null);
  const [validityDays, setValidityDays] = useState('');
  const [recipient, setRecipient] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (copyMeals) {
      setMeals(copyMeals.map(meal => ({ ...newMeal(), ...meal })));
      return;
    }
    if (!student) {
      setMeals([newMeal('sat')]);
      return;
    }
    const controller = new AbortController();
    getNutritionPlan(student.id, controller.signal).then(result => {
      if (controller.signal.aborted) return;
      setMeals(result.meals.length ? result.meals.map(meal => ({ ...newMeal(), ...meal })) : [newMeal('sat')]);
      setValidityDays(result.remainingDays || '');
      setTitle(result.title || '');
    }).catch(error => { if (!controller.signal.aborted) setError(error.message); });
    return () => controller.abort();
  }, [student?.id, copyMeals]);

  function updateMeal(key, field, value) {
    setMeals(current => current.map(meal => meal.key === key ? { ...meal, [field]: value } : meal));
  }

  async function submit(event) {
    event.preventDefault();
    const incomplete = meals.find(meal => !meal.title.trim() || !meal.instructions.trim());
    if (incomplete) {
      if (incomplete.day) setDay(incomplete.day);
      setOpenMeal(incomplete.key);
      setError('عنوان و دستور مصرف وعده را کامل کنید.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await saveNutritionPlan(copyMeals ? recipient : student.id, meals.map(({ title, instructions, day }) => ({ title, instructions, day })), Number(validityDays), title);
      onClose(true);
    } catch (error) {
      setError(error.message);
    } finally { setBusy(false); }
  }

  return <main className="coach-panel nutrition-editor-page"><div className="coach-content"><section className="coach-card">
    <div className="coach-title">
      <h2 id="nutrition-editor-title">{copyMeals ? 'کپی برنامه غذایی' : student ? 'برنامه غذایی ' + student.name : 'ایجاد برنامه غذایی'}</h2>
      <DashboardBackLink />
    </div>
    {error && <p className="coach-feedback" role="alert">{error}</p>}
    {!meals.length && !error && <p role="status">در حال دریافت برنامه غذایی…</p>}
    {meals.length > 0 && <form className="program-editor" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>مشخصات برنامه</legend>
        <div className="coach-form">{chooser}</div>
        <label>نام برنامه غذایی<input required maxLength={150} value={title} onChange={event => setTitle(event.target.value)} /></label>
        {copyMeals && <label>شاگرد مقصد<select required value={recipient} onChange={event => setRecipient(event.target.value)}>
          <option value="">انتخاب شاگرد</option>
          {recipients.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>}
        <label>تعداد روزهای اعتبار<input required type="number" min={1} max={3650} step={1} value={validityDays} onChange={event => setValidityDays(event.target.value)} /></label>
        <div className="program-day-tabs" role="group" aria-label="روز برنامه غذایی">
          {weekdays.map(([value, label]) => <button type="button" key={value} aria-pressed={day === value} onClick={() => { setDay(value); setOpenMeal(null); }}>{label}</button>)}
        </div>
        {meals.filter(meal => !meal.day || meal.day === day).map(meal => <div className="nutrition-meal" key={meal.key}>
          <button type="button" aria-expanded={openMeal === meal.key} onClick={() => setOpenMeal(current => current === meal.key ? null : meal.key)}>
            {meal.title || 'وعده جدید'}
          </button>
          {openMeal === meal.key && <div>
          {!meal.day && <strong>مشترک برای همه روزها</strong>}
          <label>وعده‌های رایج
            <select value="" onChange={event => updateMeal(meal.key, 'title', event.target.value)}>
              <option value="" disabled>انتخاب وعده</option>
              {mealTitles.map(title => <option key={title} value={title}>{title}</option>)}
            </select>
          </label>
          <label>عنوان وعده<input required maxLength={100} placeholder="عنوان دلخواه را بنویسید" value={meal.title} onChange={event => updateMeal(meal.key, 'title', event.target.value)} /></label>
          <label>مواد غذایی، مقدار و دستور مصرف<textarea required maxLength={2000} value={meal.instructions} onChange={event => updateMeal(meal.key, 'instructions', event.target.value)} /></label>
          <button type="button" disabled={meals.length === 1} onClick={() => setMeals(current => current.filter(item => item.key !== meal.key))}>حذف وعده</button>
          </div>}
        </div>)}
        <div className="coach-actions">
          <button type="button" disabled={meals.length >= 84 || meals.filter(meal => meal.day === day).length >= 12} onClick={() => {
            const meal = newMeal(day);
            setMeals(current => [...current, meal]);
            setOpenMeal(meal.key);
          }}>افزودن وعده</button>
          <button type="submit" className="coach-primary">{busy ? 'در حال ذخیره…' : 'ذخیره برنامه غذایی'}</button>
        </div>
      </fieldset>
    </form>}
  </section></div></main>;
}
