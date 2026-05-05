import * as OTPAuth from "otpauth";
import QRCode from "qrcode";
import crypto from "crypto";
import { config } from "../config";
import { MfaSetupResult } from "../types";

const BACKUP_CODE_COUNT = 8;
const BACKUP_CODE_BYTES = 5; // 10 hex chars each

// ── TOTP ──────────────────────────────────────────────────────────────────────

export function generateTotpSecret(): string {
  const totp = new OTPAuth.TOTP({
    issuer: config.mfa.issuer,
    algorithm: config.mfa.algorithm,
    digits: config.mfa.digits,
    period: config.mfa.period,
  });
  return totp.secret.base32;
}

export function buildTotpUri(secret: string, email: string): string {
  const totp = new OTPAuth.TOTP({
    issuer: config.mfa.issuer,
    label: email,
    algorithm: config.mfa.algorithm,
    digits: config.mfa.digits,
    period: config.mfa.period,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  return totp.toString();
}

export async function buildQrCode(otpauthUrl: string): Promise<string> {
  return QRCode.toDataURL(otpauthUrl);
}

export function verifyTotpCode(secret: string, code: string): boolean {
  const totp = new OTPAuth.TOTP({
    issuer: config.mfa.issuer,
    algorithm: config.mfa.algorithm,
    digits: config.mfa.digits,
    period: config.mfa.period,
    secret: OTPAuth.Secret.fromBase32(secret),
  });
  // delta: allow ±1 window (30s drift tolerance)
  const delta = totp.validate({ token: code, window: 1 });
  return delta !== null;
}

// ── Backup codes ──────────────────────────────────────────────────────────────

export function generateBackupCodes(): string[] {
  return Array.from({ length: BACKUP_CODE_COUNT }, () =>
    crypto.randomBytes(BACKUP_CODE_BYTES).toString("hex")
  );
}

// ── Full MFA setup ────────────────────────────────────────────────────────────

export async function setupMfa(email: string): Promise<MfaSetupResult> {
  const secret = generateTotpSecret();
  const otpauthUrl = buildTotpUri(secret, email);
  const qrCodeDataUrl = await buildQrCode(otpauthUrl);
  const backupCodes = generateBackupCodes();

  return { secret, otpauthUrl, qrCodeDataUrl, backupCodes };
}
