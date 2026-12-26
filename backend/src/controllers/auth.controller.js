import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import { env } from '../config/env.js';
import { ACCOUNT_STATUS, NOTIFICATION_TYPES, ROLES } from '../constants/index.js';
import { FarmerProfile, OperatorProfile, OwnerProfile, User } from '../models/index.js';
import { logAudit } from '../services/audit.service.js';
import { sendEmail } from '../services/email.service.js';
import { createNotification } from '../services/notification.service.js';
import { passwordResetEmail } from '../templates/passwordResetEmail.js';
import { sha256 } from '../utils/crypto.js';
import {
  clearRefreshCookie,
  issueRefreshToken,
  REFRESH_COOKIE_NAME,
  revokeRefreshToken,
  revokeAllRefreshTokens,
  rotateRefreshToken,
  setRefreshCookie,
  signAccessToken,
} from '../services/token.service.js';
import { ApiError, asyncHandler, sendSuccess } from '../utils/api.js';

const googleClient = new OAuth2Client(env.googleClientId || undefined);
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
const GENERIC_RESET_RESPONSE = 'If an account exists for that email, password reset instructions have been sent.';

function sanitizeUser(user) {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    avatar: user.avatar || '',
    role: user.role,
    accountStatus: user.accountStatus,
    roleSelected: user.roleSelected,
    profileCompleted: user.profileCompleted,
    lastLoginAt: user.lastLoginAt,
  };
}

export const googleAuth = asyncHandler(async (req, res) => {
  const { idToken, selectedRole } = req.body;

  if (!env.googleClientId) {
    throw new ApiError(503, 'Google OAuth is not configured on this server. Set GOOGLE_CLIENT_ID.');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: env.googleClientId,
    });
    payload = ticket.getPayload();
  } catch {
    throw new ApiError(401, 'Invalid Google ID token');
  }

  if (!payload?.email || !payload.email_verified) {
    throw new ApiError(401, 'Google account email is not verified');
  }

  const email = payload.email.toLowerCase();
  let user = await User.findOne({ $or: [{ googleId: payload.sub }, { email }] }).select('+authVersion');
  let isNewUser = false;

  if (!user) {
    isNewUser = true;
    user = await User.create({
      googleId: payload.sub,
      name: payload.name || email.split('@')[0],
      email,
      avatar: payload.picture || '',
      role: selectedRole || ROLES.FARMER,
      roleSelected: Boolean(selectedRole),
      profileCompleted: false,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      lastLoginAt: new Date(),
    });

    await createNotification({
      userId: user._id,
      title: 'Welcome to Dharti Agri Rental',
      message: 'Your account has been created successfully. Complete your profile to get started.',
      type: NOTIFICATION_TYPES.REGISTRATION_SUCCESS,
      idempotencyKey: `welcome-${user._id}`,
      alsoEmail: true,
    });
  } else {
    if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
      throw new ApiError(403, 'Your account is suspended. Please contact support.');
    }
    if (!user.googleId) user.googleId = payload.sub;
    if (!user.avatar && payload.picture) user.avatar = payload.picture;
    user.lastLoginAt = new Date();
    await user.save();
  }

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({
    userId: user._id,
    authVersion: user.authVersion || 0,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });
  setRefreshCookie(res, refresh.rawToken, refresh.expiresAt);

  await logAudit({
    actorId: user._id,
    actorRole: user.role,
    action: isNewUser ? 'AUTH_GOOGLE_REGISTER' : 'AUTH_GOOGLE_LOGIN',
    resourceType: 'User',
    resourceId: user._id,
    ipAddress: req.ip || '',
  });

  return sendSuccess(res, {
    statusCode: isNewUser ? 201 : 200,
    message: isNewUser ? 'Account created successfully' : 'Signed in successfully',
    data: { accessToken, user: sanitizeUser(user), isNewUser },
  });
});

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const passwordHash = await bcrypt.hash(password, 12);
  let user;
  try {
    user = await User.create({
      name,
      email,
      passwordHash,
      role,
      roleSelected: true,
      profileCompleted: false,
      accountStatus: ACCOUNT_STATUS.ACTIVE,
      lastLoginAt: new Date(),
    });
  } catch (error) {
    if (error?.code === 11000) throw new ApiError(409, 'An account with this email already exists');
    throw error;
  }

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({
    userId: user._id,
    authVersion: user.authVersion || 0,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });
  setRefreshCookie(res, refresh.rawToken, refresh.expiresAt);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Account created successfully',
    data: { accessToken, user: sanitizeUser(user), isNewUser: true },
  });
});

