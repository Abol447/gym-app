import InterfaceIcon from './InterfaceIcon.jsx';
import React, { useState } from 'react';
import ChangePassword from './ChangePassword.jsx';
import { clearSession } from '../utils/authStorage.js';
import './CoachLayout.css';

const links = [
  ['dashboard', 'داشبورد', '/coach'],
  ['program', 'ایجاد برنامه', '/coach/programs/new'],
  ['library', 'بانک حرکات', '/coach/exercises'],
  ['reports', 'گزارش‌ها', '/coach/reports'],
];

export default function CoachLayout({ children, user }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  return <div className="coach-shell" dir="rtl">
    <aside className="coach-sidebar">
      <a className="coach-sidebar-brand" href="/coach"><img src="/brand-logo.jpeg" alt="" /><span>مربی من<small>پنل مربی</small></span></a>
      <nav aria-label="منوی مربی">{links.map(([icon, label, href]) => {
        const active = path === href || (href === '/coach/programs/new' && /^\/coach\/programs\/[^/]+\/edit$/.test(path));
        return <a key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><InterfaceIcon name={icon} />{label}</a>;
      })}</nav>
      <div className="coach-sidebar-bottom"><div className="coach-sidebar-user"><span aria-hidden="true">{user.name?.trim().charAt(0)}</span><div><strong>{user.name}</strong><small>حساب مربی</small></div></div>
        <button type="button" onClick={() => setPasswordOpen(true)}><InterfaceIcon name="lock" />تغییر رمز عبور</button>
        <button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}><InterfaceIcon name="logout" />خروج از حساب</button></div>
    </aside>
    <div className="coach-shell-body">{children}</div>
    {passwordOpen && <ChangePassword onClose={() => setPasswordOpen(false)} />}
  </div>;
}
