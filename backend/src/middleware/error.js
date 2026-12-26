import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { ApiError } from '../utils/api.js';

export function notFoundHandler(req, _res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

export function errorHandler(err, _req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = Array.isArray(err.errors) ? err.errors : [];

  if (err instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
  } else if (err?.code === 11000) {
    statusCode = 409;
    const keys = Object.keys(err.keyPattern || {});
    message = keys.length ? `Duplicate value for ${keys.join(', ')}` : 'Duplicate record';
  }

  if (statusCode >= 500 && !env.isProd) {
    console.error('[ERROR]', err);
  }

  return res.status(statusCode).json({
    success: false,
    message: env.isProd && statusCode >= 500 ? 'Something went wrong. Please try again.' : message,
    ...(errors.length ? { errors } : {}),
  });
}
