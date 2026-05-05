// ─────────────────────────────────────────────────────────────────────────────
// Domain types for the Identity Service (S-IDENTITY)
// ─────────────────────────────────────────────────────────────────────────────

// ── Enums ─────────────────────────────────────────────────────────────────────

export enum UserStatus {
  ACTIVE = "active",
  INACTIVE = "inactive",
  LOCKED = "locked",
  PENDING_VERIFICATION = "pending_verification",
}

export enum TokenType {
  ACCESS = "access",
  REFRESH = "refresh",
  PASSWORD_RESET = "password_reset",
  EMAIL_VERIFICATION = "email_verification",
}

export enum AuditAction {
  LOGIN_SUCCESS = "login.success",
  LOGIN_FAILURE = "login.failure",
  LOGOUT = "logout",
  TOKEN_REFRESH = "token.refresh",
  TOKEN_REVOKE = "token.revoke",
  PASSWORD_CHANGE = "password.change",
  PASSWORD_RESET_REQUEST = "password.reset.request",
  PASSWORD_RESET_COMPLETE = "password.reset.complete",
  EMAIL_VERIFY_REQUEST = "email.verify.request",
  EMAIL_VERIFY_COMPLETE = "email.verify.complete",
  MFA_ENABLE = "mfa.enable",
  MFA_DISABLE = "mfa.disable",
  MFA_VERIFY = "mfa.verify",
  USER_CREATE = "user.create",
  USER_UPDATE = "user.update",
  USER_DELETE = "user.delete",
  ROLE_ASSIGN = "role.assign",
  ROLE_REVOKE = "role.revoke",
  ACCOUNT_LOCK = "account.lock",
  ACCOUNT_UNLOCK = "account.unlock",
}

// ── User ──────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  status: UserStatus;
  emailVerified: boolean;
  mfaEnabled: boolean;
  mfaSecret: string | null;
  failedLoginAttempts: number;
  lockedUntil: Date | null;
  lastLoginAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export type PublicUser = Omit<User, "passwordHash" | "mfaSecret">;

export interface CreateUserInput {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  email?: string;
}

// ── Role ──────────────────────────────────────────────────────────────────────

export interface Role {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateRoleInput {
  name: string;
  description?: string;
  permissions?: string[];
}

export interface UpdateRoleInput {
  name?: string;
  description?: string;
  permissions?: string[];
}

export interface UserRole {
  userId: string;
  roleId: string;
  assignedAt: Date;
  assignedBy: string | null;
}

// ── Refresh Token ─────────────────────────────────────────────────────────────

export interface RefreshToken {
  id: string;
  userId: string;
  tokenHash: string;
  userAgent: string | null;
  ipAddress: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

// ── Password Reset ────────────────────────────────────────────────────────────

export interface PasswordResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

// ── Email Verification ────────────────────────────────────────────────────────

export interface EmailVerificationToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt: Date | null;
  createdAt: Date;
}

// ── Audit Log ─────────────────────────────────────────────────────────────────

export interface AuditLog {
  id: string;
  userId: string | null;
  action: AuditAction;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: Record<string, unknown>;
  createdAt: Date;
}

// ── Token Payloads ────────────────────────────────────────────────────────────

export interface AccessTokenPayload {
  sub: string;           // user id
  email: string;
  roles: string[];
  permissions: string[];
  iss: string;
  aud: string | string[];
  iat: number;
  exp: number;
  jti: string;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;           // refresh token record id
  iss: string;
  aud: string | string[];
  iat: number;
  exp: number;
}

// ── Auth ──────────────────────────────────────────────────────────────────────

export interface LoginInput {
  email: string;
  password: string;
  mfaCode?: string;
  userAgent?: string;
  ipAddress?: string;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  expiresIn: number;
}

export interface MfaSetupResult {
  secret: string;
  otpauthUrl: string;
  qrCodeDataUrl: string;
  backupCodes: string[];
}

// ── OIDC / JWKS ───────────────────────────────────────────────────────────────

export interface JwkKey {
  kty: string;
  use: string;
  alg: string;
  kid: string;
  n?: string;
  e?: string;
}

export interface JwksResponse {
  keys: JwkKey[];
}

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

// ── Pagination ────────────────────────────────────────────────────────────────

export interface PaginationQuery {
  page: number;
  limit: number;
  sortBy?: string;
  sortOrder?: "asc" | "desc";
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ── Error ─────────────────────────────────────────────────────────────────────

export interface ApiError {
  code: string;
  message: string;
  details?: unknown;
}
