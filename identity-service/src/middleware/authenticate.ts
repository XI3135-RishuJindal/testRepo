import type { Request, Response, NextFunction } from 'express';
import { verifyAccessToken } from '../utils/jwt';
import { isAccessTokenBlacklisted } from '../db/redis';
import { error } from '../utils/response';

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const authHeader = req.headers['authorization'];

  if (!authHeader?.startsWith('Bearer ')) {
    error(res, 'Missing or invalid Authorization header', 401);
    return;
  }

  const token = authHeader.slice(7);

  try {
    const payload = verifyAccessToken(token);

    // Check blacklist (logout / password change)
    if (await isAccessTokenBlacklisted(payload.jti)) {
      error(res, 'Token has been revoked', 401);
      return;
    }

    req.user = payload;
    next();
  } catch {
    error(res, 'Invalid or expired access token', 401);
  }
}

/** Require one or more permissions (ANY match is sufficient) */
export function requirePermission(...permissions: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) { error(res, 'Unauthorized', 401); return; }

    const hasPermission = permissions.some((p) => user.permissions.includes(p));
    if (!hasPermission) {
      error(res, 'Insufficient permissions', 403);
      return;
    }
    next();
  };
}

/** Require one or more roles (ANY match is sufficient) */
export function requireRole(...roles: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) { error(res, 'Unauthorized', 401); return; }

    const hasRole = roles.some((r) => user.roles.includes(r));
    if (!hasRole) {
      error(res, 'Insufficient role', 403);
      return;
    }
    next();
  };
}
