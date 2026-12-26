import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { ApiError } from '../utils/api.js';

export const CLOUDINARY_FOLDERS = Object.freeze({
  EQUIPMENT: 'dharti-agri-rental/equipment',
  AVATARS: 'dharti-agri-rental/avatars',
  LOGOS: 'dharti-agri-rental/logos',
  DOCUMENTS: 'dharti-agri-rental/documents',
  COMPLETION: 'dharti-agri-rental/job-completion',
  INSPECTIONS: 'dharti-agri-rental/inspections',
});

export function uploadBufferToCloudinary(buffer, { folder, resourceType = 'image', isPrivate = false } = {}) {
  if (!isCloudinaryConfigured) {
    throw new ApiError(
      503,
      'Cloudinary is not configured. Please set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET.'
    );
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        type: isPrivate ? 'authenticated' : 'upload',
        ...(resourceType === 'image' && !isPrivate
          ? { transformation: [{ quality: 'auto', fetch_format: 'auto', width: 1400, crop: 'limit' }] }
          : {}),
      },
      (err, result) => {
        if (err) return reject(err);
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
        });
      }
    );
    stream.end(buffer);
  });
}

export async function deleteFromCloudinary(publicId, { resourceType = 'image', isPrivate = false } = {}) {
  if (!publicId || !isCloudinaryConfigured) return;
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: resourceType,
      type: isPrivate ? 'authenticated' : 'upload',
    });
  } catch (err) {
    console.warn('[Cloudinary] Failed to delete asset:', publicId, err.message);
  }
}

export function getPrivateDocumentSignedUrl(publicId, resourceType = 'image') {
  if (!publicId || !isCloudinaryConfigured) return '';
  return cloudinary.url(publicId, {
    resource_type: resourceType,
    type: 'authenticated',
    sign_url: true,
    expires_at: Math.floor(Date.now() / 1000) + 300, // 5 min
  });
}
