import User from '../src/models/User.js';
import { newAgent, registerUser, createService, createIncident } from './helpers.js';

describe('Service API', () => {
  it('requires authentication', async () => {
    const response = await newAgent().get('/api/services');
    expect(response.status).toBe(401);
  });

  it('creates and lists services with open incident counts', async () => {
    const agent = newAgent();
    await registerUser(agent);

    const created = await createService(agent, { name: `edge-router-${Date.now()}`, tier: 'tier-1' });
    expect(created.status).toBe(201);
    expect(created.body.service.tier).toBe('tier-1');

    await createIncident(agent, created.body.service._id, { severity: 'P2' });
    await createIncident(agent, created.body.service._id, { severity: 'P4' });

    const list = await agent.get('/api/services');
    expect(list.status).toBe(200);
    const found = list.body.data.find((service) => service._id === created.body.service._id);
    expect(found.openIncidents).toBe(2);
  });

  it('rejects duplicate names regardless of casing', async () => {
    const agent = newAgent();
    await registerUser(agent);
    const name = `webhook-dispatcher-${Date.now()}`;

    await createService(agent, { name });
    const duplicate = await createService(agent, { name: name.toUpperCase() });
    expect(duplicate.status).toBe(409);
  });

  it('validates payloads and unknown fields', async () => {
    const agent = newAgent();
    await registerUser(agent);

    const missingName = await agent.post('/api/services').send({ description: 'No name' });
    expect(missingName.status).toBe(400);

    const badTier = await agent.post('/api/services').send({ name: 'tier-check', tier: 'tier-9' });
    expect(badTier.status).toBe(400);
  });

  it('restricts deletion to admins and blocks deleting services with history', async () => {
    const agent = newAgent();
    const { payload } = await registerUser(agent);
    const service = await createService(agent);

    const asResponder = await agent.delete(`/api/services/${service.body.service._id}`);
    expect(asResponder.status).toBe(403);

    await User.updateOne({ email: payload.email }, { role: 'admin' });

    await createIncident(agent, service.body.service._id);
    const withHistory = await agent.delete(`/api/services/${service.body.service._id}`);
    expect(withHistory.status).toBe(409);

    const empty = await createService(agent);
    const removed = await agent.delete(`/api/services/${empty.body.service._id}`);
    expect(removed.status).toBe(204);
  });
});
