import React from 'react';

const members = [
  ['علی محمدی', 'برنامه افزایش حجم', 'فعال'],
  ['سارا احمدی', 'برنامه کاهش وزن', 'فعال'],
  ['رضا کریمی', 'آمادگی جسمانی', 'فعال'],
  ['نگار حسینی', 'بدون برنامه', 'جدید'],
];

export default function RecentMembers() {
  return <article className="admin-panel" id="members">
    <div className="admin-panel-title"><div><small>اعضای اخیر</small><h3>آخرین ثبت‌نام‌ها</h3></div><a href="#members">مشاهده همه</a></div>
    <div className="members-list">{members.map(([name, program, status]) => (
      <div className="admin-member" key={name}><span>{name[0]}</span><div><b>{name}</b><small>{program}</small></div><em className={status === 'جدید' ? 'new' : ''}>{status}</em></div>
    ))}</div>
  </article>;
}

