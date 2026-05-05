import { Router, Request, Response, NextFunction } from "express";
import { validate } from "../middleware/validate";
import { authenticate } from "../middleware/authenticate";
import { MfaConfirmSchema, MfaDisableSchema } from "../schemas/mfa.schema";
import { initiateMfaSetup, confirmMfaSetup, disableMfa } from "../services/mfa.service";

const router = Router();

// All MFA routes require authentication
router.use(authenticate);

// ── POST /mfa/setup ───────────────────────────────────────────────────────────

router.post(
  "/setup",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await initiateMfaSetup(req.user!.sub);
      // Never expose the raw secret in the response after setup is confirmed
      res.status(200).json({
        data: {
          otpauthUrl: result.otpauthUrl,
          qrCodeDataUrl: result.qrCodeDataUrl,
          backupCodes: result.backupCodes,
          // secret is intentionally omitted — user scans QR code
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /mfa/setup/confirm ───────────────────────────────────────────────────

router.post(
  "/setup/confirm",
  validate(MfaConfirmSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await confirmMfaSetup(
        req.user!.sub,
        req.body.code,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(200).json({ data: { message: "MFA enabled successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE /mfa ───────────────────────────────────────────────────────────────

router.delete(
  "/",
  validate(MfaDisableSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await disableMfa(
        req.user!.sub,
        req.body.code,
        req.ip,
        req.headers["user-agent"]
      );
      res.status(200).json({ data: { message: "MFA disabled successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
