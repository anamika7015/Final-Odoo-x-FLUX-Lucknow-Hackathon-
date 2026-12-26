import { EQUIPMENT_STATUS, ROLES } from '../constants/index.js';
import { EquipmentCategory, EquipmentListing } from '../models/index.js';
import { logAudit } from './audit.service.js';
import { ApiError } from '../utils/api.js';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const categorySlug = (name) =>
  name.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function assertValidId(id) {
  if (!/^[a-f\d]{24}$/i.test(String(id || ''))) throw new ApiError(400, 'Invalid category ID');
}

function editFilter(actor, categoryId) {
  assertValidId(categoryId);
  return {
    _id: categoryId,
    ...(actor.role === ROLES.OWNER ? { ownerId: actor._id } : {}),
  };
}

async function findNameConflict(name, excludeId = null) {
  return EquipmentCategory.findOne({
    name: { $regex: `^${escapeRegex(name.trim())}$`, $options: 'i' },
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  }).select('_id').lean();
}

export async function listManagedCategories(actor) {
  if (actor.role === ROLES.SUPER_ADMIN) {
    return EquipmentCategory.find().sort({ ownerId: 1, sortOrder: 1, name: 1 }).lean();
  }
  return EquipmentCategory.find({
    isActive: true,
    $or: [{ ownerId: null }, { ownerId: actor._id }],
  }).sort({ ownerId: 1, sortOrder: 1, name: 1 }).lean();
}

export async function createCategory(actor, input) {
  const name = input.name.trim();
  if (await findNameConflict(name)) throw new ApiError(409, 'A category with this name already exists');
  const slug = categorySlug(name);
  if (!slug) throw new ApiError(400, 'Category name must contain letters or numbers');
  try {
    const category = await EquipmentCategory.create({
      ...input,
      name,
      slug,
      ownerId: actor.role === ROLES.OWNER ? actor._id : null,
    });
    await logAudit({
      actorId: actor._id,
      actorRole: actor.role,
      action: 'EQUIPMENT_CATEGORY_CREATED',
      resourceType: 'EquipmentCategory',
      resourceId: category._id,
      metadata: { name: category.name },
    });
    return category;
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'A category with this name already exists');
    throw error;
  }
}

export async function updateCategory(actor, categoryId, input) {
  const category = await EquipmentCategory.findOne(editFilter(actor, categoryId));
  if (!category) throw new ApiError(404, 'Category not found or you do not have permission to edit it');
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (await findNameConflict(name, category._id)) throw new ApiError(409, 'A category with this name already exists');
    const slug = categorySlug(name);
    if (!slug) throw new ApiError(400, 'Category name must contain letters or numbers');
    category.name = name;
    category.slug = slug;
  }
  for (const field of ['description', 'image', 'icon', 'sortOrder', 'isActive']) {
    if (input[field] !== undefined) category[field] = input[field];
  }
  try {
    await category.save();
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'A category with this name already exists');
    throw error;
  }
  await logAudit({
    actorId: actor._id,
    actorRole: actor.role,
    action: 'EQUIPMENT_CATEGORY_UPDATED',
    resourceType: 'EquipmentCategory',
    resourceId: category._id,
    metadata: { fields: Object.keys(input) },
  });
  return category;
}

export async function deleteCategory(actor, categoryId, reassignCategoryId = '') {
  const category = await EquipmentCategory.findOne(editFilter(actor, categoryId)).lean();
  if (!category) throw new ApiError(404, 'Category not found or you do not have permission to delete it');
  const references = await EquipmentListing.countDocuments({ categoryId: category._id });
  if (references && !reassignCategoryId) {
    const activeReferences = await EquipmentListing.countDocuments({
      categoryId: category._id,
      status: EQUIPMENT_STATUS.APPROVED,
    });
    throw new ApiError(
      409,
      activeReferences
        ? `Cannot delete this category while ${activeReferences} active listing(s) use it. Reassign them first.`
        : 'Equipment listings use this category. Reassign them before deleting it.'
    );
  }

  if (references) {
    assertValidId(reassignCategoryId);
    if (String(reassignCategoryId) === String(category._id)) {
      throw new ApiError(400, 'Choose a different category for reassignment');
    }
    const target = await EquipmentCategory.findOne({
      _id: reassignCategoryId,
      isActive: true,
      ...(actor.role === ROLES.OWNER
        ? { $or: [{ ownerId: null }, { ownerId: actor._id }] }
        : {}),
    }).select('_id').lean();
    if (!target) throw new ApiError(400, 'Select an active category you are allowed to use');
    await EquipmentListing.updateMany(
      { categoryId: category._id },
      { $set: { categoryId: target._id } }
    );
  }

  await EquipmentCategory.deleteOne({ _id: category._id });
  await logAudit({
    actorId: actor._id,
    actorRole: actor.role,
    action: 'EQUIPMENT_CATEGORY_DELETED',
    resourceType: 'EquipmentCategory',
    resourceId: category._id,
    metadata: { name: category.name, reassignedTo: reassignCategoryId || null },
  });
}
