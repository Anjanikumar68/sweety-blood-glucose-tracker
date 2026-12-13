import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { closeRedis, ensureRedisReady } from '../src/config/redis.js';
import { initSchema } from '../src/db/init.js';
import {
  buildReportCacheKey,
  clearTestReportCaches,
} from '../src/utils/reportCache.js';

async function registerUser(email) {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Cache Tester',
    email,
    password: 'password123',
  });
  return res.body;
}

describe('Redis Report Caching', () => {
  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await clearTestReportCaches();
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await clearTestReportCaches();
    await closeRedis();
    await closePool();
  });

  test('caches report responses in Redis and invalidates on reading create, update, and delete', async () => {
    const redis = await ensureRedisReady();
    expect(redis).not.toBeNull();

    const { token, user } = await registerUser('cache@example.com');
    const other = await registerUser('othercache@example.com');

    // Seed an initial reading for User 1
    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 100 });
    const readingId = created.body.reading.id;

    // Warm User 2's cache too to verify cross-user isolation
    await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${other.token}`);

    // 1. First request -> MISS and writes Redis key
    const first = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(first.status).toBe(200);
    expect(first.headers['x-cache']).toBe('MISS');
    expect(first.body.daily.average).toBe(100);

    const cacheKey = buildReportCacheKey(user.id, '2026-10-15');
    const cachedRaw = await redis.get(cacheKey);
    expect(cachedRaw).not.toBeNull();

    // 2. Second request -> HIT
    const second = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(second.status).toBe(200);
    expect(second.headers['x-cache']).toBe('HIT');
    expect(second.body.daily.average).toBe(100);

    // 3. Creating a reading invalidates User 1's cache (but preserves User 2's cache)
    const secondReading = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'After lunch', value: 150 });
    expect(secondReading.status).toBe(201);
    expect(await redis.get(cacheKey)).toBeNull();
    expect(
      await redis.get(buildReportCacheKey(other.user.id, '2026-10-15'))
    ).not.toBeNull();

    // Re-warm and verify updated average (125)
    const afterCreate = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(afterCreate.headers['x-cache']).toBe('MISS');
    expect(afterCreate.body.daily.average).toBe(125);

    // 4. Updating a reading invalidates cache -> fresh average (135)
    const updated = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 120 });
    expect(updated.status).toBe(200);

    const afterUpdate = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(afterUpdate.headers['x-cache']).toBe('MISS');
    expect(afterUpdate.body.daily.average).toBe(135);

    // 5. Deleting a reading invalidates cache -> fresh average (150)
    const deleted = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);

    const afterDelete = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);
    expect(afterDelete.headers['x-cache']).toBe('MISS');
    expect(afterDelete.body.daily.average).toBe(150);
  });
});
