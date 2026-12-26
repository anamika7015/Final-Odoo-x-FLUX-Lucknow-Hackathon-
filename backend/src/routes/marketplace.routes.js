import { Router } from 'express';
import {
  getEquipmentAvailability,
  getEquipmentDetail,
  getFeaturedEquipment,
  getPublicOwnerProfile,
  getPopularEquipment,
  listCategories,
  listPublicEquipment,
} from '../controllers/marketplace.controller.js';

const router = Router();

router.get('/equipment', listPublicEquipment);
router.get('/equipment/featured', getFeaturedEquipment);
router.get('/equipment/popular', getPopularEquipment);
router.get('/equipment/:id', getEquipmentDetail);
router.get('/equipment/:id/availability', getEquipmentAvailability);
router.get('/categories', listCategories);
router.get('/owners/:id/public', getPublicOwnerProfile);

export default router;
