import { query } from '../config/db.js';
import { AppError } from '../middleware/errorHandler.js';
import { formatLocalDate, isValidDateString } from '../utils/validation.js';
import { getReportsWithCache } from './reports.controller.js';

function parsePatientId(rawId) {
  const id = Number(rawId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError(400, 'Invalid patient ID.');
  }
  return id;
}

/**
 * Lists all patients assigned to the authenticated doctor along with reading counts.
 */
export async function listAssignedPatients(req, res) {
  const { rows } = await query(
    `SELECT
       u.id,
       u.name,
       u.email,
       dp.assigned_at,
       COUNT(r.id)::int AS reading_count,
       MAX(r.reading_date) AS latest_reading_date
     FROM doctor_patients dp
     JOIN users u ON u.id = dp.patient_id
     LEFT JOIN readings r ON r.user_id = u.id
     WHERE dp.doctor_id = $1 AND u.role = 'patient'
     GROUP BY u.id, u.name, u.email, dp.assigned_at
     ORDER BY u.name ASC`,
    [req.user.id]
  );

  res.json({
    patients: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      assignedAt: row.assigned_at,
      readingCount: row.reading_count,
      latestReadingDate: row.latest_reading_date,
    })),
  });
}

/**
 * Assigns an existing patient account to the authenticated doctor by email.
 */
export async function assignPatientByEmail(req, res) {
  const email =
    typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';

  if (!email) {
    throw new AppError(400, 'Please enter a patient email address.');
  }

  const patientRes = await query(
    'SELECT id, name, email, role FROM users WHERE email = $1',
    [email]
  );

  if (patientRes.rows.length === 0) {
    throw new AppError(404, 'No account found with that email address.');
  }

  const patient = patientRes.rows[0];
  if (patient.role !== 'patient') {
    throw new AppError(400, 'Only patient accounts can be assigned to a doctor.');
  }

  const existing = await query(
    'SELECT id FROM doctor_patients WHERE doctor_id = $1 AND patient_id = $2',
    [req.user.id, patient.id]
  );
  if (existing.rows.length > 0) {
    throw new AppError(409, 'This patient is already assigned to you.');
  }

  const inserted = await query(
    `INSERT INTO doctor_patients (doctor_id, patient_id)
     VALUES ($1, $2)
     RETURNING assigned_at`,
    [req.user.id, patient.id]
  );

  res.status(201).json({
    patient: {
      id: patient.id,
      name: patient.name,
      email: patient.email,
      assignedAt: inserted.rows[0].assigned_at,
    },
  });
}

/**
 * Returns full glucose reports for a specific patient assigned to the authenticated doctor.
 */
export async function getAssignedPatientReports(req, res) {
  const patientId = parsePatientId(req.params.patientId);
  const selectedDate =
    typeof req.query.date === 'string' && req.query.date.trim() !== ''
      ? req.query.date.trim()
      : formatLocalDate();

  if (!isValidDateString(selectedDate)) {
    throw new AppError(400, 'Please provide a valid date in YYYY-MM-DD format.');
  }

  const patientRes = await query(
    'SELECT id, name, email, role FROM users WHERE id = $1',
    [patientId]
  );
  if (patientRes.rows.length === 0 || patientRes.rows[0].role !== 'patient') {
    throw new AppError(404, 'Patient not found.');
  }

  const assignment = await query(
    'SELECT id FROM doctor_patients WHERE doctor_id = $1 AND patient_id = $2',
    [req.user.id, patientId]
  );
  if (assignment.rows.length === 0) {
    throw new AppError(403, 'This patient is not assigned to you.');
  }

  const { report: reportData, cacheStatus } = await getReportsWithCache(
    patientId,
    selectedDate
  );
  const patient = patientRes.rows[0];

  res.set('X-Cache', cacheStatus);
  res.json({
    patient: {
      id: patient.id,
      name: patient.name,
      email: patient.email,
    },
    ...reportData,
  });
}
