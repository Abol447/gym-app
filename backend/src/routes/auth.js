import { Router } from 'express';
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

