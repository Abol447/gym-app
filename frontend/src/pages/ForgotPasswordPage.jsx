import PasswordInput from '../components/PasswordInput.jsx';
import React, { useState } from 'react';
import { recoverPassword } from '../api/auth.js';
import SuccessToast from '../components/SuccessToast.jsx';

export default function ForgotPasswordPage() {
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState(() => new URLSearchParams(window.location.search).has('reset') ? 'code' : 'phone');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const result = await recoverPassword(step === 'phone' ? { phone } : { phone, code: code.trim(), password });
      setNotice(result.message);
      setStep(step === 'phone' ? 'code' : 'done');
    } catch (error) { setError(error.message); }
    finally { setBusy(false); }
  }

  return <main className="coach-panel" dir="rtl"><div className="coach-content">
    <section className="coach-card">
      <h1>بازیابی رمز عبور</h1>
      {notice && <SuccessToast key={notice}>{notice}</SuccessToast>}
      {error && <p role="alert">{error}</p>}
      {step !== 'done' && <form className="program-editor" onSubmit={submit}><fieldset disabled={busy}>
        <label>شماره همراه<input type="tel" dir="ltr" required pattern="09[0-9]{9}" maxLength={11} autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)))} /></label>
        {step === 'code' && <>
          <label>کد پیامک‌شده<input dir="ltr" required pattern="[a-fA-F0-9]{24}" autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value.trim())} /></label>
          <label>رمز جدید<PasswordInput required pattern="[0-9]{4}" inputMode="numeric" maxLength={4} autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} /></label>
        </>}
        <div className="coach-actions">
          <button className="coach-primary" type="submit">{busy ? 'در حال انجام…' : step === 'phone' ? 'دریافت کد پیامکی' : 'ثبت رمز جدید'}</button>
          {step === 'code' && <button type="button" onClick={() => { setStep('phone'); setNotice(''); setError(''); setCode(''); }}>بازگشت یا ارسال دوباره</button>}
        </div>
      </fieldset></form>}
      <a href="/login">بازگشت به ورود</a>
    </section>
  </div></main>;
}
