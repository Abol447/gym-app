import React from 'react';

export default function CoachesToolbar({
  search,
  status,
  onSearch,
  onStatus,
  onAdd,
}) {
  return (
    <div className="members-toolbar">
      <div className="members-search">
        ⌕
        <input
          value={search}
          onChange={(event) => onSearch(event.target.value)}
          placeholder="جست‌وجوی نام یا شماره همراه مربی"
          aria-label="جست‌وجوی مربی"
        />
      </div>

      <select
        value={status}
        onChange={(event) => onStatus(event.target.value)}
        aria-label="فیلتر وضعیت مربی"
      >
        <option value="">همه وضعیت‌ها</option>
        <option value="active">فعال</option>
        <option value="inactive">غیرفعال</option>
        <option value="blocked">مسدود</option>
      </select>

      <button type="button" onClick={onAdd}>+ افزودن مربی</button>
    </div>
  );
}
