import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { closeRedis } from '../src/config/redis.js';
import { getReportDateRanges } from '../src/controllers/reports.controller.js';
import { initSchema } from '../src/db/init.js';
import { clearTestReportCaches } from '../src/utils/reportCache.js';

async function registerUser(email) {
  const res = await request(app).post('/api/auth/register').send({
    name: 'Report Tester',
    email,
    password: 'password123',
  });
  return res.body.token;
}

describe('Reports API', () => {
  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await clearTestReportCaches();
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await closeRedis();
    await closePool();
  });

  test('computes exact Daily, Month-to-date, and Previous Monthly ranges including Jan->Dec', () => {
    expect(getReportDateRanges('2026-10-15')).toEqual({
      daily: { startDate: '2026-10-15', endDate: '2026-10-15' },
      monthToDate: { startDate: '2026-10-01', endDate: '2026-10-15' },
      monthly: { startDate: '2026-09-01', endDate: '2026-09-30' },
    });

    expect(getReportDateRanges('2026-01-15')).toEqual({
      daily: { startDate: '2026-01-15', endDate: '2026-01-15' },
      monthToDate: { startDate: '2026-01-01', endDate: '2026-01-15' },
      monthly: { startDate: '2025-12-01', endDate: '2025-12-31' },
    });
  });

  test('returns empty state metrics when no readings exist', async () => {
    const token = await registerUser('empty@example.com');

    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.daily).toEqual({
      startDate: '2026-10-15',
      endDate: '2026-10-15',
      highest: null,
      lowest: null,
      average: null,
      count: 0,
      readings: [],
    });
    expect(res.body.monthToDate.count).toBe(0);
    expect(res.body.monthly.count).toBe(0);
  });

  test('aggregates highest, lowest, 1-decimal average, slot list, and isolates by user', async () => {
    const token = await registerUser('stats@example.com');
    const otherToken = await registerUser('other@example.com');

    // Previous month (Sep 2026): values 90, 151 -> avg 120.5
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-09-10', slot: 'Morning (fasting)', value: 90 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-09-20', slot: 'After lunch', value: 151 });

    // Month-to-date (Oct 1 - Oct 15): 100, 95, 141 -> avg (336/3 = 112)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-03', slot: 'Morning (fasting)', value: 100 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'After lunch', value: 141 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 95 });
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-15', slot: 'After dinner', value: 117 }); // Daily avg: (95+141+117)/3 = 117.7

    // After selected date (should not appear in MTD for Oct 15)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${token}`)
      .send({ date: '2026-10-20', slot: 'After dinner', value: 300 });

    // Another user's reading on same day (should not affect stats)
    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 500 });

    const res = await request(app)
      .get('/api/reports?date=2026-10-15')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.daily).toMatchObject({
      highest: 141,
      lowest: 95,
      average: 117.7,
      count: 3,
    });
    expect(res.body.daily.readings.map((r) => r.slot)).toEqual([
      'Morning (fasting)',
      'After lunch',
      'After dinner',
    ]);

    expect(res.body.monthToDate).toMatchObject({
      highest: 141,
      lowest: 95,
      average: 113.3,
      count: 4,
    });

    expect(res.body.monthly).toMatchObject({
      highest: 151,
      lowest: 90,
      average: 120.5,
      count: 2,
    });

    expect(res.body.chart.monthToDate).toEqual([
      { date: '2026-10-03', highest: 100, lowest: 100, average: 100, count: 1 },
      { date: '2026-10-15', highest: 141, lowest: 95, average: 117.7, count: 3 },
    ]);

    expect(res.body.chart.monthly).toEqual([
      { date: '2026-09-10', highest: 90, lowest: 90, average: 90, count: 1 },
      { date: '2026-09-20', highest: 151, lowest: 151, average: 151, count: 1 },
    ]);
  });
});
