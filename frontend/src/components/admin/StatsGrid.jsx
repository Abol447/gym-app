import React from 'react';

const stats = [
  { label: 'اعضای فعال', value: '۲۴۸', detail: '۱۲٪ بیشتر از ماه قبل', tone: 'green' },
  { label: 'مربی‌های فعال', value: '۱۸', detail: '۳ مربی جدید', tone: 'blue' },
  { label: 'برنامه‌های فعال', value: '۱۷۶', detail: '۲۲ برنامه جدید', tone: 'orange' },
  { label: 'تمرین‌های امروز', value: '۶۷', detail: 'تا این لحظه', tone: 'purple' },
];

export default function StatsGrid() {
  return <section className="admin-stats">{stats.map((stat) => (
    <article key={stat.label}><div className={`stat-icon ${stat.tone}`}>↗</div><span>{stat.label}</span><b>{stat.value}</b><small>{stat.detail}</small></article>
  ))}</section>;
}

