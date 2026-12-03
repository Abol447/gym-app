export const normalizeExerciseName = name => name.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\s\u200c]+/g, ' ').trim().toLowerCase();
