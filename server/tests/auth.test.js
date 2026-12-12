import { registerUser, newAgent } from './helpers.js';

describe('Auth API', () => {
  it('registers a user, sets an httpOnly cookie, and hides the password hash', async () => {
    const agent = newAgent();
    const { response } = await registerUser(agent);

    expect(response.status).toBe(201);
    expect(response.body.user.email).toMatch(/@example\.com$/);
    expect(response.body.user).not.toHaveProperty('passwordHash');

    const cookies = response.headers['set-cookie'] || [];
    expect(cookies.some((cookie) => /opslog_token=/.test(cookie))).toBe(true);
    expect(cookies.some((cookie) => /HttpOnly/i.test(cookie))).toBe(true);
  });

  it('rejects duplicate email registration without leaking the password hash', async () => {
    const agent = newAgent();
    const { payload } = await registerUser(agent);

    const second = await newAgent().post('/api/auth/register').send(payload);
    expect(second.status).toBe(409);
    expect(second.body.user).toBeUndefined();
    expect(JSON.stringify(second.body)).not.toContain('passwordHash');
  });

  it('rejects a tampered session token', async () => {
    const agent = newAgent();
    const { response } = await registerUser(agent);
    const tokenCookie = (response.headers['set-cookie'] || []).find((cookie) =>
      cookie.startsWith('opslog_token='),
    );
    expect(tokenCookie).toBeDefined();

    const token = tokenCookie.split(';')[0].split('=')[1];
    const parts = token.split('.');
    expect(parts).toHaveLength(3);
    parts[2] = `${parts[2].slice(0, -1)}${parts[2].endsWith('a') ? 'b' : 'a'}`;

    const tampered = await newAgent()
      .get('/api/auth/me')
      .set('Cookie', `opslog_token=${parts.join('.')}`);
    expect(tampered.status).toBe(401);
  });

  it('never serializes the password hash on register, login, or session responses', async () => {
    const agent = newAgent();
    const { response: registered, payload } = await registerUser(agent);
    expect(registered.body.user).not.toHaveProperty('passwordHash');

    const login = await newAgent().post('/api/auth/login').send({
      email: payload.email,
      password: payload.password,
    });
    expect(login.status).toBe(200);
    expect(login.body.user).not.toHaveProperty('passwordHash');

    const session = await agent.get('/api/auth/me');
    expect(session.status).toBe(200);
    expect(session.body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a weak password and mass-assignment fields', async () => {
    const agent = newAgent();
    const weak = await agent.post('/api/auth/register').send({
      name: 'Short Pass',
      email: 'weak@example.com',
      password: 'short',
    });
    expect(weak.status).toBe(400);

    const escalate = await agent.post('/api/auth/register').send({
      name: 'Role Injector',
      email: 'role@example.com',
      password: 'correct-horse-42',
      role: 'admin',
    });
    expect(escalate.status).toBe(400);
  });

  it('rejects NoSQL operator injection on login', async () => {
    const agent = newAgent();
    const response = await agent
      .post('/api/auth/login')
      .send({ email: { $ne: null }, password: { $ne: null } });

    expect(response.status).toBe(400);
    expect(response.body.error).toBe('Validation failed');
  });

  it('logs in and returns the current session', async () => {
    const { payload } = await registerUser(newAgent());

    const agent = newAgent();
    const login = await agent.post('/api/auth/login').send({
      email: payload.email,
      password: payload.password,
    });
    expect(login.status).toBe(200);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.user.email).toBe(payload.email);
  });

  it('rejects a wrong password without leaking which field failed', async () => {
    const { payload } = await registerUser(newAgent());
    const response = await newAgent()
      .post('/api/auth/login')
      .send({ email: payload.email, password: 'not-the-password' });

    expect(response.status).toBe(401);
    expect(response.body.error).toBe('Invalid email or password');
  });

  it('blocks unauthenticated access and clears the cookie on logout', async () => {
    const unauthorized = await newAgent().get('/api/auth/me');
    expect(unauthorized.status).toBe(401);

    const agent = newAgent();
    await registerUser(agent);
    const logout = await agent.post('/api/auth/logout');
    expect(logout.status).toBe(204);

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(401);
  });
});
