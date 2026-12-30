import { Router } from 'express';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { authenticate, adminOnly } from '../middleware/authenticate.js';
import { pool } from '../database/pool.js';
import { getProgramDetails, deleteProgram } from '../repositories/programRepository.js';
import { programStatusExpression } from '../programStatus.js';

const router = Router();
router.use(authenticate, adminOnly);

router.get('/', async (req, res) => {
  const parsed = z.object({
    search: z.string().trim().max(150).default(''),
    status: z.enum(['', 'active', 'completed', 'cancelled']).default(''),
    page: z.coerce.number().int().min(1).default(1),
  }).safeParse(req.query);
  if (!parsed.success) return res.status(400).json({ message: 'فیلتر برنامه‌ها معتبر نیست.' });
  const { search, status, page } = parsed.data;
  const conditions = ['student.club_id=?', 'coach.club_id=?'];
  const params = [req.auth.clubId, req.auth.clubId];
  if (status) { conditions.push('(' + programStatusExpression() + ')=?'); params.push(status); }
  if (search) {
    conditions.push('(student.name LIKE ? OR coach.name LIKE ? OR d.title LIKE ?)');
    params.push(...Array(3).fill('%' + search + '%'));
  }
  const from = `FROM programs p JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
    LEFT JOIN program_details d ON d.program_id=p.id WHERE ${conditions.join(' AND ')}`;
  const [[count]] = await pool.execute('SELECT COUNT(*) AS total ' + from, params);
  const [programs] = await pool.execute(
    `SELECT p.id,${programStatusExpression()} AS status,p.created_at AS createdAt,
     COALESCE(p.started_at,p.created_at) AS startedAt,DATE_FORMAT(p.valid_until,'%Y-%m-%d') AS validUntil,
     student.name AS studentName,coach.name AS coachName,d.title ${from}
     ORDER BY p.created_at DESC,p.id DESC LIMIT 20 OFFSET ?`, [...params, (page - 1) * 20],
  );
  res.json({ programs, pagination: { page, pages: Math.ceil(count.total / 20), total: count.total } });
});

router.delete('/:id', async (req, res) => {
  if (!z.uuid().safeParse(req.params.id).success) return res.status(400).json({ message: 'شناسه برنامه معتبر نیست.' });
  const deleted = await deleteProgram({ id: req.params.id, clubId: req.auth.clubId });
  if (!deleted) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  res.json({ message: 'برنامه حذف شد.' });
});

router.get('/:id', async (req, res) => {
  const program = await getProgramDetails({ id: req.params.id, clubId: req.auth.clubId });
  if (!program) return res.status(404).json({ message: 'برنامه پیدا نشد.' });
  res.json(program);
});

router.get('/:id/videos/:filename', async (req, res) => {
  const { id, filename } = req.params;
  if (!/^[a-f0-9-]+_[a-f0-9-]+\.(mp4|webm|mov)$/.test(filename)) {
    return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  }
  const [exercises] = await pool.execute(
    `SELECT e.name,e.video_url AS videoUrl FROM program_exercises e JOIN programs p ON p.id=e.program_id
     JOIN users student ON student.id=p.student_id JOIN users coach ON coach.id=p.coach_id
     WHERE p.id=? AND student.club_id=? AND coach.club_id=?`,
    [id, req.auth.clubId, req.auth.clubId],
  );
  const videoUrls = await resolveProgramExerciseVideos(exercises);
  if (!videoUrls.includes('/api/coach/videos/' + filename)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
  const directory = fileURLToPath(new URL('../../storage/videos/', import.meta.url));
  res.set('Cache-Control', 'private, no-cache');
  res.vary('Authorization');
  res.sendFile(path.join(directory, filename), { cacheControl: false });
});

export default router;
import { resolveProgramExerciseVideos } from '../exerciseVideo.js';
