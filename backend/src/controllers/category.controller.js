import { asyncHandler, sendSuccess } from '../utils/api.js';
import {
  createCategory as createCategoryRecord,
  deleteCategory as deleteCategoryRecord,
  listManagedCategories,
  updateCategory as updateCategoryRecord,
} from '../services/category.service.js';

export const listManagedEquipmentCategories = asyncHandler(async (req, res) => {
  const categories = await listManagedCategories(req.user);
  return sendSuccess(res, { message: 'Equipment categories fetched', data: categories });
});

export const createEquipmentCategory = asyncHandler(async (req, res) => {
  const category = await createCategoryRecord(req.user, req.body);
  return sendSuccess(res, { statusCode: 201, message: 'Category created', data: category });
});

export const updateEquipmentCategory = asyncHandler(async (req, res) => {
  const category = await updateCategoryRecord(req.user, req.params.id, req.body);
  return sendSuccess(res, { message: 'Category updated', data: category });
});

export const deleteEquipmentCategory = asyncHandler(async (req, res) => {
  await deleteCategoryRecord(req.user, req.params.id, String(req.query.reassignCategoryId || ''));
  return sendSuccess(res, { message: 'Category deleted', data: null });
});
