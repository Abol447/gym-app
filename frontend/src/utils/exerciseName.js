export const normalizeExerciseName = name => name.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\s\u200c]+/g, ' ').trim().toLowerCase();

export function filterExercises(exercises, search, muscle = '') {
  if (muscle) exercises = exercises.filter(exercise => exercise.targetMuscles?.includes(muscle));
  const query = normalizeExerciseName(search);
  if (!query) return exercises;
  const words = query.split(' ');
  return exercises.filter(({ name }) => {
    const text = normalizeExerciseName(name);
    return words.every(word => text.includes(word));
  });
}
