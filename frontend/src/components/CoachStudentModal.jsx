import React, { useEffect, useRef, useState } from 'react';
import { addCoachStudent, updateCoachStudent } from '../api/coach.js';

export default function CoachStudentModal({ student, onClose, onSaved }) {
  const [form, setForm] = useState({ name: student?.name || '', mobile: student?.mobile || '', status: student?.status || 'active' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    dialog.current.showModal();
    return () => previous?.focus();
  }, []);
  async function submit(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {

      if (student) await updateCoachStudent(student.id, form);
      else await addCoachStudent({ name: form.name, mobile: form.mobile });
      onSaved();
    } catch (error) { setError(error.message); setBusy(false); }
  }
  return <dialog ref={dialog} className="program-video-modal" dir="rtl" aria-labelledby="student-modal-title" onCancel={event => { if (busy) event.preventDefault(); else onClose(); }}>
    <div className="coach-title"><h2 id="student-modal-title">{student ? 'ویرایش شاگرد' : 'افزودن شاگرد'}</h2><button type="button" disabled={busy} onClick={onClose}>بستن</button></div>
    <form className="program-editor" onSubmit={submit}><fieldset disabled={busy}>
      <label>نام و نام خانوادگی<input required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
      <label>شماره همراه<input type="tel" dir="ltr" required pattern="09[0-9]{9}" maxLength={11} value={form.mobile} onChange={event => setForm({ ...form, mobile: event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)) })} /></label>
      {student ? <label>وضعیت<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}><option value="active">فعال</option><option value="inactive">غیرفعال</option><option value="blocked">مسدود</option></select></label> : <p>رمز اولیه به شماره شاگرد پیامک می‌شود.</p>}
      {error && <p className="coach-feedback" role="alert">{error}</p>}
      <button className="coach-primary" type="submit">{busy ? 'در حال ذخیره…' : 'ذخیره شاگرد'}</button>
    </fieldset></form>
  </dialog>;
}
