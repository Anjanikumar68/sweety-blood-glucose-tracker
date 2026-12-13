import app from './app.js';
import { closePool, query } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { closeRedis } from './config/redis.js';
import { startReminderWorker, stopReminderQueue } from './jobs/reminderQueue.js';

async function startServer() {
  validateEnv();
  await query('SELECT 1');

  if (env.redisUrl) {
    try {
      await startReminderWorker({ scheduleDaily: true });
    } catch (err) {
      console.warn('BullMQ reminder worker skipped (Redis unavailable):', err.message);
    }
  }

  const server = app.listen(env.port, () => {
    console.log(`Sweety API server listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await stopReminderQueue();
      await closeRedis();
      await closePool();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch(async (err) => {
  console.error('Failed to start server:', err.message);
  await stopReminderQueue();
  await closeRedis();
  await closePool();
  process.exit(1);
});
