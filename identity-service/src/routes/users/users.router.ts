import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate';
import { requirePermission } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  listUsersHandler,
  getUserHandler,
  updateUserHandler,
  deleteUserHandler,
  getUserRolesHandler,
  assignRoleHandler,
  removeRoleHandler,
} from './users.controller';

const router = Router();

const UpdateUserSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName:  z.string().min(1).max(100).optional(),
  status:    z.enum(['active', 'inactive', 'locked']).optional(),
});

// All user management routes require authentication
router.use(authenticate);

router.get('/',                      requirePermission('users:read'),   listUsersHandler);
router.get('/:id',                   requirePermission('users:read'),   getUserHandler);
router.patch('/:id',                 requirePermission('users:write'),  validate(UpdateUserSchema), updateUserHandler);
router.delete('/:id',                requirePermission('users:delete'), deleteUserHandler);

// Role assignment
router.get('/:id/roles',             requirePermission('users:read'),   getUserRolesHandler);
router.post('/:id/roles/:roleId',    requirePermission('users:write'),  assignRoleHandler);
router.delete('/:id/roles/:roleId',  requirePermission('users:write'),  removeRoleHandler);

export default router;
