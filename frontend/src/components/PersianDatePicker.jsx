import React, { useEffect, useId, useRef, useState } from 'react';
import { persianDateToISO, todayInPersian } from '../utils/persianDate.js';
import InterfaceIcon from './InterfaceIcon.jsx';

const months = ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'];
const week = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const numbers = new Intl.NumberFormat('fa-IR', { useGrouping: false });
const displayDate = value => value.replace(/\d/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]);

export default function PersianDatePicker({ value, onChange, disabled, label = 'اعتبار تا (شمسی، اختیاری)' }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [year, setYear] = useState(0);
  const [month, setMonth] = useState(1);
  const dialog = useRef(null);
  useEffect(() => {
    if (open) dialog.current.showModal();
    else dialog.current.close();
  }, [open]);
  function showCalendar() {
    const [selectedYear, selectedMonth] = (value || todayInPersian()).split('/').map(Number);
    setYear(selectedYear);
    setMonth(selectedMonth);
    setOpen(true);
  }
  function moveMonth(direction) {
    const date = new Date(Date.UTC(year, month - 1 + direction, 1));
    setYear(date.getUTCFullYear());
    setMonth(date.getUTCMonth() + 1);
  }
  function selectDate(date) {
    onChange(date);
    setOpen(false);
  }
  const firstDay = year ? persianDateToISO(year + '/' + month + '/1') : null;
  const offset = firstDay ? (new Date(firstDay).getUTCDay() + 1) % 7 : 0;
  const days = month <= 6 ? 31 : month <= 11 ? 30 : (persianDateToISO(year + '/12/30') ? 30 : 29);
  const today = todayInPersian();

  return <div className="coach-date-field">
    <span id={`${id}-label`}>{label}</span>
    <button className="persian-date-trigger" type="button" disabled={disabled}
      aria-labelledby={`${id}-label ${id}-value`} aria-haspopup="dialog" aria-expanded={open} onClick={showCalendar}>
      <span className="persian-date-value"><InterfaceIcon name="calendar" />
        <bdi id={`${id}-value`}>{value ? displayDate(value) : 'انتخاب تاریخ'}</bdi>
      </span>
      <span className="exercise-picker-chevron"><InterfaceIcon name="chevronDown" /></span>
    </button>
    <dialog ref={dialog} className="persian-calendar" dir="rtl" aria-labelledby={`${id}-title`}
      onCancel={event => { event.preventDefault(); setOpen(false); }}>
      <div className="persian-calendar-title">
        <h3 id={`${id}-title`}>انتخاب تاریخ شمسی</h3>
        <button className="persian-calendar-control" type="button" aria-label="بستن تقویم" onClick={() => setOpen(false)}><InterfaceIcon name="close" /></button>
      </div>
      {open && <>
        <div className="persian-calendar-navigation">
          <button className="persian-calendar-control" type="button" aria-label="ماه قبل" onClick={() => moveMonth(-1)}><InterfaceIcon name="chevronRight" /></button>
          <select aria-label="ماه شمسی" value={month} onChange={event => setMonth(Number(event.target.value))}>
            {months.map((label, index) => <option key={label} value={index + 1}>{label}</option>)}
          </select>
          <select aria-label="سال شمسی" value={year} onChange={event => setYear(Number(event.target.value))}>
            {Array.from({ length: 201 }, (_, index) => year - 100 + index).map(option =>
              <option key={option} value={option}>{numbers.format(option)}</option>)}
          </select>
          <button className="persian-calendar-control" type="button" aria-label="ماه بعد" onClick={() => moveMonth(1)}><InterfaceIcon name="chevronLeft" /></button>
        </div>
        <div className="persian-calendar-grid">
          {week.map(day => <span className="persian-calendar-weekday" key={day} aria-label={day}>{day.slice(0, 1)}</span>)}
          {Array.from({ length: offset }, (_, index) => <span key={'space-' + index} aria-hidden="true" />)}
          {Array.from({ length: days }, (_, index) => {
            const day = index + 1;
            const date = [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('/');
            return <button className="persian-calendar-day" type="button" key={day}
              aria-label={numbers.format(day) + ' ' + months[month - 1] + ' ' + numbers.format(year)}
              aria-pressed={value === date} aria-current={date === today ? 'date' : undefined}
              onClick={() => selectDate(date)}>{numbers.format(day)}</button>;
          })}
        </div>
        <div className="persian-calendar-footer">
          <button type="button" onClick={() => selectDate(today)}>امروز</button>
          <button type="button" onClick={() => selectDate('')}>پاک کردن تاریخ</button>
        </div>
      </>}
    </dialog>
  </div>;
}
