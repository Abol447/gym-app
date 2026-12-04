import React from 'react';

export default function ActivityChart({ activity, today }) {
  const counts = new Map(activity.map(item => [item.date, Number(item.count)]));
  const days = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(`${today}T12:00:00Z`);
    date.setUTCDate(date.getUTCDate() - 6 + index);
    const key = date.toISOString().slice(0, 10);
    return { key, count: counts.get(key) || 0, label: date.toLocaleDateString('fa-IR', { timeZone: 'UTC', weekday: 'short', day: 'numeric' }) };
  });
  const max = Math.max(1, ...days.map(day => day.count));
  const total = days.reduce((sum, day) => sum + day.count, 0);
  return <article className="admin-panel">
    <div className="admin-panel-title"><div><small>برنامه‌های جدید</small><h3>ثبت برنامه در هفت روز اخیر</h3></div><a href="/admin/reports">گزارش‌ها</a></div>
    <div className="admin-chart" aria-label="تعداد برنامه‌های ثبت‌شده در هفت روز اخیر">{days.map(day => <div key={day.key} title={`${day.label}: ${day.count.toLocaleString('fa-IR')} برنامه`}><strong>{day.count.toLocaleString('fa-IR')}</strong><i style={{ height: `${day.count / max * 80}%`, minHeight: day.count ? undefined : 0 }} /><small>{day.label}</small></div>)}</div>
    <div className="chart-summary"><span><i /> برنامه ثبت‌شده</span><b>{total.toLocaleString('fa-IR')} برنامه</b></div>
  </article>;
}
