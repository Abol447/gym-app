import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate, adminOnly } from '../middleware/authenticate.js';

const router = Router();
router.use(authenticate, adminOnly);

async function findCoach(id, clubId) {
  const [[coach]] = await pool.execute(
    "SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=? AND u.club_id=? AND r.name='coach'",
    [id, clubId],
  );
  return coach;
}

router.get('/:id/students', async (req, res) => {
  if (!await findCoach(req.params.id, req.auth.clubId)) {
    return res.status(404).json({ message: 'مربی پیدا نشد.' });
  }
  const [students] = await pool.execute(
    `SELECT u.id, u.name, u.mobile, u.status, (cs.student_id IS NOT NULL) AS assigned
     FROM users u JOIN roles r ON r.id=u.role_id
     LEFT JOIN coach_students cs ON cs.student_id=u.id AND cs.coach_id=?
     WHERE u.club_id=? AND r.name='student' ORDER BY u.name, u.id`,
    [req.params.id, req.auth.clubId],
  );
  res.json({ students });
});

router.put('/:id/students/:studentId', async (req, res) => {
  const payload = z.object({ assigned: z.boolean() }).safeParse(req.body);
  if (!payload.success) return res.status(400).json({ message: 'انتخاب شاگرد معتبر نیست.' });
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const [users] = await connection.execute(
      `SELECT u.id, u.status, r.name AS role FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.club_id=? AND u.id IN (?, ?) ORDER BY u.id FOR UPDATE`,
      [req.auth.clubId, req.params.id, req.params.studentId],
    );
    const coach = users.find(user => user.id === req.params.id && user.role === 'coach');
    const student = users.find(user => user.id === req.params.studentId && user.role === 'student');
    if (!coach || !student || (payload.data.assigned && (coach.status !== 'active' || student.status !== 'active'))) {
      await connection.rollback();
      return res.status(400).json({ message: 'برای تخصیص، مربی و شاگرد باید فعال و متعلق به همین باشگاه باشند.' });
    }
    if (payload.data.assigned) {
      await connection.execute('INSERT IGNORE INTO coach_students (coach_id, student_id) VALUES (?, ?)', [coach.id, student.id]);
    } else {
      await connection.execute('DELETE FROM coach_students WHERE coach_id=? AND student_id=?', [coach.id, student.id]);
    }
    await connection.commit();
    res.json({ assigned: payload.data.assigned });
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
});

export default router;
