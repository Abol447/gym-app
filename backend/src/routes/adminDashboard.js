import { Router } from 'express';
import { authenticate, adminOnly } from '../middleware/authenticate.js';
import { pool } from '../database/pool.js';
import { programStatusExpression, todayInTehran } from '../programStatus.js';

const router = Router();
router.use(authenticate, adminOnly);

router.get('/', async (req, res) => {
  const clubId = req.auth.clubId;
  const today = todayInTehran();
  const [[users]] = await pool.execute(
    `SELECT COALESCE(SUM(r.name='student' AND u.status='active'), 0) AS activeMembers,
      COALESCE(SUM(r.name='coach' AND u.status='active'), 0) AS activeCoaches,
      COALESCE(SUM(r.name='student'), 0) AS totalMembers
     FROM users u JOIN roles r ON r.id=u.role_id WHERE u.club_id=?`, [clubId],
  );
  const [[programs]] = await pool.execute(
    `SELECT COUNT(*) AS activePrograms FROM programs p
     JOIN users coach ON coach.id=p.coach_id JOIN users student ON student.id=p.student_id
     WHERE coach.club_id=? AND student.club_id=? AND (${programStatusExpression()})='active'`, [clubId, clubId],
  );
  const [recentMembers] = await pool.execute(
    `SELECT u.id, u.name, u.status, u.created_at AS createdAt FROM users u
     JOIN roles r ON r.id=u.role_id WHERE u.club_id=? AND r.name='student'
     ORDER BY u.created_at DESC, u.id DESC LIMIT 5`, [clubId],
  );
  const [activity] = await pool.execute(
    `SELECT DATE_FORMAT(p.created_at, '%Y-%m-%d') AS date, COUNT(*) AS count
     FROM programs p JOIN users coach ON coach.id=p.coach_id JOIN users student ON student.id=p.student_id
     WHERE coach.club_id=? AND student.club_id=? AND p.created_at>=DATE_SUB(?, INTERVAL 6 DAY)
       AND p.created_at<DATE_ADD(?, INTERVAL 1 DAY)
     GROUP BY DATE(p.created_at) ORDER BY DATE(p.created_at)`, [clubId, clubId, today, today],
  );
  res.json({ stats: { ...users, ...programs }, recentMembers, activity, today });
});

export default router;
