import { randomUUID } from 'node:crypto';
import { Router, raw } from 'express';
import { z } from 'zod';
import { mkdir, writeFile } from 'node:fs/promises';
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
      `SELECT id,name,notes,video_url AS videoUrl,revision FROM exercise_library
       WHERE club_id=? ORDER BY name,id`, [req.auth.clubId],
    );
    res.json({ exercises: exercises.map(exercise => ({
      ...exercise, notes: exercise.notes || '', videoUrl: exercise.videoUrl || '', revision: Number(exercise.revision),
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
      // Serialize shared-library writes so concurrent coaches cannot create the same name.
      await connection.execute('SELECT id FROM clubs WHERE id=? FOR UPDATE', [req.auth.clubId]);
      if (editing) {
        const [[existing]] = await connection.execute('SELECT revision FROM exercise_library WHERE id=? AND club_id=? FOR UPDATE', [id, req.auth.clubId]);
        if (!existing) { await connection.rollback(); return res.status(404).json({ message: 'حرکت پیدا نشد.' }); }
        if (Number(existing.revision) !== revision) {
          await connection.rollback();
          return res.status(409).json({ message: 'حرکت تغییر کرده است. بانک را دوباره بارگذاری کنید.' });
        }
      }
      const [[duplicate]] = await connection.execute('SELECT id FROM exercise_library WHERE club_id=? AND name_key=? AND id<>? LIMIT 1', [req.auth.clubId, nameKey, id]);
      if (duplicate) { await connection.rollback(); return res.status(409).json({ message: 'این حرکت در بانک باشگاه وجود دارد. آن را از فهرست انتخاب کنید.' }); }
      if (editing) {
        await connection.execute('UPDATE exercise_library SET name=?,name_key=?,notes=?,video_url=?,revision=revision+1 WHERE id=? AND club_id=?',
          [name, nameKey, notes, videoUrl || null, id, req.auth.clubId]);
      } else {
        await connection.execute('INSERT INTO exercise_library (id,coach_id,club_id,name,name_key,notes,video_url) VALUES (?,?,?,?,?,?,?)',
          [id, req.auth.sub, req.auth.clubId, name, nameKey, notes, videoUrl || null]);
      }
      await connection.commit();
      res.status(editing ? 200 : 201).json({ exercise: { id, name, notes, videoUrl, revision: editing ? revision + 1 : 1 } });
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
  }
  router.post('/', save);
  router.put('/:id', save);
  router.post('/videos', raw({ type: ['video/mp4', 'video/webm', 'video/quicktime'], limit: '50mb' }), async (req, res) => {
    const extensions = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
    const extension = extensions[req.get('Content-Type')];
    if (!extension || !Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ message: 'فایل MP4، WebM یا MOV انتخاب کنید.' });
    const filename = req.auth.sub + '_' + randomUUID() + '.' + extension;
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, filename), req.body, { flag: 'wx' });
    res.status(201).json({ videoUrl: '/api/coach/videos/' + filename });
  });
  router.get('/videos/:filename', async (req, res) => {
    if (!await canReadExerciseVideo(req.params.filename, req.auth)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
    res.sendFile(path.join(directory, req.params.filename));
  });
  return router;
}
