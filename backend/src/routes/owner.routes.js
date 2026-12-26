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
  getVerificationStatus,
  listExpensesAndFuel,
  listMaintenance,
  listOperators,
  listOwnerBookings,
  listOwnerEquipment,
  settleDeposit,
  updateEquipment,
  updateOwnerBookingStatus,
  uploadEquipmentImages,
  uploadOwnerDocuments,
  upsertOwnerProfile,
} from '../controllers/owner.controller.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { uploadDocuments, uploadImages, verifyUploadedFileContents } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import {
  bookingStatusUpdateSchema,
  depositSettleSchema,
  equipmentCreateSchema,
  expenseSchema,
  fuelLogSchema,
  maintenanceSchema,
  operatorCreateSchema,
  ownerOnboardingSchema,
} from '../validators/index.js';

const router = Router();

router.use(authenticate, authorize(ROLES.OWNER, ROLES.SUPER_ADMIN));

router.post('/profile', validate(ownerOnboardingSchema), upsertOwnerProfile);
router.get('/me', getOwnerProfile);
router.patch('/me', validate(ownerOnboardingSchema), upsertOwnerProfile);
router.get('/verification-status', getVerificationStatus);
router.post(
  '/documents',
  uploadDocuments.fields([
    { name: 'gstCertificate', maxCount: 1 },
    { name: 'businessRegistration', maxCount: 1 },
    { name: 'optionalDoc', maxCount: 1 },
  ]),
  verifyUploadedFileContents,
  uploadOwnerDocuments
);

router.get('/dashboard', getOwnerDashboard);
router.post('/equipment', validate(equipmentCreateSchema), createEquipment);
router.get('/equipment', listOwnerEquipment);
router.get('/equipment/:id', getOwnerEquipmentById);
router.patch('/equipment/:id', updateEquipment);
router.delete('/equipment/:id', deleteEquipment);
router.post('/equipment/:id/images', uploadImages.array('images', 4), verifyUploadedFileContents, uploadEquipmentImages);
router.delete('/equipment/:id/images/:imageId', deleteEquipmentImage);

router.get('/bookings', listOwnerBookings);
router.patch('/bookings/:id/status', validate(bookingStatusUpdateSchema), updateOwnerBookingStatus);
router.post('/bookings/:id/settle-deposit', validate(depositSettleSchema), settleDeposit);

router.get('/earnings', getOwnerEarnings);
router.get('/operators', listOperators);
router.post('/operators', validate(operatorCreateSchema), createOperator);

router.get('/maintenance', listMaintenance);
router.post('/maintenance', validate(maintenanceSchema), createMaintenance);
router.get('/expenses', listExpensesAndFuel);
router.post('/expenses', validate(expenseSchema), createExpense);
router.post('/fuel', validate(fuelLogSchema), createFuelLog);

export default router;
