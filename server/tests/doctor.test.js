import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { closeRedis } from '../src/config/redis.js';
import { initSchema } from '../src/db/init.js';
import { clearTestReportCaches } from '../src/utils/reportCache.js';

async function registerUser({ name, email, role = 'patient' }) {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'password123',
    role,
  });
  return res.body;
}

describe('Doctor Role API', () => {
  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await clearTestReportCaches();
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await closeRedis();
    await closePool();
  });

  test('restricts doctor routes to users with the doctor role', async () => {
    const patient = await registerUser({
      name: 'Patient Only',
      email: 'patient@example.com',
      role: 'patient',
    });

    const listRes = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${patient.token}`);
    expect(listRes.status).toBe(403);

    const assignRes = await request(app)
      .post('/api/doctor/patients')
      .set('Authorization', `Bearer ${patient.token}`)
      .send({ email: 'someone@example.com' });
    expect(assignRes.status).toBe(403);
  });

  test('allows doctors to assign patients and view reports only for assigned patients', async () => {
    const doctor = await registerUser({
      name: 'Dr. Test',
      email: 'dr@example.com',
      role: 'doctor',
    });
    const assignedPatient = await registerUser({
      name: 'Assigned Patient',
      email: 'assigned@example.com',
      role: 'patient',
    });
    const unassignedPatient = await registerUser({
      name: 'Unassigned Patient',
      email: 'unassigned@example.com',
      role: 'patient',
    });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${assignedPatient.token}`)
      .send({ date: '2026-10-15', slot: 'Morning (fasting)', value: 98 });

    await request(app)
      .post('/api/readings')
      .set('Authorization', `Bearer ${assignedPatient.token}`)
      .send({ date: '2026-10-15', slot: 'After lunch', value: 145 });

    // Assign only the first patient
    const assignRes = await request(app)
      .post('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ email: 'assigned@example.com' });
    expect(assignRes.status).toBe(201);
    expect(assignRes.body.patient.email).toBe('assigned@example.com');

    // Duplicate assignment returns 409
    const dupAssign = await request(app)
      .post('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`)
      .send({ email: 'assigned@example.com' });
    expect(dupAssign.status).toBe(409);

    // Doctor patient list shows only assigned patient
    const listRes = await request(app)
      .get('/api/doctor/patients')
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.patients).toHaveLength(1);
    expect(listRes.body.patients[0]).toMatchObject({
      id: assignedPatient.user.id,
      name: 'Assigned Patient',
      readingCount: 2,
    });

    // Doctor can view assigned patient's report
    const reportRes = await request(app)
      .get(`/api/doctor/patients/${assignedPatient.user.id}/reports?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(reportRes.status).toBe(200);
    expect(reportRes.body.patient.email).toBe('assigned@example.com');
    expect(reportRes.body.daily).toMatchObject({
      highest: 145,
      lowest: 98,
      average: 121.5,
      count: 2,
    });
    expect(reportRes.body.chart.monthToDate).toHaveLength(1);

    // Doctor CANNOT view unassigned patient's report
    const forbiddenRes = await request(app)
      .get(`/api/doctor/patients/${unassignedPatient.user.id}/reports?date=2026-10-15`)
      .set('Authorization', `Bearer ${doctor.token}`);
    expect(forbiddenRes.status).toBe(403);
    expect(forbiddenRes.body.message).toBe('This patient is not assigned to you.');
  });
});
