import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { createApp } from '../src/app.js';
import bcrypt from 'bcryptjs';

const fakeUserRepository = {
  async findUserByMobile(mobile) {
    if (mobile !== '09123456789') return null;
    return {
      id: 'user-id',
      clubId: 'club-id',
      name: 'مدیر باشگاه',
      mobile,
      passwordHash: await bcrypt.hash('12345678', 4),
      status: 'active',
      role: { id: 1, name: 'admin' },
    };
  },
};

test('POST /api/auth/login returns token for valid credentials', async () => {
  const response = await request(createApp({ userRepository: fakeUserRepository })).post('/api/auth/login').send({
    phone: '09123456789',
    password: '12345678',
  });

  assert.equal(response.status, 200);
  assert.equal(response.body.user.phone, '09123456789');
  assert.ok(response.body.token);
});

test('POST /api/auth/login rejects invalid credentials', async () => {
  const response = await request(createApp({ userRepository: fakeUserRepository })).post('/api/auth/login').send({
    phone: '09123456789',
    password: 'wrong-password',
  });

  assert.equal(response.status, 401);
});

