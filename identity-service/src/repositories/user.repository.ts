import { v4 as uuidv4 } from 'uuid';
import { query, withTransaction } from '../db/pool';
import type { User, PublicUser } from '../types';

// ─── Row mapping ──────────────────────────────────────────────────────────────
function rowToUser(row: Record<string, unknown>): User {
  return {
    id:                         row['id'] as string,
    email:                      row['email'] as string,
    passwordHash:               row['password_hash'] as string,
    firstName:                  row['first_name'] as string,
    lastName:                   row['last_name'] as string,
    status:                     row['status'] as User['status'],
    mfaEnabled:                 row['mfa_enabled'] as boolean,
    mfaSecret:                  row['mfa_secret'] as string | null,
    emailVerified:              row['email_verified'] as boolean,
    emailVerificationToken:     row['email_verification_token'] as string | null,
    passwordResetToken:         row['password_reset_token'] as string | null,
    passwordResetExpiresAt:     row['password_reset_expires_at'] as Date | null,
    lastLoginAt:                row['last_login_at'] as Date | null,
    createdAt:                  row['created_at'] as Date,
    updatedAt:                  row['updated_at'] as Date,
  };
}

export function toPublicUser(user: User): PublicUser {
  const {
    passwordHash,
    mfaSecret,
    emailVerificationToken,
    passwordResetToken,
    passwordResetExpiresAt,
    ...pub
  } = user;
  return pub;
}

// ─── Repository ───────────────────────────────────────────────────────────────
export async function findUserById(id: string): Promise<User | null> {
  const { rows } = await query('SELECT * FROM users WHERE id = $1', [id]);
  return rows.length ? rowToUser(rows[0] as Record<string, unknown>) : null;
}

export async function findUserByEmail(email: string): Promise<User | null> {
  const { rows } = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  return rows.length ? rowToUser(rows[0] as Record<string, unknown>) : null;
}

export async function findUserByEmailVerificationToken(token: string): Promise<User | null> {
  const { rows } = await query(
    'SELECT * FROM users WHERE email_verification_token = $1',
    [token],
  );
  return rows.length ? rowToUser(rows[0] as Record<string, unknown>) : null;
}

export interface CreateUserInput {
  email: string;
  passwordHash: string;
  firstName: string;
  lastName: string;
  emailVerificationToken: string;
}

export async function createUser(input: CreateUserInput): Promise<User> {
  const { rows } = await query(
    `INSERT INTO users
       (id, email, password_hash, first_name, last_name, email_verification_token)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      uuidv4(),
      input.email.toLowerCase(),
      input.passwordHash,
      input.firstName,
      input.lastName,
      input.emailVerificationToken,
    ],
  );
  return rowToUser(rows[0] as Record<string, unknown>);
}

export interface UpdateUserInput {
  firstName?: string;
  lastName?: string;
  status?: User['status'];
  mfaEnabled?: boolean;
  mfaSecret?: string | null;
  emailVerified?: boolean;
  emailVerificationToken?: string | null;
  passwordHash?: string;
  passwordResetToken?: string | null;
  passwordResetExpiresAt?: Date | null;
  lastLoginAt?: Date | null;
}

export async function updateUser(id: string, input: UpdateUserInput): Promise<User | null> {
  const fields: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  const fieldMap: Record<keyof UpdateUserInput, string> = {
    firstName:              'first_name',
    lastName:               'last_name',
    status:                 'status',
    mfaEnabled:             'mfa_enabled',
    mfaSecret:              'mfa_secret',
    emailVerified:          'email_verified',
    emailVerificationToken: 'email_verification_token',
    passwordHash:           'password_hash',
    passwordResetToken:     'password_reset_token',
    passwordResetExpiresAt: 'password_reset_expires_at',
    lastLoginAt:            'last_login_at',
  };

  for (const [key, col] of Object.entries(fieldMap)) {
    if (key in input) {
      fields.push(`${col} = $${idx++}`);
      values.push(input[key as keyof UpdateUserInput]);
    }
  }

  if (fields.length === 0) return findUserById(id);

  fields.push(`updated_at = NOW()`);
  values.push(id);

  const { rows } = await query(
    `UPDATE users SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values,
  );
  return rows.length ? rowToUser(rows[0] as Record<string, unknown>) : null;
}

export async function deleteUser(id: string): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM users WHERE id = $1', [id]);
  return (rowCount ?? 0) > 0;
}

export async function listUsers(
  page: number,
  pageSize: number,
  search?: string,
): Promise<{ users: User[]; total: number }> {
  const offset = (page - 1) * pageSize;

  if (search) {
    const pattern = `%${search.toLowerCase()}%`;
    const { rows } = await query(
      `SELECT *, COUNT(*) OVER() AS total_count
       FROM users
       WHERE lower(email) LIKE $1 OR lower(first_name) LIKE $1 OR lower(last_name) LIKE $1
       ORDER BY created_at DESC
       LIMIT $2 OFFSET $3`,
      [pattern, pageSize, offset],
    );
    const total = rows.length > 0 ? parseInt((rows[0] as Record<string, unknown>)['total_count'] as string, 10) : 0;
    return { users: rows.map((r) => rowToUser(r as Record<string, unknown>)), total };
  }

  const { rows } = await query(
    `SELECT *, COUNT(*) OVER() AS total_count
     FROM users
     ORDER BY created_at DESC
     LIMIT $1 OFFSET $2`,
    [pageSize, offset],
  );
  const total = rows.length > 0 ? parseInt((rows[0] as Record<string, unknown>)['total_count'] as string, 10) : 0;
  return { users: rows.map((r) => rowToUser(r as Record<string, unknown>)), total };
}
