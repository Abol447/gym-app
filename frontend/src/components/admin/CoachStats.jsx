import React from 'react';

export default function CoachStats({ stats }) {
  const items = [
    ['کل مربی‌ها', stats.total || 0],
    ['مربی‌های فعال', stats.active || 0],
    ['غیرفعال', stats.inactive || 0],
    ['برنامه‌های فعال', stats.activePrograms || 0],
  ];

  return (
    <section className="member-stats">
      {items.map(([label, value]) => (
        <article key={label}>
          <span>{label}</span>
          <b>{value}</b>
        </article>
      ))}
    </section>
  );
}
