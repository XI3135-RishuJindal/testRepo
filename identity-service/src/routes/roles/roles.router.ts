import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  listRolesHandler,
  getRoleHandler,
  createRoleHandler,
  updateRoleHandler,
  deleteRoleHandler,
} from './roles.controller';

const router = Router();

const CreateRoleSchema = z.object({
  name:          z.string().min(1).max(100),
  description:   z.string().default(''),
  permissionIds: z.array(z.string().uuid()).optional(),
});

const UpdateRoleSchema = z.object({
  name:          z.string().min(1).max(100).optional(),
  description:   z.string().optional(),
  permissionIds: z.array(z.string().uuid()).optional(),
});

router.use(authenticate);

router.get('/',      requirePermission('roles:read'),   listRolesHandler);
router.get('/:id',   requirePermission('roles:read'),   getRoleHandler);
router.post('/',     requirePermission('roles:write'),  validate(CreateRoleSchema), createRoleHandler);
router.patch('/:id', requirePermission('roles:write'),  validate(UpdateRoleSchema), updateRoleHandler);
router.delete('/:id',requirePermission('roles:delete'), deleteRoleHandler);

export default router;
