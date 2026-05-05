import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.resolve(process.cwd(), ".env") });

function required(key: string): string {
  const value = process.env[key];
  if (!value) throw new Error(`Missing required environment variable: ${key}`);
  return value;
}

function optional(key: string, defaultValue: string): string {
  return process.env[key] ?? defaultValue;
}

function optionalInt(key: string, defaultValue: number): number {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  const parsed = parseInt(raw, 10);
  if (isNaN(parsed)) throw new Error(`Environment variable ${key} must be an integer`);
  return parsed;
}

function optionalBool(key: string, defaultValue: boolean): boolean {
  const raw = process.env[key];
  if (!raw) return defaultValue;
  return raw.toLowerCase() === "true";
}

export const config = {
  service: {
    id: optional("SERVICE_ID", "S-IDENTITY"),
    name: optional("SERVICE_NAME", "Identity Service"),
    orgId: optional("ORG_ID", "95bd4e80-e002-4fe5-ab71-fa85aad9fec8"),
    projectId: optional("PROJECT_ID", "9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa"),
  },

  server: {
    env: optional("NODE_ENV", "development"),
    port: optionalInt("PORT", 3000),
    host: optional("HOST", "0.0.0.0"),
    baseUrl: optional("BASE_URL", "http://localhost:3000"),
  },

  database: {
    url: optional(
      "DATABASE_URL",
      "postgresql://identity:identity_secret@localhost:5432/identity_db"
    ),
    poolMin: optionalInt("DB_POOL_MIN", 2),
    poolMax: optionalInt("DB_POOL_MAX", 10),
  },

  redis: {
    url: optional("REDIS_URL", "redis://localhost:6379"),
    keyPrefix: optional("REDIS_KEY_PREFIX", "identity:"),
  },

  jwt: {
    privateKeyBase64: optional("JWT_PRIVATE_KEY_BASE64", ""),
    publicKeyBase64: optional("JWT_PUBLIC_KEY_BASE64", ""),
    algorithm: optional("JWT_ALGORITHM", "RS256") as "RS256" | "HS256",
    issuer: optional("JWT_ISSUER", "https://identity.example.com"),
    audience: optional("JWT_AUDIENCE", "identity-service"),
    accessTokenTtlSeconds: optionalInt("ACCESS_TOKEN_TTL_SECONDS", 900),
    refreshTokenTtlSeconds: optionalInt("REFRESH_TOKEN_TTL_SECONDS", 2592000),
    // HS256 fallback secret (dev only)
    secret: optional("JWT_SECRET", "change-me-in-production"),
  },

  password: {
    bcryptRounds: optionalInt("BCRYPT_ROUNDS", 12),
    minLength: optionalInt("PASSWORD_MIN_LENGTH", 8),
    maxLength: optionalInt("PASSWORD_MAX_LENGTH", 128),
  },

  mfa: {
    issuer: optional("MFA_TOTP_ISSUER", "Identity Service"),
    algorithm: optional("MFA_TOTP_ALGORITHM", "SHA1"),
    digits: optionalInt("MFA_TOTP_DIGITS", 6),
    period: optionalInt("MFA_TOTP_PERIOD", 30),
  },

  email: {
    host: optional("SMTP_HOST", "localhost"),
    port: optionalInt("SMTP_PORT", 1025),
    secure: optionalBool("SMTP_SECURE", false),
    user: optional("SMTP_USER", ""),
    pass: optional("SMTP_PASS", ""),
    from: optional("EMAIL_FROM", "Identity Service <no-reply@example.com>"),
  },

  rateLimit: {
    windowMs: optionalInt("RATE_LIMIT_WINDOW_MS", 900_000),
    maxRequests: optionalInt("RATE_LIMIT_MAX_REQUESTS", 100),
    authMax: optionalInt("AUTH_RATE_LIMIT_MAX", 10),
  },

  cors: {
    origins: optional("CORS_ORIGINS", "http://localhost:3000")
      .split(",")
      .map((s) => s.trim()),
  },

  tokens: {
    passwordResetTtlSeconds: optionalInt("PASSWORD_RESET_TOKEN_TTL_SECONDS", 3600),
    emailVerificationTtlSeconds: optionalInt("EMAIL_VERIFICATION_TOKEN_TTL_SECONDS", 86400),
  },
} as const;

export type Config = typeof config;
