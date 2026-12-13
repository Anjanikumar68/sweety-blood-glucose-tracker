import { Queue, QueueEvents, Worker } from 'bullmq';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool } from '../config/db.js';
import { env } from '../config/env.js';
import { formatLocalDate } from '../utils/validation.js';
import { runDailyReminderJob } from './reminderJob.js';

const __filename = fileURLToPath(import.meta.url);

export const REMINDER_QUEUE_NAME =
  env.nodeEnv === 'test' ? 'sweety-test-daily-reminders' : 'sweety-daily-reminders';

let reminderQueue = null;
let reminderWorker = null;

/**
 * Parses REDIS_URL into BullMQ-compatible connection options.
 */
export function getBullConnectionOptions() {
  if (!env.redisUrl) {
    return null;
  }

  const parsed = new URL(env.redisUrl);
  return {
    host: parsed.hostname || '127.0.0.1',
    port: Number(parsed.port) || 6379,
    username: parsed.username ? decodeURIComponent(parsed.username) : undefined,
    password: parsed.password ? decodeURIComponent(parsed.password) : undefined,
    db:
      parsed.pathname && parsed.pathname.length > 1
        ? Number(parsed.pathname.slice(1)) || 0
        : 0,
    maxRetriesPerRequest: null,
  };
}

/**
 * Lazily initializes the BullMQ Queue instance.
 */
export function getReminderQueue() {
  const connection = getBullConnectionOptions();
  if (!connection) {
    return null;
  }

  if (!reminderQueue) {
    reminderQueue = new Queue(REMINDER_QUEUE_NAME, { connection });
  }

  return reminderQueue;
}

/**
 * Starts the BullMQ Worker and optionally registers the daily repeatable reminder schedule.
 */
export async function startReminderWorker({ scheduleDaily = true, logger = console.log } = {}) {
  const connection = getBullConnectionOptions();
  if (!connection) {
    return null;
  }

  if (!reminderWorker) {
    reminderWorker = new Worker(
      REMINDER_QUEUE_NAME,
      async (job) => {
        const targetDate = job.data?.date || formatLocalDate();
        return runDailyReminderJob(targetDate, logger);
      },
      { connection }
    );

    reminderWorker.on('failed', (job, err) => {
      if (env.nodeEnv !== 'test') {
        console.error(`Reminder job ${job?.id} failed:`, err.message);
      }
    });

    await reminderWorker.waitUntilReady();
  }

  const queue = getReminderQueue();
  if (scheduleDaily && queue) {
    await queue.upsertJobScheduler(
      'daily-glucose-reminder',
      { pattern: env.reminderCron },
      { name: 'daily-reminder', data: {} }
    );
  }

  return { queue, worker: reminderWorker };
}

/**
 * Enqueues an immediate daily reminder job for a specific YYYY-MM-DD date.
 */
export async function enqueueDailyReminder(dateStr = formatLocalDate()) {
  const queue = getReminderQueue();
  if (!queue) {
    return null;
  }

  return queue.add(
    'daily-reminder',
    { date: dateStr },
    { removeOnComplete: 20, removeOnFail: 20 }
  );
}

/**
 * Gracefully stops the BullMQ Worker and Queue connections.
 */
export async function stopReminderQueue() {
  if (reminderWorker) {
    await reminderWorker.close();
    reminderWorker = null;
  }
  if (reminderQueue) {
    await reminderQueue.close();
    reminderQueue = null;
  }
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  (async () => {
    const connection = getBullConnectionOptions();
    if (!connection) {
      console.log('REDIS_URL not configured; running reminder check directly.');
      await runDailyReminderJob();
      await closePool();
      return;
    }

    const queueEvents = new QueueEvents(REMINDER_QUEUE_NAME, { connection });
    try {
      await queueEvents.waitUntilReady();
      await startReminderWorker({ scheduleDaily: false });
      const job = await enqueueDailyReminder(formatLocalDate());
      const result = await job.waitUntilFinished(queueEvents, 10000);
      console.log(`Completed BullMQ reminder job #${job.id} (${result.remindedCount} patients reminded).`);
    } finally {
      await queueEvents.close();
      await stopReminderQueue();
      await closePool();
    }
  })().catch(async (err) => {
    console.error('Failed to run BullMQ reminder job:', err.message);
    await stopReminderQueue();
    await closePool();
    process.exit(1);
  });
}
