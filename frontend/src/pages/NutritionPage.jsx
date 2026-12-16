import React, { useEffect, useState } from 'react';
import { getCoachDashboard } from '../api/coach.js';
import NutritionEditor from '../components/NutritionEditor.jsx';
import DashboardBackLink from '../components/DashboardBackLink.jsx';

export default function NutritionPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const params = new URLSearchParams(window.location.search);
  const [studentId, setStudentId] = useState(params.get('studentId') || '');
  const copying = params.has('copy');

  useEffect(() => {
    const controller = new AbortController();
    getCoachDashboard(controller.signal).then(setData).catch(error => {
      if (!controller.signal.aborted) setError(error.message);
    });
    return () => controller.abort();
  }, []);

  const students = data?.eligibleStudents || [];
  const student = students.find(item => item.id === studentId && item.status === 'active');
  const copyMeals = copying ? data?.nutritionPlans?.find(plan => plan.studentId === studentId)?.meals : undefined;
  const recipients = students.filter(item => item.status === 'active' &&
    !data?.nutritionPlans?.some(plan => plan.studentId === item.id));
  const chooser = data && !copying && <label>شاگرد
    <select required value={student?.id || ''} onChange={event => {
      if (student && !window.confirm('شاگرد عوض شود؟ تغییرات ذخیره‌نشده این فرم کنار گذاشته می‌شوند.')) return;
      setStudentId(event.target.value);
    }}>
      <option value="">انتخاب شاگرد</option>
      {students.filter(item => item.status === 'active').map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </label>;
  if (data && (!copying || (student && copyMeals))) return <NutritionEditor key={student?.id || 'new'} student={student} copyMeals={copyMeals}
    chooser={chooser} recipients={recipients} onClose={() => window.location.assign('/coach')} />;

  return <main className="coach-panel"><div className="coach-content">
    <DashboardBackLink />
    {chooser || <p role={error || data ? 'alert' : 'status'}>{error || (data ? 'شاگرد یا برنامه غذایی پیدا نشد.' : 'در حال دریافت اطلاعات…')}</p>}
  </div></main>;
}
