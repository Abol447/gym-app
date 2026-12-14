import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { parseVideoUpload, saveVideoUpload } from '../middleware/videoUpload.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { measurementSchema, measurementColumns, insertMeasurements } from '../measurements.js';
import { getProgramDetails, deleteProgram } from '../repositories/programRepository.js';
import { canUseExerciseVideo, canReadExerciseVideo } from '../exerciseVideo.js';
import { programStatusExpression, todayInTehran } from '../programStatus.js';

const videoDirectory = fileURLToPath(new URL('../../storage/videos/', import.meta.url));

const router = Router();
router.use(authenticate, async (req, res, next) => {
  const { sub, clubId, role } = req.auth;
  if (role !== 'coach' || typeof sub !== 'string' || typeof clubId !== 'string') {
    return res.status(403).json({ message: 'دسترسی به پنل مربی مجاز نیست.' });
  }
  const [[coach]] = await pool.execute(
    `SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.id = ? AND u.club_id = ? AND u.status = 'active' AND r.name = 'coach'`,
    [sub, clubId],
  );
  if (!coach) return res.status(403).json({ message: 'حساب مربی فعال نیست.' });
  next();
});

router.get('/', async (req, res) => {
  const { sub, clubId } = req.auth;
  const [programs] = await pool.execute(
    `SELECT p.id, p.student_id AS studentId, u.name AS studentName, ${programStatusExpression()} AS status,
            COALESCE(p.started_at,p.created_at) AS startedAt,
            p.created_at AS createdAt, DATE_FORMAT(p.valid_until, '%Y-%m-%d') AS validUntil,
            d.title, d.notes
     FROM programs p JOIN users u ON u.id = p.student_id
     LEFT JOIN program_details d ON d.program_id=p.id
     JOIN roles r ON r.id = u.role_id
     WHERE p.coach_id = ? AND u.club_id = ? AND r.name = 'student'
     ORDER BY p.created_at DESC, p.id DESC`,
    [sub, clubId],
  );
  const [eligibleStudents] = await pool.execute(
    `SELECT u.id, u.name, u.mobile, u.status,
       b.weight, b.chest_size AS chestSize,
       b.waist_size AS waistSize, b.measured_at AS measuredAt,
       b.height, b.arm_size AS armSize, b.hip_size AS hipSize,
       b.thigh_size AS thighSize, b.calf_size AS calfSize
     FROM coach_students cs JOIN users u ON u.id=cs.student_id
     JOIN roles r ON r.id = u.role_id
     LEFT JOIN body_measurements b ON b.id=(
       SELECT latest.id FROM body_measurements latest WHERE latest.student_id=u.id
       ORDER BY latest.measured_at DESC, latest.id DESC LIMIT 1
     )
     WHERE cs.coach_id=? AND u.club_id = ? AND r.name = 'student'
     ORDER BY u.name, u.id`,
    [sub, clubId],
  );
  const [extensionRequests] = await pool.execute(
    `SELECT p.id AS programId, u.name AS studentName, d.title, er.requested_at AS requestedAt
     FROM program_extension_requests er JOIN programs p ON p.id=er.program_id
     JOIN users u ON u.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     LEFT JOIN program_details d ON d.program_id=p.id
     WHERE p.coach_id=? AND coach.club_id=? AND u.club_id=? AND er.status='pending'
     ORDER BY er.requested_at, p.id`, [sub, clubId, clubId],
  );
  res.json({ programs, eligibleStudents, extensionRequests });
});

