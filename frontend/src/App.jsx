import React, { useState } from 'react';
import { login } from './api/auth.js';

export default function App() {
  const [form, setForm] = useState({ phone: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [status, setStatus] = useState({ loading: false, error: '', success: '' });

  function handleChange(event) {
    setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
    setStatus({ loading: false, error: '', success: '' });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setStatus({ loading: true, error: '', success: '' });
    try {
      const data = await login(form);
      localStorage.setItem('gym_token', data.token);
      localStorage.setItem('gym_user', JSON.stringify(data.user));
      setStatus({ loading: false, error: '', success: `خوش آمدید، ${data.user.name}` });
    } catch (error) {
      setStatus({ loading: false, error: error.message, success: '' });
    }
  }

  return (
    <main className="login-page">
      <section className="brand-panel" aria-label="معرفی سامانه">
        <div className="brand-mark" aria-hidden="true">G</div>
        <div className="brand-copy">
          <span className="eyebrow">GYM MANAGEMENT</span>
          <h1>باشگاهت را<br />هوشمند مدیریت کن.</h1>
          <p>اعضا، مربی‌ها و برنامه‌های تمرینی؛ همه در یک جای ساده و منظم.</p>
        </div>
        <div className="decorative-number">01</div>
      </section>

      <section className="form-panel">
        <div className="form-shell">
          <div className="mobile-brand"><span>G</span> باشگاه من</div>
          <header>
            <span className="section-label">ورود به پنل</span>
            <h2>سلام، خوش آمدید</h2>
            <p>برای ادامه اطلاعات حساب خود را وارد کنید.</p>
          </header>

          <form onSubmit={handleSubmit} noValidate>
            <label htmlFor="phone">شماره همراه</label>
            <div className="input-wrap">
              <input id="phone" name="phone" type="tel" inputMode="numeric" dir="ltr"
                placeholder="0912 345 6789" value={form.phone} onChange={handleChange}
                maxLength="11" autoComplete="tel" required />
              <span className="input-icon" aria-hidden="true">⌕</span>
            </div>

            <div className="label-row">
              <label htmlFor="password">رمز عبور</label>
              <button className="text-button" type="button">فراموش کرده‌اید؟</button>
            </div>
            <div className="input-wrap">
              <input id="password" name="password" type={showPassword ? 'text' : 'password'}
                dir="ltr" placeholder="حداقل ۸ کاراکتر" value={form.password}
                onChange={handleChange} autoComplete="current-password" required />
              <button className="password-toggle" type="button"
                onClick={() => setShowPassword((visible) => !visible)}
                aria-label={showPassword ? 'پنهان کردن رمز' : 'نمایش رمز'}>
                {showPassword ? '◉' : '○'}
              </button>
            </div>

            {status.error && <p className="message error" role="alert">{status.error}</p>}
            {status.success && <p className="message success" role="status">{status.success}</p>}
            <button className="submit-button" type="submit" disabled={status.loading}>
              {status.loading ? 'در حال ورود…' : 'ورود به حساب'}
              {!status.loading && <span aria-hidden="true">←</span>}
            </button>
          </form>
          <p className="demo-hint">حساب آزمایشی: <bdi>09123456789</bdi> / <bdi>12345678</bdi></p>
        </div>
      </section>
    </main>
  );
}

