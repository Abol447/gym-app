import React from 'react';
import InterfaceIcon from './InterfaceIcon.jsx';

export default function DashboardBackLink({ href = '/coach', label }) {
  return <a className={label ? 'dashboard-back-link dashboard-back-link-labeled' : 'dashboard-back-link'} href={href} aria-label="بازگشت به داشبورد" title="بازگشت به داشبورد">
    <InterfaceIcon name="arrow" />
    {label && <span>{label}</span>}
  </a>;
}
