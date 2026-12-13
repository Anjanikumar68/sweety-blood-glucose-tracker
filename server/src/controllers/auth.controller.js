import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

const SALT_ROUNDS = 10;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const ALLOWED_ROLES = ['patient', 'doctor'];

function signAuthToken(userId) {
  return jwt.sign({ userId }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function sanitizeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    created_at: row.created_at,
  };
}

/**
 * Registers a new user account with a bcrypt-hashed password and returns a JWT.
 */
export async function register(req, res) {
  const rawName = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const rawRole =
    typeof req.body?.role === 'string' && req.body.role.trim() !== ''
      ? req.body.role.trim().toLowerCase()
      : 'patient';

  if (!rawName) {
    throw new AppError(400, 'Please enter your name.');
  }
  if (!rawEmail || !EMAIL_REGEX.test(rawEmail)) {
    throw new AppError(400, 'Please enter a valid email address.');
  }
  if (!password || password.length < 6) {
    throw new AppError(400, 'Password must be at least 6 characters.');
  }
  if (!ALLOWED_ROLES.includes(rawRole)) {
    throw new AppError(400, 'Role must be either patient or doctor.');
  }

  const existing = await query('SELECT id FROM users WHERE email = $1', [rawEmail]);
  if (existing.rows.length > 0) {
    throw new AppError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, email, role, created_at`,
    [rawName, rawEmail, passwordHash, rawRole]
  );

  const user = sanitizeUser(rows[0]);
  const token = signAuthToken(user.id);

  res.status(201).json({ token, user });
}

/**
 * Authenticates an existing user by email and password and returns a JWT.
 */
export async function login(req, res) {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawEmail || !password) {
    throw new AppError(400, 'Email and password are required.');
  }

  const { rows } = await query(
    'SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = $1',
    [rawEmail]
  );

  if (rows.length === 0) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const userRow = rows[0];
  const isPasswordValid = await bcrypt.compare(password, userRow.password_hash);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password.');
  }

  const user = sanitizeUser(userRow);
  const token = signAuthToken(user.id);

  res.json({ token, user });
}

/**
 * Returns the currently authenticated user's profile.
 */
export async function getMe(req, res) {
  res.json({ user: req.user });
}
