import { useEffect, useRef, useState } from 'react';

export default function CopyNumber({ value, label, text }) {
  const number = useRef(null);
  const timeout = useRef(null);
  const [message, setMessage] = useState('');
  useEffect(() => () => clearTimeout(timeout.current), []);

  async function copy() {
    let copied = false;
    try {
      await navigator.clipboard.writeText(String(value));
      copied = true;
    } catch {
      // If automatic copying is blocked, leave just the number selected.
      if (!number.current) return;
      const selection = window.getSelection();
      selection.selectAllChildren(number.current);
      try {
        copied = document.execCommand('copy');
      } catch { /* Manual copy remains available. */ }
      if (copied) selection.removeAllRanges();
    }
    if (!number.current) return;
    clearTimeout(timeout.current);
    setMessage(copied ? text('تم النسخ', 'Copied') : text('انسخ الرقم المحدد يدويًا', 'Copy the selected number manually'));
    timeout.current = setTimeout(() => setMessage(''), copied ? 1800 : 4500);
  }

  return <span className="je-number">
    <button type="button" onClick={copy} onBlur={() => setMessage('')} aria-label={label + ' ' + value} title={label}>
      <bdi ref={number} dir="ltr">{value}</bdi>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="8" y="8" width="13" height="13" rx="2.5"/><path d="M16 5V4a1 1 0 0 0-1-1H5a2 2 0 0 0-2 2v10a1 1 0 0 0 1 1h1"/>
      </svg>
    </button>
    <span role="status">{message}</span>
  </span>;
}
