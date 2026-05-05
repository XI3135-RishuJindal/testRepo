/**
 * OIDC-compatible discovery and JWKS endpoints.
 * Supports: /.well-known/openid-configuration, /.well-known/jwks.json
 */
import { Router, Request, Response } from "express";
import crypto from "crypto";
import { config } from "../config";
import { getPublicKeyForJwks } from "../utils/jwt";
import { logger } from "../utils/logger";

const router = Router();

// ── GET /.well-known/openid-configuration ─────────────────────────────────────

router.get("/openid-configuration", (_req: Request, res: Response) => {
  const base = config.server.baseUrl;
  const doc = {
    issuer: config.jwt.issuer,
    authorization_endpoint: `${base}/oauth/authorize`,
    token_endpoint: `${base}/auth/login`,
    userinfo_endpoint: `${base}/users/me`,
    jwks_uri: `${base}/.well-known/jwks.json`,
    response_types_supported: ["token"],
    subject_types_supported: ["public"],
    id_token_signing_alg_values_supported: [config.jwt.algorithm],
    scopes_supported: ["openid", "profile", "email"],
    token_endpoint_auth_methods_supported: ["client_secret_post", "none"],
    claims_supported: ["sub", "email", "given_name", "family_name", "roles"],
  };
  res.status(200).json(doc);
});

// ── GET /.well-known/jwks.json ────────────────────────────────────────────────

router.get("/jwks.json", (_req: Request, res: Response) => {
  try {
    const { pem, kid } = getPublicKeyForJwks();

    // If RS256, extract modulus (n) and exponent (e) from PEM
    if (config.jwt.algorithm === "RS256" && config.jwt.publicKeyBase64) {
      try {
        const keyObject = crypto.createPublicKey(pem);
        const jwk = keyObject.export({ format: "jwk" }) as {
          kty: string;
          n: string;
          e: string;
        };

        res.status(200).json({
          keys: [
            {
              kty: jwk.kty,
              use: "sig",
              alg: "RS256",
              kid,
              n: jwk.n,
              e: jwk.e,
            },
          ],
        });
        return;
      } catch (err) {
        logger.warn("Failed to parse RSA public key for JWKS", {
          error: (err as Error).message,
        });
      }
    }

    // Fallback for HS256 / dev mode — return empty keys (not suitable for production)
    res.status(200).json({ keys: [] });
  } catch (err) {
    logger.error("JWKS endpoint error", { error: (err as Error).message });
    res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Failed to serve JWKS" } });
  }
});

export default router;
