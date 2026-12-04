import React from 'react';

const actions = [
  ['+', 'مدیریت اعضا', 'مشاهده و ثبت عضو', '/admin/members'],
  ['♧', 'مدیریت مربی‌ها', 'مشاهده و ثبت مربی', '/admin/coaches'],
  ['▤', 'برنامه تمرینی', 'مشاهده برنامه‌ها', '/admin/programs'],
];

export default function QuickActions() {
  return <section className="quick-actions" id="programs"><div className="admin-panel-title"><div><small>دسترسی سریع</small><h3>کارهای پرکاربرد</h3></div></div><div>{actions.map(([icon,title,text,href]) => <button key={title} onClick={() => href && window.location.assign(href)}><span>{icon}</span><div><b>{title}</b><small>{text}</small></div><i>←</i></button>)}</div></section>;
}
