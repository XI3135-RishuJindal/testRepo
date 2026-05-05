import jwt from "jsonwebtoken";
import crypto from "crypto";
import { config } from "../config";
import { AccessTokenPayload, RefreshTokenPayload } from "../types";

// ── Key helpers ───────────────────────────────────────────────────────────────

function getPrivateKey(): string {
  if (config.jwt.privateKeyBase64) {
    return Buffer.from(config.jwt.privateKeyBase64, "base64").toString("utf-8");
  }
  // Fallback to HS256 secret in dev
  return config.jwt.secret;
}

function getPublicKey(): string {
  if (config.jwt.publicKeyBase64) {
    return Buffer.from(config.jwt.publicKeyBase64, "base64").toString("utf-8");
  }
  return config.jwt.secret;
}

function getAlgorithm(): jwt.Algorithm {
  if (config.jwt.privateKeyBase64) return config.jwt.algorithm;
  return "HS256";
}

// ── Access Token ──────────────────────────────────────────────────────────────

export function signAccessToken(
  userId: string,
  email: string,
  roles: string[],
  permissions: string[]
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: Omit<AccessTokenPayload, "iat" | "exp"> = {
    sub: userId,
    email,
    roles,
    permissions,
    iss: config.jwt.issuer,
    aud: config.jwt.audience,
    jti: crypto.randomUUID(),
  };

  return jwt.sign(payload, getPrivateKey(), {
    algorithm: getAlgorithm(),
    expiresIn: config.jwt.accessTokenTtlSeconds,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, getPublicKey(), {
    algorithms: [getAlgorithm()],
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  }) as AccessTokenPayload;
}

// ── Refresh Token ─────────────────────────────────────────────────────────────

export function signRefreshToken(userId: string, tokenRecordId: string): string {
  const payload: Omit<RefreshTokenPayload, "iat" | "exp"> = {
    sub: userId,
    jti: tokenRecordId,
    iss: config.jwt.issuer,
    aud: config.jwt.audience,
  };

  return jwt.sign(payload, getPrivateKey(), {
    algorithm: getAlgorithm(),
    expiresIn: config.jwt.refreshTokenTtlSeconds,
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  });
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, getPublicKey(), {
    algorithms: [getAlgorithm()],
    issuer: config.jwt.issuer,
    audience: config.jwt.audience,
  }) as RefreshTokenPayload;
}

// ── JWKS ──────────────────────────────────────────────────────────────────────

export function getPublicKeyForJwks(): { pem: string; kid: string } {
  const pem = getPublicKey();
  // Derive kid from SHA-256 of the key material
  const kid = crypto.createHash("sha256").update(pem).digest("hex").slice(0, 16);
  return { pem, kid };
}

// ── Token hash (for storage) ──────────────────────────────────────────────────

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSecureToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("hex");
}
