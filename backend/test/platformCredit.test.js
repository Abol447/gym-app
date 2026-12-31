import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../src/app.js';
import { config } from '../src/config.js';
import { pool } from '../src/database/pool.js';

test('only the designated active superadmin can add coach credit', async t => {
  const coachId = '11111111-1111-4111-8111-111111111111';
  const token = jwt.sign({ sub: 'actor-id', clubId: 'club-id', role: 'superadmin' }, config.jwtSecret);
  let designatedAccount = false;
  let updates = 0;

  t.mock.method(pool, 'execute', async (sql, params) => {
    if (sql.includes('coachAccessActive')) {
      return [[{ status: 'active', role: 'superadmin', coachAccessActive: 0 }]];
    }
    if (sql.includes('u.mobile=?')) {
      assert.deepEqual(params, ['actor-id', 'club-id', '09015524449']);
      return [designatedAccount ? [{ id: 'actor-id' }] : []];
    }
    if (sql.includes('SET u.coach_access_until')) {
      updates += 1;
      assert.deepEqual(params, [30, coachId]);
      return [{ affectedRows: 1 }];
    }
    throw new Error('Unexpected query: ' + sql);
  });

  const app = createApp();
  const denied = await request(app).post('/api/platform/coaches/' + coachId + '/credit')
    .set('Authorization', 'Bearer ' + token).send({ days: 30 });
  assert.equal(denied.status, 403);
  assert.equal(updates, 0);

  designatedAccount = true;
  const allowed = await request(app).post('/api/platform/coaches/' + coachId + '/credit')
    .set('Authorization', 'Bearer ' + token).send({ days: 30 });
  assert.equal(allowed.status, 200);
  assert.equal(updates, 1);
});
