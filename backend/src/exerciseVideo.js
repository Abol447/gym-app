import { pool } from './database/pool.js';
import { config } from './config.js';

const frontendOrigin = new URL(config.frontendUrl).origin;
const internalVideoPath = /^\/api\/coach\/videos\/[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/;

export function normalizeExerciseVideoUrl(url) {
  if (!url?.startsWith(frontendOrigin + '/')) return url;
  const path = url.slice(frontendOrigin.length);
  return internalVideoPath.test(path) ? path : url;
}

export function exerciseVideoReferences(filename) {
  const path = '/api/coach/videos/' + filename;
  return [path, frontendOrigin + path];
}

export function programExerciseVideoUrl() {
  return `COALESCE(NULLIF(TRIM(e.video_url), ''), (
    SELECT library.video_url FROM exercise_library library
    WHERE library.name_key = LOWER(TRIM(REGEXP_REPLACE(
      REPLACE(REPLACE(REPLACE(e.name, 'ي', 'ی'), 'ك', 'ک'), '‌', ' '), '[[:space:]]+', ' '
    )))
    AND NULLIF(TRIM(library.video_url), '') IS NOT NULL
    ORDER BY library.id LIMIT 1
  ))`;
}

export async function canUseExerciseVideo(videoUrl, auth) {
  if (!videoUrl) return true;
  videoUrl = normalizeExerciseVideoUrl(videoUrl);
  if (internalVideoPath.test(videoUrl)) {
    return canReadExerciseVideo(videoUrl.split('/').at(-1), auth);
  }
  try { return ['http:', 'https:'].includes(new URL(videoUrl).protocol); }
  catch { return false; }
}

export async function canReadExerciseVideo(filename, auth) {
  if (!/^[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(filename)) return false;
  if (filename.startsWith(auth.sub + '_')) return true;
  const references = exerciseVideoReferences(filename);
  const [[entry]] = await pool.execute(
    'SELECT id FROM exercise_library WHERE video_url IN (?,?) LIMIT 1', references,
  );
  if (entry) return true;
  const [[programVideo]] = await pool.execute(
    `SELECT e.id FROM program_exercises e JOIN programs p ON p.id=e.program_id
     JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     WHERE p.coach_id=? AND student.club_id=? AND coach.club_id=? AND e.video_url IN (?,?) LIMIT 1`,
    [auth.sub, auth.clubId, auth.clubId, ...references],
  );
  return Boolean(programVideo);
}
