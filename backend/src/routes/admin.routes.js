import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  approveEquipment,
  createAdminListing,
  deleteAdminEquipmentImage,
  deleteAdminListing,
  deleteOwner,
  getAdminDashboard,
  getAdminReports,
  getAdminEquipmentById,
  getOwnerDetails,
  listAdminBookings,
  listAdminEquipment,
  listAdminOperators,
  listAdminPayments,
  listFarmers,
  listOwners,
  updateListingVisibility,
  updateAdminListing,
  updateOwnerAccountStatus,
  updateUserStatus,
  uploadAdminEquipmentImages,
} from '../controllers/admin.controller.js';
import {
  createEquipmentCategory,
  deleteEquipmentCategory,
  listManagedEquipmentCategories,
  updateEquipmentCategory,
} from '../controllers/category.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadImages, verifyUploadedFileContents } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  equipmentCategoryCreateSchema,
  equipmentCategoryUpdateSchema,
  adminEquipmentCreateSchema,
  equipmentUpdateSchema,
} from '../validators/index.js';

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
router.post('/equipment', validate(adminEquipmentCreateSchema), createAdminListing);
router.get('/equipment/:id', getAdminEquipmentById);
router.patch('/equipment/:id', validate(equipmentUpdateSchema), updateAdminListing);
router.post('/equipment/:id/images', uploadImages.array('images', 4), verifyUploadedFileContents, uploadAdminEquipmentImages);
router.delete('/equipment/:id/images/:imageId', deleteAdminEquipmentImage);
router.patch('/equipment/:id/approve', approveEquipment);
router.patch('/equipment/:id/visibility', updateListingVisibility);
router.delete('/equipment/:id', deleteAdminListing);
router.get('/categories', listManagedEquipmentCategories);
router.post('/categories', validate(equipmentCategoryCreateSchema), createEquipmentCategory);
router.patch('/categories/:id', validate(equipmentCategoryUpdateSchema), updateEquipmentCategory);
router.delete('/categories/:id', deleteEquipmentCategory);
router.get('/bookings', listAdminBookings);
router.get('/payments', listAdminPayments);
router.patch('/users/:id/status', updateUserStatus);
router.get('/reports', getAdminReports);

export default router;
