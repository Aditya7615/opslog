import { Router } from 'express';
import {
  createIncident,
  listIncidents,
  getIncident,
  getStats,
  updateIncident,
  addTimelineEntry,
  resolveIncident,
  deleteIncident,
} from '../controllers/incident.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate, validateQuery } from '../middleware/validate.js';
import {
  createIncidentSchema,
  updateIncidentSchema,
  timelineSchema,
  resolveSchema,
  listIncidentsQuerySchema,
} from '../validators/incident.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/stats', getStats);
router.get('/', validateQuery(listIncidentsQuerySchema), listIncidents);
router.post('/', validate(createIncidentSchema), createIncident);
router.get('/:id', getIncident);
router.patch('/:id', validate(updateIncidentSchema), updateIncident);
router.post('/:id/timeline', validate(timelineSchema), addTimelineEntry);
router.post('/:id/resolve', validate(resolveSchema), resolveIncident);
router.delete('/:id', deleteIncident);

export default router;
