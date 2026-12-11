import { newAgent, registerUser, createService, createIncident } from './helpers.js';

const setup = async () => {
  const agent = newAgent();
  await registerUser(agent);
  const serviceRes = await createService(agent, { name: `payments-api-${Date.now()}` });
  return { agent, service: serviceRes.body.service };
};

describe('Incident API', () => {
  it('requires authentication', async () => {
    const response = await newAgent().get('/api/incidents');
    expect(response.status).toBe(401);
  });

  it('creates an incident with an opening timeline entry', async () => {
    const { agent, service } = await setup();
    const response = await createIncident(agent, service._id, { severity: 'P1' });

    expect(response.status).toBe(201);
    expect(response.body.incident.status).toBe('investigating');
    expect(response.body.incident.serviceName).toBe(service.name);
    expect(response.body.incident.timeline).toHaveLength(1);
  });

  it('rejects invalid payloads, unknown services, and injected fields', async () => {
    const { agent, service } = await setup();

    const shortTitle = await createIncident(agent, service._id, { title: 'oops' });
    expect(shortTitle.status).toBe(400);

    const badSeverity = await createIncident(agent, service._id, { severity: 'P9' });
    expect(badSeverity.status).toBe(400);

    const injectedField = await createIncident(agent, service._id, { status: 'resolved' });
    expect(injectedField.status).toBe(400);

    const missingService = await createIncident(agent, '64b7f1c2a1b2c3d4e5f60718');
    expect(missingService.status).toBe(404);
  });

  it('filters, searches, and paginates incidents', async () => {
    const { agent, service } = await setup();
    await createIncident(agent, service._id, { title: 'Checkout latency spike', severity: 'P1' });
    await createIncident(agent, service._id, { title: 'Search index lag', severity: 'P3' });
    await createIncident(agent, service._id, { title: 'Checkout retries failing', severity: 'P4' });

    const search = await agent.get('/api/incidents?search=checkout&limit=1&page=1');
    expect(search.status).toBe(200);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.pagination.total).toBe(2);
    expect(search.body.pagination.pages).toBe(2);

    const severity = await agent.get('/api/incidents?severity=P1');
    expect(severity.body.data).toHaveLength(1);
    expect(severity.body.pagination.total).toBe(1);
  });

  it('treats regex metacharacters as literal search text', async () => {
    const { agent, service } = await setup();
    await createIncident(agent, service._id, { title: 'Cache (redis) latency' });

    const response = await agent.get(`/api/incidents?search=${encodeURIComponent('(redis)')}`);
    expect(response.status).toBe(200);
    expect(response.body.pagination.total).toBe(1);
  });

  it('handles pagination boundaries and does not expand a wildcard search', async () => {
    const { agent, service } = await setup();
    await createIncident(agent, service._id, { title: 'Alpha checkout failure', severity: 'P1' });
    await createIncident(agent, service._id, { title: 'Beta search timeout', severity: 'P2' });
    await createIncident(agent, service._id, { title: 'Gamma webhook lag', severity: 'P3' });

    const secondPage = await agent.get('/api/incidents?page=2&limit=2&sort=oldest');
    expect(secondPage.status).toBe(200);
    expect(secondPage.body.data).toHaveLength(1);
    expect(secondPage.body.data[0].title).toBe('Gamma webhook lag');
    expect(secondPage.body.pagination).toMatchObject({ page: 2, pages: 2, total: 3 });

    // ".*" must be escaped; otherwise it would match every incident title.
    const wildcard = await agent.get(`/api/incidents?search=${encodeURIComponent('.*')}`);
    expect(wildcard.status).toBe(200);
    expect(wildcard.body.pagination.total).toBe(0);

    const oversizedLimit = await agent.get('/api/incidents?limit=500');
    expect(oversizedLimit.status).toBe(400);
  });

  it('returns 400 for a malformed incident id', async () => {
    const { agent } = await setup();
    const response = await agent.get('/api/incidents/not-an-object-id');
    expect(response.status).toBe(400);
  });

  it('moves an incident forward through the timeline and blocks backwards moves', async () => {
    const { agent, service } = await setup();
    const created = await createIncident(agent, service._id);
    const id = created.body.incident._id;

    const identified = await agent
      .post(`/api/incidents/${id}/timeline`)
      .send({ message: 'Root cause is a bad config rollout.', status: 'identified' });
    expect(identified.status).toBe(201);
    expect(identified.body.incident.status).toBe('identified');
    expect(identified.body.incident.timeline).toHaveLength(2);

    const backwards = await agent
      .post(`/api/incidents/${id}/timeline`)
      .send({ message: 'Back to square one.', status: 'investigating' });
    expect(backwards.status).toBe(409);
  });

  it('resolves an incident once and locks further updates', async () => {
    const { agent, service } = await setup();
    const created = await createIncident(agent, service._id);
    const id = created.body.incident._id;

    const resolved = await agent.post(`/api/incidents/${id}/resolve`).send({ message: 'Fix verified in prod.' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.incident.status).toBe('resolved');
    expect(resolved.body.incident.resolvedAt).toBeTruthy();

    const again = await agent.post(`/api/incidents/${id}/resolve`).send({});
    expect(again.status).toBe(409);

    const locked = await agent
      .post(`/api/incidents/${id}/timeline`)
      .send({ message: 'One more thing.', status: 'monitoring' });
    expect(locked.status).toBe(409);

    const editBlocked = await agent.patch(`/api/incidents/${id}`).send({ title: 'Rewriting history' });
    expect(editBlocked.status).toBe(409);
  });

  it('only lets the reporter or an admin delete an incident', async () => {
    const { agent, service } = await setup();
    const created = await createIncident(agent, service._id);
    const id = created.body.incident._id;

    const other = newAgent();
    await registerUser(other, { email: 'other-responder@example.com' });
    const forbidden = await other.delete(`/api/incidents/${id}`);
    expect(forbidden.status).toBe(403);

    const removed = await agent.delete(`/api/incidents/${id}`);
    expect(removed.status).toBe(204);

    const missing = await agent.get(`/api/incidents/${id}`);
    expect(missing.status).toBe(404);
  });

  it('computes dashboard stats including MTTR and active severity counts', async () => {
    const { agent, service } = await setup();
    const p1 = await createIncident(agent, service._id, { severity: 'P1', title: 'Primary database down' });
    await createIncident(agent, service._id, { severity: 'P3', title: 'Minor UI glitch' });
    await agent.post(`/api/incidents/${p1.body.incident._id}/resolve`).send({});

    const stats = await agent.get('/api/incidents/stats');
    expect(stats.status).toBe(200);
    expect(stats.body.total).toBe(2);
    expect(stats.body.open).toBe(1);
    expect(stats.body.p1Active).toBe(0);
    expect(stats.body.resolvedThisWeek).toBe(1);
    expect(stats.body.activeBySeverity.P3).toBe(1);
    expect(stats.body.mttrHours).toBeGreaterThanOrEqual(0);
  });
});
