import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { pool } from '../database/pool.js';
import { coachAccessExpiredMessage } from '../coachAccess.js';

export async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'برای ادامه وارد حساب خود شوید.' });
  try { req.auth = jwt.verify(token, config.jwtSecret); }
  catch { return res.status(401).json({ message: 'نشست شما منقضی یا نامعتبر است.' }); }
  try {
    const [[user]] = await pool.execute(
      `SELECT u.status,r.name AS role,COALESCE(u.coach_access_until > UTC_TIMESTAMP(), 0) AS coachAccessActive
       FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.id=? AND u.club_id=?`, [req.auth.sub || '', req.auth.clubId || ''],
    );
    if (!user || user.status !== 'active' || user.role !== req.auth.role) {
      return res.status(401).json({ message: 'حساب شما غیرفعال شده یا دسترسی آن تغییر کرده است. دوباره وارد شوید.' });
    }
    if (user.role === 'coach' && !user.coachAccessActive) return res.status(401).json({ message: coachAccessExpiredMessage });
    next();
  } catch (error) { next(error); }
}

export function adminOnly(req, res, next) {
  if (req.auth?.role !== 'admin') return res.status(403).json({ message: 'اجازه دسترسی به این بخش را ندارید.' });
  next();
}
