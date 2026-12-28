export function workoutReport(row) {
  const sets = typeof row.sets === 'string' ? JSON.parse(row.sets) : row.sets;
  const volume = sets.reduce((total, set) => total + Math.round(set.weight * 100) * set.reps, 0) / 100;
  return { ...row, sets, volume };
}
