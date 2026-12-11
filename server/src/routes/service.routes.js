import { Router } from 'express';
import {
  listServices,
  createService,
  updateService,
  deleteService,
} from '../controllers/service.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { createServiceSchema, updateServiceSchema } from '../validators/service.validator.js';

const router = Router();

router.use(requireAuth);

router.get('/', listServices);
router.post('/', validate(createServiceSchema), createService);
router.patch('/:id', validate(updateServiceSchema), updateService);
router.delete('/:id', deleteService);

export default router;
