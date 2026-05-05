import type { Request, Response } from 'express';
import {
  listRoles,
  findRoleById,
  createRole,
  updateRole,
  deleteRole,
} from '../../repositories/role.repository';
import { createAuditLog } from '../../repositories/audit.repository';
import { ok, created, noContent, error } from '../../utils/response';

export async function listRolesHandler(req: Request, res: Response): Promise<void> {
  const roles = await listRoles();
  ok(res, roles);
}

export async function getRoleHandler(req: Request, res: Response): Promise<void> {
  const role = await findRoleById(req.params['id']!);
  if (!role) { error(res, 'Role not found', 404); return; }
  ok(res, role);
}

export async function createRoleHandler(req: Request, res: Response): Promise<void> {
  const { name, description, permissionIds } = req.body as {
    name: string; description: string; permissionIds?: string[];
  };

  const role = await createRole(name, description, permissionIds);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'role.create',
    resource: 'role',
    resourceId: role.id,
    ipAddress: req.ip,
  });

  created(res, role);
}

export async function updateRoleHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };
  const { name, description, permissionIds } = req.body as {
    name?: string; description?: string; permissionIds?: string[];
  };

  const role = await updateRole(id, name, description, permissionIds);
  if (!role) { error(res, 'Role not found', 404); return; }

  await createAuditLog({
    userId: req.user?.sub,
    action: 'role.update',
    resource: 'role',
    resourceId: id,
    ipAddress: req.ip,
  });

  ok(res, role);
}

export async function deleteRoleHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };

  const existing = await findRoleById(id);
  if (!existing) { error(res, 'Role not found', 404); return; }

  await deleteRole(id);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'role.delete',
    resource: 'role',
    resourceId: id,
    ipAddress: req.ip,
  });

  noContent(res);
}
