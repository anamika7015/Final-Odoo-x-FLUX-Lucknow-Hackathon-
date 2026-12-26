import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.js';
import { passwordResetEmail } from '../src/templates/passwordResetEmail.js';
import {
  adminLoginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  registerSchema,
  resetPasswordSchema,
} from '../src/validators/index.js';
import { signAccessToken } from '../src/services/token.service.js';

describe('Authentication validation and helpers', () => {
  const app = createApp();

  test('wires registration, recovery, reset, and change-password request validation', async () => {
    const invalidRegistration = await request(app).post('/api/v1/auth/register').send({
      name: 'Test User',
      email: 'user@example.com',
      password: 'secure-password',
      role: 'OPERATOR',
    });
    expect(invalidRegistration.status).toBe(400);

    const invalidForgot = await request(app).post('/api/v1/auth/forgot-password').send({ email: 'invalid' });
    expect(invalidForgot.status).toBe(400);

    const invalidReset = await request(app).post('/api/v1/auth/reset-password').send({
      token: 'token',
      password: 'short',
    });
    expect(invalidReset.status).toBe(400);

    const unauthenticatedChange = await request(app).post('/api/v1/auth/change-password').send({
      currentPassword: 'old-password',
      newPassword: 'new-password',
    });
    expect(unauthenticatedChange.status).toBe(401);
  });

  test.each(['FARMER', 'OWNER'])('permits public registration as %s and normalizes email', (role) => {
    const result = registerSchema.safeParse({
      name: ' New User ',
      email: '  USER@example.com ',
      password: 'secure-password',
      role,
    });

    expect(result.success).toBe(true);
    expect(result.data).toMatchObject({ name: 'New User', email: 'user@example.com', role });
  });

  test('rejects privileged role registration and passwords outside bcrypt limits', () => {
    expect(registerSchema.safeParse({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'secure-password',
      role: 'SUPER_ADMIN',
    }).success).toBe(false);
    expect(registerSchema.safeParse({
      name: 'Regular User',
      email: 'user@example.com',
      password: 'a'.repeat(73),
      role: 'FARMER',
    }).success).toBe(false);
  });

  test('validates reset and change password requests and normalizes login email', () => {
    expect(forgotPasswordSchema.parse({ email: 'USER@example.com' }).email).toBe('user@example.com');
    expect(resetPasswordSchema.safeParse({ token: 'token', password: 'new-password' }).success).toBe(true);
    expect(resetPasswordSchema.safeParse({ token: '', password: 'short' }).success).toBe(false);
    expect(changePasswordSchema.safeParse({
      currentPassword: 'old-password',
      newPassword: 'new-password',
    }).success).toBe(true);
    expect(changePasswordSchema.safeParse({
      currentPassword: 'same-password',
      newPassword: 'same-password',
    }).success).toBe(false);
    expect(adminLoginSchema.parse({ email: 'USER@example.com', password: 'secret' }).email).toBe('user@example.com');
  });

  test('includes auth version in signed access tokens for session revocation', () => {
    const token = signAccessToken({
      _id: '507f1f77bcf86cd799439011',
      role: 'FARMER',
      email: 'user@example.com',
      authVersion: 4,
    });
    expect(jwt.verify(token, env.jwtAccessSecret).authVersion).toBe(4);
  });

  test('escapes account names in reset email templates', () => {
    const email = passwordResetEmail({
      name: '<img src=x onerror=alert(1)>',
      resetUrl: 'https://example.test/reset-password?token=abc',
    });
    expect(email.html).not.toContain('<img');
    expect(email.html).toContain('&lt;img');
    expect(email.text).toContain('https://example.test/reset-password');
  });
});
