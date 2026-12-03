import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) return res.status(401).json({ message: 'برای ادامه وارد حساب خود شوید.' });
  try { req.auth = jwt.verify(token, config.jwtSecret); next(); }
  catch { return res.status(401).json({ message: 'نشست شما منقضی یا نامعتبر است.' }); }
}

export function adminOnly(req, res, next) {
  if (req.auth?.role !== 'admin') return res.status(403).json({ message: 'اجازه دسترسی به این بخش را ندارید.' });
  next();
}
