import InterfaceIcon from './InterfaceIcon.jsx';
import React, { useRef, useState } from 'react';
import ChangePassword from './ChangePassword.jsx';
import { clearSession } from '../utils/authStorage.js';
import './CoachLayout.css';

const links = [
  ['dashboard', 'داشبورد', '/coach'],
  ['nutrition', 'برنامه غذایی', '/coach/nutrition'],
  ['nutrition', 'برنامه مکمل', '/coach/supplements'],
  ['program', 'ایجاد برنامه', '/coach/programs/new'],
  ['library', 'بانک حرکات', '/coach/exercises'],
  ['reports', 'گزارش‌ها', '/coach/reports'],
  ['feedback', 'انتقادات و پیشنهادات', '/coach/feedback'],
];

export default function CoachLayout({ children, user }) {
  const [passwordOpen, setPasswordOpen] = useState(false);
  const sidebar = useRef(null);
  const [menuOpen, setMenuOpen] = useState(false);
  function closeMenu() {
    sidebar.current.close();
    setMenuOpen(false);
  }
  const path = window.location.pathname.replace(/\/$/, '') || '/';
  return <div className="coach-shell coach-drawer-shell" dir="rtl">
    <header className="coach-drawer-header">
      <button type="button" aria-label="باز کردن منوی مربی" aria-expanded={menuOpen} aria-controls="coach-drawer" onClick={() => { sidebar.current.showModal(); setMenuOpen(true); }}><InterfaceIcon name="menu" /></button>
      <nav className="coach-quick-links" aria-label="دسترسی سریع"><a href="/coach#coach-students">شاگردها</a><a href="/coach#coach-programs">برنامه‌ها</a></nav>
      <a className="panel-header-brand" href="/coach"><img src="/training-brand.jpeg" alt="" /><span>مربی من · پنل مربی</span></a>
    </header>
    <dialog ref={sidebar} id="coach-drawer" className="coach-sidebar coach-drawer" aria-label="منوی مربی" onClose={() => setMenuOpen(false)} onClick={event => {
      if (event.target !== event.currentTarget) return;
      const bounds = event.currentTarget.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right) closeMenu();
    }}>
      <button className="coach-drawer-close" type="button" aria-label="بستن منو" onClick={closeMenu}><InterfaceIcon name="close" /></button>
      <a className="coach-sidebar-brand" href="/coach"><img src="/training-brand.jpeg" alt="" /><span>مربی من<small>پنل مربی</small></span></a>
      <nav aria-label="منوی مربی">{links.map(([icon, label, href]) => {
        const active = path === href || (href === '/coach/programs/new' && /^\/coach\/programs\/[^/]+\/edit$/.test(path));
        return <a key={href} href={href} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}><InterfaceIcon name={icon} />{label}</a>;
      })}</nav>
      <div className="coach-sidebar-bottom"><div className="coach-sidebar-user"><span aria-hidden="true">{user.name?.trim().charAt(0)}</span><div><strong>{user.name}</strong><small>حساب مربی</small></div></div>
        <button type="button" onClick={() => { closeMenu(); setPasswordOpen(true); }}><InterfaceIcon name="lock" />تغییر رمز عبور</button>
        <button type="button" onClick={() => { clearSession(); window.location.replace('/login'); }}><InterfaceIcon name="logout" />خروج از حساب</button></div>
    </dialog>
    <div className="coach-shell-body">{children}</div>
    {passwordOpen && <ChangePassword onClose={() => setPasswordOpen(false)} />}
  </div>;
}
