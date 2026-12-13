import app from './app.js';
import { closePool, query } from './config/db.js';
import { env, validateEnv } from './config/env.js';
import { closeRedis } from './config/redis.js';

async function startServer() {
  validateEnv();
  await query('SELECT 1');

  const server = app.listen(env.port, () => {
    console.log(`Sweety API server listening on http://localhost:${env.port}`);
  });

  const shutdown = async () => {
    server.close(async () => {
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
  await closeRedis();
  await closePool();
  process.exit(1);
});
