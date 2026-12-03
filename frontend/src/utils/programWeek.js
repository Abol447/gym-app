const tehranDate = new Intl.DateTimeFormat('en-US', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Tehran',
});

function calendarDay(date) {
  const parts = Object.fromEntries(tehranDate.formatToParts(date).map(part => [part.type, part.value]));
  return Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day)) / 86400000;
}

export function getProgramWeek(createdAt, weekCount, now = new Date()) {
  const start = new Date(createdAt);
  if (!weekCount || !Number.isFinite(start.getTime())) return null;
  const days = Math.max(0, calendarDay(now) - calendarDay(start));
  const currentWeek = Math.floor(days / 7) + 1;
  return { currentWeek, selectedWeek: Math.min(currentWeek, weekCount), finished: currentWeek > weekCount };
}
