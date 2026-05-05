import {
  User,
  PublicUser,
  CreateUserInput,
  UpdateUserInput,
  UserStatus,
  AuditAction,
  PaginationQuery,
  PaginatedResult,
} from "../types";
import {
  findUserById,
  findUserByEmail,
  createUser,
  updateUser,
  deleteUser,
  listUsers,
  getUserRoles,
  assignRoleToUser,
  revokeRoleFromUser,
} from "../repositories/user.repository";
import { findRoleById } from "../repositories/role.repository";
import {
  createEmailVerificationToken,
  findEmailVerificationTokenByHash,
  markEmailVerificationTokenUsed,
} from "../repositories/token.repository";
import { createAuditLog } from "../repositories/audit.repository";
import { hashPassword, validatePasswordStrength } from "../utils/password";
import { generateSecureToken, hashToken } from "../utils/jwt";
import { sendEmailVerification, sendWelcomeEmail } from "../utils/email";
import { Errors } from "../utils/errors";
import { logger } from "../utils/logger";

// ── Strip sensitive fields ────────────────────────────────────────────────────

export function toPublicUser(user: User): PublicUser {
  const { passwordHash: _ph, mfaSecret: _ms, ...pub } = user;
  return pub;
}

// ── Registration ──────────────────────────────────────────────────────────────

export async function registerUser(
  input: CreateUserInput,
  requestedBy?: string
): Promise<PublicUser> {
  // Validate password
  const pwErrors = validatePasswordStrength(input.password);
  if (pwErrors.length > 0) {
    throw Errors.validationError({ password: pwErrors });
  }

  // Check email uniqueness
  const existing = await findUserByEmail(input.email);
  if (existing) {
    throw Errors.emailAlreadyExists();
  }

  const passwordHash = await hashPassword(input.password);
  const user = await createUser({ ...input, passwordHash });

  // Send verification email (non-blocking)
  sendVerificationEmail(user.id, user.email).catch((err) => {
    logger.error("Failed to send verification email", {
      userId: user.id,
      error: (err as Error).message,
    });
  });

  await createAuditLog({
    userId: requestedBy ?? user.id,
    action: AuditAction.USER_CREATE,
    metadata: { newUserId: user.id, email: user.email },
  });

  return toPublicUser(user);
}

// ── Email verification ────────────────────────────────────────────────────────

export async function sendVerificationEmail(
  userId: string,
  email: string
): Promise<void> {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  await createEmailVerificationToken(userId, tokenHash);
  await sendEmailVerification(email, rawToken);

  await createAuditLog({
    userId,
    action: AuditAction.EMAIL_VERIFY_REQUEST,
    metadata: { email },
  });
}

export async function verifyEmail(rawToken: string): Promise<void> {
  const tokenHash = hashToken(rawToken);
  const record = await findEmailVerificationTokenByHash(tokenHash);

  if (!record) throw Errors.tokenInvalid();
  if (record.usedAt) throw Errors.tokenUsed();
  if (record.expiresAt < new Date()) throw Errors.tokenExpired();

  await markEmailVerificationTokenUsed(record.id);
  await updateUser(record.userId, { emailVerified: true, status: UserStatus.ACTIVE });

  const user = await findUserById(record.userId);
  if (user) {
    sendWelcomeEmail(user.email, user.firstName).catch(() => {/* non-critical */});
  }

  await createAuditLog({
    userId: record.userId,
    action: AuditAction.EMAIL_VERIFY_COMPLETE,
    metadata: {},
  });
}

// ── Get user ──────────────────────────────────────────────────────────────────

export async function getUserById(id: string): Promise<PublicUser> {
  const user = await findUserById(id);
  if (!user) throw Errors.notFound("User");
  return toPublicUser(user);
}

export async function getUserWithRoles(
  id: string
): Promise<PublicUser & { roles: Array<{ id: string; name: string; permissions: string[] }> }> {
  const user = await findUserById(id);
  if (!user) throw Errors.notFound("User");
  const roles = await getUserRoles(id);
  return { ...toPublicUser(user), roles };
}

// ── Update user ───────────────────────────────────────────────────────────────

export async function updateUserProfile(
  id: string,
  input: UpdateUserInput,
  requestedBy: string
): Promise<PublicUser> {
  const user = await findUserById(id);
  if (!user) throw Errors.notFound("User");

  // Email change requires re-verification
  if (input.email && input.email.toLowerCase() !== user.email.toLowerCase()) {
    const existing = await findUserByEmail(input.email);
    if (existing) throw Errors.emailAlreadyExists();
    // Mark email as unverified and set back to pending
    const updated = await updateUser(id, {
      ...input,
      emailVerified: false,
      status: UserStatus.PENDING_VERIFICATION,
    });
    if (!updated) throw Errors.notFound("User");

    sendVerificationEmail(id, input.email).catch(() => {/* non-critical */});
    await createAuditLog({
      userId: requestedBy,
      action: AuditAction.USER_UPDATE,
      metadata: { targetUserId: id, changes: Object.keys(input) },
    });
    return toPublicUser(updated);
  }

  const updated = await updateUser(id, input);
  if (!updated) throw Errors.notFound("User");

  await createAuditLog({
    userId: requestedBy,
    action: AuditAction.USER_UPDATE,
    metadata: { targetUserId: id, changes: Object.keys(input) },
  });

  return toPublicUser(updated);
}

// ── Delete user ───────────────────────────────────────────────────────────────

export async function deleteUserById(id: string, requestedBy: string): Promise<void> {
  const deleted = await deleteUser(id);
  if (!deleted) throw Errors.notFound("User");

  await createAuditLog({
    userId: requestedBy,
    action: AuditAction.USER_DELETE,
    metadata: { deletedUserId: id },
  });
}

// ── List users ────────────────────────────────────────────────────────────────

export async function listAllUsers(
  pagination: PaginationQuery,
  filters?: { status?: UserStatus; search?: string }
): Promise<PaginatedResult<PublicUser>> {
  const result = await listUsers(pagination, filters);
  return {
    ...result,
    data: result.data.map(toPublicUser),
  };
}

// ── Role management ───────────────────────────────────────────────────────────

export async function assignRole(
  userId: string,
  roleId: string,
  assignedBy: string
): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  const role = await findRoleById(roleId);
  if (!role) throw Errors.notFound("Role");

  await assignRoleToUser(userId, roleId, assignedBy);

  await createAuditLog({
    userId: assignedBy,
    action: AuditAction.ROLE_ASSIGN,
    metadata: { targetUserId: userId, roleId, roleName: role.name },
  });
}

export async function revokeRole(
  userId: string,
  roleId: string,
  revokedBy: string
): Promise<void> {
  const user = await findUserById(userId);
  if (!user) throw Errors.notFound("User");

  await revokeRoleFromUser(userId, roleId);

  await createAuditLog({
    userId: revokedBy,
    action: AuditAction.ROLE_REVOKE,
    metadata: { targetUserId: userId, roleId },
  });
}
