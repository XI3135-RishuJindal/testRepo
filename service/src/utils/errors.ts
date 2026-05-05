import createHttpError, { HttpError } from "http-errors";

// ── Typed application errors ──────────────────────────────────────────────────

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(statusCode: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

// ── Factory helpers ───────────────────────────────────────────────────────────

export const Errors = {
  // 400
  badRequest: (message: string, details?: unknown) =>
    new AppError(400, "BAD_REQUEST", message, details),

  validationError: (details: unknown) =>
    new AppError(400, "VALIDATION_ERROR", "Validation failed", details),

  // 401
  unauthorized: (message = "Unauthorized") =>
    new AppError(401, "UNAUTHORIZED", message),

  invalidCredentials: () =>
    new AppError(401, "INVALID_CREDENTIALS", "Invalid email or password"),

  tokenExpired: () =>
    new AppError(401, "TOKEN_EXPIRED", "Token has expired"),

  tokenInvalid: () =>
    new AppError(401, "TOKEN_INVALID", "Token is invalid"),

  mfaRequired: () =>
    new AppError(401, "MFA_REQUIRED", "Multi-factor authentication code required"),

  mfaInvalid: () =>
    new AppError(401, "MFA_INVALID", "Invalid MFA code"),

  // 403
  forbidden: (message = "Forbidden") =>
    new AppError(403, "FORBIDDEN", message),

  // 404
  notFound: (resource = "Resource") =>
    new AppError(404, "NOT_FOUND", `${resource} not found`),

  // 409
  conflict: (message: string) =>
    new AppError(409, "CONFLICT", message),

  emailAlreadyExists: () =>
    new AppError(409, "EMAIL_ALREADY_EXISTS", "An account with this email already exists"),

  // 410
  tokenUsed: () =>
    new AppError(410, "TOKEN_USED", "Token has already been used"),

  // 423
  accountLocked: () =>
    new AppError(423, "ACCOUNT_LOCKED", "Account is temporarily locked due to too many failed login attempts"),

  // 429
  rateLimitExceeded: () =>
    new AppError(429, "RATE_LIMIT_EXCEEDED", "Too many requests, please try again later"),

  // 500
  internal: (message = "Internal server error") =>
    new AppError(500, "INTERNAL_ERROR", message),
};

export { HttpError, createHttpError };
