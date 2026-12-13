import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env regardless of the working directory used to launch Node
dotenv.config({ path: path.resolve(__dirname, '../../.env'), quiet: true });

const nodeEnv = process.env.NODE_ENV || 'development';

export const env = {
  nodeEnv,
  port: Number(process.env.PORT) || 5000,
  databaseUrl: process.env.DATABASE_URL || '',
  testDatabaseUrl: process.env.TEST_DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || (nodeEnv === 'test' ? 'sweety_test_secret_key' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  redisUrl: process.env.REDIS_URL || '',
  reportCacheTtlSeconds: Number(process.env.REPORT_CACHE_TTL_SECONDS) || 300,
  reminderCron: process.env.REMINDER_CRON || '0 20 * * *',
};

/**
 * Ensures required runtime secrets and database URLs are present before booting.
 */
export function validateEnv() {
  const dbUrl = env.nodeEnv === 'test' ? env.testDatabaseUrl : env.databaseUrl;
  if (!dbUrl) {
    const varName = env.nodeEnv === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
    throw new Error(`Missing required environment variable: ${varName}`);
  }
  if (!env.jwtSecret) {
    throw new Error('Missing required environment variable: JWT_SECRET');
  }
}

