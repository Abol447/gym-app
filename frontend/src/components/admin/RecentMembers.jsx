import React from 'react';

const statuses = { active: 'فعال', inactive: 'غیرفعال', blocked: 'مسدود' };

export default function RecentMembers({ members }) {
  return <article className="admin-panel" id="members">
    <div className="admin-panel-title"><div><small>اعضای اخیر</small><h3>آخرین ثبت‌نام‌ها</h3></div><a href="/admin/members">مشاهده همه</a></div>
    {members.length ? <div className="members-list">{members.map(member => (
      <div className="admin-member" key={member.id}><span>{member.name[0]}</span><div><b>{member.name}</b><small>{new Date(member.createdAt).toLocaleDateString('fa-IR')}</small></div><em>{statuses[member.status]}</em></div>
    ))}</div> : <p>هنوز عضوی ثبت نشده است.</p>}
  </article>;
}
