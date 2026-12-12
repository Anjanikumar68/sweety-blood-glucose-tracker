import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { initSchema } from '../src/db/init.js';
import { formatLocalDate } from '../src/utils/validation.js';

async function registerAndGetToken(name, email) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
  });
  return res.body.token;
}

describe('Readings API & Validation', () => {
  const today = formatLocalDate();
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = formatLocalDate(yesterdayDate);

  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrow = formatLocalDate(tomorrowDate);

  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await closePool();
  });

  test('validates required glucose value and integer range 40..600', async () => {
    const token = await registerAndGetToken('Patient One', 'p1@example.com');

    const missing = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: '' });
    expect(missing.status).toBe(400);
    expect(missing.body.message).toBe('Please enter a glucose value.');

    for (const invalidVal of [39, 601, 120.5, 'abc']) {
      const bad = await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${token}`)
        .send({ date: today, slot: 'Morning (fasting)', value: invalidVal });
      expect(bad.status).toBe(400);
      expect(bad.body.message).toBe('Value must be between 40 and 600 mg/dl.');
    }

    const minOk = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 40 });
    expect(minOk.status).toBe(201);

    const maxOk = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After breakfast', value: 600 });
    expect(maxOk.status).toBe(201);
  });

  test('rejects future dates', async () => {
    const token = await registerAndGetToken('Patient One', 'p1@example.com');

    const res = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: tomorrow, slot: 'Morning (fasting)', value: 110 });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Date cannot be in the future.');
  });

  test('enforces one reading per slot per day and max 4 readings per day', async () => {
    const token = await registerAndGetToken('Patient One', 'p1@example.com');

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After lunch', value: 145 });

    const duplicate = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After lunch', value: 150 });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe(
      'You already have an After lunch reading for this date.'
    );

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 95 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After breakfast', value: 132 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'After dinner', value: 128 });

    const fifth = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 100 });
    expect(fifth.status).toBe(400);
    expect(fifth.body.message).toBe('You can add only 4 readings per day.');
  });

  test('isolates readings per user and supports edit/delete for owner only', async () => {
    const tokenA = await registerAndGetToken('User A', 'a@example.com');
    const tokenB = await registerAndGetToken('User B', 'b@example.com');

    const created = await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: yesterday, slot: 'Morning (fasting)', value: 102 });
    const readingId = created.body.reading.id;

    const listB = await request(app)
      .get('/api/readings')
      .set('Authorization', `Bearer ${tokenB}`);
    expect(listB.status).toBe(200);
    expect(listB.body.readings).toHaveLength(0);

    const editByB = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ date: yesterday, slot: 'Morning (fasting)', value: 115 });
    expect(editByB.status).toBe(404);

    const deleteByB = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(deleteByB.status).toBe(404);

    const editByA = await request(app)
      .put(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ date: yesterday, slot: 'Morning (fasting)', value: 108 });
    expect(editByA.status).toBe(200);
    expect(editByA.body.reading.value).toBe(108);

    const deleteByA = await request(app)
      .delete(`/api/readings/${readingId}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(deleteByA.status).toBe(200);
  });
});
