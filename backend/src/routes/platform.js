import { Router } from 'express';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
const creditManagerMobile = '09015524449';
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
    u.previous_management_role AS previousManagementRole,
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
async function changeUserAccess(req, res, change) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("SELECT id FROM roles WHERE name='superadmin' FOR UPDATE");
    const [[actor]] = await connection.execute(
      "SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? AND u.status='active' AND r.name='superadmin' FOR UPDATE",
      [req.auth.sub],
    );
    if (!actor) {
      await connection.rollback();
      return res.status(403).json({ message: 'دسترسی مدیر کل لازم است.' });
    }
    const result = await change(connection);
    await connection.commit();
    return res.status(result.status).json(result.body);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شماره همراه قبلاً ثبت شده است.' });
    throw error;
  } finally { connection.release(); }
}

router.post('/managers', async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(2).max(150),
    mobile: z.string().trim().regex(/^09\d{9}$/),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'نام و شماره همراه را بررسی کنید.' });
  const password = randomBytes(18).toString('base64url');
  const hash = await bcrypt.hash(password, 12);
  return changeUserAccess(req, res, async connection => {
    const clubId = randomUUID();
    await connection.execute('INSERT INTO clubs(id,name) VALUES (?,?)', [clubId, 'مدیریت سامانه']);
    await connection.execute(
      "INSERT INTO users(id,club_id,role_id,name,mobile,password_hash) VALUES (?,?,(SELECT id FROM roles WHERE name='superadmin'),?,?,?)",
      [randomUUID(), clubId, parsed.data.name, parsed.data.mobile, hash],
    );
    res.set('Cache-Control', 'no-store');
    return { status: 201, body: { message: 'حساب مدیر کل ساخته شد.', password } };
  });
});

router.patch('/users/:id/management-access', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const parsed = z.object({ enabled: z.boolean() }).safeParse(req.body);
  if (!id.success || !parsed.success || id.data === req.auth.sub) {
    return res.status(400).json({ message: 'تغییر این دسترسی مجاز نیست.' });
  }
  return changeUserAccess(req, res, async connection => {
    const [result] = parsed.data.enabled
      ? await connection.execute(
        `UPDATE users u JOIN roles prev ON prev.id=u.role_id JOIN roles next_role ON next_role.name='superadmin'
         SET u.previous_management_role=prev.name,u.role_id=next_role.id
         WHERE u.id=? AND prev.name IN ('admin','coach','student') AND u.status='active'`, [id.data],
      )
      : await connection.execute(
        `UPDATE users u JOIN roles current_role ON current_role.id=u.role_id
         JOIN roles prev ON prev.name=u.previous_management_role
         SET u.role_id=prev.id,u.previous_management_role=NULL
         WHERE u.id=? AND current_role.name='superadmin' AND prev.name IN ('admin','coach','student')`, [id.data],
      );
    return result.affectedRows
      ? { status: 200, body: { message: 'دسترسی مدیریت به‌روزرسانی شد.' } }
      : { status: 409, body: { message: 'دسترسی این حساب قابل تغییر نیست. فهرست را تازه کنید.' } };
  });
});

router.patch('/users/:id/status', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const payload = z.object({ status: z.enum(['active', 'inactive', 'blocked']) }).strict().safeParse(req.body);
  if (!id.success || !payload.success) return res.status(400).json({ message: 'وضعیت معتبر نیست.' });
  if (id.data === req.auth.sub) return res.status(400).json({ message: 'وضعیت حساب خودتان قابل تغییر نیست.' });
  return changeUserAccess(req, res, async connection => {
    const [result] = await connection.execute('UPDATE users SET status=? WHERE id=?', [payload.data.status, id.data]);
    return result.affectedRows
      ? { status: 200, body: { message: 'وضعیت کاربر ذخیره شد.' } }
      : { status: 404, body: { message: 'کاربر پیدا نشد.' } };
  });
});
router.post('/coaches/:id/credit', async (req, res) => {
  const [[creditManager]] = await pool.execute(
    `SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id
     WHERE u.id=? AND u.club_id=? AND u.mobile=? AND u.status='active' AND r.name='superadmin'`,
    [req.auth.sub, req.auth.clubId, creditManagerMobile],
  );
  if (!creditManager) return res.status(403).json({ message: 'افزودن روز اعتبار فقط برای حساب مجاز امکان‌پذیر است.' });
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
