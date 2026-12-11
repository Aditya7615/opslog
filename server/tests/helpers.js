import request from 'supertest';
import app from '../src/app.js';

let counter = 0;

export const newAgent = () => request.agent(app);

export const uniqueEmail = () => {
  counter += 1;
  return `responder${Date.now()}${counter}@example.com`;
};

export const registerUser = async (agent, overrides = {}) => {
  const payload = {
    name: 'Riley Ops',
    email: uniqueEmail(),
    password: 'correct-horse-42',
    ...overrides,
  };
  const response = await agent.post('/api/auth/register').send(payload);
  return { response, payload };
};

export const createService = async (agent, overrides = {}) => {
  const response = await agent.post('/api/services').send({
    name: `service-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
    ownerTeam: 'Platform',
    tier: 'tier-2',
    ...overrides,
  });
  return response;
};

export const createIncident = async (agent, serviceId, overrides = {}) => {
  const response = await agent.post('/api/incidents').send({
    title: 'Elevated 5xx rate on checkout',
    description: 'Checkout requests are failing at roughly 4% after the last deploy.',
    service: serviceId,
    severity: 'P2',
    ...overrides,
  });
  return response;
};
