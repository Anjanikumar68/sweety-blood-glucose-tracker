import pg from 'pg';
import { env } from './env.js';

const { Pool, types } = pg;

// Keep PostgreSQL DATE (OID 1082) as raw 'YYYY-MM-DD' strings to avoid timezone day-shift bugs.
types.setTypeParser(1082, (value) => value);

const connectionString =
  env.nodeEnv === 'test' ? env.testDatabaseUrl : env.databaseUrl;

export const pool = new Pool({
  connectionString,
});

/**
 * Runs a parameterized SQL query against the active connection pool.
 */
export function query(text, params) {
  return pool.query(text, params);
}

/**
 * Gracefully closes all pooled PostgreSQL connections.
 */
export async function closePool() {
  await pool.end();
}

