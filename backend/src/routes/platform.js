import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
router.use(authenticate, (req, res, next) => {
  if (req.auth.role !== 'superadmin') return res.status(403).json({ message: 'دسترسی مدیر کل لازم است.' });
  next();
});
const userSorts = {
  newest: 'u.created_at DESC,u.id',
  leastCredit: 'remainingDays IS NULL,remainingDays ASC,u.created_at DESC,u.id',
  mostCredit: 'remainingDays IS NULL,remainingDays DESC,u.created_at DESC,u.id',
};

router.get('/users', async (req, res) => {
  const parsed = z.object({
    search: z.string().trim().max(150).default(''),
    page: z.coerce.number().int().min(1).default(1),
    sort: z.enum(['newest', 'leastCredit', 'mostCredit']).default('newest'),
  }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'فیلتر معتبر نیست.' });
  const { search, page, sort } = parsed.data;
  const pattern = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
  const where = `FROM users u JOIN roles r ON r.id=u.role_id JOIN clubs c ON c.id=u.club_id
    WHERE (u.name LIKE ? OR u.mobile LIKE ? OR c.name LIKE ?)`;
  const params = [pattern, pattern, pattern];
  const [[{ total }]] = await pool.execute('SELECT COUNT(*) AS total ' + where, params);
  const [users] = await pool.execute(`SELECT u.id,u.name,u.mobile,u.status,u.created_at AS createdAt,r.name AS role,c.name AS clubName,
    CASE WHEN r.name='coach' THEN CEIL(GREATEST(0,COALESCE(TIMESTAMPDIFF(SECOND,UTC_TIMESTAMP(),u.coach_access_until),0))/86400) END AS remainingDays,
    CASE WHEN r.name='coach' THEN (
      SELECT COUNT(*) FROM coach_students cs JOIN users s ON s.id=cs.student_id
      JOIN roles sr ON sr.id=s.role_id
      WHERE cs.coach_id=u.id AND s.club_id=u.club_id AND sr.name='student'
    ) END AS studentCount
    ${where} ORDER BY ${userSorts[sort]} LIMIT 30 OFFSET ?`, [...params, (page - 1) * 30]);
  res.json({ users, total: Number(total), pages: Math.ceil(Number(total) / 30) });
});
router.get('/coaches/:id/students', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  if (!id.success) return res.status(400).json({ message: 'شناسه مربی معتبر نیست.' });
  const [students] = await pool.execute(
    `SELECT s.id,s.name,s.mobile,s.status,
       (SELECT COUNT(*) FROM programs p WHERE p.coach_id=c.id AND p.student_id=s.id) AS trainingCount,
       EXISTS(SELECT 1 FROM nutrition_plans n WHERE n.coach_id=c.id AND n.student_id=s.id) AS hasNutrition
     FROM coach_students cs JOIN users c ON c.id=cs.coach_id
     JOIN roles cr ON cr.id=c.role_id JOIN users s ON s.id=cs.student_id
     JOIN roles sr ON sr.id=s.role_id
     WHERE c.id=? AND cr.name='coach' AND sr.name='student' AND s.club_id=c.club_id
     ORDER BY s.name,s.id`,
    [id.data],
  );
  res.json({ students });
});
router.patch('/users/:id/status', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const payload = z.object({ status: z.enum(['active', 'inactive', 'blocked']) }).strict().safeParse(req.body);
  if (!id.success || !payload.success) return res.status(400).json({ message: 'وضعیت معتبر نیست.' });
  const [result] = await pool.execute(`UPDATE users u JOIN roles r ON r.id=u.role_id SET u.status=? WHERE u.id=? AND r.name<>'superadmin'`, [payload.data.status, id.data]);
  if (!result.affectedRows) return res.status(404).json({ message: 'کاربر قابل تغییر پیدا نشد.' });
  res.json({ message: 'وضعیت کاربر ذخیره شد.' });
});
router.post('/coaches/:id/credit', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const payload = z.object({ days: z.number().int().min(1).max(3650) }).safeParse(req.body);
  if (!id.success || !payload.success) return res.status(400).json({ message: 'شناسه مربی یا تعداد روزها معتبر نیست.' });
  const [result] = await pool.execute(
    `UPDATE users u JOIN roles r ON r.id=u.role_id
     SET u.coach_access_until=DATE_ADD(GREATEST(UTC_TIMESTAMP(),COALESCE(u.coach_access_until,UTC_TIMESTAMP())), INTERVAL ? DAY)
     WHERE u.id=? AND r.name='coach'`,
    [payload.data.days, id.data],
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'مربی پیدا نشد.' });
  res.json({ message: 'اعتبار مربی شارژ شد.' });
});
router.get('/feedback', async (req, res) => {
  const page = z.coerce.number().int().min(1).max(1000000).safeParse(req.query.page ?? 1);
  if (!page.success) return res.status(400).json({ message: 'شماره صفحه معتبر نیست.' });
  const [feedback] = await pool.execute(
    `SELECT f.id,f.message,f.created_at AS createdAt,u.name AS coachName,u.mobile
     FROM coach_feedback f JOIN users u ON u.id=f.coach_id
     ORDER BY f.created_at DESC,f.id DESC LIMIT 21 OFFSET ?`,
    [(page.data - 1) * 20],
  );
  res.json({ feedback: feedback.slice(0, 20), hasNext: feedback.length > 20 });
});
export default router;
