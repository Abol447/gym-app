import { Router } from 'express';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { getProgramDetails } from '../repositories/programRepository.js';
import { programStatusExpression, todayInTehran } from '../programStatus.js';
import { measurementSchema, insertMeasurements } from '../measurements.js';
import { workoutReport } from '../workoutSessions.js';

const router = Router();
router.use(authenticate, async (req, res, next) => {
  if (req.auth.role !== 'student') return res.status(403).json({ message: 'دسترسی به پنل شاگرد مجاز نیست.' });
  const [[student]] = await pool.execute(
    `SELECT u.id,u.name,u.mobile FROM users u JOIN roles r ON r.id=u.role_id
     WHERE u.id=? AND u.club_id=? AND u.status='active' AND r.name='student'`,
    [req.auth.sub, req.auth.clubId],
  );
  if (!student) return res.status(403).json({ message: 'حساب شاگرد فعال نیست.' });
  req.student = student;
  next();
});

router.get('/', async (req, res) => {
  const parsed = z.coerce.number().int().min(1).safeParse(req.query.page || 1);
  if (!parsed.success) return res.status(400).json({ message: 'شماره صفحه معتبر نیست.' });
  const page = parsed.data;
  const params = [req.auth.sub, req.auth.clubId, req.auth.clubId];
  const from = `FROM programs p JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
    WHERE p.student_id=? AND student.club_id=? AND coach.club_id=?`;
  const [[stats]] = await pool.execute(
    `SELECT COUNT(*) AS total,COALESCE(SUM((${programStatusExpression()})='active'),0) AS active,
     COALESCE(SUM((${programStatusExpression()})='completed'),0) AS completed ${from}`, params,
  );
  const [programs] = await pool.execute(
    `SELECT p.id,${programStatusExpression()} AS status,p.created_at AS createdAt,
     COALESCE(p.started_at,p.created_at) AS startedAt,DATE_FORMAT(p.valid_until,'%Y-%m-%d') AS validUntil,
     coach.name AS coachName,(SELECT d.title FROM program_details d WHERE d.program_id=p.id) AS title,
     (SELECT er.status FROM program_extension_requests er WHERE er.program_id=p.id) AS extensionStatus
     ${from} ORDER BY p.created_at DESC,p.id DESC LIMIT 20 OFFSET ?`, [...params, (page - 1) * 20],
  );
  const [coaches] = await pool.execute(
    `SELECT coach.id,coach.name FROM coach_students cs JOIN users coach ON coach.id=cs.coach_id
     JOIN roles r ON r.id=coach.role_id WHERE cs.student_id=? AND coach.club_id=?
     AND coach.status='active' AND r.name='coach' ORDER BY coach.name,coach.id`,
    [req.auth.sub, req.auth.clubId],
  );
  const [measurements] = await pool.execute(
    `SELECT id,measured_at AS measuredAt,weight,height,arm_size AS armSize,
     chest_size AS chestSize,waist_size AS waistSize,hip_size AS hipSize,
     thigh_size AS thighSize,calf_size AS calfSize
     FROM body_measurements WHERE student_id=? AND source <> 'program' ORDER BY measured_at,id`, [req.auth.sub],
  );
  const [measurementRequests] = await pool.execute(
    `SELECT c.id,c.name FROM measurement_requests mr JOIN coach_students cs ON cs.coach_id=mr.coach_id AND cs.student_id=mr.student_id
     JOIN users c ON c.id=mr.coach_id WHERE mr.student_id=? AND mr.status='pending' AND c.club_id=? AND c.status='active'`,
    [req.auth.sub, req.auth.clubId],
  );
  const [nutritionRows] = await pool.execute(
    "SELECT coach_id AS coachId,title,meals,DATE_FORMAT(valid_until,'%Y-%m-%d') AS validUntil FROM nutrition_plans WHERE student_id=?", [req.student.id],
  );
  const nutritionPlans = coaches.flatMap(coach => {
    const plan = nutritionRows.find(row => row.coachId === coach.id);
    if (!plan) return [];
    const expired = Boolean(plan.validUntil && plan.validUntil < todayInTehran());
    const meals = expired ? [] : typeof plan.meals === 'string' ? JSON.parse(plan.meals) : plan.meals;
    return [{ coach, title: plan.title, validUntil: plan.validUntil, expired, meals }];
  });
  const [supplementRows] = await pool.execute("SELECT coach_id AS coachId,title,items,DATE_FORMAT(valid_until,'%Y-%m-%d') AS validUntil FROM supplement_plans WHERE student_id=?", [req.student.id]);
  const supplementPlans = coaches.flatMap(coach => {
    const plan = supplementRows.find(item => item.coachId === coach.id);
    if (!plan) return [];
    const items = typeof plan.items === 'string' ? JSON.parse(plan.items) : plan.items;
    const expired = Boolean(plan.validUntil && plan.validUntil < todayInTehran());
    return [{ coach, title: plan.title, validUntil: plan.validUntil, expired, items: expired ? [] : items.map(item => ({ ...item, instructions: item.instructions || item.timing || '' })) }];
  });
  res.json({ student: req.student, programs, coaches, measurements, measurementRequests, nutritionPlans, supplementPlans, stats, pagination: {
    page, pages: Math.ceil(stats.total / 20), total: stats.total,
  } });
});

