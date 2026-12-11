import { z } from 'zod';
import { INCIDENT_SEVERITIES, INCIDENT_STATUSES } from '../models/Incident.js';

const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid identifier');

const title = z.string().trim().min(5, 'Title must be at least 5 characters').max(140);
const description = z.string().trim().min(1, 'Description is required').max(2000);
const severity = z.enum(INCIDENT_SEVERITIES);
const status = z.enum(INCIDENT_STATUSES);

export const createIncidentSchema = z
  .object({
    title,
    description,
    service: objectId,
    severity: severity.default('P3'),
  })
  .strict();

export const updateIncidentSchema = z
  .object({
    title: title.optional(),
    description: description.optional(),
    severity: severity.optional(),
    service: objectId.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const timelineSchema = z
  .object({
    message: z.string().trim().min(1, 'Update message is required').max(1000),
    status,
  })
  .strict();

export const resolveSchema = z
  .object({
    message: z.string().trim().max(1000).optional(),
  })
  .strict();

export const listIncidentsQuerySchema = z
  .object({
    status: status.optional(),
    severity: severity.optional(),
    service: objectId.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    sort: z.enum(['newest', 'oldest', 'severity']).default('newest'),
  })
  .strip();
