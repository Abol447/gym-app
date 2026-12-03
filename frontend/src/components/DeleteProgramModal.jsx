import React, { useEffect, useRef } from 'react';

export default function DeleteProgramModal({ program, busy, error, onCancel, onConfirm }) {
  const dialog = useRef(null);
  const cancel = useRef(null);
  useEffect(() => {
    const previousFocus = document.activeElement;
    dialog.current.showModal();
    cancel.current.focus();
    return () => { previousFocus?.focus(); };
  }, []);

  return <dialog ref={dialog} className="delete-program-modal" dir="rtl"
    aria-labelledby="delete-program-title" aria-describedby="delete-program-description"
    onCancel={event => { event.preventDefault(); if (!busy) onCancel(); }}>
    <h2 id="delete-program-title">حذف برنامه</h2>
    <p id="delete-program-description">برنامه «{program.title || 'بدون عنوان'}» برای {program.studentName} حذف شود؟</p>
    <p className="delete-program-warning">حذف این برنامه دائمی است.</p>
    {error && <p className="delete-program-error" role="alert">{error}</p>}
    <div className="delete-program-actions">
      <button ref={cancel} type="button" disabled={busy} onClick={onCancel}>انصراف</button>
      <button className="delete-program-confirm" type="button" disabled={busy} onClick={onConfirm}>
        {busy ? 'در حال حذف…' : 'حذف برنامه'}
      </button>
    </div>
  </dialog>;
}
