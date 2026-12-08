import { Router } from 'express';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { getProgramDetails } from '../repositories/programRepository.js';
import { programStatusExpression } from '../programStatus.js';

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
     FROM body_measurements WHERE student_id=? ORDER BY measured_at,id`, [req.auth.sub],
  );
  res.json({ student: req.student, programs, coaches, measurements, stats, pagination: {
    page, pages: Math.ceil(stats.total / 20), total: stats.total,
  } });
});

router.get('/programs/:id', async (req, res) => {
  const program = await getProgramDetails({ id: req.params.id, clubId: req.auth.clubId, studentId: req.auth.sub });
  if (!program) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  if (program.status === 'completed') return res.status(403).json({ message: 'اعتبار برنامه به پایان رسیده است. برای دسترسی دوباره درخواست تمدید بفرستید.' });
  res.json(program);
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
  const [[video]] = await pool.execute(
    `SELECT e.id FROM program_exercises e JOIN programs p ON p.id=e.program_id
     JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     WHERE p.id=? AND p.student_id=? AND student.club_id=? AND coach.club_id=? AND e.video_url=?
     AND (${programStatusExpression()}) <> 'completed' LIMIT 1`,
    [id, req.auth.sub, req.auth.clubId, req.auth.clubId, '/api/coach/videos/' + filename],
  );
  if (!video) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  res.sendFile(path.join(fileURLToPath(new URL('../../storage/videos/', import.meta.url)), filename));
});

export default router;
