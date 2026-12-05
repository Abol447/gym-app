import React, { useEffect, useMemo, useState } from 'react';
import AdminLayout from '../layouts/AdminLayout.jsx';
import AdminHeader from '../components/admin/AdminHeader.jsx';
import PersianDatePicker from '../components/PersianDatePicker.jsx';
import './CoachDashboard.css';
import { authenticatedFetch, clearSession, getSession, getToken } from '../utils/authStorage.js';
import './ReportsPage.css';
import { todayInPersian, persianDateToISO } from '../utils/persianDate.js';

const api = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const statuses = { active: 'فعال', inactive: 'غیرفعال', blocked: 'مسدود', completed: 'تکمیل‌شده', cancelled: 'لغوشده' };
const fields = [['weight', 'وزن'], ['bodyFat', 'درصد چربی'], ['chest', 'دور سینه'], ['waist', 'دور کمر'], ['arm', 'دور بازو'], ['hip', 'دور باسن'], ['thigh', 'دور ران'], ['calf', 'دور ساق']];
const dateValue = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const displayDate = value => new Date(value).toLocaleDateString('fa-IR');
const monthLabel = new Intl.DateTimeFormat('fa-IR-u-ca-persian', { year: 'numeric', month: 'long', timeZone: 'Asia/Tehran' });
function monthRange(months) {
  const today = todayInPersian();
  const [year, month] = today.split('/').map(Number);
  const index = year * 12 + month - months;
  return {
    from: `${Math.floor(index / 12)}/${String(index % 12 + 1).padStart(2, '0')}/01`,
    to: today,
  };
}

