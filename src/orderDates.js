const DAY_MS = 86400000;

export function isOrderDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
}

// Count calendar days in the business timezone, independent of browser timezone.
export function orderAgeDays(value, now = new Date()) {
  if (!isOrderDate(value)) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Dubai', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = type => parts.find(p => p.type === type).value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  return Math.max(0, Math.round((Date.parse(today + 'T00:00:00Z') - Date.parse(value + 'T00:00:00Z')) / DAY_MS));
}

export function orderAgeLabel(value, rtl, now = new Date()) {
  const days = orderAgeDays(value, now);
  return days === null ? '—' : rtl ? `${days} يوم منذ الطلب` : `${days} days since order`;
}
