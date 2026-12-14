import React, { useState } from 'react';
import { recoverPassword } from '../api/auth.js';
import SuccessToast from '../components/SuccessToast.jsx';

export default function ForgotPasswordPage() {
  const [phone, setPhone] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await recoverPassword({ phone });
      setNotice(result.message);
      setDone(true);
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <main className="coach-panel" dir="rtl"><div className="coach-content">
    <section className="coach-card">
      <h1>بازیابی رمز عبور</h1>
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {error && <p role="alert">{error}</p>}
      {!done && <form className="program-editor" onSubmit={submit}><fieldset disabled={busy}>
        <label>شماره همراه<input type="tel" dir="ltr" required pattern="09[0-9]{9}" maxLength={11} autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)))} /></label>
        <div className="coach-actions">
          <button className="coach-primary" type="submit">{busy ? 'در حال انجام…' : 'دریافت رمز جدید'}</button>
        </div>
      </fieldset></form>}
      <a href="/login">بازگشت به ورود</a>
    </section>
  </div></main>;
}
