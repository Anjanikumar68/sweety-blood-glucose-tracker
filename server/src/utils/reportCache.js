import { env } from '../config/env.js';
import { ensureRedisReady } from '../config/redis.js';

const KEY_PREFIX = env.nodeEnv === 'test' ? 'sweety_test:reports' : 'sweety:reports';

export function buildReportCacheKey(userId, selectedDate) {
  return `${KEY_PREFIX}:user:${userId}:date:${selectedDate}`;
}

/**
 * Retrieves a cached report object from Redis if available.
 */
export async function getCachedReport(userId, selectedDate) {
  try {
    const client = await ensureRedisReady();
    if (!client) return null;

    const raw = await client.get(buildReportCacheKey(userId, selectedDate));
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Stores computed report data in Redis with a bounded TTL.
 */
export async function setCachedReport(userId, selectedDate, reportData) {
  try {
    const client = await ensureRedisReady();
    if (!client) return;

    await client.set(
      buildReportCacheKey(userId, selectedDate),
      JSON.stringify(reportData),
      'EX',
      env.reportCacheTtlSeconds
    );
  } catch {
    // Graceful fallback: DB remains source of truth if cache write fails
  }
}

async function deleteByPattern(client, pattern) {
  let cursor = '0';
  do {
    const [nextCursor, keys] = await client.scan(cursor, 'MATCH', pattern, 'COUNT', 100);
    cursor = nextCursor;
    if (keys.length > 0) {
      await client.del(...keys);
    }
  } while (cursor !== '0');
}

/**
 * Clears all cached reports for a user whenever their readings change.
 */
export async function invalidateUserReportCache(userId) {
  try {
    const client = await ensureRedisReady();
    if (!client) return;

    await deleteByPattern(client, `${KEY_PREFIX}:user:${userId}:date:*`);
  } catch {
    // Graceful fallback if Redis is temporarily unavailable
  }
}

/**
 * Clears all test-prefixed report cache entries (test environment only).
 */
export async function clearTestReportCaches() {
  if (env.nodeEnv !== 'test') return;
  try {
    const client = await ensureRedisReady();
    if (!client) return;

    await deleteByPattern(client, 'sweety_test:reports:*');
  } catch {
    // Ignore when Redis is unavailable
  }
}