export const localLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+passwordHash +authVersion');
  if (!user || !user.passwordHash) {
    throw new ApiError(401, 'Invalid email or password');
  }
  if (![ROLES.SUPER_ADMIN, ROLES.OPERATOR, ROLES.FARMER, ROLES.OWNER].includes(user.role)) {
    throw new ApiError(403, 'Local login is not permitted for this account');
  }
  if (user.accountStatus === ACCOUNT_STATUS.SUSPENDED) {
    throw new ApiError(403, 'Account is suspended');
  }

  const match = await bcrypt.compare(password, user.passwordHash);
  if (!match) {
    throw new ApiError(401, 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const accessToken = signAccessToken(user);
  const refresh = await issueRefreshToken({
    userId: user._id,
    authVersion: user.authVersion || 0,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });

  setRefreshCookie(res, refresh.rawToken, refresh.expiresAt);

  return sendSuccess(res, {
    message: 'Signed in successfully',
    data: { accessToken, user: sanitizeUser(user) },
  });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email })
    .select('+passwordHash +passwordResetTokenHash +passwordResetExpiresAt');
  if (user && user.passwordHash) {
    const rawToken = crypto.randomBytes(32).toString('hex');
    user.passwordResetTokenHash = sha256(rawToken);
    user.passwordResetExpiresAt = new Date(Date.now() + PASSWORD_RESET_TTL_MS);
    await user.save();

    const resetUrl = new URL('/reset-password', env.clientUrl);
    resetUrl.searchParams.set('token', rawToken);
    const message = passwordResetEmail({ name: user.name, resetUrl: resetUrl.toString() });
    const delivery = await sendEmail({ to: user.email, ...message });
    if (!delivery.sent) {
      console.warn('[Auth] Password reset email was not sent', {
        userId: String(user._id),
        reason: delivery.skipped ? 'email delivery is not configured' : delivery.error,
      });
    }
  }
  return sendSuccess(res, { message: GENERIC_RESET_RESPONSE });
});

export const resetPassword = asyncHandler(async (req, res) => {
  const { token, password } = req.body;
  const tokenHash = sha256(token);
  const user = await User.findOne({
    passwordResetTokenHash: tokenHash,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetTokenHash +passwordResetExpiresAt');
  if (!user) throw new ApiError(400, 'This password reset link is invalid or has expired');

  const passwordHash = await bcrypt.hash(password, 12);
  const updated = await User.findOneAndUpdate(
    {
      _id: user._id,
      passwordResetTokenHash: tokenHash,
      passwordResetExpiresAt: { $gt: new Date() },
    },
    {
      $set: { passwordHash },
      $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 },
      $inc: { authVersion: 1 },
    },
    { new: true }
  );
  if (!updated) throw new ApiError(400, 'This password reset link is invalid or has expired');

  await revokeAllRefreshTokens(user._id);
  clearRefreshCookie(res);
  return sendSuccess(res, { message: 'Password reset successfully. Please sign in with your new password.' });
});

export const changePassword = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('+passwordHash');
  if (!user?.passwordHash) {
    throw new ApiError(400, 'Password change is not available for this account');
  }
  if (!(await bcrypt.compare(req.body.currentPassword, user.passwordHash))) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  const passwordHash = await bcrypt.hash(req.body.newPassword, 12);
  const changed = await User.updateOne(
    { _id: user._id, passwordHash: user.passwordHash },
    { $set: { passwordHash }, $inc: { authVersion: 1 } }
  );
  if (!changed.modifiedCount) throw new ApiError(409, 'Password changed concurrently. Please try again.');

  await revokeAllRefreshTokens(user._id);
  clearRefreshCookie(res);
  return sendSuccess(res, { message: 'Password changed successfully. Please sign in again.' });
});

export const selectRole = asyncHandler(async (req, res) => {
  const { role } = req.body;
  const user = await User.findById(req.user._id).select('+authVersion');
  if (!user) throw new ApiError(404, 'User not found');
  if (user.role === ROLES.SUPER_ADMIN || user.role === ROLES.OPERATOR) {
    throw new ApiError(403, 'Role cannot be changed for this account');
  }
  if (user.profileCompleted) {
    throw new ApiError(400, 'Role cannot be changed after profile completion');
  }

  user.role = role;
  user.roleSelected = true;
  await user.save();

  const accessToken = signAccessToken(user);
  return sendSuccess(res, {
    message: 'Role updated successfully',
    data: { accessToken, user: sanitizeUser(user) },
  });
});

export const refreshSession = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (!rawToken) throw new ApiError(401, 'Refresh token missing');

  const rotated = await rotateRefreshToken({
    rawToken,
    userAgent: req.headers['user-agent'] || '',
    ipAddress: req.ip || '',
  });

  if (!rotated) {
    clearRefreshCookie(res);
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const user = await User.findById(rotated.userId).select('+authVersion').lean();
  if (!user || user.accountStatus === ACCOUNT_STATUS.SUSPENDED
    || (rotated.authVersion || 0) !== (user.authVersion || 0)) {
    if (rotated.rawToken) await revokeRefreshToken(rotated.rawToken);
    clearRefreshCookie(res);
    throw new ApiError(401, 'Account unavailable');
  }

  setRefreshCookie(res, rotated.rawToken, rotated.expiresAt);
  const accessToken = signAccessToken(user);

  return sendSuccess(res, {
    message: 'Session refreshed',
    data: { accessToken, user: sanitizeUser(user) },
  });
});

export const logout = asyncHandler(async (req, res) => {
  const rawToken = req.cookies?.[REFRESH_COOKIE_NAME];
  if (rawToken) await revokeRefreshToken(rawToken);
  clearRefreshCookie(res);
  return sendSuccess(res, { message: 'Logged out successfully' });
});

export const getMe = asyncHandler(async (req, res) => {
  const user = req.user;
  let profile = null;
  if (user.role === ROLES.FARMER) {
    profile = await FarmerProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === ROLES.OWNER) {
    profile = await OwnerProfile.findOne({ userId: user._id }).lean();
  } else if (user.role === ROLES.OPERATOR) {
    profile = await OperatorProfile.findOne({ userId: user._id }).lean();
  }

  return sendSuccess(res, {
    message: 'User profile fetched',
    data: { user: sanitizeUser(user), profile },
  });
});
