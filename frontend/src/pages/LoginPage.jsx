import PasswordInput from '../components/PasswordInput.jsx';
import InterfaceIcon from '../components/InterfaceIcon.jsx';
import React, { useState } from 'react';
import { login } from '../api/auth.js';
import { saveSession } from '../utils/authStorage.js';

const normalizeDigits = value => value.replace(/[۰-۹٠-٩]/g, digit =>
  String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));

export default function LoginPage() {
  const [form, setForm] = useState({ phone: '', password: '' });
  const [status, setStatus] = useState({ loading: false, error: '', success: '' });
  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setStatus({ loading: false, error: '', success: '' });
  }
  async function handleSubmit(event) {
    event.preventDefault(); setStatus({ loading: true, error: '', success: '' });
    try {
      const data = await login({ phone: normalizeDigits(form.phone), password: normalizeDigits(form.password) });
      saveSession(data.token, data.user);
      setStatus({ loading: false, error: '', success: `خوش آمدید، ${data.user.name}` });
      const destination = data.user.role?.name === 'superadmin' ? '/platform' : data.user.role?.name === 'admin'
        ? '/admin'
        : data.user.role?.name === 'coach'
          ? '/coach'
          : '/student';
      window.location.assign(destination);
    } catch (error) { setStatus({ loading: false, error: error.message, success: '' }); }
  }
  return <main className="login-page">
    <section className="brand-panel"><a className="brand-mark" href="/" aria-label="صفحه اصلی"><img className="gym-logo" src="/brand-logo.jpeg" alt="" /></a><div className="brand-copy"><span className="eyebrow">GYM MANAGEMENT</span><h1>شاگردهایت را<br />همراهی کن.</h1><p>شاگردها، برنامه‌های تمرینی و روند پیشرفت؛ همه در پنل شما.</p></div><div className="decorative-number">01</div></section>
    <section className="form-panel"><div className="form-shell"><a className="mobile-brand" href="/"><img className="gym-logo" src="/brand-logo.jpeg" alt="" /> مربی من</a><header><span className="section-label">ورود به پنل</span><h2>سلام، خوش آمدید</h2><p>برای ادامه اطلاعات حساب خود را وارد کنید.</p></header>
      <form onSubmit={handleSubmit} noValidate><label htmlFor="phone">شماره همراه</label><div className="input-wrap"><input id="phone" name="phone" type="tel" inputMode="numeric" dir="ltr" placeholder="0912 345 6789" value={form.phone} onChange={handleChange} maxLength="11" required /><span className="input-icon"><InterfaceIcon name="phone" /></span></div><div className="label-row"><label htmlFor="password">رمز عبور</label><a className="text-button" href="/forgot-password">فراموش کرده‌اید؟</a></div><PasswordInput id="password" name="password" autoComplete="current-password" placeholder="رمز عبور" value={form.password} onChange={handleChange} required />{status.error && <p className="message error">{status.error}</p>}{status.success && <p className="message success">{status.success}</p>}<button className="submit-button" type="submit" disabled={status.loading}>{status.loading ? 'در حال ورود…' : 'ورود به حساب'} <InterfaceIcon name="arrow" /></button></form><p className="auth-switch">هنوز حساب مربی ندارید؟ <a href="/register">ساخت حساب مربی</a></p>
    </div></section>
  </main>;
}




