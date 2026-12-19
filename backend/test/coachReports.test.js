import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/database/pool.js';

test('coach reports validate dates and scope every query to the authenticated coach', async () => {
  const original = pool.execute;
  const queries = [];
  pool.execute = async (sql, params) => {
    if (sql.includes('u.status,r.name AS role')) return [[{ status: 'active', role: params[0], coachAccessActive: 1 }]];
    queries.push({ sql, params });
    return [[]];
  };
  const token = role => jwt.sign({ sub: role, role, clubId: 'private-account' }, config.jwtSecret);
  try {
    const app = createApp();
    assert.equal((await request(app).get('/api/coach/reports')).status, 401);
    assert.equal((await request(app).get('/api/coach/reports').auth(token('student'), { type: 'bearer' })).status, 403);
    assert.equal((await request(app).get('/api/coach/reports?from=2026-02-31&to=2026-03-01').auth(token('coach'), { type: 'bearer' })).status, 400);
    assert.equal((await request(app).get('/api/coach/reports?from=2026-03-02&to=2026-03-01').auth(token('coach'), { type: 'bearer' })).status, 400);
    assert.equal(queries.length, 0);
    const response = await request(app).get('/api/coach/reports?from=2026-03-01&to=2026-03-31').auth(token('coach'), { type: 'bearer' });
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { members: [], programs: [], measurements: [] });
    assert.equal(queries.length, 3);
    assert.ok(queries.every(query => query.params[0] === 'coach' && query.params[1] === 'private-account'));
  } finally { pool.execute = original; }
});
