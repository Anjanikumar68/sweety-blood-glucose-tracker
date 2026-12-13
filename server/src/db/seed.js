import bcrypt from 'bcrypt';
import path from 'path';
import { fileURLToPath } from 'url';
import { closePool, query } from '../config/db.js';
import { formatLocalDate } from '../utils/validation.js';
import { initSchema } from './init.js';

const __filename = fileURLToPath(import.meta.url);

export const DEMO_USER = {
  name: 'Demo Patient',
  email: 'demo@sweety.app',
  password: 'DemoPassword123!',
  role: 'patient',
};

export const SECOND_PATIENT = {
  name: 'Priya Sharma',
  email: 'priya@sweety.app',
  password: 'PatientPassword123!',
  role: 'patient',
};

export const DEMO_DOCTOR = {
  name: 'Dr. Meera Nair',
  email: 'doctor@sweety.app',
  password: 'DoctorPassword123!',
  role: 'doctor',
};

function pad2(num) {
  return String(num).padStart(2, '0');
}

/**
 * Generates sample blood glucose readings spanning previous month, month-to-date, and today.
 */
function buildSampleReadings(today = new Date()) {
  const year = today.getFullYear();
  const month = today.getMonth() + 1;
  const day = today.getDate();
  const todayStr = formatLocalDate(today);

  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevLastDay = new Date(Date.UTC(prevYear, prevMonth, 0)).getUTCDate();

  const readings = [];

  const prevMonthSamples = [
    { dayOffset: 2, values: [94, 138, 146, 129] },
    { dayOffset: 7, values: [99, 142, 151, 134] },
    { dayOffset: 14, values: [88, 126, 139, 118] },
    { dayOffset: 21, values: [104, 156, 168, 141] },
    { dayOffset: Math.min(26, prevLastDay), values: [92, 131, 144, 125] },
  ];

  const slots = [
    'Morning (fasting)',
    'After breakfast',
    'After lunch',
    'After dinner',
  ];

  for (const sample of prevMonthSamples) {
    const dateStr = `${prevYear}-${pad2(prevMonth)}-${pad2(sample.dayOffset)}`;
    sample.values.forEach((value, idx) => {
      readings.push({ date: dateStr, slot: slots[idx], value });
    });
  }

  const earlierDaysThisMonth = [1, 3, 6, 9, day - 1].filter(
    (d, i, arr) => d >= 1 && d < day && arr.indexOf(d) === i
  );

  earlierDaysThisMonth.forEach((d, idx) => {
    const dateStr = `${year}-${pad2(month)}-${pad2(d)}`;
    const base = 92 + (idx % 3) * 5;
    readings.push({ date: dateStr, slot: 'Morning (fasting)', value: base });
    readings.push({ date: dateStr, slot: 'After breakfast', value: base + 42 });
    readings.push({ date: dateStr, slot: 'After lunch', value: base + 54 });
    if (idx % 2 === 0) {
      readings.push({ date: dateStr, slot: 'After dinner', value: base + 31 });
    }
  });

  // Today: leave 'After dinner' empty so a reviewer can immediately add a 4th reading
  readings.push({ date: todayStr, slot: 'Morning (fasting)', value: 96 });
  readings.push({ date: todayStr, slot: 'After breakfast', value: 135 });
  readings.push({ date: todayStr, slot: 'After lunch', value: 148 });

  return readings;
}

async function upsertUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  const { rows } = await query(
    `INSERT INTO users (name, email, password_hash, role)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (email)
     DO UPDATE SET name = EXCLUDED.name, password_hash = EXCLUDED.password_hash, role = EXCLUDED.role
     RETURNING id, name, email, role`,
    [name, email, passwordHash, role]
  );
  return rows[0];
}

/**
 * Idempotently creates demo patients, a demo doctor, assignments, and sample glucose readings.
 */
export async function seedDatabase() {
  await initSchema();

  const demoPatient = await upsertUser(DEMO_USER);
  const secondPatient = await upsertUser(SECOND_PATIENT);
  const demoDoctor = await upsertUser(DEMO_DOCTOR);

  await query('DELETE FROM readings WHERE user_id = ANY($1)', [
    [demoPatient.id, secondPatient.id],
  ]);

  const sampleReadings = buildSampleReadings();
  for (const entry of sampleReadings) {
    await query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)`,
      [demoPatient.id, entry.date, entry.slot, entry.value]
    );
  }

  // Give second patient a smaller set of readings across today & yesterday
  const today = new Date();
  const todayStr = formatLocalDate(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatLocalDate(yesterday);

  const secondReadings = [
    { date: yesterdayStr, slot: 'Morning (fasting)', value: 108 },
    { date: yesterdayStr, slot: 'After lunch', value: 162 },
    { date: todayStr, slot: 'Morning (fasting)', value: 103 },
    { date: todayStr, slot: 'After breakfast', value: 144 },
  ];
  for (const entry of secondReadings) {
    await query(
      `INSERT INTO readings (user_id, reading_date, slot, value)
       VALUES ($1, $2, $3, $4)`,
      [secondPatient.id, entry.date, entry.slot, entry.value]
    );
  }

  for (const patient of [demoPatient, secondPatient]) {
    await query(
      `INSERT INTO doctor_patients (doctor_id, patient_id)
       VALUES ($1, $2)
       ON CONFLICT (doctor_id, patient_id) DO NOTHING`,
      [demoDoctor.id, patient.id]
    );
  }

  return {
    user: demoPatient,
    doctor: demoDoctor,
    count: sampleReadings.length,
  };
}

const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  seedDatabase()
    .then(async ({ user, doctor, count }) => {
      console.log(
        `Seeded patient (${user.email} / ${DEMO_USER.password}) with ${count} readings and doctor (${doctor.email} / ${DEMO_DOCTOR.password}).`
      );
      await closePool();
    })
    .catch(async (err) => {
      console.error('Failed to seed database:', err.message);
      await closePool();
      process.exit(1);
    });
}
