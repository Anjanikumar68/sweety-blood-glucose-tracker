import request from 'supertest';
import app from '../src/app.js';
import { closePool, query } from '../src/config/db.js';
import { initSchema } from '../src/db/init.js';

describe('Auth API', () => {
  beforeAll(async () => {
    await initSchema();
  });

  beforeEach(async () => {
    await query('TRUNCATE users RESTART IDENTITY CASCADE');
  });

  afterAll(async () => {
    await closePool();
  });

  test('registers a user with a bcrypt-hashed password and returns a JWT', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Anjani Kumar',
      email: 'Anjani@Example.com',
      password: 'secret123',
    });

    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({
      id: 1,
      name: 'Anjani Kumar',
      email: 'anjani@example.com',
    });
    expect(res.body.user.password_hash).toBeUndefined();

    const dbRes = await query(
      'SELECT password_hash FROM users WHERE email = $1',
      ['anjani@example.com']
    );
    expect(dbRes.rows).toHaveLength(1);
    expect(dbRes.rows[0].password_hash).not.toBe('secret123');
    expect(dbRes.rows[0].password_hash.startsWith('$2')).toBe(true);
  });

  test('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First User',
      email: 'dup@example.com',
      password: 'password123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Second User',
      email: 'DUP@example.com',
      password: 'password456',
    });

    expect(res.status).toBe(409);
    expect(res.body.message).toBe('An account with this email already exists.');
  });

  test('logs in with valid credentials and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Login User',
      email: 'login@example.com',
      password: 'correctPassword',
    });

    const invalidRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'wrongPassword',
    });
    expect(invalidRes.status).toBe(401);
    expect(invalidRes.body.message).toBe('Invalid email or password.');

    const validRes = await request(app).post('/api/auth/login').send({
      email: 'login@example.com',
      password: 'correctPassword',
    });
    expect(validRes.status).toBe(200);
    expect(validRes.body.token).toBeTruthy();
    expect(validRes.body.user.email).toBe('login@example.com');
  });

  test('protects /api/auth/me behind Bearer JWT authentication', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Me User',
      email: 'me@example.com',
      password: 'password123',
    });

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${reg.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('me@example.com');
  });
});
