import { Router, Request, Response, NextFunction } from "express";
import { validate } from "../middleware/validate";
import { authenticate, requireRole, requireSelfOrAdmin } from "../middleware/authenticate";
import {
  UpdateProfileSchema,
  PaginationQuerySchema,
  UserIdParamSchema,
  AssignRoleSchema,
} from "../schemas/user.schema";
import {
  getUserById,
  getUserWithRoles,
  updateUserProfile,
  deleteUserById,
  listAllUsers,
  assignRole,
  revokeRole,
} from "../services/user.service";
import { listAuditLogs } from "../repositories/audit.repository";
import type { UserStatus } from "../types";

const router = Router();

// All user routes require authentication
router.use(authenticate);

// ── GET /users/me ─────────────────────────────────────────────────────────────

router.get("/me", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await getUserWithRoles(req.user!.sub);
    res.status(200).json({ data: user });
  } catch (err) {
    next(err);
  }
});

// ── PATCH /users/me ───────────────────────────────────────────────────────────

router.patch(
  "/me",
  validate(UpdateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await updateUserProfile(req.user!.sub, req.body, req.user!.sub);
      res.status(200).json({ data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ── GET /users — admin only ───────────────────────────────────────────────────

router.get(
  "/",
  requireRole("admin"),
  validate(PaginationQuerySchema, "query"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as {
        page: number;
        limit: number;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
        search?: string;
        status?: UserStatus;
      };
      const result = await listAllUsers(
        {
          page: q.page,
          limit: q.limit,
          sortBy: q.sortBy,
          sortOrder: q.sortOrder,
        },
        { status: q.status, search: q.search }
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

// ── GET /users/:userId ────────────────────────────────────────────────────────

router.get(
  "/:userId",
  validate(UserIdParamSchema, "params"),
  requireSelfOrAdmin("userId"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await getUserWithRoles(req.params["userId"]);
      res.status(200).json({ data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ── PATCH /users/:userId ──────────────────────────────────────────────────────

router.patch(
  "/:userId",
  validate(UserIdParamSchema, "params"),
  requireSelfOrAdmin("userId"),
  validate(UpdateProfileSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await updateUserProfile(
        req.params["userId"],
        req.body,
        req.user!.sub
      );
      res.status(200).json({ data: user });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE /users/:userId — admin only ────────────────────────────────────────

router.delete(
  "/:userId",
  requireRole("admin"),
  validate(UserIdParamSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await deleteUserById(req.params["userId"], req.user!.sub);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /users/:userId/roles — admin only ────────────────────────────────────

router.post(
  "/:userId/roles",
  requireRole("admin"),
  validate(UserIdParamSchema, "params"),
  validate(AssignRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await assignRole(req.params["userId"], req.body.roleId, req.user!.sub);
      res.status(200).json({ data: { message: "Role assigned successfully" } });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE /users/:userId/roles/:roleId — admin only ─────────────────────────

router.delete(
  "/:userId/roles/:roleId",
  requireRole("admin"),
  validate(UserIdParamSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await revokeRole(req.params["userId"], req.params["roleId"], req.user!.sub);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

// ── GET /users/:userId/audit-logs — admin or self ─────────────────────────────

router.get(
  "/:userId/audit-logs",
  validate(UserIdParamSchema, "params"),
  requireSelfOrAdmin("userId"),
  validate(PaginationQuerySchema, "query"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as {
        page: number;
        limit: number;
        sortOrder?: "asc" | "desc";
      };
      const result = await listAuditLogs(
        {
          page: q.page,
          limit: q.limit,
          sortOrder: q.sortOrder,
        },
        { userId: req.params["userId"] }
      );
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
