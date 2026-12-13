import { QueueEvents } from 'bullmq';
import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { closeRedis } from '../src/config/redis.js';
import { initSchema } from '../src/db/init.js';
import {
  findPatientsWithFewerReadings,
  runDailyReminderJob,
} from '../src/jobs/reminderJob.js';
import {
  enqueueDailyReminder,
  getBullConnectionOptions,
  REMINDER_QUEUE_NAME,
  startReminderWorker,
  stopReminderQueue,
} from '../src/jobs/reminderQueue.js';
import { formatLocalDate } from '../src/utils/validation.js';

async function registerUser({ name, email, role = 'patient' }) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
    role,
  });
  return res.body;
}

describe('BullMQ Daily Reminder Job', () => {
  const today = formatLocalDate();

  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await stopReminderQueue();
    await closeRedis();
    await closePool();
  });

  test('identifies patients with fewer than 4 readings and skips full patients and doctors', async () => {
    const fullPatient = await registerUser({
      name: 'Full Patient',
      email: 'full@example.com',
    });
    const partialPatient = await registerUser({
      name: 'Partial Patient',
      email: 'partial@example.com',
    });
    const zeroPatient = await registerUser({
      name: 'Zero Patient',
      email: 'zero@example.com',
    });
    await registerUser({
      name: 'Doctor Account',
      email: 'dr@example.com',
      role: 'doctor',
    });

    for (const slot of [
      'Morning (fasting)',
      'After breakfast',
      'After lunch',
      'After dinner',
    ]) {
      await request(app)
        .post('/api/readings')
        .set('Authorization', `Bearer ${fullPatient.token}`)
        .send({ date: today, slot, value: 110 });
    }

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${partialPatient.token}`)
      .send({ date: today, slot: 'Morning (fasting)', value: 96 });

    const needReminder = await findPatientsWithFewerReadings(today);
    expect(needReminder).toHaveLength(2);
    expect(needReminder.map((p) => p.email)).toEqual([
      'partial@example.com',
      'zero@example.com',
    ]);
    expect(needReminder[0]).toMatchObject({ readingCount: 1, remainingSlots: 3 });
    expect(needReminder[1]).toMatchObject({ readingCount: 0, remainingSlots: 4 });

    const loggedLines = [];
    const summary = await runDailyReminderJob(today, (msg) => loggedLines.push(msg));
    expect(summary.remindedCount).toBe(2);
    expect(loggedLines).toHaveLength(2);
    expect(loggedLines[0]).toContain('Partial Patient');
    expect(loggedLines[1]).toContain('Zero Patient');
  });

  test('processes daily reminder jobs through BullMQ queue and worker', async () => {
    await registerUser({
      name: 'Queue Patient',
      email: 'queue@example.com',
    });

    const connection = getBullConnectionOptions();
    expect(connection).not.toBeNull();

    const logs = [];
    const queueEvents = new QueueEvents(REMINDER_QUEUE_NAME, { connection });
    await queueEvents.waitUntilReady();

    try {
      await startReminderWorker({
        scheduleDaily: false,
        logger: (msg) => logs.push(msg),
      });

      const job = await enqueueDailyReminder(today);
      const result = await job.waitUntilFinished(queueEvents, 10000);

      expect(result.date).toBe(today);
      expect(result.remindedCount).toBe(1);
      expect(result.patients[0].email).toBe('queue@example.com');
      expect(logs).toHaveLength(1);
      expect(logs[0]).toContain('Queue Patient');
    } finally {
      await queueEvents.close();
      await stopReminderQueue();
    }
  });
});
