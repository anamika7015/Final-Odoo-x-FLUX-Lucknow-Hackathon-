import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  approveEquipment,
  createCategory,
  deleteAdminListing,
  deleteOwner,
  getAdminDashboard,
  getAdminReports,
  getOwnerDetails,
  listAdminBookings,
  listAdminEquipment,
  listAdminOperators,
  listAdminPayments,
  listFarmers,
  listOwners,
  updateCategory,
  updateListingVisibility,
  updateOwnerAccountStatus,
  updateUserStatus,
} from '../controllers/admin.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, authorize(ROLES.SUPER_ADMIN));

router.get('/dashboard', getAdminDashboard);
router.get('/farmers', listFarmers);
router.get('/owners', listOwners);
router.get('/owners/:id', getOwnerDetails);
router.patch('/owners/:id/status', updateOwnerAccountStatus);
router.delete('/owners/:id', deleteOwner);
router.get('/operators', listAdminOperators);
router.get('/equipment', listAdminEquipment);
router.patch('/equipment/:id/approve', approveEquipment);
router.patch('/equipment/:id/visibility', updateListingVisibility);
router.delete('/equipment/:id', deleteAdminListing);
router.post('/categories', createCategory);
router.patch('/categories/:id', updateCategory);
router.get('/bookings', listAdminBookings);
router.get('/payments', listAdminPayments);
router.patch('/users/:id/status', updateUserStatus);
router.get('/reports', getAdminReports);

export default router;
