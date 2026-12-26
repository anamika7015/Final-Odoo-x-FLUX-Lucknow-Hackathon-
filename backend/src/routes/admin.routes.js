import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  approveEquipment,
  createCategory,
  getAdminDashboard,
  getAdminReports,
  getOwnerVerificationDocuments,
  listAdminBookings,
  listAdminEquipment,
  listAdminOperators,
  listAdminPayments,
  listFarmers,
  listOwners,
  updateCategory,
  updateUserStatus,
  verifyOwner,
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.get('/dashboard', getAdminDashboard);
router.get('/farmers', listFarmers);
router.get('/owners', listOwners);
router.get('/owners/:id/documents', getOwnerVerificationDocuments);
router.patch('/owners/:id/verify', verifyOwner);
router.get('/operators', listAdminOperators);
router.get('/equipment', listAdminEquipment);
router.patch('/equipment/:id/approve', approveEquipment);
router.post('/categories', createCategory);
router.patch('/categories/:id', updateCategory);
router.get('/bookings', listAdminBookings);
router.get('/payments', listAdminPayments);
router.patch('/users/:id/status', updateUserStatus);
router.get('/reports', getAdminReports);

export default router;
