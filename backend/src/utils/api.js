export class ApiError extends Error {
  constructor(statusCode, message, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function sendSuccess(res, { statusCode = 200, message = 'Operation successful', data = {}, pagination = null } = {}) {
  return res.status(statusCode).json({
    success: true,
    message,
    data,
    pagination,
  });
}

export function buildPagination({ page = 1, limit = 12, total = 0 }) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 12));
  return {
    page: safePage,
    limit: safeLimit,
    total,
    totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    hasNext: safePage * safeLimit < total,
    hasPrev: safePage > 1,
  };
}
