import { Router, Request, Response, NextFunction } from "express";
import rateLimit from "express-rate-limit";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/authenticate";
import {
  LoginSchema,
  RegisterSchema,
  RefreshTokenSchema,
  LogoutSchema,
  PasswordResetRequestSchema,
  PasswordResetConfirmSchema,
  ChangePasswordSchema,
  EmailVerifySchema,
} from "../schemas/auth.schema";
import { login, refreshTokens, logout, logoutAll } from "../services/auth.service";
import { registerUser, verifyEmail } from "../services/user.service";
import {
  requestPasswordReset,
  confirmPasswordReset,
  changePassword,
} from "../services/password.service";
import { config } from "../config";

const router = Router();

// Stricter rate limit for auth endpoints
const authRateLimit = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.authMax,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: "RATE_LIMIT_EXCEEDED",
      message: "Too many authentication attempts, please try again later",
    },
  },
});

// ── POST /auth/register ───────────────────────────────────────────────────────

router.post(
  "/register",
  authRateLimit,
  validate(RegisterSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await registerUser({
        email: req.body.email,
        password: req.body.password,
        firstName: req.body.firstName,
        lastName: req.body.lastName,
      });
      res.status(201).json({ data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/login ──────────────────────────────────────────────────────────

router.post(
  "/login",
  authRateLimit,
  validate(LoginSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenPair = await login({
        email: req.body.email,
        password: req.body.password,
        mfaCode: req.body.mfaCode,
        userAgent: req.headers["user-agent"],
        ipAddress: req.ip,
      });
      res.status(200).json({ data: tokenPair });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/refresh ────────────────────────────────────────────────────────

router.post(
  "/refresh",
  validate(RefreshTokenSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const tokenPair = await refreshTokens(
        req.body.refreshToken,
        req.headers["user-agent"],
        req.ip
      );
      res.status(200).json({ data: tokenPair });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/logout ─────────────────────────────────────────────────────────

router.post(
  "/logout",
  authenticate,
  validate(LogoutSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await logout(
        req.user!.sub,
        req.body.refreshToken,
        req.user!.jti,
        req.user!.exp,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/logout/all ─────────────────────────────────────────────────────

router.post(
  "/logout/all",
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await logoutAll(
        req.user!.sub,
        req.user!.jti,
        req.user!.exp,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/password-reset/request ────────────────────────────────────────

router.post(
  "/password-reset/request",
  authRateLimit,
  validate(PasswordResetRequestSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await requestPasswordReset(req.body.email, req.ip, req.headers["user-agent"]);
      res.status(202).json({
        data: { message: "If that email address exists, a reset link has been sent" },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/password-reset/confirm ────────────────────────────────────────

router.post(
  "/password-reset/confirm",
  validate(PasswordResetConfirmSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await confirmPasswordReset(
        req.body.token,
        req.body.newPassword,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(200).json({ data: { message: "Password reset successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/password/change ────────────────────────────────────────────────

router.post(
  "/password/change",
  authenticate,
  validate(ChangePasswordSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await changePassword(
        req.user!.sub,
        req.body.currentPassword,
        req.body.newPassword,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(200).json({ data: { message: "Password changed successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /auth/email/verify ───────────────────────────────────────────────────

router.post(
  "/email/verify",
  validate(EmailVerifySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await verifyEmail(req.body.token);
      res.status(200).json({ data: { message: "Email verified successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

// ── GET /auth/email/verify (link-click support) ───────────────────────────────

router.get(
  "/email/verify",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const token = req.query["token"] as string;
      if (!token) {
        res.status(400).json({ error: { code: "BAD_REQUEST", message: "Token is required" } });
        return;
      }
      await verifyEmail(token);
      res.status(200).json({ data: { message: "Email verified successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
