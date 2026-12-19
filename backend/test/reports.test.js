import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/database/pool.js';

const token = role => jwt.sign({ role, sub: role + '-user', clubId: 'club-one' }, config.jwtSecret);

test('reports enforce admin access, validate dates and scope queries to the club', async () => {
  const original = pool.execute;
  const queries = [];
  pool.execute = async (sql, params) => {
    if (sql.includes('u.status,r.name AS role')) return [[{ status: 'active', role: params[0].replace('-user', ''), coachAccessActive: 1 }]];
    queries.push({ sql, params }); return [[]];
  };
  try {
    const app = createApp();
    assert.equal((await request(app).get('/api/admin/reports')).status, 401);
    assert.equal((await request(app).get('/api/admin/reports').set('Authorization', `Bearer ${token('coach')}`)).status, 403);
    assert.equal((await request(app).get('/api/admin/reports?from=2026-02-31&to=2026-03-01').set('Authorization', `Bearer ${token('admin')}`)).status, 400);
    assert.equal((await request(app).get('/api/admin/reports?from=2026-03-02&to=2026-03-01').set('Authorization', `Bearer ${token('admin')}`)).status, 400);
    assert.equal(queries.length, 0);
    const response = await request(app).get('/api/admin/reports?from=2026-03-01&to=2026-03-31').set('Authorization', `Bearer ${token('admin')}`);
    assert.equal(response.status, 200);
    assert.deepEqual(response.body, { members: [], coaches: [], programs: [], measurements: [] });
    assert.equal(queries.length, 4);
    assert.ok(queries.every(query => query.params.includes('club-one')));
    assert.deepEqual(queries[2].params, ['club-one', 'club-one', '2026-03-01', '2026-03-31']);
  } finally {
    pool.execute = original;
  }
});
