import React, { useEffect, useState } from 'react';

const emptyForm = { name: '', mobile: '', password: '' };

export default function AddCoachModal({ open, onClose, onSubmit }) {
  const [form, setForm] = useState(emptyForm);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) setError('');
  }, [open]);

  if (!open) return null;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      await onSubmit(form);
      setForm(emptyForm);
      onClose();
    } catch (submitError) {
      setError(submitError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <form className="member-modal" onSubmit={submit}>
        <div className="modal-title">
          <div>
            <small>مربی جدید</small>
            <h3>افزودن مربی باشگاه</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="بستن">×</button>
        </div>

        <label>
          نام و نام خانوادگی
          <input
            value={form.name}
            onChange={(event) => setForm({ ...form, name: event.target.value })}
            autoFocus
            required
          />
        </label>

        <label>
          شماره همراه
          <input
            dir="ltr"
            inputMode="numeric"
            value={form.mobile}
            onChange={(event) => setForm({ ...form, mobile: event.target.value })}
            placeholder="09123456789"
            required
          />
        </label>

        <label>
          رمز عبور اولیه
          <input
            dir="ltr"
            type="password"
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            minLength="8"
            required
          />
        </label>

        {error && <p className="modal-error">{error}</p>}

        <div className="modal-actions">
          <button type="button" onClick={onClose} disabled={submitting}>انصراف</button>
          <button type="submit" disabled={submitting}>
            {submitting ? 'در حال ثبت…' : 'ثبت مربی'}
          </button>
        </div>
      </form>
    </div>
  );
}
