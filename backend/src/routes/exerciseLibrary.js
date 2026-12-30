import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { parseVideoUpload, saveVideoUpload } from '../middleware/videoUpload.js';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from '../database/pool.js';
import { authenticate } from '../middleware/authenticate.js';
import { normalizeExerciseName as normalizeName } from '../exerciseName.js';
import { canReadExerciseVideo, canUseExerciseVideo, normalizeExerciseVideoUrl } from '../exerciseVideo.js';

const directory = fileURLToPath(new URL('../../storage/videos/', import.meta.url));
const targetMusclesSchema = z.array(z.string().trim().min(1).max(80)).max(20)
  .transform(values => [...new Set(values)]).optional();
const schema = z.object({
  targetMuscles: targetMusclesSchema,
  name: z.string().trim().min(1).max(150),
  videoUrl: z.string().trim().max(2000).default(''),
  revision: z.number().int().min(1).optional(),
});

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
      `SELECT e.id,e.name,e.video_url AS videoUrl,e.target_muscles AS targetMuscles,e.revision,e.coach_id AS creatorId FROM exercise_library e
       ${role === 'superadmin' ? '' : 'WHERE NOT EXISTS (SELECT 1 FROM exercise_library older WHERE older.name_key=e.name_key AND older.id<e.id)'}
       ORDER BY e.name,e.id`, [],
    );
    res.json({ exercises: exercises.map(exercise => ({
      ...exercise, targetMuscles: typeof exercise.targetMuscles === 'string' ? JSON.parse(exercise.targetMuscles) : exercise.targetMuscles || [],
      canEdit: exercise.creatorId === req.auth.sub || req.auth.role === 'superadmin',
      videoUrl: normalizeExerciseVideoUrl(exercise.videoUrl) || '', revision: Number(exercise.revision),
    })) });
  });
  async function save(req, res) {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ message: 'نام و اطلاعات حرکت را بررسی کنید.' });
    const { name, revision, targetMuscles } = parsed.data;
    const videoUrl = normalizeExerciseVideoUrl(parsed.data.videoUrl);
    const musclesJson = targetMuscles ? JSON.stringify(targetMuscles) : null;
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
        await connection.execute('UPDATE exercise_library SET name=?,name_key=?,video_url=?,target_muscles=COALESCE(?,target_muscles),revision=revision+1 WHERE id=?',
          [name, nameKey, videoUrl || null, musclesJson, id]);
      } else {
        await connection.execute('INSERT INTO exercise_library (id,coach_id,club_id,name,name_key,video_url,target_muscles) VALUES (?,?,?,?,?,?,?)',
          [id, req.auth.sub, req.auth.clubId, name, nameKey, videoUrl || null, musclesJson]);
      }
      await connection.commit();
      res.status(editing ? 200 : 201).json({ exercise: { id, name, videoUrl, targetMuscles, canEdit: true, revision: editing ? revision + 1 : 1 } });
    } catch (error) { await connection.rollback(); throw error; }
    finally { connection.release(); }
  }
  if (role === 'coach') {
    router.post('/requests', async (req, res) => {
      const name = schema.shape.name.safeParse(req.body?.name);
      if (!name.success) return res.status(400).json({ message: 'نام حرکت را بررسی کنید.' });
      await pool.execute('INSERT INTO exercise_requests (id,coach_id,name) VALUES (?,?,?)',
        [randomUUID(), req.auth.sub, name.data]);
      res.status(201).json({ ok: true });
    });
  }
  if (role === 'superadmin') {
    router.post('/', save);
    router.post('/import', async (req, res) => {
      const parsed = z.array(schema.pick({ name: true }).extend({
        id: z.uuid().optional(),
        targetMuscles: targetMusclesSchema,
        videoUrl: z.string().trim().max(2000).optional(),
      }))
        .min(1).max(1000).safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ message: 'فایل باید شامل فهرست معتبر حرکات باشد.' });

      const entries = [];
      for (const [index, exercise] of parsed.data.entries()) {
        const nameKey = normalizeName(exercise.name);
        if (!nameKey || nameKey.length > 150 || !await canUseExerciseVideo(exercise.videoUrl, req.auth)) {
          return res.status(400).json({ message: 'نام یا آدرس ویدئو در ردیف ' + (index + 1) + ' معتبر نیست.' });
        }
        entries.push({ ...exercise, videoUrl: normalizeExerciseVideoUrl(exercise.videoUrl), nameKey, row: index + 1 });
      }

      const connection = await pool.getConnection();
      let added = 0;
      let updated = 0;
      try {
        await connection.beginTransaction();
        await connection.execute("SELECT id FROM roles WHERE name='coach' FOR UPDATE");
        for (const exercise of entries) {
          const { id, nameKey } = exercise;
          const musclesJson = exercise.targetMuscles ? JSON.stringify(exercise.targetMuscles) : null;
          let byId;
          if (id) {
            [[byId]] = await connection.execute('SELECT id,name_key AS nameKey FROM exercise_library WHERE id=? FOR UPDATE', [id]);
          }
          const [[byName]] = await connection.execute(
            'SELECT id FROM exercise_library WHERE name_key=? ORDER BY id LIMIT 1 FOR UPDATE', [nameKey],
          );
          if (byId && byId.nameKey !== nameKey && byName && byName.id !== byId.id) {
            await connection.rollback();
            return res.status(409).json({ message: 'نام و شناسه در ردیف ' + exercise.row + ' به دو حرکت متفاوت اشاره می‌کنند.' });
          }
          const existing = byId || byName;
          if (existing) {
            await connection.execute(
              'UPDATE exercise_library SET name=?,name_key=?,video_url=IF(?, ?, video_url),target_muscles=COALESCE(?,target_muscles),revision=revision+1 WHERE id=?',
              [exercise.name, nameKey, exercise.videoUrl !== undefined, exercise.videoUrl || null, musclesJson, existing.id],
            );
            updated++;
          } else {
            await connection.execute(
              'INSERT INTO exercise_library (id,coach_id,club_id,name,name_key,video_url,target_muscles) VALUES (?,?,?,?,?,?,?)',
              [randomUUID(), req.auth.sub, req.auth.clubId, exercise.name, nameKey, exercise.videoUrl || null, musclesJson],
            );
            added++;
          }
        }
        await connection.commit();
      } catch (error) {
        await connection.rollback();
        throw error;
      } finally { connection.release(); }
      res.json({ added, updated });
    });
    router.get('/requests', async (req, res) => {
      const [requests] = await pool.execute(
        `SELECT r.id,r.name,u.name AS coachName FROM exercise_requests r JOIN users u ON u.id=r.coach_id
         WHERE NOT EXISTS (SELECT 1 FROM exercise_library e WHERE e.name=r.name)
         ORDER BY r.created_at DESC,r.id`,
      );
      res.json({ requests });
    });
  }
  router.put('/:id', save);
  if (role === 'superadmin') {
    router.delete('/:id', async (req, res) => {
      const id = z.uuid().safeParse(req.params.id);
      if (!id.success) return res.status(400).json({ message: 'شناسه حرکت معتبر نیست.' });
      const [result] = await pool.execute('DELETE FROM exercise_library WHERE id=?', [id.data]);
      if (!result.affectedRows) return res.status(404).json({ message: 'حرکت پیدا نشد.' });
      res.json({ ok: true });
    });
  }
  router.post('/videos', parseVideoUpload, saveVideoUpload);
  router.get('/videos/:filename', async (req, res) => {
    if (!await canReadExerciseVideo(req.params.filename, req.auth)) return res.status(404).json({ message: 'ویدئو پیدا نشد.' });
    res.set('Cache-Control', 'private, no-cache');
    res.vary('Authorization');
    res.sendFile(path.join(directory, req.params.filename), { cacheControl: false });
  });
  return router;
}
