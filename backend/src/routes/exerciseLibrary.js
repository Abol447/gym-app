import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { parseVideoUpload, saveVideoUpload } from '../middleware/videoUpload.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { canReadExerciseVideo, canUseExerciseVideo } from '../exerciseVideo.js';

const directory = fileURLToPath(new URL('../../storage/videos/', import.meta.url));
const schema = z.object({
  name: z.string().trim().min(1).max(150),
  notes: z.string().trim().max(2000).default(''),
  videoUrl: z.string().trim().max(2000).default(''),
  revision: z.number().int().min(1).optional(),
});
const normalizeName = name => name.normalize('NFKC').replace(/ي/g, 'ی').replace(/ك/g, 'ک')
  .replace(/[\s\u200c]+/g, ' ').trim().toLowerCase();

export function createExerciseLibraryRouter(role) {
  const router = Router();
  router.use(authenticate, async (req, res, next) => {
    if (req.auth.role !== role) return res.status(403).json({ message: 'اجازه دسترسی به بانک حرکات را ندارید.' });
    const [[user]] = await pool.execute(
      `SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id
       WHERE u.id=? AND u.club_id=? AND u.status='active' AND r.name=?`,
      [req.auth.sub, req.auth.clubId, role],
    );
    if (!user) return res.status(403).json({ message: 'حساب شما فعال نیست.' });
    next();
  });
  router.get('/', async (req, res) => {
    const [exercises] = await pool.execute(
      `SELECT e.id,e.name,e.notes,e.video_url AS videoUrl,e.revision,e.coach_id AS creatorId FROM exercise_library e
       WHERE NOT EXISTS (SELECT 1 FROM exercise_library older WHERE older.name_key=e.name_key AND older.id<e.id)
       ORDER BY e.name,e.id`, [],
    );
    res.json({ exercises: exercises.map(exercise => ({
      ...exercise, canEdit: exercise.creatorId === req.auth.sub || req.auth.role === 'superadmin', notes: exercise.notes || '', videoUrl: exercise.videoUrl || '', revision: Number(exercise.revision),
    })) });
  });
  async function save(req, res) {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'نام و اطلاعات حرکت را بررسی کنید.' });
    const { name, notes, videoUrl, revision } = parsed.data;
    const nameKey = normalizeName(name);
    if (!nameKey || nameKey.length > 150 || !await canUseExerciseVideo(videoUrl, req.auth)) {
      return res.status(400).json({ message: 'نام حرکت یا آدرس ویدئو معتبر نیست.' });
    }
    const editing = Boolean(req.params.id);
    const id = editing ? req.params.id : randomUUID();
    if (editing && !z.uuid().safeParse(id).success) return res.status(400).json({ message: 'شناسه حرکت معتبر نیست.' });
    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();
      // Serialize global-library writes across all coach accounts.
      await connection.execute("SELECT id FROM roles WHERE name='coach' FOR UPDATE");
      let existingKey;
      if (editing) {
        const [[existing]] = await connection.execute('SELECT revision,coach_id AS creatorId,name_key AS nameKey FROM exercise_library WHERE id=? FOR UPDATE', [id]);
        if (!existing) { await connection.rollback(); return res.status(404).json({ message: 'حرکت پیدا نشد.' }); }
        existingKey = existing.nameKey;
        if (existing.creatorId !== req.auth.sub && req.auth.role !== 'superadmin') {
          await connection.rollback();
          return res.status(403).json({ message: 'فقط سازنده حرکت می‌تواند آن را ویرایش کند.' });
        }
        if (Number(existing.revision) !== revision) {
          await connection.rollback();
          return res.status(409).json({ message: 'حرکت تغییر کرده است. بانک را دوباره بارگذاری کنید.' });
        }
      }
      if (existingKey !== nameKey) {
        const [[duplicate]] = await connection.execute('SELECT id FROM exercise_library WHERE name_key=? AND id<>? LIMIT 1', [nameKey, id]);
        if (duplicate) { await connection.rollback(); return res.status(409).json({ message: 'این حرکت در بانک مشترک وجود دارد. آن را از فهرست انتخاب کنید.' }); }
      }
      if (editing) {
        await connection.execute('UPDATE exercise_library SET name=?,name_key=?,notes=?,video_url=?,revision=revision+1 WHERE id=?',
          [name, nameKey, notes, videoUrl || null, id]);
      } else {
        await connection.execute('INSERT INTO exercise_library (id,coach_id,club_id,name,name_key,notes,video_url) VALUES (?,?,?,?,?,?,?)',
          [id, req.auth.sub, req.auth.clubId, name, nameKey, notes, videoUrl || null]);
      }
      await connection.commit();
      res.status(editing ? 200 : 201).json({ exercise: { id, name, notes, videoUrl, canEdit: true, revision: editing ? revision + 1 : 1 } });
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
  }
  router.post('/', save);
  router.put('/:id', save);
  router.post('/videos', parseVideoUpload, saveVideoUpload);
  router.get('/videos/:filename', async (req, res) => {
    if (!await canReadExerciseVideo(req.params.filename, req.auth)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
    res.sendFile(path.join(directory, req.params.filename));
  });
  return router;
}
