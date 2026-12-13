export const normalizeExerciseName = name => name.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\s\u200c]+/g, ' ').trim().toLowerCase();

export function filterExercises(exercises, search) {
  const query = normalizeExerciseName(search);
  if (!query) return exercises;
  const words = query.split(' ');
  return exercises.filter(({ name, notes }) => {
    const text = normalizeExerciseName(name + ' ' + (notes ?? ''));
    return words.every(word => text.includes(word));
  });
}
