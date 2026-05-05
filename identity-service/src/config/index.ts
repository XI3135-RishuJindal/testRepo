import 'dotenv/config';

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] ?? fallback;
}

export const config = {
  service: {
    orgId: '95bd4e80-e002-4fe5-ab71-fa85aad9fec8',
    projectId: '9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa',
    serviceId: 'S-IDENTITY',
    serviceName: 'Identity Service',
  },

  server: {
    port: parseInt(optional('PORT', '3000'), 10),
    nodeEnv: optional('NODE_ENV', 'development'),
    logLevel: optional('LOG_LEVEL', 'info'),
  },

  db: {
    host: optional('DB_HOST', 'localhost'),
    port: parseInt(optional('DB_PORT', '5432'), 10),
    name: optional('DB_NAME', 'identity_db'),
    user: optional('DB_USER', 'identity_user'),
    password: optional('DB_PASSWORD', 'changeme'),
    poolMin: parseInt(optional('DB_POOL_MIN', '2'), 10),
    poolMax: parseInt(optional('DB_POOL_MAX', '10'), 10),
  },

  redis: {
    url: optional('REDIS_URL', 'redis://localhost:6379'),
    ttlRefreshToken: parseInt(optional('REDIS_TTL_REFRESH_TOKEN', '604800'), 10),
    ttlResetToken: parseInt(optional('REDIS_TTL_RESET_TOKEN', '3600'), 10),
    ttlMfaPending: parseInt(optional('REDIS_TTL_MFA_PENDING', '300'), 10),
  },

  jwt: {
    accessSecret: optional('JWT_ACCESS_SECRET', 'dev-access-secret-change-in-production'),
    refreshSecret: optional('JWT_REFRESH_SECRET', 'dev-refresh-secret-change-in-production'),
    accessExpiresIn: optional('JWT_ACCESS_EXPIRES_IN', '15m'),
    refreshExpiresIn: optional('JWT_REFRESH_EXPIRES_IN', '7d'),
    issuer: optional('JWT_ISSUER', 'https://identity.example.com'),
    audience: optional('JWT_AUDIENCE', 'identity-service'),
  },

  oidc: {
    baseUrl: optional('OIDC_BASE_URL', 'https://identity.example.com'),
  },

  email: {
    host: optional('SMTP_HOST', 'smtp.example.com'),
    port: parseInt(optional('SMTP_PORT', '587'), 10),
    secure: optional('SMTP_SECURE', 'false') === 'true',
    user: optional('SMTP_USER', ''),
    pass: optional('SMTP_PASS', ''),
    from: optional('EMAIL_FROM', 'no-reply@example.com'),
  },

  bcrypt: {
    rounds: parseInt(optional('BCRYPT_ROUNDS', '12'), 10),
  },

  rateLimit: {
    windowMs: parseInt(optional('RATE_LIMIT_WINDOW_MS', '900000'), 10),
    max: parseInt(optional('RATE_LIMIT_MAX', '100'), 10),
    authMax: parseInt(optional('AUTH_RATE_LIMIT_MAX', '10'), 10),
  },
} as const;

export type Config = typeof config;