router.post('/measurements', async (req, res) => {
  const requiredSize = z.number().positive().max(9999.99);
  const parsed = measurementSchema.extend({ weight: requiredSize, height: requiredSize, chestSize: requiredSize,
    waistSize: requiredSize, armSize: requiredSize, hipSize: requiredSize, thighSize: requiredSize, calfSize: requiredSize }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'تمام اندازه‌های بدنی را وارد کنید.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute('SELECT id FROM users WHERE id=? FOR UPDATE', [req.auth.sub]);
    await insertMeasurements(connection, req.auth.sub, parsed.data, 'student');
    await connection.execute("UPDATE measurement_requests SET status='completed',completed_at=CURRENT_TIMESTAMP WHERE student_id=? AND status='pending'", [req.auth.sub]);
    await connection.commit();
    res.status(201).json({ message: 'مشخصات بدنی ثبت شد.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
});

router.get('/programs/:id', async (req, res) => {
  const program = await getProgramDetails({ id: req.params.id, clubId: req.auth.clubId, studentId: req.auth.sub });
  if (!program) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  if (program.status === 'completed') return res.status(403).json({ message: 'اعتبار برنامه به پایان رسیده است. برای دسترسی دوباره درخواست تمدید بفرستید.' });
  if (program.status === 'pending') return res.status(403).json({ message: 'برنامه هنوز توسط مربی فعال نشده است.' });
  res.json(program);
});

const workoutSchema = z.object({
  id: z.uuid(),
  durationSeconds: z.number().int().min(0).max(604800),
  sets: z.array(z.object({
    exerciseId: z.uuid(),
    weight: z.number().min(0).max(2000).multipleOf(0.01),
    reps: z.number().int().min(1).max(1000),
  })).min(1).max(500),
});

router.post('/programs/:id/workout-sessions', async (req, res) => {
  const parsed = workoutSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'وزن، تکرار یا مدت جلسه معتبر نیست.' });
  const { id, durationSeconds, sets } = parsed.data;
  const program = await getProgramDetails({ id: req.params.id, clubId: req.auth.clubId, studentId: req.auth.sub });
  if (!program) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  const [existing] = await pool.execute(
    'SELECT id,finished_at AS finishedAt,duration_seconds AS durationSeconds,recorded_sets AS sets FROM workout_sessions WHERE id=? AND program_id=?',
    [id, program.id],
  );
  if (existing.length) return res.json(workoutReport(existing[0]));
  if (program.status !== 'active') return res.status(403).json({ message: 'فقط برای برنامهٔ فعال می‌توانید جلسه ثبت کنید.' });
  const names = new Map(program.exercises.map(exercise => [exercise.id, exercise.name]));
  if (sets.some(set => !names.has(set.exerciseId))) return res.status(409).json({ message: 'حرکات برنامه تغییر کرده‌اند. صفحهٔ برنامه را دوباره باز کنید.' });
  const snapshot = sets.map(set => ({ ...set, name: names.get(set.exerciseId) }));
  await pool.execute(
    `INSERT INTO workout_sessions (id,program_id,duration_seconds,recorded_sets)
     SELECT ?,p.id,?,? FROM programs p LEFT JOIN program_details d ON d.program_id=p.id
     WHERE p.id=? AND p.student_id=? AND p.status='active' AND (p.valid_until IS NULL OR p.valid_until>=?)
       AND COALESCE(d.revision,1)=?
     ON DUPLICATE KEY UPDATE workout_sessions.id=workout_sessions.id`,
    [id, durationSeconds, JSON.stringify(snapshot), program.id, req.auth.sub, todayInTehran(), program.revision],
  );
  const [[saved]] = await pool.execute(
    'SELECT id,finished_at AS finishedAt,duration_seconds AS durationSeconds,recorded_sets AS sets FROM workout_sessions WHERE id=? AND program_id=?',
    [id, program.id],
  );
  if (!saved) return res.status(409).json({ message: 'جلسه ذخیره نشد. وضعیت و حرکات برنامه را دوباره بررسی کنید.' });
  res.json(workoutReport(saved));
});

router.post('/programs/:id/extension', async (req, res) => {
  if (!z.uuid().safeParse(req.params.id).success) return res.status(400).json({ message: 'شناسه برنامه معتبر نیست.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [[program]] = await connection.execute(
      `SELECT ${programStatusExpression()} AS status FROM programs p
       JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
       WHERE p.id=? AND p.student_id=? AND student.club_id=? AND coach.club_id=? FOR UPDATE`,
      [req.params.id, req.auth.sub, req.auth.clubId, req.auth.clubId],
    );
    if (!program || program.status !== 'completed') {
      await connection.rollback();
      return res.status(404).json({ message: 'برنامه پایان‌یافته پیدا نشد.' });
    }
    const [[existing]] = await connection.execute('SELECT status FROM program_extension_requests WHERE program_id=? FOR UPDATE', [req.params.id]);
    if (existing?.status === 'pending') {
      await connection.rollback();
      return res.status(409).json({ message: 'درخواست تمدید قبلاً ثبت شده است.' });
    }
    await connection.execute(`INSERT INTO program_extension_requests (program_id,status,requested_at,responded_at,days)
      VALUES (?,'pending',CURRENT_TIMESTAMP,NULL,NULL) ON DUPLICATE KEY UPDATE
      status='pending',requested_at=CURRENT_TIMESTAMP,responded_at=NULL,days=NULL`, [req.params.id]);
    await connection.commit();
    res.status(201).json({ message: 'درخواست تمدید برای مربی ارسال شد.' });
  } catch (error) { await connection.rollback(); throw error; }
  finally { connection.release(); }
});

router.get('/programs/:id/videos/:filename', async (req, res) => {
  const { id, filename } = req.params;
  if (!/^[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(filename)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  const [exercises] = await pool.execute(
    `SELECT e.name,e.video_url AS videoUrl FROM program_exercises e JOIN programs p ON p.id=e.program_id
     JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     WHERE p.id=? AND p.student_id=? AND student.club_id=? AND coach.club_id=?
     AND (${programStatusExpression()}) NOT IN ('completed','pending')`,
    [id, req.auth.sub, req.auth.clubId, req.auth.clubId],
  );
  const videoUrls = await resolveProgramExerciseVideos(exercises);
  if (!videoUrls.includes('/api/coach/videos/' + filename)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  res.set('Cache-Control', 'private, no-cache');
  res.vary('Authorization');
  res.sendFile(path.join(fileURLToPath(new URL('../../storage/videos/', import.meta.url)), filename), { cacheControl: false });
});

export default router;
import { resolveProgramExerciseVideos } from '../exerciseVideo.js';
