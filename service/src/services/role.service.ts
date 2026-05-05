import { Role, CreateRoleInput, UpdateRoleInput, PaginationQuery, PaginatedResult } from "../types";
import {
  findRoleById,
  findRoleByName,
  createRole,
  updateRole,
  deleteRole,
  listRoles,
} from "../repositories/role.repository";
import { Errors } from "../utils/errors";

// ── CRUD ──────────────────────────────────────────────────────────────────────

export async function createNewRole(input: CreateRoleInput): Promise<Role> {
  const existing = await findRoleByName(input.name);
  if (existing) {
    throw Errors.conflict(`Role "${input.name}" already exists`);
  }
  return createRole(input);
}

export async function getRoleById(id: string): Promise<Role> {
  const role = await findRoleById(id);
  if (!role) throw Errors.notFound("Role");
  return role;
}

export async function updateRoleById(id: string, input: UpdateRoleInput): Promise<Role> {
  if (input.name) {
    const existing = await findRoleByName(input.name);
    if (existing && existing.id !== id) {
      throw Errors.conflict(`Role "${input.name}" already exists`);
    }
  }

  const updated = await updateRole(id, input);
  if (!updated) throw Errors.notFound("Role");
  return updated;
}

export async function deleteRoleById(id: string): Promise<void> {
  const deleted = await deleteRole(id);
  if (!deleted) throw Errors.notFound("Role");
}

export async function listAllRoles(
  pagination: PaginationQuery
): Promise<PaginatedResult<Role>> {
  return listRoles(pagination);
}
