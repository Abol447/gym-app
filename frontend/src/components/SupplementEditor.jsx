import React, { useEffect, useRef, useState } from 'react';
import { getSupplementPlan, saveSupplementPlan } from '../api/coach.js';

const fields = [['name', 'نام مکمل یا ویتامین', 100], ['amount', 'مقدار مصرف با واحد', 150], ['timing', 'زمان مصرف', 250]];

export default function SupplementEditor({ student, onClose }) {
  const dialog = useRef(null);
  const [items, setItems] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    dialog.current.showModal();
    const controller = new AbortController();
    getSupplementPlan(student.id, controller.signal).then(result => {
      if (!controller.signal.aborted) setItems(result.items.map(item => ({ ...item, key: crypto.randomUUID() })));
    }).catch(cause => { if (!controller.signal.aborted) setError(cause.message); });
    return () => controller.abort();
  }, [student.id]);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await saveSupplementPlan(student.id, items.map(({ name, amount, timing }) => ({ name, amount, timing })));
      onClose(true);
    } catch (cause) {
      setError(cause.message);
    } finally { setBusy(false); }
  }

  return <dialog ref={dialog} className="program-video-modal coach-panel nutrition-dialog" dir="rtl"
    aria-labelledby="supplement-title" onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}>
    <div className="coach-title">
      <h2 id="supplement-title">مکمل‌ها و ویتامین‌های {student.name}</h2>
      <button type="button" disabled={busy} onClick={() => onClose()}>بستن</button>
    </div>
    {error && <p className="coach-feedback" role="alert">{error}</p>}
    {!items && !error && <p role="status">در حال دریافت فهرست…</p>}
    {items && <form className="program-editor" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>مکمل‌ها و ویتامین‌ها</legend>
        {items.map(item => <div className="nutrition-meal" key={item.key}>
          {fields.map(([field, label, maxLength]) => <label key={field}>{label}
            <input required maxLength={maxLength} value={item[field]} onChange={event => {
              const value = event.target.value;
              setItems(current => current.map(entry => entry.key === item.key ? { ...entry, [field]: value } : entry));
            }} />
          </label>)}
          <button type="button" onClick={() => setItems(current => current.filter(entry => entry.key !== item.key))}>حذف مورد</button>
        </div>)}
        <div className="coach-actions">
          <button type="button" disabled={items.length >= 12} onClick={() => setItems(current =>
            [...current, { key: crypto.randomUUID(), name: '', amount: '', timing: '' }])}>افزودن مورد</button>
          <button type="submit" className="coach-primary">{busy ? 'در حال ذخیره…' : 'ذخیره مکمل‌ها و ویتامین‌ها'}</button>
        </div>
      </fieldset>
    </form>}
  </dialog>;
}
