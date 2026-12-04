import { Router } from 'express';
import { z } from 'zod';
import { authenticate, adminOnly } from '../middleware/authenticate.js';
import { pool } from '../database/pool.js';
import { programStatusExpression } from '../programStatus.js';

const router = Router();
router.use(authenticate, adminOnly);

router.get('/', async (req, res) => {
  const parsed = z.object({ from: z.iso.date(), to: z.iso.date() }).safeParse(req.query);
  if (!parsed.success || parsed.data.from > parsed.data.to) {
    return res.status(400).json({ message: 'بازه زمانی گزارش معتبر نیست.' });
  }
  const { from, to } = parsed.data;
  const club = req.auth.clubId;
  const [members] = await pool.execute(`SELECT u.id, u.name, u.mobile, u.status, u.created_at AS createdAt
    FROM users u JOIN roles r ON r.id=u.role_id WHERE u.club_id=? AND r.name='student'
    ORDER BY u.created_at DESC, u.id`, [club]);
  const [coaches] = await pool.execute(`SELECT u.id, u.name, u.status,
    (SELECT COUNT(*) FROM coach_students cs JOIN users s ON s.id=cs.student_id AND s.club_id=u.club_id WHERE cs.coach_id=u.id) AS studentCount,
    (SELECT COUNT(*) FROM programs p JOIN users s ON s.id=p.student_id AND s.club_id=u.club_id
      WHERE p.coach_id=u.id AND p.created_at>=? AND p.created_at<DATE_ADD(?, INTERVAL 1 DAY)) AS programCount
    FROM users u JOIN roles r ON r.id=u.role_id WHERE u.club_id=? AND r.name='coach' ORDER BY u.name`, [from, to, club]);
  const [programs] = await pool.execute(`SELECT p.id, student.name AS studentName, coach.name AS coachName,
    d.title, ${programStatusExpression()} AS status, p.created_at AS createdAt
    FROM programs p JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
    LEFT JOIN program_details d ON d.program_id=p.id
    WHERE student.club_id=? AND coach.club_id=? AND p.created_at>=? AND p.created_at<DATE_ADD(?, INTERVAL 1 DAY)
    ORDER BY p.created_at DESC, p.id`, [club, club, from, to]);
  const [measurements] = await pool.execute(`SELECT m.id, s.id AS studentId, s.name AS studentName,
    m.measured_at AS measuredAt, m.weight, m.body_fat_percent AS bodyFat, m.chest_size AS chest,
    m.waist_size AS waist, m.arm_size AS arm, m.hip_size AS hip, m.thigh_size AS thigh, m.calf_size AS calf
    FROM body_measurements m JOIN users s ON s.id=m.student_id JOIN roles r ON r.id=s.role_id
    WHERE s.club_id=? AND r.name='student' AND m.measured_at>=? AND m.measured_at<DATE_ADD(?, INTERVAL 1 DAY)
    ORDER BY s.name, m.measured_at, m.id`, [club, from, to]);
  return res.json({ members, coaches, programs, measurements });
});

export default router;
