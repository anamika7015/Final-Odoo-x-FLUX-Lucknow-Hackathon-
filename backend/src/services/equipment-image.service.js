import { deleteFromCloudinary, uploadBufferToCloudinary, CLOUDINARY_FOLDERS } from './cloudinary.service.js';
import { ApiError } from '../utils/api.js';

export async function addEquipmentImages(listing, files) {
  if (!files.length) throw new ApiError(400, 'Please select at least one image');
  if (listing.images.length + files.length > 4) {
    throw new ApiError(400, `Maximum 4 images allowed. You currently have ${listing.images.length}.`);
  }

  const uploaded = [];
  try {
    for (let index = 0; index < files.length; index += 1) {
      const result = await uploadBufferToCloudinary(files[index].buffer, {
        folder: CLOUDINARY_FOLDERS.EQUIPMENT,
      });
      uploaded.push({
        ...result,
        isPrimary: listing.images.length === 0 && index === 0,
        order: listing.images.length + index,
      });
    }
    listing.images.push(...uploaded);
    await listing.save();
    return listing.images;
  } catch (error) {
    await Promise.all(uploaded.map((image) => deleteFromCloudinary(image.publicId)));
    throw error;
  }
}

export async function removeEquipmentImage(listing, imageId) {
  const image = listing.images.id(imageId);
  if (!image) throw new ApiError(404, 'Image not found');

  await deleteFromCloudinary(image.publicId);
  image.deleteOne();
  if (listing.images.length > 0 && !listing.images.some((item) => item.isPrimary)) {
    listing.images[0].isPrimary = true;
  }
  await listing.save();
  return listing.images;
}
