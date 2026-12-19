import { Router } from 'express';
import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto';
import { sendSms } from '../services/sms.js';
import { pool } from '../database/pool.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { config } from '../config.js';
import { findUserByMobile } from '../repositories/userRepository.js';
import { authenticate } from '../middleware/authenticate.js';

const pin = z.string().regex(/^[0-9]{4}$/);
const normalizeDigits = value => value.replace(/[۰-۹٠-٩]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.includes(digit) ? digit.charCodeAt(0) - 0x06f0 : digit.charCodeAt(0) - 0x0660));
const loginSchema = z.object({
  phone: z.string().trim().regex(/^09\d{9}$/, 'شماره همراه باید ۱۱ رقم و با 09 شروع شود.'),
  password: z.string().min(4).max(72),
});

export function createAuthRouter(userRepository = { findUserByMobile }) {
  const router = Router();

  async function resetPassword(req, res, confirm) {
    const schema = confirm ? loginSchema.extend({ password: pin, code: z.string().regex(/^[a-zA-Z0-9]{24}$/) }) : loginSchema.pick({ phone: true });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'شماره همراه، کد و رمز جدید را بررسی کنید.' });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      const [[user]] = await connection.execute(
        `SELECT u.id,u.password_hash AS passwordHash FROM users u JOIN roles r ON r.id=u.role_id
         WHERE u.mobile=? AND u.status='active' AND r.name IN ('coach','student') FOR UPDATE`, [parsed.data.phone],
      );
      if (user) {
        const code = confirm ? parsed.data.code : randomBytes(12).toString('hex');
        const hash = createHash('sha256').update(code).update(user.passwordHash).digest('hex');
        if (confirm) {
          const [result] = await connection.execute(
            'DELETE FROM password_resets WHERE user_id=? AND token_hash=? AND expires_at>UTC_TIMESTAMP()', [user.id, hash],
          );
          if (result.affectedRows) {
            await connection.execute('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(parsed.data.password, 12), user.id]);
            await connection.commit();
            return res.json({ message: 'رمز عبور تغییر کرد.' });
          }
        } else {
          const [[recent]] = await connection.execute(
            'SELECT user_id FROM password_resets WHERE user_id=? AND expires_at>DATE_ADD(UTC_TIMESTAMP(), INTERVAL 9 MINUTE)', [user.id],
          );
          if (!recent) {
            await connection.execute(
              `INSERT INTO password_resets (user_id,token_hash,expires_at)
               VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE))
               ON DUPLICATE KEY UPDATE token_hash=?,expires_at=DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE)`,
              [user.id, hash, hash],
            );
            const password = String(randomInt(1000, 10000));
            const loginUrl = new URL('/login', config.frontendUrl).href;
            await connection.execute('UPDATE users SET password_hash=? WHERE id=?', [await bcrypt.hash(password, 12), user.id]);
            await sendSms(parsed.data.phone, `مربی من - رمز جدید ورود شما: ${password}\nورود به سایت: ${loginUrl}`);
          }
        }
      }
      await connection.commit();
      if (confirm) return res.status(400).json({ message: 'کد بازیابی نامعتبر است یا اعتبارش تمام شده است.' });
      res.json({ message: 'اگر حساب فعالی با این شماره وجود داشته باشد، رمز جدید پیامک می‌شود.' });
    } catch (error) {
      await connection.rollback();
      if (!confirm && (error.status === 502 || error.status === 503)) {
        console.warn('Password recovery SMS failed:', error.status);
        return res.status(503).json({ message: 'ارسال پیامک انجام نشد. لطفاً دوباره تلاش کنید.' });
      }
      throw error;
    } finally { connection.release(); }
  }
  router.post('/forgot-password', (req, res) => resetPassword(req, res, false));
  router.post('/reset-password', (req, res) => resetPassword(req, res, true));

  router.post('/change-password', authenticate, async (req, res) => {
    if (!['coach', 'student'].includes(req.auth.role)) return res.status(403).json({ message: 'دسترسی مجاز نیست.' });
    const parsed = z.object({ currentPassword: z.string().min(1).max(72), newPassword: pin }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'رمز جدید باید دقیقاً ۴ رقم باشد.' });
    const [[user]] = await pool.execute('SELECT password_hash AS passwordHash FROM users WHERE id=? AND club_id=? AND status=\'active\'', [req.auth.sub, req.auth.clubId]);
    if (!user || !await bcrypt.compare(parsed.data.currentPassword, user.passwordHash)) return res.status(400).json({ message: 'رمز فعلی اشتباه است.' });
    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
    const [result] = await pool.execute('UPDATE users SET password_hash=? WHERE id=? AND club_id=? AND status=\'active\' AND password_hash=?', [passwordHash, req.auth.sub, req.auth.clubId, user.passwordHash]);
    if (!result.affectedRows) return res.status(409).json({ message: 'رمز حساب تغییر کرده است. دوباره تلاش کنید.' });
    res.json({ message: 'رمز عبور تغییر کرد.' });
  });

  router.post('/register', async (req, res, next) => {
    const parsed = loginSchema.extend({
      password: pin,
      name: z.string().trim().min(2).max(150),
      clubName: z.string().trim().max(150).optional(),
      trialCode: z.string().trim().max(50).optional(),
    }).safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'نام، شماره همراه و رمز ۴ رقمی را بررسی کنید.' });
    let connection;
    try {
      const { name, phone, password, trialCode } = parsed.data;
      if (trialCode && trialCode.toUpperCase() !== coachTrialCode) {
        return res.status(400).json({ message: 'کد اعتبار رایگان معتبر نیست.' });
      }
      const days = trialCode ? coachTrialDays : 0;
      const passwordHash = await bcrypt.hash(password, 12);
      connection = await pool.getConnection();
      await connection.beginTransaction();
      const [[role]] = await connection.execute("SELECT id FROM roles WHERE name='coach'");
      const clubId = randomUUID();
      const id = randomUUID();
      await connection.execute('INSERT INTO clubs(id,name) VALUES (?,?)', [clubId, name]);
      await connection.execute(
        'INSERT INTO users(id,club_id,role_id,name,mobile,password_hash,coach_access_until) VALUES (?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(), INTERVAL ? DAY))',
        [id, clubId, role.id, name, phone, passwordHash, days],
      );
      await connection.commit();
      if (!days) return res.status(201).json({ message: 'حساب ساخته شد. مدیر سامانه باید اعتبار پنل شما را فعال کند.' });
      const token = jwt.sign({ sub: id, clubId, role: 'coach' }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
      res.status(201).json({ token, user: { id, clubId, name, phone, role: { id: role.id, name: 'coach' } } });
    } catch (error) {
      if (connection) await connection.rollback();
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شماره همراه قبلاً ثبت شده است. وارد حساب خود شوید.' });
      next(error);
    } finally { connection?.release(); }
  });

  router.post('/login', async (req, res, next) => {
    try {
  const parsed = loginSchema.safeParse({ ...req.body, phone: typeof req.body?.phone === 'string' ? normalizeDigits(req.body.phone) : req.body?.phone });

  if (!parsed.success) {
    return res.status(400).json({
      message: 'اطلاعات واردشده معتبر نیست.',
      errors: parsed.error.flatten().fieldErrors,
    });
  }

  const user = await userRepository.findUserByMobile(parsed.data.phone);
  const normalizedPassword = normalizeDigits(parsed.data.password);
  const passwordMatches = user && (await bcrypt.compare(parsed.data.password, user.passwordHash)
    || (normalizedPassword !== parsed.data.password && await bcrypt.compare(normalizedPassword, user.passwordHash)));

  if (!user || !passwordMatches || user.status !== 'active') {
    return res.status(401).json({ message: 'شماره همراه یا رمز عبور اشتباه است.' });
  }
  if (user.role.name === 'coach' && user.coachAccessActive === 0) {
    return res.status(403).json({ message: coachAccessExpiredMessage });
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

import { coachTrialCode, coachTrialDays, coachAccessExpiredMessage } from '../coachAccess.js';
