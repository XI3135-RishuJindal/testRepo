import { query, queryOne } from "../db/client";
import { User, UserStatus, CreateUserInput, UpdateUserInput, PaginationQuery, PaginatedResult } from "../types";
import { PoolClient } from "pg";

// ── Row mapping ───────────────────────────────────────────────────────────────

interface UserRow {
  id: string;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  status: string;
  email_verified: boolean;
  mfa_enabled: boolean;
  mfa_secret: string | null;
  failed_login_attempts: number;
  locked_until: Date | null;
  last_login_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

function rowToUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    passwordHash: row.password_hash,
    firstName: row.first_name,
    lastName: row.last_name,
    status: row.status as UserStatus,
    emailVerified: row.email_verified,
    mfaEnabled: row.mfa_enabled,
    mfaSecret: row.mfa_secret,
    failedLoginAttempts: row.failed_login_attempts,
    lockedUntil: row.locked_until,
    lastLoginAt: row.last_login_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ── Repository ────────────────────────────────────────────────────────────────

export async function findUserById(id: string): Promise<User | null> {
  const row = await queryOne<UserRow>(
    "SELECT * FROM users WHERE id = $1",
    [id]
  );
  return row ? rowToUser(row) : null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const row = await queryOne<UserRow>(
    "SELECT * FROM users WHERE LOWER(email) = LOWER($1)",
    [email]
  );
  return row ? rowToUser(row) : null;
}

export async function createUser(
  input: CreateUserInput & { passwordHash: string }
): Promise<User> {
  const row = await queryOne<UserRow>(
    `INSERT INTO users (email, password_hash, first_name, last_name, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [
      input.email.toLowerCase(),
      input.passwordHash,
      input.firstName,
      input.lastName,
      UserStatus.PENDING_VERIFICATION,
    ]
  );
  if (!row) throw new Error("Failed to create user");
  return rowToUser(row);
}

export async function updateUser(
  id: string,
  input: UpdateUserInput & { passwordHash?: string; status?: UserStatus; emailVerified?: boolean }
): Promise<User | null> {
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (input.firstName !== undefined) {
    setClauses.push(`first_name = $${idx++}`);
    values.push(input.firstName);
  }
  if (input.lastName !== undefined) {
    setClauses.push(`last_name = $${idx++}`);
    values.push(input.lastName);
  }
  if (input.email !== undefined) {
    setClauses.push(`email = $${idx++}`);
    values.push(input.email.toLowerCase());
  }
  if (input.passwordHash !== undefined) {
    setClauses.push(`password_hash = $${idx++}`);
    values.push(input.passwordHash);
  }
  if (input.status !== undefined) {
    setClauses.push(`status = $${idx++}`);
    values.push(input.status);
  }
  if (input.emailVerified !== undefined) {
    setClauses.push(`email_verified = $${idx++}`);
    values.push(input.emailVerified);
  }

  if (setClauses.length === 0) return findUserById(id);

  values.push(id);
  const row = await queryOne<UserRow>(
    `UPDATE users SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`,
    values
  );
  return row ? rowToUser(row) : null;
}

export async function updateUserMfa(
  id: string,
  mfaEnabled: boolean,
  mfaSecret: string | null
): Promise<void> {
  await query(
    "UPDATE users SET mfa_enabled = $1, mfa_secret = $2 WHERE id = $3",
    [mfaEnabled, mfaSecret, id]
  );
}

export async function incrementFailedLoginAttempts(id: string): Promise<number> {
  const row = await queryOne<{ failed_login_attempts: number }>(
    "UPDATE users SET failed_login_attempts = failed_login_attempts + 1 WHERE id = $1 RETURNING failed_login_attempts",
    [id]
  );
  return row?.failed_login_attempts ?? 0;
}

export async function lockUser(id: string, until: Date): Promise<void> {
  await query(
    "UPDATE users SET status = $1, locked_until = $2 WHERE id = $3",
    [UserStatus.LOCKED, until, id]
  );
}

export async function unlockUser(id: string): Promise<void> {
  await query(
    "UPDATE users SET status = $1, locked_until = NULL, failed_login_attempts = 0 WHERE id = $2",
    [UserStatus.ACTIVE, id]
  );
}

export async function resetFailedLoginAttempts(id: string): Promise<void> {
  await query(
    "UPDATE users SET failed_login_attempts = 0, locked_until = NULL WHERE id = $1",
    [id]
  );
}

export async function updateLastLoginAt(id: string): Promise<void> {
  await query("UPDATE users SET last_login_at = NOW() WHERE id = $1", [id]);
}

export async function deleteUser(id: string): Promise<boolean> {
  const rows = await query<{ id: string }>(
    "DELETE FROM users WHERE id = $1 RETURNING id",
    [id]
  );
  return rows.length > 0;
}

export async function listUsers(
  pagination: PaginationQuery,
  filters?: { status?: UserStatus; search?: string }
): Promise<PaginatedResult<User>> {
  const { page, limit, sortBy = "created_at", sortOrder = "desc" } = pagination;
  const offset = (page - 1) * limit;

  const conditions: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (filters?.status) {
    conditions.push(`status = $${idx++}`);
    values.push(filters.status);
  }
  if (filters?.search) {
    conditions.push(`(LOWER(email) LIKE $${idx} OR LOWER(first_name) LIKE $${idx} OR LOWER(last_name) LIKE $${idx})`);
    values.push(`%${filters.search.toLowerCase()}%`);
    idx++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";

  // Whitelist sort columns to prevent injection
  const allowedSortColumns = ["created_at", "updated_at", "email", "first_name", "last_name"];
  const safeSort = allowedSortColumns.includes(sortBy) ? sortBy : "created_at";
  const safeOrder = sortOrder === "asc" ? "ASC" : "DESC";

  const countValues = [...values];
  const countResult = await queryOne<{ count: string }>(
    `SELECT COUNT(*) as count FROM users ${where}`,
    countValues
  );
  const total = parseInt(countResult?.count ?? "0", 10);

  values.push(limit, offset);
  const rows = await query<UserRow>(
    `SELECT * FROM users ${where} ORDER BY ${safeSort} ${safeOrder} LIMIT $${idx++} OFFSET $${idx}`,
    values
  );

  return {
    data: rows.map(rowToUser),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}

// ── User roles ────────────────────────────────────────────────────────────────

export async function getUserRoles(userId: string): Promise<Array<{ id: string; name: string; permissions: string[] }>> {
  return query<{ id: string; name: string; permissions: string[] }>(
    `SELECT r.id, r.name, r.permissions
     FROM roles r
     JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = $1`,
    [userId]
  );
}

export async function assignRoleToUser(
  userId: string,
  roleId: string,
  assignedBy: string | null,
  client?: PoolClient
): Promise<void> {
  const sql = `
    INSERT INTO user_roles (user_id, role_id, assigned_by)
    VALUES ($1, $2, $3)
    ON CONFLICT (user_id, role_id) DO NOTHING
  `;
  if (client) {
    await client.query(sql, [userId, roleId, assignedBy]);
  } else {
    await query(sql, [userId, roleId, assignedBy]);
  }
}

export async function revokeRoleFromUser(userId: string, roleId: string): Promise<void> {
  await query(
    "DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2",
    [userId, roleId]
  );
}
