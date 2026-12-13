import Redis from 'ioredis';
import { env } from './env.js';

let redisClient = null;
let lastLoggedError = '';

/**
 * Returns a shared Redis client when REDIS_URL is configured, or null if disabled.
 */
export function getRedisClient() {
  if (!env.redisUrl) {
    return null;
  }

  if (!redisClient) {
    redisClient = new Redis(env.redisUrl, {
      lazyConnect: true,
      maxRetriesPerRequest: 1,
      enableOfflineQueue: false,
    });

    redisClient.on('error', (err) => {
      if (env.nodeEnv !== 'test' && err.message !== lastLoggedError) {
        lastLoggedError = err.message;
        console.warn('Redis warning (continuing without cache):', err.message);
      }
    });
  }

  return redisClient;
}

/**
 * Ensures the Redis client has an active connection before issuing a command.
 */
export async function ensureRedisReady() {
  const client = getRedisClient();
  if (!client) {
    return null;
  }

  if (client.status === 'wait') {
    await client.connect();
  }

  return client.status === 'ready' ? client : null;
}

/**
 * Gracefully closes the shared Redis connection.
 */
export async function closeRedis() {
  if (!redisClient) {
    return;
  }

  const client = redisClient;
  redisClient = null;

  if (client.status === 'wait' || client.status === 'end') {
    client.disconnect();
    return;
  }

  try {
    await client.quit();
  } catch {
    client.disconnect();
  }
}
