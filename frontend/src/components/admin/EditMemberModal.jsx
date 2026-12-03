import React, { useEffect, useRef, useState } from 'react';
import { getMember, updateMember } from '../../api/members.js';

export default function EditMemberModal({ memberId, onClose, onSaved }) {
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const dialog = useRef(null);
  useEffect(() => {
    let active = true;
    const previousFocus = document.activeElement;
    getMember(memberId).then(({ member }) => {
      if (!active) return;
      setForm({ name: member.name, mobile: member.mobile, status: member.status });
    }).catch(error => { if (active) setError(error.message); });
    dialog.current.showModal();
    return () => { active = false; previousFocus?.focus(); };
  }, [memberId]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await updateMember(memberId, form);
      setSaved(true);
      onSaved();
    } catch (error) { setError(error.message); }
    finally { setSaving(false); }
  }
  return <dialog ref={dialog} className="member-modal edit-member-dialog" aria-labelledby="edit-member-title" onCancel={event => {
    event.preventDefault();
    if (!saving) onClose();
  }}>
    <div className="modal-title">
      <h3 id="edit-member-title">ویرایش مشخصات شاگرد</h3>
      <button type="button" disabled={saving} onClick={onClose} aria-label="بستن">×</button>
    </div>
    {error && <p className="modal-error" role="alert">{error}</p>}
    {saved && <p role="status">مشخصات شاگرد ذخیره شد.</p>}
    {!form && !error && <p role="status">در حال دریافت مشخصات…</p>}
    {form && <form onSubmit={submit} onChange={() => setSaved(false)}>
      <fieldset disabled={saving}>
        <legend>اطلاعات حساب</legend>
        <label>نام و نام خانوادگی<input autoFocus required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></label>
        <label>شماره همراه<input required dir="ltr" type="tel" maxLength={11} value={form.mobile} onChange={event => setForm({ ...form, mobile: event.target.value })} /></label>
        <label>وضعیت<select value={form.status} onChange={event => setForm({ ...form, status: event.target.value })}>
          <option value="active">فعال</option><option value="inactive">غیرفعال</option><option value="blocked">مسدود</option>
        </select></label>
      </fieldset>
      <div className="modal-actions">
        <button type="button" disabled={saving} onClick={onClose}>بستن</button>
        <button type="submit" disabled={saving}>{saving ? 'در حال ذخیره…' : 'ذخیره مشخصات'}</button>
      </div>
    </form>}
  </dialog>;
}
