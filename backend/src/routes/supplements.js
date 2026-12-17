import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { todayInTehran } from '../programStatus.js';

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
  const [[plan]] = await pool.execute('SELECT title,items,DATE_FORMAT(valid_until,\'%Y-%m-%d\') AS validUntil,GREATEST(0,DATEDIFF(valid_until,?)+1) AS remainingDays FROM supplement_plans WHERE coach_id=? AND student_id=?', [todayInTehran(), req.auth.sub, req.params.id]);
  const items = plan ? (typeof plan.items === 'string' ? JSON.parse(plan.items) : plan.items) : [];
  res.json({ title: plan?.title || '', validUntil: plan?.validUntil || null, remainingDays: plan?.remainingDays ?? null, items: items.map(item => ({ ...item, instructions: item.instructions || item.timing || '', timing: item.timing || item.instructions || '' })) });
});
router.put('/:id', async (req, res) => {
  const parsed = z.object({ title: z.string().trim().min(1).max(150), items: z.array(z.object({
    name: z.string().trim().min(1).max(150), amount: z.string().trim().max(200).optional(), instructions: z.string().trim().min(1).max(2000),
  })).min(1).max(100), validityDays: z.number().int().min(1).max(3650).optional(), copy: z.boolean().optional() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'عنوان، نام موارد و دستور مصرف را کامل کنید.' });
  try {
  await pool.execute(`INSERT INTO supplement_plans(coach_id,student_id,title,items,valid_until) VALUES (?,?,?,?,DATE_ADD(?, INTERVAL ? DAY))
    ${parsed.data.copy ? '' : 'ON DUPLICATE KEY UPDATE title=VALUES(title),items=VALUES(items),valid_until=IF(? IS NULL,valid_until,VALUES(valid_until))'}`, [req.auth.sub, req.params.id, parsed.data.title, JSON.stringify(parsed.data.items), todayInTehran(), parsed.data.validityDays == null ? null : parsed.data.validityDays - 1, ...(!parsed.data.copy ? [parsed.data.validityDays ?? null] : [])]);
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شاگرد از قبل برنامه مکمل دارد.' });
    throw error;
  }
  res.json({ message: 'برنامه مکمل ذخیره شد.' });
});
router.delete('/:id', async (req, res) => {
  const [result] = await pool.execute('DELETE FROM supplement_plans WHERE coach_id=? AND student_id=?', [req.auth.sub, req.params.id]);
  if (!result.affectedRows) return res.status(404).json({ message: 'برنامه مکمل پیدا نشد.' });
  res.json({ message: 'برنامه مکمل حذف شد.' });
});
export default router;
