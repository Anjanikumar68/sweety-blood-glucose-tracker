import { query } from '../config/db.js';
import { formatLocalDate } from '../utils/validation.js';

/**
 * Finds all patient accounts that have logged fewer than 4 readings on the given date.
 */
export async function findPatientsWithFewerReadings(dateStr = formatLocalDate()) {
  const { rows } = await query(
    `SELECT
       u.id,
       u.name,
       u.email,
       COUNT(r.id)::int AS reading_count
     FROM users u
     LEFT JOIN readings r
       ON r.user_id = u.id AND r.reading_date = $1
     WHERE u.role = 'patient'
     GROUP BY u.id, u.name, u.email
     HAVING COUNT(r.id) < 4
     ORDER BY u.id ASC`,
    [dateStr]
  );

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    email: row.email,
    readingCount: row.reading_count,
    remainingSlots: 4 - row.reading_count,
  }));
}

/**
 * Logs a reminder entry for every patient who has fewer than 4 readings for the target date.
 */
export async function runDailyReminderJob(
  dateStr = formatLocalDate(),
  logger = console.log
) {
  const patients = await findPatientsWithFewerReadings(dateStr);

  if (patients.length === 0) {
    logger(`[Sweety Reminder] ${dateStr}: All patients have logged 4/4 readings.`);
  } else {
    for (const patient of patients) {
      logger(
        `[Sweety Reminder] ${dateStr} - Reminder for ${patient.name} (${patient.email}): ${patient.readingCount}/4 readings logged (${patient.remainingSlots} remaining).`
      );
    }
  }

  return {
    date: dateStr,
    remindedCount: patients.length,
    patients,
  };
}
