import { Request, Response, NextFunction } from "express";
import { verifyAccessToken } from "../utils/jwt";
import { isTokenBlocked } from "../utils/redis";
import { Errors } from "../utils/errors";
import { AccessTokenPayload } from "../types";

// Augment Express Request type
declare global {
  namespace Express {
    interface Request {
      user?: AccessTokenPayload;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith("Bearer ")) {
      throw Errors.unauthorized("Missing or invalid Authorization header");
    }

    const token = authHeader.slice(7);
    let payload: AccessTokenPayload;

    try {
      payload = verifyAccessToken(token);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "";
      if (msg.includes("expired")) throw Errors.tokenExpired();
      throw Errors.tokenInvalid();
    }

    // Check blocklist (revoked tokens)
    const blocked = await isTokenBlocked(payload.jti);
    if (blocked) throw Errors.tokenInvalid();

    req.user = payload;
    next();
  } catch (err) {
    next(err);
  }
}

// ── Permission guard factory ──────────────────────────────────────────────────

export function requirePermission(...permissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(Errors.unauthorized());
      return;
    }

    const hasWildcard = user.permissions.includes("*");
    const hasAll = permissions.every(
      (p) => hasWildcard || user.permissions.includes(p)
    );

    if (!hasAll) {
      next(Errors.forbidden(`Required permissions: ${permissions.join(", ")}`));
      return;
    }

    next();
  };
}

// ── Role guard factory ────────────────────────────────────────────────────────

export function requireRole(...roles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(Errors.unauthorized());
      return;
    }

    const hasRole = roles.some((r) => user.roles.includes(r));
    if (!hasRole) {
      next(Errors.forbidden(`Required roles: ${roles.join(", ")}`));
      return;
    }

    next();
  };
}

// ── Self-or-admin guard ───────────────────────────────────────────────────────

export function requireSelfOrAdmin(paramName = "userId") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const user = req.user;
    if (!user) {
      next(Errors.unauthorized());
      return;
    }

    const targetId = req.params[paramName];
    const isSelf = user.sub === targetId;
    const isAdmin = user.roles.includes("admin") || user.permissions.includes("*");

    if (!isSelf && !isAdmin) {
      next(Errors.forbidden());
      return;
    }

    next();
  };
}
