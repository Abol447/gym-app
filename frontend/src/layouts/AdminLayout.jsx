import React from 'react';
import AdminSidebar from '../components/admin/AdminSidebar.jsx';

export default function AdminLayout({ children, onLogout }) {
  return <div className="admin-layout"><AdminSidebar onLogout={onLogout} /><main className="admin-main">{children}</main></div>;
}

