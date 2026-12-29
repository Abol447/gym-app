import { pool } from '../database/pool.js';
import { measurementColumns } from '../measurements.js';
import { programStatusExpression } from '../programStatus.js';

const measurementSelect = Object.entries(measurementColumns).map(([field, column]) => 'b.' + column + ' AS ' + field).join(', ');

export async function deleteProgram({ id, clubId, coachId }) {
  const params = [id, clubId, clubId];
  if (coachId) params.push(coachId);
  const [result] = await pool.execute(
    `DELETE p FROM programs p JOIN users student ON student.id=p.student_id
     JOIN users coach ON coach.id=p.coach_id
     WHERE p.id=? AND student.club_id=? AND coach.club_id=?${coachId ? ' AND p.coach_id=?' : ''}`,
    params,
  );
  return result.affectedRows > 0;
}

export async function getProgramDetails({ id, clubId, coachId, studentId }) {
  const params = [id, clubId, clubId];
  if (coachId) params.push(coachId);
  if (studentId) params.push(studentId);
  const [[program]] = await pool.execute(
    `SELECT p.id,p.student_id AS studentId,p.coach_id AS coachId,${programStatusExpression()} AS status,p.created_at AS createdAt,
     COALESCE(p.started_at,p.created_at) AS startedAt,
     DATE_FORMAT(p.valid_until,'%Y-%m-%d') AS validUntil,
     COALESCE(pm.student_name,u.name) AS studentName,COALESCE(pm.student_mobile,u.mobile) AS studentMobile,
     coach.name AS coachName,d.title,d.notes,d.week_count AS weekCount,COALESCE(d.revision,1) AS revision
     FROM programs p JOIN users u ON u.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     LEFT JOIN program_details d ON d.program_id=p.id LEFT JOIN program_measurements pm ON pm.program_id=p.id
     WHERE p.id=? AND u.club_id=? AND coach.club_id=?${coachId ? ' AND p.coach_id=?' : ''}${studentId ? ' AND p.student_id=?' : ''}`, params,
  );
  if (!program) return null;
  const [exercises] = await pool.execute(
    `SELECT id,session_name AS sessionName,name,sets,repetitions,rest_seconds AS restSeconds,superset,set_type AS setType,set_load AS setLoad,set_description AS setDescription,
     video_url AS videoUrl,workout_days AS days,workout_weeks AS weeks FROM program_exercises WHERE program_id=? ORDER BY position`, [id],
  );
  const [[measurements]] = await pool.execute(
    `SELECT ${measurementSelect},b.measured_at AS measuredAt FROM program_measurements pm
     JOIN body_measurements b ON b.id=pm.measurement_id WHERE pm.program_id=?`, [id],
  );
  let previousMeasurements = null;
  if (measurements) {
    const [[previous]] = await pool.execute(
      `SELECT ${measurementSelect},b.measured_at AS measuredAt,pm.program_id AS programId,
       d.title AS programTitle FROM program_measurements pm JOIN body_measurements b ON b.id=pm.measurement_id
       JOIN programs p ON p.id=pm.program_id LEFT JOIN program_details d ON d.program_id=p.id
       JOIN users coach ON coach.id=p.coach_id
       WHERE b.student_id=? AND b.measured_at<? AND coach.club_id=?
       ORDER BY b.measured_at DESC,b.id DESC LIMIT 1`,
      [program.studentId, measurements.measuredAt, clubId],
    );
    previousMeasurements = previous || null;
  }
  const videoUrls = await resolveProgramExerciseVideos(exercises);
  return { ...program, revision: Number(program.revision), measurements: measurements || null, previousMeasurements,
    exercises: exercises.map((exercise, index) => ({ ...exercise,
      videoUrl: videoUrls[index],
      days: typeof exercise.days === 'string' ? JSON.parse(exercise.days) : (exercise.days || []),
      weeks: typeof exercise.weeks === 'string' ? JSON.parse(exercise.weeks) : (exercise.weeks || []),
    })) };
}
import { resolveProgramExerciseVideos } from '../exerciseVideo.js';
