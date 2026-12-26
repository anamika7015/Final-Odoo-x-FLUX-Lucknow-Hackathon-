import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  createField,
  deleteField,
  getFarmerDashboard,
  getFarmerProfile,
  listFields,
  updateFarmerProfile,
  updateField,
} from '../controllers/farmer.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { farmerFieldSchema, farmerProfileSchema } from '../validators/index.js';

const router = Router();

router.use(authenticate, authorize(ROLES.FARMER, ROLES.SUPER_ADMIN));

router.get('/profile', getFarmerProfile);
router.patch('/profile', validate(farmerProfileSchema), updateFarmerProfile);
router.get('/dashboard', getFarmerDashboard);
router.post('/fields', validate(farmerFieldSchema), createField);
router.get('/fields', listFields);
router.patch('/fields/:id', validate(farmerFieldSchema.partial()), updateField);
router.delete('/fields/:id', deleteField);

export default router;
