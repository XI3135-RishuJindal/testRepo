import { query, queryOne } from "../db/client";
import { Role, CreateRoleInput, UpdateRoleInput, PaginationQuery, PaginatedResult } from "../types";

// ── Row mapping ───────────────────────────────────────────────────────────────

interface RoleRow {
  id: string;
  name: string;
  description: string | null;
  permissions: string[];
  created_at: Date;
  updated_at: Date;
}

function rowToRole(row: RoleRow): Role {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    permissions: row.permissions,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ── Repository ────────────────────────────────────────────────────────────────

export async function findRoleById(id: string): Promise<Role | null> {
  const row = await queryOne<RoleRow>("SELECT * FROM roles WHERE id = $1", [id]);
  return row ? rowToRole(row) : null;
}

export async function findRoleByName(name: string): Promise<Role | null> {
  const row = await queryOne<RoleRow>(
    "SELECT * FROM roles WHERE LOWER(name) = LOWER($1)",
    [name]
  );
  return row ? rowToRole(row) : null;
}

export async function createRole(input: CreateRoleInput): Promise<Role> {
  const row = await queryOne<RoleRow>(
    `INSERT INTO roles (name, description, permissions)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [input.name, input.description ?? null, input.permissions ?? []]
  );
  if (!row) throw new Error("Failed to create role");
  return rowToRole(row);
}

export async function updateRole(id: string, input: UpdateRoleInput): Promise<Role | null> {
  const setClauses: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (input.name !== undefined) {
    setClauses.push(`name = $${idx++}`);
    values.push(input.name);
  }
  if (input.description !== undefined) {
    setClauses.push(`description = $${idx++}`);
    values.push(input.description);
  }
  if (input.permissions !== undefined) {
    setClauses.push(`permissions = $${idx++}`);
    values.push(input.permissions);
  }

  if (setClauses.length === 0) return findRoleById(id);

  values.push(id);
  const row = await queryOne<RoleRow>(
    `UPDATE roles SET ${setClauses.join(", ")} WHERE id = $${idx} RETURNING *`,
    values
  );
  return row ? rowToRole(row) : null;
}

export async function deleteRole(id: string): Promise<boolean> {
  const rows = await query<{ id: string }>(
    "DELETE FROM roles WHERE id = $1 RETURNING id",
    [id]
  );
  return rows.length > 0;
}

export async function listRoles(pagination: PaginationQuery): Promise<PaginatedResult<Role>> {
  const { page, limit, sortBy = "name", sortOrder = "asc" } = pagination;
  const offset = (page - 1) * limit;

  const allowedSortColumns = ["name", "created_at", "updated_at"];
  const safeSort = allowedSortColumns.includes(sortBy) ? sortBy : "name";
  const safeOrder = sortOrder === "asc" ? "ASC" : "DESC";

  const countResult = await queryOne<{ count: string }>("SELECT COUNT(*) as count FROM roles");
  const total = parseInt(countResult?.count ?? "0", 10);

  const rows = await query<RoleRow>(
    `SELECT * FROM roles ORDER BY ${safeSort} ${safeOrder} LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return {
    data: rows.map(rowToRole),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  };
}
