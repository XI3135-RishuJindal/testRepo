// ─── Service Identity ─────────────────────────────────────────────────────────
export const SERVICE_METADATA = {
  orgId: '95bd4e80-e002-4fe5-ab71-fa85aad9fec8',
  projectId: '9f32d71f-e3f0-4b7c-80e0-0dd79fd1c6fa',
  serviceId: 'S-IDENTITY',
  serviceName: 'Identity Service',
} as const;

// ─── User ─────────────────────────────────────────────────────────────────────
export type UserStatus = 'active' | 'inactive' | 'locked' | 'pending_verification';

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  mfaEnabled: boolean;
  mfaSecret: string | null;
  emailVerified: boolean;
  emailVerificationToken: string | null;
  passwordResetToken: string | null;
  passwordResetExpiresAt: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<
  User,
  | 'passwordHash'
  | 'mfaSecret'
  | 'emailVerificationToken'
  | 'passwordResetToken'
  | 'passwordResetExpiresAt'
>;

// ─── Role & Permission ────────────────────────────────────────────────────────
export interface Permission {
  id: string;
  name: string;          // e.g. "users:read"
  description: string;
  createdAt: Date;
}

export interface Role {
  id: string;
  name: string;          // e.g. "admin", "viewer"
  description: string;
  permissions: Permission[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserRole {
  userId: string;
  roleId: string;
  assignedAt: Date;
}

// ─── Token ────────────────────────────────────────────────────────────────────
export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;      // seconds
  tokenType: 'Bearer';
}

export interface AccessTokenPayload {
  sub: string;            // user id
  email: string;
  roles: string[];
  permissions: string[];
  iss: string;
  aud: string;
  iat: number;
  exp: number;
  jti: string;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;            // token family id stored in Redis
  iss: string;
  iat: number;
  exp: number;
}

// ─── Session / MFA ────────────────────────────────────────────────────────────
export interface MfaPendingSession {
  userId: string;
  createdAt: number;      // unix ms
}

export interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
}

// ─── OAuth2 / OIDC ────────────────────────────────────────────────────────────
export interface OidcDiscoveryDocument {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  userinfo_endpoint: string;
  jwks_uri: string;
  response_types_supported: string[];
  subject_types_supported: string[];
  id_token_signing_alg_values_supported: string[];
  scopes_supported: string[];
  token_endpoint_auth_methods_supported: string[];
  claims_supported: string[];
}

// ─── API Responses ────────────────────────────────────────────────────────────
export interface ApiResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// ─── Express augmentation ─────────────────────────────────────────────────────
declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}