function exportCsv(name, headers, rows) {
  const escape = value => `"${String(value ?? '').replace(/^[\t\r\n ]*[=+@-]/, "'$&").replace(/"/g, '""')}"`;
  const csv = '\ufeff' + [headers, ...rows].map(row => row.map(escape).join(',')).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `${name}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function ReportTable({ title, headers, rows, filename }) {
  return <section className="reports-card">
    <div className="reports-card-heading"><h2>{title}</h2><button type="button" onClick={() => exportCsv(filename, headers, rows)} disabled={!rows.length}>خروجی CSV</button></div>
    {rows.length ? <div className="reports-table"><table><thead><tr>{headers.map(header => <th key={header}>{header}</th>)}</tr></thead>
      <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, cellIndex) => <td key={cellIndex}>{cell ?? '—'}</td>)}</tr>)}</tbody></table></div> : <p>اطلاعاتی برای نمایش وجود ندارد.</p>}
  </section>;
}

export default function ReportsPage() {
  const [from, setFrom] = useState(() => monthRange(1).from);
  const [to, setTo] = useState(() => monthRange(1).to);
  const [range, setRange] = useState(() => ({ from: persianDateToISO(from), to: persianDateToISO(to) }));
  const [activePreset, setActivePreset] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [student, setStudent] = useState('');
  const { user } = getSession();

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    authenticatedFetch(`${api}/admin/reports?${new URLSearchParams(range)}`, { headers: { Authorization: `Bearer ${getToken()}` }, signal: controller.signal })
      .then(async response => {
        const result = await response.json();
        if (!response.ok) throw new Error(result.message || 'دریافت گزارش ناموفق بود.');
        return result;
      }).then(result => { if (!controller.signal.aborted) { setData(result); setStudent(''); } })
      .catch(err => { if (!controller.signal.aborted) { setData(null); setError(err.message); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [range]);

  const students = useMemo(() => [...new Map((data?.measurements || []).map(item => [item.studentId, item.studentName])).entries()], [data]);
  const measurements = (data?.measurements || []).filter(item => item.studentId === student);
  const filteredMembers = (data?.members || []).filter(item => {
    const day = dateValue(new Date(item.createdAt));
    return day >= range.from && day <= range.to;
  });
  const trend = Object.entries((data?.programs || []).reduce((result, item) => {
    const date = new Date(item.createdAt);
    const month = todayInPersian(date).slice(0, 7);
    result[month] ||= { label: monthLabel.format(date), count: 0 };
    result[month].count += 1;
    return result;
  }, {})).sort(([a], [b]) => a.localeCompare(b)).map(([, value]) => [value.label, value.count]);
  function preset(months) {
    const next = monthRange(months);
    setFrom(next.from); setTo(next.to); setActivePreset(months);
    setRange({ from: persianDateToISO(next.from), to: persianDateToISO(next.to) });
  }
  function applyRange(event) {
    event.preventDefault();
    const start = persianDateToISO(from);
    const end = persianDateToISO(to);
    if (!start || !end || start > end) return setError('بازه زمانی معتبر انتخاب کنید.');
    setRange({ from: start, to: end });
  }
  return <AdminLayout onLogout={() => { clearSession(); window.location.replace('/login'); }}>
    <AdminHeader user={user} />
    <div className="reports-page" dir="rtl"><h1>گزارش‌های باشگاه</h1>
      <form className="reports-filters" onSubmit={applyRange}>
        <button type="button" aria-pressed={activePreset === 1} onClick={() => preset(1)}>این ماه</button><button type="button" aria-pressed={activePreset === 3} onClick={() => preset(3)}>سه ماه اخیر</button>
        <PersianDatePicker label="از تاریخ (شمسی)" value={from} onChange={value => { setFrom(value); setActivePreset(null); }} />
        <PersianDatePicker label="تا تاریخ (شمسی)" value={to} onChange={value => { setTo(value); setActivePreset(null); }} />
        <button type="submit" disabled={loading}>{loading ? 'در حال دریافت…' : 'نمایش گزارش'}</button>
      </form>
      <p className="reports-note">آمار اعضا و مربی‌ها وضعیت فعلی را نشان می‌دهد. برنامه‌ها و اندازه‌گیری‌ها بر اساس تاریخ ثبت در بازه انتخابی هستند.</p>
      {error && <p role="alert" className="reports-error">{error}</p>}
      {loading && <p role="status">در حال دریافت گزارش…</p>}
      {!loading && data && !error && <p className="reports-applied" role="status">گزارش از {displayDate(range.from + 'T12:00:00Z')} تا {displayDate(range.to + 'T12:00:00Z')} به‌روز شد.</p>}
      {!loading && data && <>
        <div className="reports-stats">
          {[[ 'کل اعضا', data.members.length ], ['اعضای فعال', data.members.filter(item => item.status === 'active').length], ['اعضای غیرفعال و مسدود', data.members.filter(item => item.status !== 'active').length], ['اعضای جدید در بازه', filteredMembers.length], ['مربی‌ها', data.coaches.length], ['برنامه‌های بازه', data.programs.length], ...['active', 'completed', 'cancelled'].map(status => [`برنامه ${statuses[status]}`, data.programs.filter(item => item.status === status).length])].map(([label, count]) => <div key={label}><span>{label}</span><strong>{count.toLocaleString('fa-IR')}</strong></div>)}
        </div>
        <ReportTable title="اعضای جدید در بازه" filename="members" headers={['نام', 'شماره همراه', 'وضعیت فعلی', 'تاریخ عضویت']} rows={filteredMembers.map(item => [item.name, item.mobile, statuses[item.status], displayDate(item.createdAt)])} />
        <ReportTable title="عملکرد مربی‌ها" filename="coaches" headers={['نام', 'وضعیت فعلی', 'تعداد شاگردان فعلی', 'برنامه‌های ثبت‌شده در بازه']} rows={data.coaches.map(item => [item.name, statuses[item.status], item.studentCount, item.programCount])} />
        <ReportTable title="روند ثبت برنامه‌ها" filename="program-trend" headers={['ماه خورشیدی', 'تعداد برنامه']} rows={trend} />
        <ReportTable title="جزئیات برنامه‌ها" filename="programs" headers={['عنوان', 'ورزشکار', 'مربی', 'وضعیت فعلی', 'تاریخ ثبت']} rows={data.programs.map(item => [item.title || 'بدون عنوان', item.studentName, item.coachName, statuses[item.status], displayDate(item.createdAt)])} />
        <section className="reports-card"><h2>پیشرفت ورزشکار</h2><label className="reports-student">انتخاب ورزشکار<select value={student} onChange={event => setStudent(event.target.value)}><option value="">انتخاب کنید</option>{students.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select></label>
          {!students.length && <p>اندازه‌گیری‌ای در این بازه ثبت نشده است.</p>}
          {student && measurements.length < 2 && <p>برای مقایسه پیشرفت حداقل دو اندازه‌گیری در این بازه لازم است.</p>}
          {measurements.length >= 2 && <div className="reports-table"><table><thead><tr><th>شاخص</th><th>اولین اندازه‌گیری</th><th>آخرین اندازه‌گیری</th><th>تغییر</th></tr></thead><tbody>{fields.map(([key, label]) => {
            const values = measurements.filter(item => item[key] != null);
            if (values.length < 2) return null;
            const first = Number(values[0][key]); const last = Number(values[values.length - 1][key]);
            return <tr key={key}><td>{label}</td><td>{first}</td><td>{last}</td><td>{Number((last - first).toFixed(2))}</td></tr>;
          })}</tbody></table></div>}
        </section>
        {student && <ReportTable title="اندازه‌گیری‌های ورزشکار" filename="measurements" headers={['تاریخ', ...fields.map(([, label]) => label)]} rows={measurements.map(item => [displayDate(item.measuredAt), ...fields.map(([key]) => item[key])])} />}
      </>}
    </div>
  </AdminLayout>;
}
