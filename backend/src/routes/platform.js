import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
router.use(authenticate, (req, res, next) => {
  if (req.auth.role !== 'superadmin') return res.status(403).json({ message: 'دسترسی مدیر کل لازم است.' });
  next();
});
router.get('/users', async (req, res) => {
  const parsed = z.object({ search: z.string().trim().max(150).default(''), page: z.coerce.number().int().min(1).default(1) }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'فیلتر معتبر نیست.' });
  const { search, page } = parsed.data;
  const pattern = '%' + search.replace(/[\\%_]/g, '\\$&') + '%';
  const where = `FROM users u JOIN roles r ON r.id=u.role_id JOIN clubs c ON c.id=u.club_id
    WHERE (u.name LIKE ? OR u.mobile LIKE ? OR c.name LIKE ?)`;
  const params = [pattern, pattern, pattern];
  const [[{ total }]] = await pool.execute('SELECT COUNT(*) AS total ' + where, params);
  const [users] = await pool.execute(`SELECT u.id,u.name,u.mobile,u.status,r.name AS role,c.name AS clubName
    ${where} ORDER BY u.created_at DESC,u.id LIMIT 30 OFFSET ?`, [...params, (page - 1) * 30]);
  res.json({ users, total: Number(total), pages: Math.ceil(Number(total) / 30) });
});
router.patch('/users/:id/status', async (req, res) => {
  const id = z.uuid().safeParse(req.params.id);
  const payload = z.object({ status: z.enum(['active', 'inactive', 'blocked']) }).strict().safeParse(req.body);
  if (!id.success || !payload.success) return res.status(400).json({ message: 'وضعیت معتبر نیست.' });
  const [result] = await pool.execute(`UPDATE users u JOIN roles r ON r.id=u.role_id SET u.status=? WHERE u.id=? AND r.name<>'superadmin'`, [payload.data.status, id.data]);
  if (!result.affectedRows) return res.status(404).json({ message: 'کاربر قابل تغییر پیدا نشد.' });
  res.json({ message: 'وضعیت کاربر ذخیره شد.' });
});
export default router;
