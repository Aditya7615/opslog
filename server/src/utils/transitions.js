import { INCIDENT_STATUSES } from '../models/Incident.js';

export const STATUS_RANK = INCIDENT_STATUSES.reduce((acc, status, index) => {
  acc[status] = index;
  return acc;
}, {});

export const canTransition = (from, to) => {
  if (from === to) return true;
  if (from === 'resolved') return false;
  return STATUS_RANK[to] >= STATUS_RANK[from];
};
