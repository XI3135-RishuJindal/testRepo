import { AuditAction } from "../types";
import { findUserById, updateUserMfa } from "../repositories/user.repository";
import { createAuditLog } from "../repositories/audit.repository";
import { setupMfa, verifyTotpCode } from "../utils/totp";
import {
  storeMfaPendingSecret,
  getMfaPendingSecret,
  deleteMfaPendingSecret,
} from "../utils/redis";
import { Errors } from "../utils/errors";
import { MfaSetupResult } from "../types";

// ── Initiate MFA setup ────────────────────────────────────────────────────────

export async function initiateMfaSetup(userId: string): Promise<MfaSetupResult> {
  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  if (user.mfaEnabled) {
    throw Errors.conflict("MFA is already enabled for this account");
  }

  const result = await setupMfa(user.email);

  // Store pending secret in Redis (10 min window to confirm)
  await storeMfaPendingSecret(userId, result.secret);

  // Don't persist the secret to DB until confirmed
  return result;
}

// ── Confirm MFA setup ─────────────────────────────────────────────────────────

export async function confirmMfaSetup(
  userId: string,
  code: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  const pendingSecret = await getMfaPendingSecret(userId);
  if (!pendingSecret) {
    throw Errors.badRequest("No pending MFA setup found. Please initiate setup first.");
  }

  if (!verifyTotpCode(pendingSecret, code)) {
    throw Errors.mfaInvalid();
  }

  // Persist secret and enable MFA
  await updateUserMfa(userId, true, pendingSecret);
  await deleteMfaPendingSecret(userId);

  await createAuditLog({
    userId,
    action: AuditAction.MFA_ENABLE,
    ipAddress,
    userAgent,
    metadata: {},
  });
}

// ── Disable MFA ───────────────────────────────────────────────────────────────

export async function disableMfa(
  userId: string,
  code: string,
  ipAddress?: string,
  userAgent?: string
): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  if (!user.mfaEnabled) {
    throw Errors.badRequest("MFA is not enabled for this account");
  }

  if (!user.mfaSecret || !verifyTotpCode(user.mfaSecret, code)) {
    throw Errors.mfaInvalid();
  }

  await updateUserMfa(userId, false, null);

  await createAuditLog({
    userId,
    action: AuditAction.MFA_DISABLE,
    ipAddress,
    userAgent,
    metadata: {},
  });
}

// ── Verify MFA (standalone check) ────────────────────────────────────────────

export async function verifyMfa(userId: string, code: string): Promise<boolean> {
  const user = await findUserById(userId);
  if (!user || !user.mfaEnabled || !user.mfaSecret) return false;
  return verifyTotpCode(user.mfaSecret, code);
}
