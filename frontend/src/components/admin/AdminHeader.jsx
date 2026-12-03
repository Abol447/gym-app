import React from 'react';

export default function AdminHeader({ user }) {
  return (
    <header className="admin-header">
      <div><small>پنل مدیریت</small><h1>سلام، {user.name}</h1></div>
      <div className="admin-header-actions">
        <button aria-label="اعلان‌ها">♢<span /></button>
        <div className="admin-user"><span>{user.name?.[0] || 'م'}</span><div><b>{user.name}</b><small>مدیر باشگاه</small></div></div>
      </div>
    </header>
  );
}

