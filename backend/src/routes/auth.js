import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { pool } from '../database/pool.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { findUserByMobile } from '../repositories/userRepository.js';

const loginSchema = z.object({
  phone: z.string().trim().regex(/^09\d{9}$/, 'شماره همراه باید ۱۱ رقم و با 09 شروع شود.'),
  password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.').max(72),
});

export function createAuthRouter(userRepository = { findUserByMobile }) {
  const router = Router();

  router.post('/register', async (req, res, next) => {
    const parsed = loginSchema.extend({
      name: z.string().trim().min(2).max(150),
      clubName: z.string().trim().min(2).max(150),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'نام، نام باشگاه، شماره همراه و رمز حداقل ۸ کاراکتری را بررسی کنید.' });
    let connection;
    try {
      const { name, clubName, phone, password } = parsed.data;
      const passwordHash = await bcrypt.hash(password, 12);
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [[role]] = await connection.execute("SELECT id FROM roles WHERE name='admin'");
      const clubId = randomUUID();
      const id = randomUUID();
      await connection.execute('INSERT INTO clubs(id,name) VALUES (?,?)', [clubId, clubName]);
      await connection.execute('INSERT INTO users(id,club_id,role_id,name,mobile,password_hash) VALUES (?,?,?,?,?,?)', [id, clubId, role.id, name, phone, passwordHash]);
      const token = jwt.sign({ sub: id, clubId, role: 'admin' }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
      await connection.commit();
      res.status(201).json({ token, user: { id, clubId, name, phone, role: { id: role.id, name: 'admin' } } });
    } catch (error) {
      if (connection) await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شماره همراه قبلاً ثبت شده است. وارد حساب خود شوید.' });
      next(error);
    } finally { connection?.release(); }
  });

  router.post('/login', async (req, res, next) => {
    try {
  const parsed = loginSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({
      message: 'اطلاعات واردشده معتبر نیست.',
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const user = await userRepository.findUserByMobile(parsed.data.phone);
  const passwordMatches = user
    ? await bcrypt.compare(parsed.data.password, user.passwordHash)
    : false;

  if (!user || !passwordMatches || user.status !== 'active') {
    return res.status(401).json({ message: 'شماره همراه یا رمز عبور اشتباه است.' });
  }

  const token = jwt.sign(
    { sub: user.id, clubId: user.clubId, role: user.role.name },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn },
  );

  return res.json({
    message: 'ورود با موفقیت انجام شد.',
    token,
    user: {
      id: user.id,
      clubId: user.clubId,
      name: user.name,
      phone: user.mobile,
      role: user.role,
    },
    });
    } catch (error) {
      next(error);
    }
  });

  return router;
}

export default createAuthRouter();

