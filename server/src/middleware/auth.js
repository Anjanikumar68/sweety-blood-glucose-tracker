import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from './errorHandler.js';

/**
 * Verifies the Bearer JWT token and loads the authenticated user onto req.user.
 */
export async function authenticate(req, _res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new AppError(401, 'Authentication required.');
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    throw new AppError(401, 'Authentication required.');
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, 'Invalid or expired authentication token.');
  }

  const { rows } = await query(
    'SELECT id, name, email, created_at FROM users WHERE id = $1',
    [decoded.userId]
  );

  if (rows.length === 0) {
    throw new AppError(401, 'Invalid or expired authentication token.');
  }

  req.user = rows[0];
  next();
}
