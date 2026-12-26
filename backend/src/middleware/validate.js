import { ApiError } from '../utils/api.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', errors));
    }
    req[source] = result.data;
    next();
  };
}

// Strip MongoDB operators ($ and .) from incoming payloads recursively
export function sanitizeNoSQL(obj) {
  if (!obj || typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(sanitizeNoSQL);
  const clean = {};
  for (const [key, value] of Object.entries(obj)) {
    if (key.startsWith('$') || key.includes('.')) continue;
    clean[key] = sanitizeNoSQL(value);
  }
  return clean;
}

export function sanitizeRequest(req, _res, next) {
  if (req.body && typeof req.body === 'object') req.body = sanitizeNoSQL(req.body);
  if (req.query && typeof req.query === 'object') req.query = sanitizeNoSQL(req.query);
  if (req.params && typeof req.params === 'object') req.params = sanitizeNoSQL(req.params);
  next();
}
