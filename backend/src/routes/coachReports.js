import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../middleware/authenticate.js';
import { pool } from '../database/pool.js';
import { programStatusExpression } from '../programStatus.js';

const router = Router();
router.use(authenticate, (req, res, next) => {
  if (req.auth.role !== 'coach') return res.status(403).json({ message: 'دسترسی مربی لازم است.' });
  next();
});
router.get('/', async (req, res) => {
  const parsed = z.object({ from: z.iso.date(), to: z.iso.date() }).safeParse(req.query);
  if (!parsed.success || parsed.data.from > parsed.data.to) return res.status(400).json({ message: 'بازه زمانی گزارش معتبر نیست.' });
  const { from, to } = parsed.data;
  const { sub, clubId } = req.auth;
  const [members] = await pool.execute(`SELECT u.id,u.name,u.mobile,u.status,cs.created_at AS createdAt
    FROM coach_students cs JOIN users u ON u.id=cs.student_id JOIN roles r ON r.id=u.role_id
    WHERE cs.coach_id=? AND u.club_id=? AND r.name='student' ORDER BY cs.created_at DESC,u.id`, [sub, clubId]);
  const [programs] = await pool.execute(`SELECT p.id,p.student_id AS studentId,s.name AS studentName,d.title,
    ${programStatusExpression()} AS status,p.created_at AS createdAt
    FROM programs p JOIN users s ON s.id=p.student_id LEFT JOIN program_details d ON d.program_id=p.id
    WHERE p.coach_id=? AND s.club_id=? AND p.created_at>=? AND p.created_at<DATE_ADD(?,INTERVAL 1 DAY)
    ORDER BY p.created_at DESC,p.id`, [sub, clubId, from, to]);
  const [measurements] = await pool.execute(`SELECT m.id,m.student_id AS studentId,s.name AS studentName,
    m.measured_at AS measuredAt,m.weight,m.height,m.arm_size AS armSize,m.chest_size AS chestSize,
    m.waist_size AS waistSize,m.hip_size AS hipSize,m.thigh_size AS thighSize,m.calf_size AS calfSize
    FROM body_measurements m JOIN users s ON s.id=m.student_id
    JOIN coach_students cs ON cs.student_id=s.id
    WHERE cs.coach_id=? AND s.club_id=? AND m.measured_at>=? AND m.measured_at<DATE_ADD(?,INTERVAL 1 DAY)
    ORDER BY m.measured_at,m.id`, [sub, clubId, from, to]);
  res.json({ members, programs, measurements });
});
export default router;
