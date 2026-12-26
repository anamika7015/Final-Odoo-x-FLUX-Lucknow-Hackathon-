import { Router } from 'express';
import {
  getMe,
  googleAuth,
  register,
  forgotPassword,
  resetPassword,
  changePassword,
  localLogin,
  logout,
  refreshSession,
  selectRole,
} from '../controllers/auth.controller.js';
import { authenticate, csrfProtection } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import {
  adminLoginSchema,
  changePasswordSchema,
  forgotPasswordSchema,
  googleAuthSchema,
  registerSchema,
  resetPasswordSchema,
  selectRoleSchema,
} from '../validators/index.js';

const router = Router();

router.post('/google', authLimiter, validate(googleAuthSchema), googleAuth);
router.post('/register', authLimiter, validate(registerSchema), register);
router.post('/login', authLimiter, validate(adminLoginSchema), localLogin);
router.post('/forgot-password', authLimiter, validate(forgotPasswordSchema), forgotPassword);
router.post('/reset-password', authLimiter, validate(resetPasswordSchema), resetPassword);
router.post('/change-password', authLimiter, authenticate, validate(changePasswordSchema), changePassword);
router.post('/refresh', csrfProtection, refreshSession);
router.post('/logout', logout);
router.get('/me', authenticate, getMe);
router.patch('/select-role', authenticate, validate(selectRoleSchema), selectRole);

export default router;
