import type { Request, Response } from 'express';
import {
  listPermissions,
  findPermissionById,
  createPermission,
  deletePermission,
} from '../../repositories/role.repository';
import { createAuditLog } from '../../repositories/audit.repository';
import { ok, created, noContent, error } from '../../utils/response';

export async function listPermissionsHandler(req: Request, res: Response): Promise<void> {
  const permissions = await listPermissions();
  ok(res, permissions);
}

export async function getPermissionHandler(req: Request, res: Response): Promise<void> {
  const perm = await findPermissionById(req.params['id']!);
  if (!perm) { error(res, 'Permission not found', 404); return; }
  ok(res, perm);
}

export async function createPermissionHandler(req: Request, res: Response): Promise<void> {
  const { name, description } = req.body as { name: string; description: string };
  const perm = await createPermission(name, description);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'permission.create',
    resource: 'permission',
    resourceId: perm.id,
    ipAddress: req.ip,
  });

  created(res, perm);
}

export async function deletePermissionHandler(req: Request, res: Response): Promise<void> {
  const { id } = req.params as { id: string };
  const existing = await findPermissionById(id);
  if (!existing) { error(res, 'Permission not found', 404); return; }

  await deletePermission(id);

  await createAuditLog({
    userId: req.user?.sub,
    action: 'permission.delete',
    resource: 'permission',
    resourceId: id,
    ipAddress: req.ip,
  });

  noContent(res);
}
