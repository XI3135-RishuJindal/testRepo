import { Router } from 'express';
import { z } from 'zod';
import { authLimiter } from '../../middleware/rateLimiter';
import { authenticate } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  LoginSchema,
  RegisterSchema,
  RefreshSchema,
  MfaVerifySchema,
  ForgotPasswordSchema,
  ResetPasswordSchema,
  VerifyEmailSchema,
} from './schemas';
import {
  register,
  login,
  mfaVerify,
  refresh,
  logout,
  logoutAll,
  verifyEmail,
  forgotPassword,
  resetPassword,
  mfaSetup,
  mfaEnable,
  mfaDisable,
  me,
} from './auth.controller';

const router = Router();

const MfaCodeSchema = z.object({ code: z.string().length(6) });

// ─── Public endpoints ─────────────────────────────────────────────────────────
router.post('/register',        authLimiter, validate(RegisterSchema),      register);
router.post('/login',           authLimiter, validate(LoginSchema),          login);
router.post('/mfa/verify',      authLimiter, validate(MfaVerifySchema),      mfaVerify);
router.post('/refresh',                      validate(RefreshSchema),         refresh);
router.post('/forgot-password', authLimiter, validate(ForgotPasswordSchema), forgotPassword);
router.post('/reset-password',  authLimiter, validate(ResetPasswordSchema),  resetPassword);
router.post('/verify-email',                 validate(VerifyEmailSchema),     verifyEmail);

// ─── Protected endpoints ──────────────────────────────────────────────────────
router.post('/logout',          authenticate, logout);
router.post('/logout-all',      authenticate, logoutAll);
router.get('/me',               authenticate, me);

// ─── MFA management (requires auth) ──────────────────────────────────────────
router.post('/mfa/setup',       authenticate, mfaSetup);
router.post('/mfa/enable',      authenticate, validate(MfaCodeSchema), mfaEnable);
router.post('/mfa/disable',     authenticate, validate(MfaCodeSchema), mfaDisable);

export default router;
