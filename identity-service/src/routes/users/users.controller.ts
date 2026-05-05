import type { Request, Response } from 'express';
import type { User } from '../../types';
import {
  findUserById,
  updateUser,
  deleteUser,
  listUsers,
  toPublicUser,
} from '../../repositories/user.repository';
import {
  getRolesForUser,
  assignRoleToUser,
  removeRoleFromUser,
  findRoleById,
} from '../../repositories/role.repository';
import { createAuditLog } from '../../repositories/audit.repository';
import { ok, paginated, noContent, error } from '../../utils/response';

// ─── List Users ───────────────────────────────────────────────────────────────
export async function listUsersHandler(req: Request, res: Response): Promise<void> {
  const page     = Math.max(1, parseInt(req.query['page'] as string ?? '1', 10));
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query['pageSize'] as string ?? '20', 10)));
  const search   = req.query['search'] as string | undefined;

  const { users, total } = await listUsers(page, pageSize, search);
  paginated(res, users.map(toPublicUser), total, page, pageSize);
}

// ─── Get User ─────────────────────────────────────────────────────────────────
export async function getUserHandler(req: Request, res: Response): Promise<void> {
  const user = await findUserById(req.params['id']!);
  if (!user) { error(res, 'User not found', 404); return; }
  ok(res, toPublicUser(user));
}

// ─── Update User ──────────────────────────────────────────────────────────────
export async function updateUserHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };
  const { firstName, lastName, status } = req.body as {
    firstName?: string; lastName?: string; status?: string;
  };

  const existing = await findUserById(id);
  if (!existing) { error(res, 'User not found', 404); return; }

  const updated = await updateUser(id, { firstName, lastName, status: status as User['status'] });
  if (!updated) { error(res, 'Update failed', 500); return; }

  await createAuditLog({
    userId: req.user?.sub,
    action: 'user.update',
    resource: 'user',
    resourceId: id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  ok(res, toPublicUser(updated));
}

// ─── Delete User ──────────────────────────────────────────────────────────────
export async function deleteUserHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };

  const existing = await findUserById(id);
  if (!existing) { error(res, 'User not found', 404); return; }

  await deleteUser(id);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'user.delete',
    resource: 'user',
    resourceId: id,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'],
  });

  noContent(res);
}

// ─── Get User Roles ───────────────────────────────────────────────────────────
export async function getUserRolesHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };
  const user = await findUserById(id);
  if (!user) { error(res, 'User not found', 404); return; }

  const roles = await getRolesForUser(id);
  ok(res, roles);
}

// ─── Assign Role to User ──────────────────────────────────────────────────────
export async function assignRoleHandler(req: Request, res: Response): Promise<void> {
  const { id, roleId } = req.params as { id: string; roleId: string };

  const user = await findUserById(id);
  if (!user) { error(res, 'User not found', 404); return; }

  const role = await findRoleById(roleId);
  if (!role) { error(res, 'Role not found', 404); return; }

  await assignRoleToUser(id, roleId);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'user.role.assign',
    resource: 'user',
    resourceId: id,
    metadata: { roleId, roleName: role.name },
    ipAddress: req.ip,
  });

  res.status(200).json({ success: true, message: `Role '${role.name}' assigned to user` });
}

// ─── Remove Role from User ────────────────────────────────────────────────────
export async function removeRoleHandler(req: Request, res: Response): Promise<void> {
  const { id, roleId } = req.params as { id: string; roleId: string };

  const user = await findUserById(id);
  if (!user) { error(res, 'User not found', 404); return; }

  await removeRoleFromUser(id, roleId);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'user.role.remove',
    resource: 'user',
    resourceId: id,
    metadata: { roleId },
    ipAddress: req.ip,
  });

  noContent(res);
}
