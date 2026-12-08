import React, { useEffect, useRef, useState } from 'react';
import { changePassword } from '../api/auth.js';
import SuccessToast from './SuccessToast.jsx';

const normalizePin = value => value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16));

export default function ChangePassword({ onClose }) {
  const dialog = useRef(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const element = dialog.current;
    const previous = document.activeElement;
    element.showModal();
    return () => { element.close(); previous?.focus(); };
  }, []);

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const newPassword = normalizePin(values.get('newPassword'));
    setError('');
    setMessage('');
    if (newPassword !== normalizePin(values.get('confirmation'))) {
      setError('تکرار رمز جدید یکسان نیست.');
      return;
    }
    setBusy(true);
    try {
      const result = await changePassword({ currentPassword: values.get('currentPassword'), newPassword });
      form.reset();
      setMessage(result.message);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="program-video-modal password-dialog" aria-labelledby="password-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="coach-title"><h2 id="password-title">تغییر رمز عبور</h2><button type="button" disabled={busy} onClick={onClose}>بستن</button></div>
    <form className="program-editor" onSubmit={submit}><fieldset disabled={busy}>
      <label>رمز فعلی<input name="currentPassword" type="password" dir="ltr" autoComplete="current-password" required maxLength={72} /></label>
      <label>رمز جدید (۴ رقم)<input name="newPassword" type="password" dir="ltr" inputMode="numeric" autoComplete="new-password" required pattern="[0-9۰-۹٠-٩]{4}" maxLength={4} /></label>
      <label>تکرار رمز جدید<input name="confirmation" type="password" dir="ltr" inputMode="numeric" autoComplete="new-password" required pattern="[0-9۰-۹٠-٩]{4}" maxLength={4} /></label>
      {error && <p className="coach-feedback" role="alert">{error}</p>}
      {message && <SuccessToast key={message}>{message}</SuccessToast>}
      <button className="coach-primary" type="submit">{busy ? 'در حال ذخیره…' : 'تغییر رمز'}</button>
    </fieldset></form>
  </dialog>;
}
