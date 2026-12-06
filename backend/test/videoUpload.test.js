import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readdir, readFile, unlink } from 'node:fs/promises';
import express from 'express';
import request from 'supertest';
import { parseVideoUpload, saveVideoUpload } from '../src/middleware/videoUpload.js';
import { errorHandler } from '../src/middleware/errorHandler.js';

test('video uploads accept multipart and legacy clients, reject invalid files and clean failed uploads', async () => {
  const owner = randomUUID();
  const directory = new URL('../storage/videos/', import.meta.url);
  const app = express();
  app.use((req, res, next) => { req.auth = { sub: owner, role: req.get('x-test-role') || 'admin' }; next(); });
  app.post('/videos', parseVideoUpload, saveVideoUpload);
  app.use(errorHandler);
  const video = Buffer.from('video upload fixture');
  try {
    for (const type of ['video/mp4', 'video/webm', 'video/quicktime']) {
      const response = await request(app).post('/videos').attach('video', video, { filename: 'exercise', contentType: type });
      assert.equal(response.status, 201, JSON.stringify(response.body));
      const filename = response.body.videoUrl.split('/').at(-1);
      assert.ok(filename.startsWith(owner + '_'));
      assert.deepEqual(await readFile(new URL(filename, directory)), video);
    }
    assert.equal((await request(app).post('/videos').set('Content-Type', 'video/mp4').send(video)).status, 201);
    assert.equal((await request(app).post('/videos').attach('video', video, { filename: 'bad.txt', contentType: 'text/plain' })).status, 400);
    assert.equal((await request(app).post('/videos').attach('wrong', video, { filename: 'test.mp4', contentType: 'video/mp4' })).status, 400);
    assert.equal((await request(app).post('/videos').attach('video', Buffer.alloc(0), { filename: 'empty.mp4', contentType: 'video/mp4' })).status, 400);
    const oversized = await request(app).post('/videos').attach('video', Buffer.alloc(50 * 1024 * 1024 + 1), { filename: 'large.mp4', contentType: 'video/mp4' });
    assert.equal(oversized.status, 413);
    const coachAccepted = await request(app).post('/videos').set('x-test-role', 'coach')
      .attach('video', Buffer.alloc(10 * 1024 * 1024), { filename: 'coach.mp4', contentType: 'video/mp4' });
    assert.equal(coachAccepted.status, 201);
    const coachOversized = await request(app).post('/videos').set('x-test-role', 'coach')
      .attach('video', Buffer.alloc(10 * 1024 * 1024 + 1), { filename: 'coach.mp4', contentType: 'video/mp4' });
    assert.equal(coachOversized.status, 413);
    assert.match(coachOversized.body.message, /۱۰/);
    assert.equal((await request(app).post('/videos').set('x-test-role', 'coach').set('Content-Type', 'video/mp4').send(Buffer.alloc(10 * 1024 * 1024 + 1))).status, 413);
    const files = (await readdir(directory)).filter(filename => filename.startsWith(owner + '_'));
    assert.equal(files.length, 5);
  } finally {
    const files = await readdir(directory).catch(error => { if (error.code === 'ENOENT') return []; throw error; });
    await Promise.all(files.filter(filename => filename.startsWith(owner + '_')).map(filename => unlink(new URL(filename, directory))));
  }
});
