import React, { useEffect, useState } from 'react';
import './SuccessToast.css';

export default function SuccessToast({ children, onClose }) {
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDismissed(true), 5500);
    return () => window.clearTimeout(timer);
  }, []);

  if (dismissed) return null;
  return <div className="success-toast" dir="rtl">
    <span className="success-toast-icon" aria-hidden="true">✓</span>
    <div role="status">{children}</div>
    <button type="button" aria-label="بستن اعلان" onClick={() => { setDismissed(true); onClose?.(); }}>×</button>
  </div>;
}
