import { v4 as uuidv4 } from 'uuid';
import { query, withTransaction } from '../db/pool';
import type { Role, Permission } from '../types';

// ─── Row mapping ──────────────────────────────────────────────────────────────
function rowToPermission(row: Record<string, unknown>): Permission {
  return {
    id:          row['id'] as string,
    name:        row['name'] as string,
    description: row['description'] as string,
    createdAt:   row['created_at'] as Date,
  };
}

function rowToRole(row: Record<string, unknown>, permissions: Permission[] = []): Role {
  return {
    id:          row['id'] as string,
    name:        row['name'] as string,
    description: row['description'] as string,
    permissions,
    createdAt:   row['created_at'] as Date,
    updatedAt:   row['updated_at'] as Date,
  };
}

// ─── Permission repository ────────────────────────────────────────────────────
export async function listPermissions(): Promise<Permission[]> {
  const { rows } = await query('SELECT * FROM permissions ORDER BY name');
  return rows.map((r) => rowToPermission(r as Record<string, unknown>));
}

export async function findPermissionById(id: string): Promise<Permission | null> {
  const { rows } = await query('SELECT * FROM permissions WHERE id = $1', [id]);
  return rows.length ? rowToPermission(rows[0] as Record<string, unknown>) : null;
}

export async function findPermissionByName(name: string): Promise<Permission | null> {
  const { rows } = await query('SELECT * FROM permissions WHERE name = $1', [name]);
  return rows.length ? rowToPermission(rows[0] as Record<string, unknown>) : null;
}

export async function createPermission(
  name: string,
  description: string,
): Promise<Permission> {
  const { rows } = await query(
    'INSERT INTO permissions (id, name, description) VALUES ($1, $2, $3) RETURNING *',
    [uuidv4(), name, description],
  );
  return rowToPermission(rows[0] as Record<string, unknown>);
}

export async function deletePermission(id: string): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM permissions WHERE id = $1', [id]);
  return (rowCount ?? 0) > 0;
}

// ─── Role repository ──────────────────────────────────────────────────────────
async function getPermissionsForRole(roleId: string): Promise<Permission[]> {
  const { rows } = await query(
    `SELECT p.* FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     WHERE rp.role_id = $1
     ORDER BY p.name`,
    [roleId],
  );
  return rows.map((r) => rowToPermission(r as Record<string, unknown>));
}

export async function listRoles(): Promise<Role[]> {
  const { rows } = await query('SELECT * FROM roles ORDER BY name');
  const roles: Role[] = [];
  for (const row of rows) {
    const r = row as Record<string, unknown>;
    const permissions = await getPermissionsForRole(r['id'] as string);
    roles.push(rowToRole(r, permissions));
  }
  return roles;
}

export async function findRoleById(id: string): Promise<Role | null> {
  const { rows } = await query('SELECT * FROM roles WHERE id = $1', [id]);
  if (!rows.length) return null;
  const permissions = await getPermissionsForRole(id);
  return rowToRole(rows[0] as Record<string, unknown>, permissions);
}

export async function findRoleByName(name: string): Promise<Role | null> {
  const { rows } = await query('SELECT * FROM roles WHERE name = $1', [name]);
  if (!rows.length) return null;
  const permissions = await getPermissionsForRole((rows[0] as Record<string, unknown>)['id'] as string);
  return rowToRole(rows[0] as Record<string, unknown>, permissions);
}

export async function createRole(
  name: string,
  description: string,
  permissionIds: string[] = [],
): Promise<Role> {
  return withTransaction(async (client) => {
    const id = uuidv4();
    const { rows } = await client.query(
      'INSERT INTO roles (id, name, description) VALUES ($1, $2, $3) RETURNING *',
      [id, name, description],
    );

    for (const pid of permissionIds) {
      await client.query(
        'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
        [id, pid],
      );
    }

    const permissions = await getPermissionsForRole(id);
    return rowToRole(rows[0] as Record<string, unknown>, permissions);
  });
}

export async function updateRole(
  id: string,
  name?: string,
  description?: string,
  permissionIds?: string[],
): Promise<Role | null> {
  return withTransaction(async (client) => {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (name !== undefined) { fields.push(`name = $${idx++}`); values.push(name); }
    if (description !== undefined) { fields.push(`description = $${idx++}`); values.push(description); }

    if (fields.length > 0) {
      fields.push(`updated_at = NOW()`);
      values.push(id);
      const { rows } = await client.query(
        `UPDATE roles SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
        values,
      );
      if (!rows.length) return null;
    }

    if (permissionIds !== undefined) {
      await client.query('DELETE FROM role_permissions WHERE role_id = $1', [id]);
      for (const pid of permissionIds) {
        await client.query(
          'INSERT INTO role_permissions (role_id, permission_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, pid],
        );
      }
    }

    return findRoleById(id);
  });
}

export async function deleteRole(id: string): Promise<boolean> {
  const { rowCount } = await query('DELETE FROM roles WHERE id = $1', [id]);
  return (rowCount ?? 0) > 0;
}

// ─── User ↔ Role ──────────────────────────────────────────────────────────────
export async function assignRoleToUser(userId: string, roleId: string): Promise<void> {
  await query(
    'INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [userId, roleId],
  );
}

export async function removeRoleFromUser(userId: string, roleId: string): Promise<void> {
  await query(
    'DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2',
    [userId, roleId],
  );
}

export async function getRolesForUser(userId: string): Promise<Role[]> {
  const { rows } = await query(
    `SELECT r.* FROM roles r
     JOIN user_roles ur ON ur.role_id = r.id
     WHERE ur.user_id = $1
     ORDER BY r.name`,
    [userId],
  );
  const roles: Role[] = [];
  for (const row of rows) {
    const r = row as Record<string, unknown>;
    const permissions = await getPermissionsForRole(r['id'] as string);
    roles.push(rowToRole(r, permissions));
  }
  return roles;
}

export async function getPermissionsForUser(userId: string): Promise<string[]> {
  const { rows } = await query(
    `SELECT DISTINCT p.name FROM permissions p
     JOIN role_permissions rp ON rp.permission_id = p.id
     JOIN user_roles ur ON ur.role_id = rp.role_id
     WHERE ur.user_id = $1`,
    [userId],
  );
  return rows.map((r) => (r as Record<string, unknown>)['name'] as string);
}
