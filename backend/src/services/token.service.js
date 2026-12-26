import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/index.js';
import { sha256 } from '../utils/crypto.js';

export const REFRESH_COOKIE_NAME = 'dar_refresh_token';
const REFRESH_SESSION_MS = 7 * 24 * 60 * 60 * 1000;

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, email: user.email, authVersion: user.authVersion || 0 },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export async function issueRefreshToken({ userId, authVersion = 0, userAgent = '', ipAddress = '', expiresAt }) {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = sha256(rawToken);
  const sessionExpiresAt = expiresAt ? new Date(expiresAt) : new Date(Date.now() + REFRESH_SESSION_MS);

  await RefreshToken.create({
    userId,
    authVersion,
    tokenHash,
    userAgent,
    ipAddress,
    expiresAt: sessionExpiresAt,
  });

  return { rawToken, tokenHash, expiresAt: sessionExpiresAt };
}

export function setRefreshCookie(res, rawToken, expiresAt) {
  res.cookie(REFRESH_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    expires: expiresAt,
    path: '/api/v1/auth',
  });
}

export function clearRefreshCookie(res) {
  res.clearCookie(REFRESH_COOKIE_NAME, {
    httpOnly: true,
    secure: env.isProd,
    sameSite: env.isProd ? 'none' : 'lax',
    path: '/api/v1/auth',
  });
}

export async function rotateRefreshToken({ rawToken, userAgent = '', ipAddress = '' }) {
  if (!rawToken) return null;
  const tokenHash = sha256(rawToken);
  const now = new Date();
  const stored = await RefreshToken.findOneAndUpdate(
    { tokenHash, revokedAt: null, expiresAt: { $gt: now } },
    { $set: { revokedAt: now } },
    { new: false }
  );
  if (!stored) return null;

  const next = await issueRefreshToken({
    userId: stored.userId,
    authVersion: stored.authVersion || 0,
    userAgent,
    ipAddress,
    expiresAt: stored.expiresAt,
  });
  await RefreshToken.updateOne({ _id: stored._id }, { $set: { replacedByHash: next.tokenHash } });

  return { userId: stored.userId, authVersion: stored.authVersion || 0, ...next };
}

export async function revokeRefreshToken(rawToken) {
  if (!rawToken) return;
  const tokenHash = sha256(rawToken);
  await RefreshToken.updateOne({ tokenHash, revokedAt: null }, { $set: { revokedAt: new Date() } });
}

export async function revokeAllRefreshTokens(userId) {
  await RefreshToken.updateMany(
    { userId, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}
