import React from 'react';

export default function StatsGrid({ stats }) {
  const items = [
    { label: 'اعضای فعال', value: stats.activeMembers, tone: 'green' },
    { label: 'مربی‌های فعال', value: stats.activeCoaches, tone: 'blue' },
    { label: 'برنامه‌های فعال', value: stats.activePrograms, tone: 'orange' },
    { label: 'کل اعضا', value: stats.totalMembers, tone: 'purple' },
  ];
  return <section className="admin-stats">{items.map(stat => (
    <article key={stat.label}><div className={`stat-icon ${stat.tone}`}>↗</div><span>{stat.label}</span><b>{Number(stat.value).toLocaleString('fa-IR')}</b></article>
  ))}</section>;
}
