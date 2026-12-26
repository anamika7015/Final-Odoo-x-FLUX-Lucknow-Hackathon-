import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  addOperatorFuelLog,
  getOperatorDashboard,
  getOperatorJobById,
  listOperatorJobs,
  submitJobCompletion,
  updateOperatorJobStatus,
} from '../controllers/operator.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadImages, verifyUploadedFileContents } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import { fuelLogSchema } from '../validators/index.js';

const router = Router();

router.use(authenticate, authorize(ROLES.OPERATOR, ROLES.SUPER_ADMIN));

router.get('/dashboard', getOperatorDashboard);
router.get('/jobs', listOperatorJobs);
router.get('/jobs/:id', getOperatorJobById);
router.patch('/jobs/:id/status', updateOperatorJobStatus);
router.post('/jobs/:id/fuel', validate(fuelLogSchema), addOperatorFuelLog);
router.post('/jobs/:id/completion', uploadImages.array('photos', 4), verifyUploadedFileContents, submitJobCompletion);

export default router;
