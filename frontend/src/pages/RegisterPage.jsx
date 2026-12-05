import React, { useState } from 'react';
import { register } from '../api/auth.js';
import { saveSession } from '../utils/authStorage.js';

export default function RegisterPage() {
  const [form, setForm] = useState({ name: '', clubName: '', phone: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const data = await register(form);
      saveSession(data.token, data.user);
      window.location.assign('/admin');
    } catch (error) { setError(error.message); setBusy(false); }
  }
  return <main className="login-page" dir="rtl">
    <section className="brand-panel"><a className="brand-mark" href="/">G</a><div className="brand-copy"><h1>فضای تازه‌ای<br />برای باشگاه شما.</h1><p>شاگردها، مربی‌ها و برنامه‌های تمرینی را در پنل اختصاصی باشگاه کنار هم داشته باشید.</p></div><a className="register-back" href="/">بازگشت به صفحه اصلی ←</a></section>
    <section className="form-panel"><div className="form-shell"><header><span className="section-label">ثبت‌نام باشگاه</span><h2>از اینجا شروع کنید</h2><p>حساب مدیر و فضای اختصاصی باشگاه شما ساخته می‌شود.</p></header>
      <form className="register-form" onSubmit={submit}>
        <fieldset disabled={busy}>
          <label htmlFor="register-name">نام و نام خانوادگی</label><div className="input-wrap"><input id="register-name" autoComplete="name" required minLength={2} maxLength={150} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} /></div>
          <label htmlFor="register-club">نام باشگاه</label><div className="input-wrap"><input id="register-club" autoComplete="organization" required minLength={2} maxLength={150} value={form.clubName} onChange={event => setForm({ ...form, clubName: event.target.value })} /></div>
          <label htmlFor="register-phone">شماره همراه مدیر</label><div className="input-wrap"><input id="register-phone" type="tel" dir="ltr" inputMode="numeric" autoComplete="tel" placeholder="09123456789" required pattern="09[0-9]{9}" maxLength={11} value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value.replace(/[۰-۹٠-٩]/g, digit => String(digit.charCodeAt(0) % 16)) })} /></div>
          <label htmlFor="register-password">رمز عبور</label><div className="input-wrap"><input id="register-password" type="password" dir="ltr" autoComplete="new-password" placeholder="حداقل ۸ کاراکتر" required minLength={8} maxLength={72} value={form.password} onChange={event => setForm({ ...form, password: event.target.value })} /></div>
          {error && <p className="message error" role="alert">{error}</p>}
          <button type="submit" className="submit-button">{busy ? 'در حال ساخت حساب…' : 'ساخت حساب باشگاه ←'}</button>
        </fieldset>
      </form><p className="auth-switch">قبلاً ثبت‌نام کرده‌اید؟ <a href="/login">ورود به حساب</a></p>
    </div></section>
  </main>;
}

