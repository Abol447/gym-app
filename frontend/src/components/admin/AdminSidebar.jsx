import React from 'react';

const items = [
  ['⌂', 'داشبورد', '/admin'],
  ['♙', 'اعضا', '/admin/members'],
  ['♧', 'مربی‌ها', '/admin/coaches'],
  ['▤', 'برنامه‌ها', '/admin/programs'],
  ['◇', 'بانک حرکات', '/admin/exercises'],
  ['◫', 'گزارش‌ها', '/admin/reports'],
];

export default function AdminSidebar({ onLogout }) {
  const currentPath = window.location.pathname.replace(/\/$/, '') || '/';

  return (
    <aside className="admin-sidebar">
      <a className="admin-logo" href="/"><span>G</span><b>باشگاه من</b></a>
      <nav>{items.map(([icon, label, href]) => {
        const isActive = href.startsWith('/') && (currentPath === href || (href === '/admin' && (currentPath === '/' || currentPath === '/login')));

        return (
          <a className={isActive ? 'active' : ''} href={href} key={label}>
            <i>{icon}</i><span>{label}</span>
          </a>
        );
      })}</nav>
      <button className="admin-logout" onClick={onLogout}>↪ <span>خروج از حساب</span></button>
    </aside>
  );
}
