import { query } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import {
  getDuplicateSlotMessage,
  isValidDateString,
  SLOT_ORDER_SQL,
  validateReadingInput,
} from '../utils/validation.js';

function parsePositiveId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid reading ID.');
  }
  return id;
}

function serializeReading(row) {
  return {
    id: row.id,
    userId: row.user_id,
    date: row.reading_date,
    slot: row.slot,
    value: row.value,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Checks per-day max 4 readings and per-slot uniqueness for a user and date.
 */
async function assertDailyConstraints({ userId, date, slot, excludeId = null }) {
  const params = excludeId ? [userId, date, excludeId] : [userId, date];
  const whereExclude = excludeId ? 'AND id <> $3' : '';

  const { rows: existingForDate } = await query(
    `SELECT id, slot
     FROM readings
     WHERE user_id = $1 AND reading_date = $2 ${whereExclude}`,
    params
  );

  if (existingForDate.length >= 4) {
    throw new AppError(400, 'You can add only 4 readings per day.');
  }

  if (existingForDate.some((entry) => entry.slot === slot)) {
    throw new AppError(409, getDuplicateSlotMessage(slot));
  }
}

/**
 * Lists readings owned by the authenticated user (optionally filtered by ?date=YYYY-MM-DD).
 */
export async function listReadings(req, res) {
  const { date } = req.query;

  if (date !== undefined) {
    if (!isValidDateString(date)) {
      throw new AppError(400, 'Please provide a valid date in YYYY-MM-DD format.');
    }

    const { rows } = await query(
      `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
       FROM readings
       WHERE user_id = $1 AND reading_date = $2
       ORDER BY ${SLOT_ORDER_SQL}`,
      [req.user.id, date]
    );

    return res.json({ readings: rows.map(serializeReading) });
  }

  const { rows } = await query(
    `SELECT id, user_id, reading_date, slot, value, created_at, updated_at
     FROM readings
     WHERE user_id = $1
     ORDER BY reading_date DESC, ${SLOT_ORDER_SQL}`,
    [req.user.id]
  );

  return res.json({ readings: rows.map(serializeReading) });
}

/**
 * Creates a new blood glucose reading for the authenticated user.
 */
export async function createReading(req, res) {
  const { data, error } = validateReadingInput(req.body);
  if (error) {
    throw new AppError(400, error);
  }

  await assertDailyConstraints({
    userId: req.user.id,
    date: data.date,
    slot: data.slot,
  });

  const { rows } = await query(
    `INSERT INTO readings (user_id, reading_date, slot, value)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
    [req.user.id, data.date, data.slot, data.value]
  );

  res.status(201).json({ reading: serializeReading(rows[0]) });
}

/**
 * Updates an existing reading owned by the authenticated user.
 */
export async function updateReading(req, res) {
  const readingId = parsePositiveId(req.params.id);

  const existing = await query(
    `SELECT id, user_id, reading_date, slot, value
     FROM readings
     WHERE id = $1 AND user_id = $2`,
    [readingId, req.user.id]
  );

  if (existing.rows.length === 0) {
    throw new AppError(404, 'Reading not found.');
  }

  const { data, error } = validateReadingInput(req.body);
  if (error) {
    throw new AppError(400, error);
  }

  await assertDailyConstraints({
    userId: req.user.id,
    date: data.date,
    slot: data.slot,
    excludeId: readingId,
  });

  const { rows } = await query(
    `UPDATE readings
     SET reading_date = $1,
         slot = $2,
         value = $3,
         updated_at = NOW()
     WHERE id = $4 AND user_id = $5
     RETURNING id, user_id, reading_date, slot, value, created_at, updated_at`,
    [data.date, data.slot, data.value, readingId, req.user.id]
  );

  res.json({ reading: serializeReading(rows[0]) });
}

/**
 * Deletes a reading owned by the authenticated user.
 */
export async function deleteReading(req, res) {
  const readingId = parsePositiveId(req.params.id);

  const { rowCount } = await query(
    'DELETE FROM readings WHERE id = $1 AND user_id = $2',
    [readingId, req.user.id]
  );

  if (rowCount === 0) {
    throw new AppError(404, 'Reading not found.');
  }

  res.json({ message: 'Reading deleted successfully.' });
}
