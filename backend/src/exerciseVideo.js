import { pool } from './database/pool.js';

export async function canUseExerciseVideo(videoUrl, auth) {
  if (!videoUrl) return true;
  if (/^\/api\/coach\/videos\/[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(videoUrl)) {
    return canReadExerciseVideo(videoUrl.split('/').at(-1), auth);
  }
  try { return ['http:', 'https:'].includes(new URL(videoUrl).protocol); }
  catch { return false; }
}

export async function canReadExerciseVideo(filename, auth) {
  if (!/^[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(filename)) return false;
  if (filename.startsWith(auth.sub + '_')) return true;
  const videoUrl = '/api/coach/videos/' + filename;
  const [[entry]] = await pool.execute(
    'SELECT id FROM exercise_library WHERE club_id=? AND video_url=? LIMIT 1', [auth.clubId, videoUrl],
  );
  if (entry) return true;
  const [[programVideo]] = await pool.execute(
    `SELECT e.id FROM program_exercises e JOIN programs p ON p.id=e.program_id
     JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     WHERE p.coach_id=? AND student.club_id=? AND coach.club_id=? AND e.video_url=? LIMIT 1`,
    [auth.sub, auth.clubId, auth.clubId, videoUrl],
  );
  return Boolean(programVideo);
}
