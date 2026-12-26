import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api.js';

const ALLOWED_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_DOC_MIME = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']);

const storage = multer.memoryStorage();

export function hasValidMagicBytes(buffer, mimetype) {
  if (!buffer || buffer.length < 12) return false;
  if (mimetype === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimetype === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mimetype === 'application/pdf') {
    return buffer.subarray(0, 4).toString('ascii') === '%PDF';
  }
  return false;
}

export const uploadImages = multer({
  storage,
  limits: {
    fileSize: env.maxImageSizeMb * 1024 * 1024,
    files: env.maxEquipmentImages,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only JPEG, PNG, and WebP images are allowed'));
    }
    cb(null, true);
  },
});

export const uploadDocuments = multer({
  storage,
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_DOC_MIME.has(file.mimetype)) {
      return cb(new ApiError(400, 'Only PDF, JPEG, PNG, and WebP files are allowed'));
    }
    cb(null, true);
  },
});

export function verifyUploadedFileContents(req, _res, next) {
  const files = req.files
    ? Array.isArray(req.files)
      ? req.files
      : Object.values(req.files).flat()
    : req.file
      ? [req.file]
      : [];

  for (const file of files) {
    if (!hasValidMagicBytes(file.buffer, file.mimetype)) {
      return next(new ApiError(400, `Invalid or corrupted file content for ${file.originalname}`));
    }
  }
  next();
}
