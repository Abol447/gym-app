import { randomUUID } from 'node:crypto';
import { raw } from 'express';
import multer from 'multer';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const directory = fileURLToPath(new URL('../../storage/videos/', import.meta.url));
const extensions = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
const storage = multer.diskStorage({
  destination(req, file, callback) {
    mkdir(directory, { recursive: true }).then(() => callback(null, directory), callback);
  },
  filename(req, file, callback) {
    callback(null, req.auth.sub + '_' + randomUUID() + '.' + extensions[file.mimetype]);
  },
});
const multipart = multer({
  storage,
  limits: req => ({ fileSize: (req.auth.role === 'coach' ? 10 : 50) * 1024 * 1024, files: 1, fields: 0, parts: 1 }),
  fileFilter(req, file, callback) {
    if (extensions[file.mimetype]) return callback(null, true);
    const error = new Error('فایل MP4، WebM یا MOV انتخاب کنید.');
    error.status = 400;
    callback(error);
  },
}).single('video');
const legacy = raw({ type: Object.keys(extensions), limit: '50mb' });
const coachLegacy = raw({ type: Object.keys(extensions), limit: '10mb' });

// Keep raw uploads available for clients using the previous frontend build.
export function parseVideoUpload(req, res, next) {
  if (req.is('multipart/form-data')) return multipart(req, res, next);
  if (req.auth.role === 'coach') return coachLegacy(req, res, next);
  legacy(req, res, next);
}

export async function saveVideoUpload(req, res) {
  if (req.file) {
    if (!req.file.size) {
      await unlink(req.file.path);
      return res.status(400).json({ message: 'فایل ویدئو خالی است.' });
    }
    return res.status(201).json({ videoUrl: '/api/coach/videos/' + req.file.filename });
  }
  const extension = extensions[req.get('Content-Type')?.split(';')[0].trim()];
  if (!extension || !Buffer.isBuffer(req.body) || !req.body.length) {
    return res.status(400).json({ message: 'یک فایل ویدئو با نام فیلد video ارسال کنید.' });
  }
  const filename = req.auth.sub + '_' + randomUUID() + '.' + extension;
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, filename), req.body, { flag: 'wx' });
  res.status(201).json({ videoUrl: '/api/coach/videos/' + filename });
}
