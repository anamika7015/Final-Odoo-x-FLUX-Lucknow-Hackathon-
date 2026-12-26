import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS } from '../constants/index.js';
import { User } from '../models/index.js';
import { ApiError } from '../utils/api.js';

export function extractAccessToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

export async function authenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) {
      throw new ApiError(401, 'Authentication required');
    }
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub).select('+authVersion').lean();
    if (!user) {
      throw new ApiError(401, 'User account not found');
    }
    if ((payload.authVersion || 0) !== (user.authVersion || 0)) {
      throw new ApiError(401, 'Session expired. Please sign in again.');
    }
    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      throw new ApiError(403, 'Your account has been suspended. Contact support.');
    }
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof ApiError) return next(err);
    return next(new ApiError(401, 'Invalid or expired access token'));
  }
}

export async function optionalAuthenticate(req, _res, next) {
  try {
    const token = extractAccessToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, env.jwtAccessSecret);
    const user = await User.findById(payload.sub).select('+authVersion').lean();
    if (
      user &&
      (payload.authVersion || 0) === (user.authVersion || 0) &&
      user.accountStatus !== ACCOUNT_STATUS.SUSPENDED
    ) {
      req.user = user;
    }
  } catch {
    // ignore invalid optional token
  }
  next();
}

export function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Authentication required'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    next();
  };
}

export function csrfProtection(req, _res, next) {
  // Require custom header on cookie-based state-changing endpoints
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method)) {
    const header = req.headers['x-requested-with'];
    const origin = req.headers.origin;
    if (!header && origin && !env.corsOrigins.includes(origin) && !origin.startsWith(env.clientUrl)) {
      return next(new ApiError(403, 'CSRF validation failed'));
    }
  }
  next();
}
