import React, { useEffect, useState } from 'react';
import { getCoachStudents, assignStudent } from '../../api/coaches.js';

export default function CoachStudentsModal({ coach, onClose, onChanged }) {
  const [students, setStudents] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    getCoachStudents(coach.id).then(result => { if (active) setStudents(result.students); })
      .catch(error => { if (active) setError(error.message); });
    const handleKey = event => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => { active = false; document.removeEventListener('keydown', handleKey); };
  }, [coach.id]);

  async function toggle(student) {
    setBusy(true);
    setError('');
    try {
      await assignStudent(coach.id, student.id, !student.assigned);
      setStudents(current => current.map(item => item.id === student.id ? { ...item, assigned: !student.assigned } : item));
      onChanged();
    } catch (error) {
      setError(error.message);
    } finally { setBusy(false); }
  }

  return <div className="modal-backdrop">
    <section className="member-modal coach-students-modal" role="dialog" aria-modal="true" aria-labelledby="coach-students-title">
      <div className="modal-title">
        <h3 id="coach-students-title">شاگردان {coach.name}</h3>
        <button type="button" onClick={onClose} aria-label="بستن">×</button>
      </div>
      <label>جست‌وجوی شاگرد
        <input autoFocus value={search} onChange={event => setSearch(event.target.value)} placeholder="نام یا شماره همراه" />
      </label>
      {error && <p className="modal-error" role="alert">{error}</p>}
      {!students && !error && <p role="status">در حال دریافت شاگردان…</p>}
      {students?.length === 0 && <p>ابتدا از بخش اعضا، شاگرد ثبت کنید.</p>}
      <div className="coach-students-list">
        {students?.filter(student => (student.name + student.mobile).includes(search.trim())).map(student =>
          <div className="coach-student-row" key={student.id}>
            <span className="coach-student-name" title={student.name}>{student.name}{student.status !== 'active' && ' (غیرفعال)'}</span>
            <bdi className="coach-student-mobile">{student.mobile}</bdi>
            <button className={student.assigned ? 'student-unassign' : 'student-assign'} type="button"
              aria-label={(student.assigned ? 'حذف از شاگردان مربی ' : 'افزودن به مربی ') + student.name}
              disabled={busy || (!student.assigned && (student.status !== 'active' || coach.status !== 'active'))} onClick={() => toggle(student)}>
              {student.assigned ? 'حذف از شاگردان مربی' : 'افزودن به مربی'}
            </button>
          </div>)}
      </div>
    </section>
  </div>;
}
