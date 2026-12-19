import PasswordInput from '../components/PasswordInput.jsx';
import React, { useState } from 'react';
import { register } from '../api/auth.js';
import { saveSession } from '../utils/authStorage.js';

export default function RegisterPage() {
  const [form, setForm] = useState(() => ({ name: '', phone: '', password: '', trialCode: new URLSearchParams(location.search).get('code') || '' }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await register(form);
      if (!data.token) {
        setNotice(data.message);
        return;
      }
      saveSession(data.token, data.user);
      window.location.assign('/coach');
    } catch (error) { setError(error.message); setBusy(false); }
  }
  return <main className="login-page" dir="rtl">
    <section className="brand-panel"><a className="brand-mark" href="/" aria-label="صفحه اصلی"><img className="gym-logo" src="/brand-logo.jpeg" alt="" /></a><div className="brand-copy"><h1>فضای تازه‌ای<br />برای مربی‌گری شما.</h1><p>شاگردها و برنامه‌های تمرینی را در پنل اختصاصی خود مدیریت کنید.</p></div><a className="register-back" href="/">بازگشت به صفحه اصلی ←</a></section>
    <section className="form-panel"><div className="form-shell"><header><span className="section-label">ثبت‌نام مربی</span><h2>از اینجا شروع کنید</h2><p>حساب مربی و پنل مدیریت شاگردان شما ساخته می‌شود.</p></header>
      {notice ? <p role="status">{notice}</p> : <form className="register-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <label htmlFor="register-name">نام و نام خانوادگی</label><div className="input-wrap"><input id="register-name" autoComplete="name" required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></div>
          <label htmlFor="register-phone">شماره همراه</label><div className="input-wrap"><input id="register-phone" type="tel" dir="ltr" inputMode="numeric" autoComplete="tel" placeholder="09123456789" required pattern="09[0-9]{9}" maxLength={11} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)) })} /></div>
          <label htmlFor="register-password">رمز عبور</label><PasswordInput id="register-password" autoComplete="new-password" placeholder="۴ رقم" required pattern="[0-9]{4}" inputMode="numeric" maxLength={4} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} />
          <label htmlFor="register-trial">کد اعتبار رایگان (اختیاری)</label>
          <div className="input-wrap"><input id="register-trial" dir="ltr" maxLength={50} value={form.trialCode}
            onChange={event => setForm({ ...form, trialCode: event.target.value })} /></div>
          {error && <p className="message error" role="alert">{error}</p>}
          <button type="submit" className="submit-button">{busy ? 'در حال ساخت حساب…' : 'ساخت حساب مربی ←'}</button>
        </fieldset>
      </form>}<p className="auth-switch"><a href="/login">ورود به حساب</a></p>
    </div></section>
  </main>;
}



