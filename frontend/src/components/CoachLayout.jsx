import React, { useState } from 'react';
import ChangePassword from './ChangePassword.jsx';
import { clearSession } from '../utils/authStorage.js';
import './CoachLayout.css';

const links = [
  ['⌂', 'داشبورد', '/coach'],
  ['＋', 'ایجاد برنامه', '/coach/programs/new'],
  ['▦', 'بانک حرکات', '/coach/exercises'],
  ['▥', 'گزارش‌ها', '/coach/reports'],
];

export default function CoachLayout({ children, user }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  return <div className="coach-shell" dir="rtl">
    <aside className="coach-sidebar">
      <a className="coach-sidebar-brand" href="/coach"><img src="/gym-logo.png" alt="" /><span>مربی من<small>پنل مربی</small></span></a>
      <nav aria-label="منوی مربی">{links.map(([icon, label, href]) => {
        const active = path === href || (href === '/coach/programs/new' && /^\/coach\/programs\/[^/]+\/edit$/.test(path));
        return <a key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><span aria-hidden="true">{icon}</span>{label}</a>;
      })}</nav>
      <div className="coach-sidebar-bottom"><div className="coach-sidebar-user"><span aria-hidden="true">{user.name?.trim().charAt(0)}</span><div><strong>{user.name}</strong><small>حساب مربی</small></div></div>
        <button type="button" onClick={() => setPasswordOpen(true)}>تغییر رمز عبور</button>
        <button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}>خروج از حساب</button></div>
    </aside>
    <div className="coach-shell-body">{children}</div>
    {passwordOpen && <ChangePassword onClose={() => setPasswordOpen(false)} />}
  </div>;
}
