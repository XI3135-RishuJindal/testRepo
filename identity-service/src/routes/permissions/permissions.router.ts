import { Router } from 'express';
import { z } from 'zod';
import { authenticate, requirePermission } from '../../middleware/authenticate';
import { validate } from '../../middleware/validate';
import {
  listPermissionsHandler,
  getPermissionHandler,
  createPermissionHandler,
  deletePermissionHandler,
} from './permissions.controller';

const router = Router();

const CreatePermissionSchema = z.object({
  name:        z.string().min(1).max(100).regex(/^[a-z_]+:[a-z_]+$/, 'Format: resource:action'),
  description: z.string().default(''),
});

router.use(authenticate);

router.get('/',       requirePermission('permissions:read'),  listPermissionsHandler);
router.get('/:id',    requirePermission('permissions:read'),  getPermissionHandler);
router.post('/',      requirePermission('permissions:write'), validate(CreatePermissionSchema), createPermissionHandler);
router.delete('/:id', requirePermission('permissions:write'), deletePermissionHandler);

export default router;
