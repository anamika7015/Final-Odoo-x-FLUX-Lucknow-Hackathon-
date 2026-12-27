import { Router } from 'express';
import { ROLES } from '../constants/index.js';
import {
  createEquipment,
  createExpense,
  createFuelLog,
  createMaintenance,
  createOperator,
  deleteEquipment,
  deleteEquipmentImage,
  getOwnerDashboard,
  getOwnerEarnings,
  getOwnerEquipmentById,
  getOwnerProfile,
  listExpensesAndFuel,
  listMaintenance,
  listOperators,
  listOwnerBookings,
  listSpareParts,
  createSparePart,
  updateSparePart,
  deleteSparePart,
  listSubsidyClaims,
  createSubsidyClaim,
  updateSubsidyClaim,
  recordManualCollection,
  listOwnerEquipment,
  settleDeposit,
  updateEquipment,
  updateOwnerBookingStatus,
  updateMaintenance,
  uploadOwnerAvatar,
  uploadEquipmentImages,
  upsertOwnerProfile,
} from '../controllers/owner.controller.js';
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
  bookingStatusUpdateSchema,
  equipmentCategoryCreateSchema,
  equipmentCategoryUpdateSchema,
  depositSettleSchema,
  equipmentCreateSchema,
  equipmentUpdateSchema,
  expenseSchema,
  fuelLogSchema,
  maintenanceSchema,
  maintenanceUpdateSchema,
  manualCollectionSchema,
  sparePartSchema,
  sparePartUpdateSchema,
  subsidyClaimCreateSchema,
  subsidyClaimUpdateSchema,
  operatorCreateSchema,
  ownerOnboardingSchema,
} from '../validators/index.js';

const router = Router();

router.use(authenticate, authorize(ROLES.OWNER, ROLES.SUPER_ADMIN));

router.post('/profile', validate(ownerOnboardingSchema), upsertOwnerProfile);
router.get('/me', getOwnerProfile);
router.patch('/me', validate(ownerOnboardingSchema), upsertOwnerProfile);
router.post('/profile/avatar', uploadImages.single('avatar'), verifyUploadedFileContents, uploadOwnerAvatar);
router.get('/categories', listManagedEquipmentCategories);
router.post('/categories', validate(equipmentCategoryCreateSchema), createEquipmentCategory);
router.patch('/categories/:id', validate(equipmentCategoryUpdateSchema), updateEquipmentCategory);
router.delete('/categories/:id', deleteEquipmentCategory);

router.get('/dashboard', getOwnerDashboard);
router.post('/equipment', validate(equipmentCreateSchema), createEquipment);
router.get('/equipment', listOwnerEquipment);
router.get('/equipment/:id', getOwnerEquipmentById);
router.patch('/equipment/:id', validate(equipmentUpdateSchema), updateEquipment);
router.delete('/equipment/:id', deleteEquipment);
router.post('/equipment/:id/images', uploadImages.array('images', 4), verifyUploadedFileContents, uploadEquipmentImages);
router.delete('/equipment/:id/images/:imageId', deleteEquipmentImage);

router.get('/bookings', listOwnerBookings);
router.post('/bookings/:id/manual-collection', validate(manualCollectionSchema), recordManualCollection);
router.patch('/bookings/:id/status', validate(bookingStatusUpdateSchema), updateOwnerBookingStatus);
router.post('/bookings/:id/settle-deposit', validate(depositSettleSchema), settleDeposit);

router.get('/earnings', getOwnerEarnings);
router.get('/operators', listOperators);
router.post('/operators', validate(operatorCreateSchema), createOperator);

router.get('/maintenance', listMaintenance);
router.post('/maintenance', validate(maintenanceSchema), createMaintenance);
router.patch('/maintenance/:id', validate(maintenanceUpdateSchema), updateMaintenance);
router.get('/expenses', listExpensesAndFuel);
router.post('/expenses', validate(expenseSchema), createExpense);
router.post('/fuel', validate(fuelLogSchema), createFuelLog);
router.get('/spare-parts', listSpareParts);
router.post('/spare-parts', validate(sparePartSchema), createSparePart);
router.patch('/spare-parts/:id', validate(sparePartUpdateSchema), updateSparePart);
router.delete('/spare-parts/:id', deleteSparePart);
router.get('/subsidy-claims', listSubsidyClaims);
router.post('/subsidy-claims', validate(subsidyClaimCreateSchema), createSubsidyClaim);
router.patch('/subsidy-claims/:id', validate(subsidyClaimUpdateSchema), updateSubsidyClaim);

export default router;
