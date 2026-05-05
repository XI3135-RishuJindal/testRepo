import { Router, Request, Response, NextFunction } from "express";
import { validate } from "../middleware/validate";
import { authenticate, requireRole } from "../middleware/authenticate";
import {
  CreateRoleSchema,
  UpdateRoleSchema,
  RoleIdParamSchema,
} from "../schemas/role.schema";
import { PaginationQuerySchema } from "../schemas/user.schema";
import {
  createNewRole,
  getRoleById,
  updateRoleById,
  deleteRoleById,
  listAllRoles,
} from "../services/role.service";

const router = Router();

// All role management routes require admin
router.use(authenticate, requireRole("admin"));

// ── GET /roles ────────────────────────────────────────────────────────────────

router.get(
  "/",
  validate(PaginationQuerySchema, "query"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as {
        page: number;
        limit: number;
        sortBy?: string;
        sortOrder?: "asc" | "desc";
      };
      const result = await listAllRoles({
        page: q.page,
        limit: q.limit,
        sortBy: q.sortBy,
        sortOrder: q.sortOrder,
      });
      res.status(200).json({ data: result });
    } catch (err) {
      next(err);
    }
  }
);

// ── POST /roles ───────────────────────────────────────────────────────────────

router.post(
  "/",
  validate(CreateRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await createNewRole(req.body);
      res.status(201).json({ data: role });
    } catch (err) {
      next(err);
    }
  }
);

// ── GET /roles/:roleId ────────────────────────────────────────────────────────

router.get(
  "/:roleId",
  validate(RoleIdParamSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await getRoleById(req.params["roleId"]);
      res.status(200).json({ data: role });
    } catch (err) {
      next(err);
    }
  }
);

// ── PATCH /roles/:roleId ──────────────────────────────────────────────────────

router.patch(
  "/:roleId",
  validate(RoleIdParamSchema, "params"),
  validate(UpdateRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await updateRoleById(req.params["roleId"], req.body);
      res.status(200).json({ data: role });
    } catch (err) {
      next(err);
    }
  }
);

// ── DELETE /roles/:roleId ─────────────────────────────────────────────────────

router.delete(
  "/:roleId",
  validate(RoleIdParamSchema, "params"),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await deleteRoleById(req.params["roleId"]);
      res.status(204).send();
    } catch (err) {
      next(err);
    }
  }
);

export default router;
