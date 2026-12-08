import { Router } from 'express';
import { randomUUID, randomInt } from 'node:crypto';
import { sendSms } from '../services/sms.js';
import { config } from '../config.js';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';

const router = Router();
router.use(authenticate, (req, res, next) => {
  if (req.auth.role !== 'coach') return res.status(403).json({ message: 'دسترسی مربی لازم است.' });
  next();
});
const schema = z.object({
  name: z.string().trim().min(2).max(150),
  mobile: z.string().trim().regex(/^09\d{9}$/),
  status: z.enum(['active', 'inactive', 'blocked']).default('active'),
});
async function save(req, res) {
  const parsed = schema.safeParse(req.body);
  const editing = Boolean(req.params.id);
  if (!parsed.success || (editing && !z.uuid().safeParse(req.params.id).success)) {
    return res.status(400).json({ message: 'نام و شماره همراه را بررسی کنید.' });
  }
  const { name, mobile, status } = parsed.data;
  const password = editing ? null : String(randomInt(1000, 10000));
  const hash = editing ? null : await bcrypt.hash(password, 12);
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const id = editing ? req.params.id : randomUUID();
    if (editing) {
      const [[student]] = await connection.execute(`SELECT u.id FROM users u
        JOIN coach_students cs ON cs.student_id=u.id JOIN roles r ON r.id=u.role_id
        WHERE u.id=? AND cs.coach_id=? AND u.club_id=? AND r.name='student' FOR UPDATE`, [id, req.auth.sub, req.auth.clubId]);
      if (!student) { await connection.rollback(); return res.status(404).json({ message: 'شاگرد پیدا نشد.' }); }
      await connection.execute('UPDATE users SET name=?,mobile=?,status=? WHERE id=?', [name, mobile, status, id]);
    } else {
      const [[role]] = await connection.execute("SELECT id FROM roles WHERE name='student'");
      await connection.execute("INSERT INTO users(id,club_id,role_id,name,mobile,password_hash,status) VALUES (?,?,?,?,?,?,'active')", [id, req.auth.clubId, role.id, name, mobile, hash]);
      await connection.execute('INSERT INTO coach_students(coach_id,student_id) VALUES (?,?)', [req.auth.sub, id]);
      const loginUrl = new URL('/login', config.frontendUrl).href;
      await sendSms(mobile, `مربی من - رمز اولیه ورود شما: ${password}\nورود به سایت: ${loginUrl}`);
    }
    await connection.commit();
    res.status(editing ? 200 : 201).json({ id });
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شماره همراه قبلاً ثبت شده است.' });
    if (error.status === 502 || error.status === 503) return res.status(error.status).json({ message: error.message });
    throw error;
  } finally { connection.release(); }
}
router.post('/', save);
router.put('/:id', save);
export default router;
