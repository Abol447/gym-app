const dayMilliseconds = 86400000;
const persianCalendar = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'UTC',
});

function dateParts(formatter, date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map(part => [part.type, part.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day) };
}

export function todayInPersian(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-US-u-ca-persian-nu-latn', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Tehran',
  });
  const { year, month, day } = dateParts(formatter, date);
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('/');
}

export function persianDateToISO(value) {
  const normalized = value.trim()
    .replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
    .replace(/[٠-٩]/g, digit => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)))
    .replace(/-/g, '/');
  if (!/^\d{4}\/\d{1,2}\/\d{1,2}$/.test(normalized)) return null;
  const [year, month, day] = normalized.split('/').map(Number);
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const target = year * 10000 + month * 100 + day;
  let low = Math.floor(Date.UTC(year + 621, 0, 1) / dayMilliseconds);
  let high = Math.floor(Date.UTC(year + 623, 0, 1) / dayMilliseconds);
  // Use the browser's Persian calendar for conversion, including leap-year validation.
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const date = new Date(middle * dayMilliseconds);
    const parts = dateParts(persianCalendar, date);
    const current = parts.year * 10000 + parts.month * 100 + parts.day;
    if (current === target) {
      const iso = date.toISOString().slice(0, 10);
      return /^\d{4}-\d{2}-\d{2}$/.test(iso) ? iso : null;
    }
    if (current < target) low = middle + 1;
    else high = middle - 1;
  }
  return null;
}

export function persianDateAfterDays(days, now = new Date()) {
  if (!Number.isSafeInteger(days) || days < 1) return null;
  const today = persianDateToISO(todayInPersian(now));
  const date = new Date(today + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  if (!Number.isFinite(date.getTime())) return null;
  const result = todayInPersian(date);
  return persianDateToISO(result) ? result : null;
}