router.post('/programs/:id/extension', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const decision = z.discriminatedUnion('action', [
    z.object({ action: z.literal('approve'), days: z.number().int().min(1).max(3650) }),
    z.object({ action: z.literal('reject') }),
  ]).safeParse(req.body);
  if (!id.success || !decision.success) return res.status(400).json({ message: 'پاسخ درخواست یا تعداد روز معتبر نیست.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[program]] = await connection.execute(
      `SELECT ${programStatusExpression()} AS status FROM programs p
       JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
       WHERE p.id=? AND p.coach_id=? AND student.club_id=? AND coach.club_id=? FOR UPDATE`,
      [id.data, req.auth.sub, req.auth.clubId, req.auth.clubId],
    );
    const [[request]] = await connection.execute('SELECT status FROM program_extension_requests WHERE program_id=? FOR UPDATE', [id.data]);
    if (!program || request?.status !== 'pending') {
      await connection.rollback();
      return res.status(404).json({ message: 'درخواست در انتظار بررسی پیدا نشد.' });
    }
    if (decision.data.action === 'approve') {
      if (program.status !== 'completed') {
        await connection.rollback();
        return res.status(409).json({ message: 'وضعیت برنامه تغییر کرده است. صفحه را دوباره بارگذاری کنید.' });
      }
      await connection.execute("UPDATE programs SET valid_until=DATE_ADD(?, INTERVAL ? DAY),status='active',started_at=CURRENT_TIMESTAMP WHERE id=?", [todayInTehran(), decision.data.days - 1, id.data]);
      await connection.execute('UPDATE program_details SET revision=revision+1 WHERE program_id=?', [id.data]);
    }
    await connection.execute('UPDATE program_extension_requests SET status=?,responded_at=CURRENT_TIMESTAMP,days=? WHERE program_id=?',
      [decision.data.action === 'approve' ? 'approved' : 'rejected', decision.data.days ?? null, id.data]);
    await connection.commit();
    res.json({ message: decision.data.action === 'approve' ? 'برنامه تمدید شد.' : 'درخواست رد شد.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
});

const programSchema = z.object({
  studentId: z.uuid(),
  validUntil: z.iso.date().nullable(),
  title: z.string().trim().min(2).max(150),
  notes: z.string().trim().max(5000).default(''),
  weekCount: z.number().int().min(1).max(52).nullable().default(null),
  revision: z.number().int().min(1).optional(),
  measurements: measurementSchema.extend({ weight: z.number().positive().max(9999.99) }),
  exercises: z.array(z.object({
    sessionName: z.string().trim().max(100).default(''),
    name: z.string().trim().min(1).max(150),
    sets: z.coerce.number().int().min(1).max(100),
    repetitions: z.string().trim().min(1).max(100),
    restSeconds: z.coerce.number().int().min(0).max(3600),
    superset: z.number().int().min(1).max(100).nullable().default(null),
    supersetNotes: z.string().trim().max(2000).nullable().default(''),
    notes: z.string().trim().max(2000).default(''),
    videoUrl: z.string().max(2000).default(''),
    weeks: z.array(z.number().int().min(1).max(52)).max(52).default([])
      .transform(weeks => [...new Set(weeks)].sort((a, b) => a - b)),
    days: z.array(z.enum(['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'])).min(1).max(7)
      .transform(days => [...new Set(days)]),
  })).min(1).max(100),
}).superRefine((program, context) => {
  if (program.exercises.some(exercise => exercise.weeks.some(week => !program.weekCount || week > program.weekCount))) {
    context.addIssue({ code: 'custom', path: ['weekCount'], message: 'هفته‌های حرکت باید در بازه هفته‌های برنامه باشند.' });
  }
});

async function saveProgram(req, res) {
  const editing = Boolean(req.params.id);
  if (editing && !z.uuid().safeParse(req.params.id).success) return res.status(400).json({ message: 'شناسه برنامه معتبر نیست.' });
  const parsed = programSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'مشخصات برنامه، وزن فعلی شاگرد و روزهای حرکات را بررسی کنید.' });
  const { sub, clubId } = req.auth;
  const { studentId, validUntil, title, notes, exercises, measurements, weekCount } = parsed.data;
  for (const exercise of exercises) {
    if (!exercise.videoUrl) continue;
    if (!await canUseExerciseVideo(exercise.videoUrl, req.auth)) return res.status(400).json({ message: 'آدرس ویدئو معتبر نیست.' });
  }
  const id = editing ? req.params.id : randomUUID();
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    let reactivating = false;
    if (editing) {
      const [[existing]] = await connection.execute(
        `SELECT p.student_id AS studentId,COALESCE(d.revision,1) AS revision,
         ${programStatusExpression()} AS status,p.status AS storedStatus
         FROM programs p JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
         LEFT JOIN program_details d ON d.program_id=p.id
         WHERE p.id=? AND p.coach_id=? AND student.club_id=? AND coach.club_id=? FOR UPDATE`,
        [id, sub, clubId, clubId],
      );
      if (!existing) {
        await connection.rollback();
        return res.status(404).json({ message: 'برنامه پیدا نشد.' });
      }
      if (existing.studentId !== studentId) {
        await connection.rollback();
        return res.status(400).json({ message: 'شاگرد برنامه هنگام ویرایش قابل تغییر نیست.' });
      }
      if (parsed.data.revision !== Number(existing.revision)) {
        await connection.rollback();
        return res.status(409).json({ message: 'برنامه در این فاصله تغییر کرده است. صفحه را دوباره باز کنید.' });
      }
      reactivating = existing.status === 'completed' && existing.storedStatus !== 'cancelled'
        && (!validUntil || validUntil >= todayInTehran());
    }
    const [[student]] = await connection.execute(
      `SELECT u.id,u.name,u.mobile FROM coach_students cs JOIN users u ON u.id=cs.student_id
       JOIN roles r ON r.id=u.role_id WHERE cs.coach_id=? AND cs.student_id=?
       AND u.club_id=? AND u.status='active' AND r.name='student' FOR UPDATE`,
      [sub, studentId, clubId],
    );
    if (!student && !editing) {
      await connection.rollback();
      return res.status(403).json({ message: 'این شاگرد فعال به شما تخصیص داده نشده است.' });
    }
    if (editing) {
      await connection.execute(
        "UPDATE programs SET valid_until=?,started_at=IF(?,CURRENT_TIMESTAMP,started_at),status=IF(?,'active',status) WHERE id=?",
        [validUntil, reactivating, reactivating, id],
      );
      await connection.execute(
        `INSERT INTO program_details (program_id,title,notes,week_count,revision) VALUES (?,?,?,?,2)
         ON DUPLICATE KEY UPDATE title=VALUES(title),notes=VALUES(notes),week_count=VALUES(week_count),revision=revision+1`,
        [id, title, notes, weekCount],
      );
      await connection.execute('DELETE FROM program_exercises WHERE program_id=?', [id]);
    } else {
      await connection.execute('INSERT INTO programs (id,coach_id,student_id,valid_until,started_at) VALUES (?,?,?,?,CURRENT_TIMESTAMP)', [id, sub, studentId, validUntil]);
      await connection.execute('INSERT INTO program_details (program_id,title,notes,week_count) VALUES (?,?,?,?)', [id, title, notes, weekCount]);
    }
    const [[snapshot]] = await connection.execute('SELECT measurement_id AS measurementId FROM program_measurements WHERE program_id=?', [id]);
    if (snapshot) {
      await connection.execute(
        'UPDATE body_measurements SET ' + Object.values(measurementColumns).map(column => column + '=?').join(',') + ' WHERE id=?',
        [...Object.keys(measurementColumns).map(field => measurements[field]), snapshot.measurementId],
      );
    } else {
      const [[owner]] = await connection.execute('SELECT name,mobile FROM users WHERE id=?', [studentId]);
      const measurementId = await insertMeasurements(connection, studentId, measurements);
      await connection.execute(
        'INSERT INTO program_measurements (program_id,measurement_id,student_name,student_mobile) VALUES (?,?,?,?)',
        [id, measurementId, owner.name, owner.mobile],
      );
    }
    for (const [position, exercise] of exercises.entries()) {
      await connection.execute(
        `INSERT INTO program_exercises (id,program_id,position,session_name,name,sets,repetitions,rest_seconds,notes,video_url,workout_days,workout_weeks,superset,superset_notes)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [randomUUID(), id, position, exercise.sessionName, exercise.name, exercise.sets, exercise.repetitions, exercise.restSeconds, exercise.notes, exercise.videoUrl || null, JSON.stringify(exercise.days), JSON.stringify(exercise.weeks), exercise.superset, exercise.supersetNotes],
      );
    }
    await connection.commit();
    res.status(editing ? 200 : 201).json({ id });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

router.post('/programs', saveProgram);
router.put('/programs/:id', saveProgram);

router.get('/programs/:id', async (req, res) => {
  const program = await getProgramDetails({ id: req.params.id, coachId: req.auth.sub, clubId: req.auth.clubId });
  if (!program) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  res.json(program);
});

router.delete('/programs/:id', async (req, res) => {
  if (!z.uuid().safeParse(req.params.id).success) return res.status(400).json({ message: 'شناسه برنامه معتبر نیست.' });
  const deleted = await deleteProgram({ id: req.params.id, clubId: req.auth.clubId, coachId: req.auth.sub });
  if (!deleted) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  res.json({ message: 'برنامه حذف شد.' });
});

router.post('/videos', parseVideoUpload, saveVideoUpload);

router.get('/videos/:filename', async (req, res) => {
  const filename = req.params.filename;
  if (!await canReadExerciseVideo(filename, req.auth) || !/^[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(filename)) {
    return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  }
  res.sendFile(path.join(videoDirectory, filename));
});

router.patch('/programs/:id/status', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const status = z.literal('active').safeParse(req.body?.status);
  if (!id.success || !status.success) return res.status(400).json({ message: 'وضعیت برنامه معتبر نیست.' });
  const [result] = await pool.execute(
    `UPDATE programs p JOIN users u ON u.id = p.student_id
     JOIN roles r ON r.id = u.role_id
     SET p.started_at=IF(p.status='active',COALESCE(p.started_at,p.created_at),CURRENT_TIMESTAMP),p.status='active'
     WHERE p.id = ? AND p.coach_id = ? AND u.club_id = ? AND r.name = 'student'
     AND (p.valid_until IS NULL OR p.valid_until>=?)`,
    [id.data, req.auth.sub, req.auth.clubId, todayInTehran()],
  );
  if (!result.affectedRows) {
    const program = await getProgramDetails({ id: id.data, coachId: req.auth.sub, clubId: req.auth.clubId });
    if (program?.status === 'completed') return res.status(400).json({ message: 'ابتدا تاریخ اعتبار برنامه را از بخش ویرایش تمدید کنید.' });
    return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  }
  res.json({ id: id.data, status: status.data });
});

export default router;
