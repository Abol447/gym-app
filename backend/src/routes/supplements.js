import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
router.use(authenticate, async (req, res, next) => {
  if (req.auth.role !== 'coach') return res.status(403).json({ message: 'دسترسی مربی لازم است.' });
  next();
});
router.use('/:id', async (req, res, next) => {
  if (!z.uuid().safeParse(req.params.id).success) return res.status(400).json({ message: 'شناسه شاگرد معتبر نیست.' });
  const [[student]] = await pool.execute(`SELECT u.id FROM coach_students cs JOIN users u ON u.id=cs.student_id
    JOIN roles r ON r.id=u.role_id WHERE cs.coach_id=? AND cs.student_id=? AND u.club_id=? AND u.status='active' AND r.name='student'`, [req.auth.sub, req.params.id, req.auth.clubId]);
  if (!student) return res.status(404).json({ message: 'شاگرد فعال پیدا نشد.' });
  next();
});
router.get('/:id', async (req, res) => {
  const [[plan]] = await pool.execute('SELECT title,items FROM supplement_plans WHERE coach_id=? AND student_id=?', [req.auth.sub, req.params.id]);
  const items = plan ? (typeof plan.items === 'string' ? JSON.parse(plan.items) : plan.items) : [];
  res.json({ title: plan?.title || '', items: items.map(item => ({ ...item, instructions: item.instructions || item.timing || '', timing: item.timing || item.instructions || '' })) });
});
router.put('/:id', async (req, res) => {
  const parsed = z.object({ title: z.string().trim().min(1).max(150), items: z.array(z.object({
    name: z.string().trim().min(1).max(150), amount: z.string().trim().max(200), instructions: z.string().trim().min(1).max(2000),
  })).min(1).max(100) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'عنوان، نام موارد و دستور مصرف را کامل کنید.' });
  await pool.execute(`INSERT INTO supplement_plans(coach_id,student_id,title,items) VALUES (?,?,?,?)
    ON DUPLICATE KEY UPDATE title=VALUES(title),items=VALUES(items)`, [req.auth.sub, req.params.id, parsed.data.title, JSON.stringify(parsed.data.items)]);
  res.json({ message: 'برنامه مکمل ذخیره شد.' });
});
export default router;
