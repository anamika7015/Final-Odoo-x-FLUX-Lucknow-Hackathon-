import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { env } from '../config/env.js';
import { RefreshToken } from '../models/index.js';
import { sha256 } from '../utils/crypto.js';

export const REFRESH_COOKIE_NAME = 'dar_refresh_token';

function parseDurationToMs(str) {
  const match = String(str).match(/^(\d+)([smhd])$/);
  if (!match) return 7 * 24 * 60 * 60 * 1000;
  const num = Number(match[1]);
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[match[2]];
  return num * mult;
}

export function signAccessToken(user) {
  return jwt.sign(
    { sub: String(user._id), role: user.role, email: user.email, authVersion: user.authVersion || 0 },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

export async function issueRefreshToken({ userId, authVersion = 0, userAgent = '', ipAddress = '' }) {
  const rawToken = crypto.randomBytes(48).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + parseDurationToMs(env.jwtRefreshExpiresIn));

  await RefreshToken.create({
    userId,
    authVersion,
    tokenHash,
    userAgent,
    ipAddress,
    expiresAt,
  });

  return { rawToken, tokenHash, expiresAt };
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
  const stored = await RefreshToken.findOne({ tokenHash });
  if (!stored || stored.revokedAt || stored.expiresAt < new Date()) {
    return null;
  }

  const next = await issueRefreshToken({
    userId: stored.userId,
    authVersion: stored.authVersion || 0,
    userAgent,
    ipAddress,
  });
  stored.revokedAt = new Date();
  stored.replacedByHash = next.tokenHash;
  await stored.save();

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
