import { Router } from 'express';
import { z } from 'zod';
import { authenticate, adminOnly } from '../middleware/authenticate.js';
import * as coaches from '../repositories/coachRepository.js';

const router = Router();
router.use(authenticate, adminOnly);

const normalizeMobile = (value) => String(value ?? '')
  .replace(/[۰-۹]/g, (digit) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)))
  .replace(/\D/g, '');

router.get('/stats', async (req, res, next) => {
  try {
    const stats = await coaches.getCoachStats(req.auth.clubId);
    res.json({ stats });
  } catch (error) {
    next(error);
  }
});

router.get('/', async (req, res, next) => {
  try {
    const query = z.object({
      search: z.string().trim().optional(),
      status: z.preprocess(
        (value) => value === '' ? undefined : value,
        z.enum(['active', 'inactive', 'blocked']).optional(),
      ),
      page: z.coerce.number().int().min(1).default(1),
      limit: z.coerce.number().int().min(1).max(50).default(10),
    }).parse(req.query);

    res.json(await coaches.listCoaches({
      clubId: req.auth.clubId,
      ...query,
    }));
  } catch (error) {
    next(error);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const payload = z.object({
      name: z.string().trim().min(2, 'نام مربی باید حداقل دو کاراکتر باشد.'),
      mobile: z.preprocess(
        normalizeMobile,
        z.string().regex(/^09\d{9}$/, 'شماره همراه باید ۱۱ رقم و با 09 شروع شود.'),
      ),
      password: z.string().min(8, 'رمز عبور باید حداقل ۸ کاراکتر باشد.'),
    }).safeParse(req.body);

    if (!payload.success) {
      return res.status(400).json({
        message: 'اطلاعات مربی معتبر نیست.',
        errors: payload.error.flatten().fieldErrors,
      });
    }

    const coach = await coaches.createCoach({
      clubId: req.auth.clubId,
      ...payload.data,
    });

    return res.status(201).json({ coach });
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({
        message: 'این شماره همراه قبلاً ثبت شده است.',
      });
    }

    return next(error);
  }
});

router.patch('/:id/status', async (req, res, next) => {
  try {
    const { status } = z.object({
      status: z.enum(['active', 'inactive', 'blocked']),
    }).parse(req.body);

    const updated = await coaches.updateCoachStatus({
      id: req.params.id,
      clubId: req.auth.clubId,
      status,
    });

    if (!updated) {
      return res.status(404).json({ message: 'مربی پیدا نشد.' });
    }

    return res.json({ message: 'وضعیت مربی تغییر کرد.' });
  } catch (error) {
    return next(error);
  }
});

export default router;
