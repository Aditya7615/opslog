import { z } from 'zod';

export const createServiceSchema = z
  .object({
    name: z.string({ required_error: 'Service name is required' }).trim().min(2, 'Name is too short').max(80),
    description: z.string().trim().max(500).optional().default(''),
    ownerTeam: z.string().trim().max(80).optional().default('Platform'),
    tier: z.enum(['tier-1', 'tier-2', 'tier-3']).optional().default('tier-2'),
  })
  .strict();

export const updateServiceSchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    description: z.string().trim().max(500).optional(),
    ownerTeam: z.string().trim().max(80).optional(),
    tier: z.enum(['tier-1', 'tier-2', 'tier-3']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });
