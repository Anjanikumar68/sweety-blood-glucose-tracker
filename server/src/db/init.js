import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool, query } from '../config/db.js';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Applies the idempotent SQL schema to the active database.
 */
export async function initSchema() {
  const dbUrl = env.nodeEnv === 'test' ? env.testDatabaseUrl : env.databaseUrl;
  if (!dbUrl) {
    const varName = env.nodeEnv === 'test' ? 'TEST_DATABASE_URL' : 'DATABASE_URL';
    throw new Error(`Missing required environment variable: ${varName}`);
  }

  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf8');
  await query(sql);
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  initSchema()
    .then(async () => {
      console.log('Database schema initialized successfully.');
      await closePool();
    })
    .catch(async (err) => {
      console.error('Failed to initialize database schema:', err.message);
      await closePool();
      process.exit(1);
    });
}

