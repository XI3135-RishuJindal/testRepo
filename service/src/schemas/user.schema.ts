import { z } from "zod";

export const UpdateProfileSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  email: z.string().email("Invalid email address").optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided",
});

export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z.string().optional(),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
  search: z.string().optional(),
  status: z.enum(["active", "inactive", "locked", "pending_verification"]).optional(),
});

export const UserIdParamSchema = z.object({
  userId: z.string().uuid("Invalid user ID"),
});

export const AssignRoleSchema = z.object({
  roleId: z.string().uuid("Invalid role ID"),
});

export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;
export type PaginationQueryInput = z.infer<typeof PaginationQuerySchema>;
export type UserIdParamInput = z.infer<typeof UserIdParamSchema>;
export type AssignRoleInput = z.infer<typeof AssignRoleSchema>;
