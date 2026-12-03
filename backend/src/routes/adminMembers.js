import { Router } from 'express';
import { z } from 'zod';
import { authenticate, adminOnly } from '../middleware/authenticate.js';
import * as members from '../repositories/memberRepository.js';
const router=Router(); router.use(authenticate,adminOnly);
const normalizeMobile=value=>String(value??'').replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g,'');
router.get('/stats',async(req,res,next)=>{try{res.json({stats:await members.getMemberStats(req.auth.clubId)});}catch(e){next(e);}});
router.get('/',async(req,res,next)=>{try{const q=z.object({search:z.string().optional(),status:z.preprocess(value=>value===''?undefined:value,z.enum(['active','inactive','blocked']).optional()),page:z.coerce.number().int().min(1).default(1),limit:z.coerce.number().int().min(1).max(50).default(10)}).parse(req.query);res.json(await members.listMembers({clubId:req.auth.clubId,...q}));}catch(e){next(e);}});
router.post('/',async(req,res,next)=>{try{const p=z.object({name:z.string().trim().min(2),mobile:z.preprocess(normalizeMobile,z.string().regex(/^09\d{9}$/)),password:z.string().min(8)}).safeParse(req.body);if(!p.success)return res.status(400).json({message:'اطلاعات عضو معتبر نیست.',errors:p.error.flatten().fieldErrors});res.status(201).json({member:await members.createMember({clubId:req.auth.clubId,...p.data})});}catch(e){if(e?.code==='ER_DUP_ENTRY')return res.status(409).json({message:'این شماره همراه قبلاً ثبت شده است.'});next(e);}});
router.patch('/:id/status',async(req,res,next)=>{try{const{status}=z.object({status:z.enum(['active','inactive','blocked'])}).parse(req.body);const ok=await members.updateMemberStatus({id:req.params.id,clubId:req.auth.clubId,status});if(!ok)return res.status(404).json({message:'عضو پیدا نشد.'});res.json({message:'وضعیت عضو تغییر کرد.'});}catch(e){next(e);}});
router.get('/:id', async (req, res) => {
  const member = await members.getMember({ id: req.params.id, clubId: req.auth.clubId });
  if (!member) return res.status(404).json({ message: 'شاگرد پیدا نشد.' });
  res.json({ member });
});

router.put('/:id', async (req, res) => {
  const payload = z.object({
    name: z.string().trim().min(2).max(150),
    mobile: z.preprocess(normalizeMobile, z.string().regex(/^09\d{9}$/)),
    status: z.enum(['active', 'inactive', 'blocked']),
  }).strict().safeParse(req.body);
  if (!payload.success) return res.status(400).json({ message: 'نام و شماره همراه را بررسی کنید. مشخصات بدنی هنگام ثبت برنامه توسط مربی دریافت می‌شود.' });
  try {
    const updated = await members.updateMember({ id: req.params.id, clubId: req.auth.clubId, ...payload.data });
    if (!updated) return res.status(404).json({ message: 'شاگرد پیدا نشد.' });
    res.json({ message: 'مشخصات شاگرد ذخیره شد.' });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'این شماره همراه قبلاً ثبت شده است.' });
    throw error;
  }
});
export default router;
