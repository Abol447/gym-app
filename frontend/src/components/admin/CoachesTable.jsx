import React from 'react';

const statusLabels = {
  active: 'فعال',
  inactive: 'غیرفعال',
  blocked: 'مسدود',
};

export default function CoachesTable({ coaches, loading, onStatus, onStudents }) {
  if (loading) {
    return <div className="members-empty">در حال دریافت مربی‌ها…</div>;
  }

  if (!coaches.length) {
    return <div className="members-empty">مربی‌ای پیدا نشد.</div>;
  }

  return (
    <div className="members-table-wrap">
      <table className="members-table">
        <thead>
          <tr>
            <th>مربی</th>
            <th>شماره همراه</th>
            <th>شاگردها</th>
            <th>برنامه‌های فعال</th>
            <th>وضعیت</th>
            <th>عملیات</th>
          </tr>
        </thead>
        <tbody>
          {coaches.map((coach) => (
            <tr key={coach.id}>
              <td>
                <div className="table-member">
                  <span>{coach.name?.[0] || 'م'}</span>
                  <div>
                    <b>{coach.name}</b>
                    <small>مربی باشگاه</small>
                  </div>
                </div>
              </td>
              <td className="coach-mobile-cell"><bdi dir="ltr">{coach.mobile}</bdi></td>
              <td>{coach.studentCount || 0} نفر</td>
              <td>{coach.activeProgramCount || 0} برنامه</td>
              <td>
                <em className={`status-${coach.status}`}>
                  {statusLabels[coach.status] || coach.status}
                </em>
              </td>
              <td>
                <div className="coach-table-actions">
                <button className="coach-manage-students-button" type="button" onClick={() => onStudents(coach)}
                  aria-label={`مدیریت شاگردان ${coach.name}`}>مدیریت شاگردان</button>
                <select
                  value={coach.status}
                  onChange={(event) => onStatus(coach.id, event.target.value)}
                  aria-label={`تغییر وضعیت ${coach.name}`}
                >
                  <option value="active">فعال</option>
                  <option value="inactive">غیرفعال</option>
                  <option value="blocked">مسدود</option>
                </select>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
