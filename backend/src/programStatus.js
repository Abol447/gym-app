export function todayInTehran(now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Tehran',
  }).formatToParts(now).map(part => [part.type, part.value]));
  return parts.year + '-' + parts.month + '-' + parts.day;
}

export function programStatusExpression(alias = 'p') {
  return `CASE WHEN ${alias}.status='pending' THEN 'pending'
    WHEN ${alias}.valid_until < '${todayInTehran()}' THEN 'completed'
    WHEN ${alias}.status='cancelled' THEN 'cancelled' ELSE 'active' END`;
}
